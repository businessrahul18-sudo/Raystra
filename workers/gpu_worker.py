import hashlib
import hmac
import json
import os
import subprocess
import tempfile
import uuid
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
    p_lower = (prompt or "").lower()
    shape_kind = "car" if any(k in p_lower for k in ("car", "vehicle", "truck")) else ("tower" if any(k in p_lower for k in ("building", "tower", "shrine", "castle")) else ("tree" if any(k in p_lower for k in ("tree", "pine", "forest")) else "artifact"))
    py_script = (
        "import bpy\n"
        "bpy.ops.wm.read_factory_settings(use_empty=True)\n"
        f"kind = {json.dumps(shape_kind)}\n"
        "if kind == \"car\":\n"
        "    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.35, 0))\n"
        "    bpy.context.active_object.scale = (1.1, 0.32, 2.2)\n"
        "    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.72, -0.15))\n"
        "    bpy.context.active_object.scale = (0.92, 0.28, 1.1)\n"
        "elif kind == \"tower\":\n"
        "    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 1.5, 0))\n"
        "    bpy.context.active_object.scale = (1.4, 1.5, 1.4)\n"
        "    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.3, depth=1.0, location=(0, 3.5, 0))\n"
        "elif kind == \"tree\":\n"
        "    bpy.ops.mesh.primitive_cylinder_add(radius=0.22, depth=1.4, location=(0, 0.7, 0))\n"
        "    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=1.1, depth=2.2, location=(0, 2.1, 0))\n"
        "else:\n"
        "    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.0, location=(0, 1.0, 0))\n"
        "bpy.ops.object.select_all(action=\"SELECT\")\n"
        "if bpy.context.selected_objects:\n"
        "    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]\n"
        f"bpy.ops.export_scene.gltf(filepath={json.dumps(str(out_glb))}, export_format=\"GLB\", use_selection=True)\n"
    )
    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False) as tf:
        tf.write(py_script)
        script_path = tf.name
    try:
        subprocess.run([blender_bin, "--background", "--python", script_path], check=True, timeout=90)
        size_bytes = out_glb.stat().st_size if out_glb.exists() else 0
        return {"status": "exported" if size_bytes > 0 else "empty-glb", "shape": shape_kind, "bytes": size_bytes, "prompt": prompt}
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
        subprocess.run([godot_bin, "--headless", "--path", str(out_dir), "--quit"], check=True, timeout=120)
        return {"status": "godot-validated", "target": target, "filesCount": len(files)}
    except Exception as exc:
        return {"status": "godot-unavailable", "error": str(exc)}

if modal is not None:
    image = modal.Image.debian_slim(python_version="3.11").apt_install("blender", "git", "wget", "unzip").pip_install("fastapi[standard]", "boto3", "trimesh")
    app = modal.App("raystra-aaa-gpu-worker", image=image)
    @app.function(cpu=4.0, memory=8192, timeout=300, scaledown_window=60)
    @modal.fastapi_endpoint(method="POST")
    def dispatch(request_body: dict):
        job_type = request_body.get("jobType", "asset-3d")
        job_id = request_body.get("jobId") or str(uuid.uuid4())
        prompt = request_body.get("prompt", "")
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_path = Path(tmpdir)
            if job_type == "godot-build":
                result = run_godot_headless_build(request_body.get("files", []), request_body.get("target", "web"), tmp_path)
            else:
                result = run_blender_glb_pipeline(prompt, tmp_path / "asset.glb")
            return {"worker": "modal-free-serverless", "jobId": job_id, "jobType": job_type, "result": result}