import { safeFileName } from "./project";
import type { EngineProject } from "./types";

function escapeHtml(text: string): string {
  return text.replace(/[<>&"]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[ch] ?? ch));
}

/**
 * Generates a standalone single-file HTML5 playable bundle for 2D or 3D RAYSTRA projects.
 */
export function buildStandaloneWebHtml(project: EngineProject): string {
  const safeTitle = escapeHtml(project.title);
  const serialized = JSON.stringify(project).replace(/</g, "\\u003c");

  const html =
    project.dimension === "3D"
      ? `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${safeTitle} Â· RAYSTRA 3D Build</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#090c14;color:#e8edf7;font:14px system-ui,sans-serif;overflow:hidden}
#hud{position:fixed;top:14px;left:16px;right:16px;display:flex;justify-content:space-between;pointer-events:none;z-index:2}
.pill{background:rgba(12,17,28,.78);border:1px solid rgba(148,163,184,.25);padding:8px 14px;border-radius:10px;backdrop-filter:blur(8px)}
canvas{display:block;width:100vw;height:100vh}
</style>
</head>
<body>
<div id="hud">
  <div class="pill"><strong>${safeTitle}</strong> Â· ${escapeHtml(project.genre)} 3D</div>
  <div class="pill" id="stats">WASD: Move Â· Space: Jump Â· Shift: Sprint</div>
</div>
<script type="module">
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.175.0/build/three.module.js";
const P = ${serialized};
const S = 0.05;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(P.settings.background || "#0f1420");
scene.fog = new THREE.FogExp2(P.settings.fogColor || P.settings.background || "#0f1420", P.settings.fogDensity || 0.015);
const camera = new THREE.PerspectiveCamera(P.settings.fieldOfView || 58, innerWidth / innerHeight, 0.1, 400);
scene.add(new THREE.HemisphereLight("#c8dcff", "#1c202c", Math.max(0.2, (P.settings.ambientLight || 0.4) * 1.4)));
const dir = new THREE.DirectionalLight("#fff5e4", 1.1); dir.position.set(16, 28, 18); dir.castShadow = true; scene.add(dir);
const halfW = P.settings.width / 2, totalH = P.settings.height;
let playerObj = null, playerPos = new THREE.Vector3(0, 3, 0), vy = 0, yaw = 0;
const floors = [];
for (const e of P.entities) {
  if (!e.visible || e.kind === "camera" || e.kind === "sound" || e.kind === "ui") continue;
  const w = Math.max(0.2, e.width * S), h = Math.max(0.2, e.height * S), d = Math.max(0.2, e.depth * S);
  const mat = new THREE.MeshStandardMaterial({ color: e.color, roughness: 0.7, metalness: 0.15 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  const wx = (e.x + e.width / 2 - halfW) * S, wy = (totalH - (e.y + e.height / 2)) * S, wz = e.z * S;
  mesh.position.set(wx, wy, wz); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  if (e.kind === "light") { const pl = new THREE.PointLight(e.color, 30, 26); pl.position.set(wx, wy, wz); scene.add(pl); }
  if (e.kind === "platform" || e.kind === "terrain") floors.push({ minX: wx - w/2, maxX: wx + w/2, maxY: wy + h/2, minZ: wz - d/2, maxZ: wz + d/2 });
  if ((e.kind === "player" || e.kind === "vehicle") && !playerObj) { playerObj = mesh; playerPos.set(wx, wy, wz); }
}
const keys = new Set();
addEventListener("keydown", e => keys.add(e.key.toLowerCase()));
addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playerObj) {
    const mx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
    const mz = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
    const sp = keys.has("shift") ? 14 : 9;
    if (mx || mz) { const l = Math.hypot(mx, mz); playerPos.x += (mx/l)*sp*dt; playerPos.z += (mz/l)*sp*dt; yaw = Math.atan2(mx, mz); }
    vy -= 24 * dt; playerPos.y += vy * dt;
    let grounded = false;
    for (const f of floors) { if (playerPos.x >= f.minX && playerPos.x <= f.maxX && playerPos.z >= f.minZ && playerPos.z <= f.maxZ && playerPos.y <= f.maxY + 1.3 && vy <= 0) { playerPos.y = f.maxY + 1.3; vy = 0; grounded = true; } }
    if (keys.has(" ") && grounded) vy = 10;
    playerObj.position.copy(playerPos); playerObj.rotation.y = yaw;
    camera.position.lerp(new THREE.Vector3(playerPos.x, playerPos.y + 7, playerPos.z + 14), dt * 5);
    camera.lookAt(playerPos);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`
      : `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle} Â· RAYSTRA 2D Build</title>
<style>*{box-sizing:border-box}body{margin:0;background:#090c14;color:#e8edf7;font:14px system-ui;display:grid;place-items:center;min-height:100vh}main{width:min(96vw,1080px)}canvas{width:100%;height:auto;border-radius:12px;border:1px solid #334155}</style>
</head><body><main><h2>${safeTitle}</h2><canvas id="game" width="${project.settings.width}" height="${project.settings.height}"></canvas><p>Move: A/D or Arrows Â· Jump: Space/W</p></main>
<script>const P=${serialized};const c=document.getElementById('game'),x=c.getContext('2d'),keys=new Set();let pl=P.entities.find(e=>e.kind==='player'||e.kind==='vehicle');let px=pl?pl.x:90,py=pl?pl.y:285,vy=0,ground=false,last=0;addEventListener('keydown',e=>keys.add(e.key.toLowerCase()));addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));function frame(t){const dt=Math.min((t-last)/1000||0,.033);last=t;x.fillStyle=P.settings.background;x.fillRect(0,0,c.width,c.height);if(pl){let vx=(keys.has('d')||keys.has('arrowright')?220:0)-(keys.has('a')||keys.has('arrowleft')?220:0);if((keys.has(' ')||keys.has('w'))&&ground){vy=-410;ground=false}vy+=P.settings.gravity*dt;px+=vx*dt;py+=vy*dt;ground=false;for(const e of P.entities.filter(e=>e.visible&&(e.kind==='platform'||e.kind==='terrain'))){if(vy>=0&&px+pl.width>e.x&&px<e.x+e.width&&py+pl.height>=e.y&&py+pl.height-vy*dt<=e.y+12){py=e.y-pl.height;vy=0;ground=true}}px=Math.max(0,Math.min(c.width-pl.width,px));if(py>c.height+100){px=pl.x;py=pl.y;vy=0}}for(const e of P.entities){if(!e.visible||e.kind==='camera'||e.kind==='sound'||e.kind==='ui')continue;const a=pl&&e.id===pl.id?px:e.x,b=pl&&e.id===pl.id?py:e.y;x.fillStyle=e.color;x.fillRect(a,b,e.width,e.height);x.fillStyle='#eee';x.font='11px system-ui';x.fillText(e.name,a,b-6)}requestAnimationFrame(frame)}requestAnimationFrame(frame);</script></body></html>`;

  return html;
}

export function exportStandaloneWebBuild(project: EngineProject): void {
  const html = buildStandaloneWebHtml(project);
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeFileName(project.title)}-${project.dimension.toLowerCase()}-build.html`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}