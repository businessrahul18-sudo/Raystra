"""
RAYSTRA External GPU & Headless Godot 4 Build Worker
Deployable on Modal ($30/mo free credits, scale-to-zero L4/A10G GPU):
    pip install modal fastapi boto3
    modal token new
    modal deploy workers/gpu_worker.py
"""

import hashlib
import hmac
import json
import os
import subprocess
import tempfile
from pathlib import Path

try:
    import modal
except ImportError:
    modal = None


def verify_signature(raw_body: bytes, signature: str) -> bool:
    secret = os.environ.get("RAYSTRA_WORKER_SECRET", "raystra-dev-worker").encode("utf-8")
    expected = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature or "")


def run_blender_glb_pipeline(prompt: str, out_glb: Path) -> dict:
    blender_bin = os.environ.get("BLENDER_PATH", "blender")
    py_script = f"""
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.0)
obj = bpy.context.active_object
obj.name = "RaystraGeneratedAsset"
bpy.ops.export_scene.gltf(filepath={json.dumps(str(out_glb))}, export_format='GLB')
"""
    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False) as tf:
        tf.write(py_script)
        script_path = tf.name

    try:
        subprocess.run([blender_bin, "--background", "--python", script_path], check=True, timeout=90)
        return {"status": "exported", "path": str(out_glb), "prompt": prompt}
    except Exception as exc:
        return {"status": "blender-unavailable", "error": str(exc)}
    finally:
        if os.path.exists(script_path):
            os.remove(script_path)


def run_godot_headless_build(files: list[dict], target: str, out_dir: Path) -> dict:
    godot_bin = os.environ.get("GODOT_PATH", "godot")
    for f in files:
        rel = Path(f.get("path", ""))
        if not rel.parts or ".." in rel.parts:
            continue
        dest = out_dir / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(f.get("content", ""), encoding="utf-8")

    try:
        subprocess.run(
            [godot_bin, "--headless", "--path", str(out_dir), "--quit"],
            check=True,
            timeout=120,
        )
        return {"status": "godot-validated", "target": target, "filesCount": len(files)}
    except Exception as exc:
        return {"status": "godot-unavailable", "error": str(exc)}


if modal is not None:
    image = (
        modal.Image.debian_slim(python_version="3.11")
        .apt_install("blender", "git", "wget", "unzip")
        .pip_install("fastapi[standard]", "boto3", "torch", "trimesh")
    )
    app = modal.App("raystra-aaa-gpu-worker", image=image)

    @app.function(gpu="L4", timeout=300, scaledown_window=60)
    @modal.fastapi_endpoint(method="POST")
    def dispatch(request_body: dict):
        job_type = request_body.get("jobType", "asset-3d")
        prompt = request_body.get("prompt", "")
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_path = Path(tmpdir)
            if job_type == "godot-build":
                result = run_godot_headless_build(
                    request_body.get("files", []),
                    request_body.get("target", "web"),
                    tmp_path,
                )
            else:
                result = run_blender_glb_pipeline(prompt, tmp_path / "asset.glb")
            return {
                "worker": "modal-l4-gpu",
                "jobId": request_body.get("jobId"),
                "jobType": job_type,
                "result": result,
            }