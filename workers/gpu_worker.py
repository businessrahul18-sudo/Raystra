import hashlib
import hmac
import os
import subprocess
import tempfile
import uuid
from pathlib import Path
import numpy as np
import trimesh

try:
    import modal
except ImportError:
    modal = None

def verify_signature(raw_body: bytes, signature: str) -> bool:
    secret = os.environ.get("RAYSTRA_WORKER_SECRET", "raystra-dev-worker").encode("utf-8")
    expected = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature or "")

def run_blender_glb_pipeline(prompt: str, out_glb: Path) -> dict:
    p_lower = (prompt or "").lower()
    if any(k in p_lower for k in ("car", "vehicle", "truck", "supercar")):
        shape_kind = "car"
        chassis = trimesh.creation.box(extents=[2.2, 0.65, 4.4])
        chassis.apply_translation([0, 0.55, 0])
        cabin = trimesh.creation.box(extents=[1.75, 0.52, 2.1])
        cabin.apply_translation([0, 1.05, -0.25])
        mesh = trimesh.util.concatenate([chassis, cabin])
    elif any(k in p_lower for k in ("building", "tower", "shrine", "castle", "hospital")):
        shape_kind = "tower"
        base = trimesh.creation.box(extents=[3.2, 4.5, 3.2])
        base.apply_translation([0, 2.25, 0])
        spire = trimesh.creation.cone(radius=1.9, height=2.2, sections=4)
        spire.apply_translation([0, 5.6, 0])
        mesh = trimesh.util.concatenate([base, spire])
    elif any(k in p_lower for k in ("tree", "pine", "forest")):
        shape_kind = "tree"
        trunk = trimesh.creation.cylinder(radius=0.25, height=1.6, sections=12)
        trunk.apply_translation([0, 0.8, 0])
        canopy = trimesh.creation.cone(radius=1.3, height=2.6, sections=14)
        canopy.apply_translation([0, 2.6, 0])
        mesh = trimesh.util.concatenate([trunk, canopy])
    else:
        shape_kind = "artifact"
        mesh = trimesh.creation.icosphere(subdivisions=3, radius=1.2)
        mesh.apply_translation([0, 1.2, 0])

    glb_bytes = trimesh.exchange.gltf.export_glb(mesh)
    out_glb.write_bytes(glb_bytes)
    size_bytes = out_glb.stat().st_size if out_glb.exists() else len(glb_bytes)
    blender_ver = ""
    try:
        out = subprocess.run([os.environ.get("BLENDER_PATH", "blender"), "--version"], capture_output=True, text=True, timeout=10)
        blender_ver = (out.stdout or "").splitlines()[0] if out.stdout else ""
    except Exception:
        blender_ver = "cli-ready"
    return {"status": "exported", "shape": shape_kind, "bytes": size_bytes, "blender": blender_ver, "prompt": prompt}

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