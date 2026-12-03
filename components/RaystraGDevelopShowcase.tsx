"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ChevronLeft, ChevronRight, Play, Sparkles } from "lucide-react";

export type StarterPreset = {
  title: string;
  tag: string;
  prompt: string;
  videoUrl?: string;
};

type LiveSceneMode = "city" | "arena" | "platformer";

function LiveGameplayPlayer({ mode, videoUrl }: { mode: LiveSceneMode; videoUrl?: string }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (videoUrl) return;
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth || 520, 300);
    const height = 270;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(mode === "city" ? 0x0b0f1d : mode === "arena" ? 0x140c18 : 0x091320, 0.032);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
    camera.position.set(0, 6.2, 14.5);
    camera.lookAt(0, 1.4, -2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e1b2e, 0.9));
    const keyLight = new THREE.DirectionalLight(0xfde68a, 1.85);
    keyLight.position.set(8, 14, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-10, 7, -8);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(46, 24, 0xdfc27b, 0x1e293b);
    grid.position.y = -1.2;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.34;
    scene.add(grid);

    const group = new THREE.Group();
    scene.add(group);

    let carGroup: THREE.Group | null = null;
    const towers: { mesh: THREE.Mesh; speed: number }[] = [];
    const drones: { mesh: THREE.Mesh; radius: number; speed: number; offset: number; yBase: number }[] = [];

    if (mode === "city") {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.12, 44),
        new THREE.MeshStandardMaterial({ color: 0x111522, roughness: 0.45, metalness: 0.25 })
      );
      road.position.y = -1.14;
      group.add(road);

      carGroup = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.62, 3.5),
        new THREE.MeshStandardMaterial({ color: 0xdfc27b, roughness: 0.25, metalness: 0.7 })
      );
      body.position.y = 0.35;
      carGroup.add(body);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.45, 1.65),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.15, metalness: 0.85 })
      );
      cabin.position.set(0, 0.82, -0.15);
      carGroup.add(cabin);

      const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.8 });
      for (const [wx, wz] of [[-0.92, 1.1], [0.92, 1.1], [-0.92, -1.1], [0.92, -1.1]] as [number, number][]) {
        const wMesh = new THREE.Mesh(wheelGeo, wheelMat);
        wMesh.position.set(wx, 0.05, wz);
        carGroup.add(wMesh);
      }
      carGroup.position.y = -0.72;
      group.add(carGroup);

      const towerMat = new THREE.MeshStandardMaterial({ color: 0x182238, roughness: 0.5, metalness: 0.4 });
      for (let i = 0; i < 16; i++) {
        const h = 3.2 + ((i * 1.7) % 6.5);
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, h, 2.1), towerMat);
        mesh.position.set((i % 2 === 0 ? -1 : 1) * (5.2 + ((i * 1.3) % 5.5)), -1.2 + h / 2, -18 + Math.floor(i / 2) * 4.6);
        group.add(mesh);
        towers.push({ mesh, speed: 0.08 });
      }
    } else if (mode === "arena") {
      const ringGeo = new THREE.TorusGeometry(4.8, 0.12, 16, 64);
      ringGeo.rotateX(Math.PI / 2);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x1d4ed8, emissiveIntensity: 0.55, roughness: 0.3 }));
      ring.position.y = -0.9;
      group.add(ring);

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 1), new THREE.MeshStandardMaterial({ color: 0xdfc27b, wireframe: true }));
      core.position.y = 0.8;
      group.add(core);
      towers.push({ mesh: core, speed: 0.014 });

      const droneGeo = new THREE.IcosahedronGeometry(0.55, 0);
      const droneMat = new THREE.MeshStandardMaterial({ color: 0xf87171, roughness: 0.3, metalness: 0.6 });
      for (let i = 0; i < 5; i++) {
        const dMesh = new THREE.Mesh(droneGeo, droneMat);
        group.add(dMesh);
        drones.push({ mesh: dMesh, radius: 3.3 + (i % 2) * 1.1, speed: 0.015 + i * 0.003, offset: (i * Math.PI * 2) / 5, yBase: 0.5 + (i % 3) * 0.65 });
      }
    } else {
      carGroup = new THREE.Group();
      carGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 1.1), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.25, metalness: 0.65 })));
      carGroup.position.set(-2.5, 0.2, 0);
      group.add(carGroup);

      const platGeo = new THREE.BoxGeometry(2.8, 0.38, 2.2);
      const platMat = new THREE.MeshStandardMaterial({ color: 0xdfc27b, roughness: 0.4, metalness: 0.45 });
      for (let i = 0; i < 6; i++) {
        const plat = new THREE.Mesh(platGeo, platMat);
        plat.position.set(-5 + i * 2.4, -0.9 + (i % 2) * 0.9, 0);
        group.add(plat);
      }
    }

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth || 520, 300);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener("resize", handleResize, { passive: true });

    let rafId = 0;
    let tick = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      tick += 0.016;
      camera.position.x += (pointerRef.current.x * 2.4 - camera.position.x) * 0.05;
      camera.position.y += (6.2 + pointerRef.current.y * 1.4 - camera.position.y) * 0.05;
      camera.lookAt(0, 1.2, -2);

      if (mode === "city" && carGroup) {
        carGroup.position.x = Math.sin(tick * 1.35) * 1.55;
        carGroup.rotation.y = Math.cos(tick * 1.35) * 0.14;
        carGroup.rotation.z = -Math.cos(tick * 1.35) * 0.06;
        for (const t of towers) {
          t.mesh.position.z += t.speed;
          if (t.mesh.position.z > 16) t.mesh.position.z = -24;
        }
      } else if (mode === "arena") {
        for (const t of towers) {
          t.mesh.rotation.y += t.speed;
          t.mesh.rotation.x += t.speed * 0.5;
        }
        for (const d of drones) {
          const ang = tick * (d.speed * 55) + d.offset;
          d.mesh.position.set(Math.cos(ang) * d.radius, d.yBase + Math.sin(tick * 3 + d.offset) * 0.35, Math.sin(ang) * d.radius);
          d.mesh.rotation.y += 0.04;
        }
      } else if (mode === "platformer" && carGroup) {
        carGroup.position.y = 0.2 + Math.abs(Math.sin(tick * 3.4)) * 1.65;
        carGroup.rotation.z = -Math.cos(tick * 3.4) * 0.25;
      }
      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
    };
  }, [mode, videoUrl]);

  if (videoUrl) {
    return <video src={videoUrl} autoPlay muted loop playsInline style={{ width: "100%", height: 270, objectFit: "cover", borderRadius: 16, display: "block" }} />;
  }

  return (
    <div
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
          y: -(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1),
        };
      }}
      onPointerLeave={() => { pointerRef.current = { x: 0, y: 0 }; }}
      style={{ position: "relative", width: "100%", height: 270, borderRadius: 16, overflow: "hidden", background: "radial-gradient(circle at 65% 25%, rgba(125,211,252,0.14), rgba(223,194,123,0.08) 45%, rgba(8,11,19,0.95) 100%)" }}
    >
      <div ref={mountRef} style={{ width: "100%", height: "100%" }} />
      <div style={{ position: "absolute", top: 12, left: 12, padding: "5px 10px", borderRadius: 999, background: "rgba(9, 12, 20, 0.72)", backdropFilter: "blur(8px)", color: "#dfc27b", fontSize: 10.5, fontWeight: 700, letterSpacing: 1.1 }}>
        3D LIVE · {mode.toUpperCase()}
      </div>
    </div>
  );
}

export default function RaystraGDevelopShowcase({ presets, onSelectPrompt }: { presets: StarterPreset[]; onSelectPrompt: (prompt: string) => void }) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [liveMode, setLiveMode] = useState<LiveSceneMode>("city");
  const activePreset = presets[slideIdx % Math.max(presets.length, 1)];

  const focusComposer = () => {
    const el = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(".av-focus-composer-wrap textarea, .av-focus-composer-wrap input");
    el?.focus();
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div style={{ display: "grid", gap: 36, marginBottom: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 28, alignItems: "center", padding: "16px 4px" }}>
        <div style={{ display: "grid", gap: 12 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#dfc27b", fontSize: 11.5, fontWeight: 700, letterSpacing: 1.5 }}>
            <Sparkles size={13} /> RAYSTRA GAME STUDIO
          </span>
          <h1 style={{ margin: 0, fontSize: "clamp(28px, 4vw, 44px)", lineHeight: 1.08, color: "#f8f4ea", letterSpacing: "-0.02em" }}>
            Make your own 3D &amp; 2D games. Play live &amp; build fast.
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: "#b6ae9c", lineHeight: 1.6, maxWidth: 460 }}>
            Move your pointer across the 3D scene, pick a starter world below, or describe any idea in the chat box.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
            <button type="button" onClick={focusComposer} style={{ padding: "10px 18px", borderRadius: 999, border: 0, background: "#dfc27b", color: "#0b0c10", fontWeight: 800, fontSize: 12.5, cursor: "pointer" }}>
              Start your game now
            </button>
            {activePreset && (
              <button type="button" onClick={() => onSelectPrompt(activePreset.prompt)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 16px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.14)", background: "transparent", color: "#f6f1e3", fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>
                <Play size={13} /> Build {activePreset.title}
              </button>
            )}
          </div>
        </div>

        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div style={{ display: "flex", gap: 14 }}>
              {([{ id: "city", label: "Open World" }, { id: "arena", label: "Arena" }, { id: "platformer", label: "2D Platformer" }] as const).map((m) => (
                <button key={m.id} type="button" onClick={() => setLiveMode(m.id)} style={{ padding: "4px 2px", border: 0, borderBottom: liveMode === m.id ? "2px solid #dfc27b" : "2px solid transparent", background: "transparent", color: liveMode === m.id ? "#f0d99a" : "#9e9688", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                  {m.label}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" onClick={() => setSlideIdx((p) => (p - 1 + Math.max(presets.length, 1)) % Math.max(presets.length, 1))} aria-label="Previous showcase" style={{ width: 30, height: 30, borderRadius: 999, border: "1px solid rgba(255,255,255,0.14)", background: "transparent", color: "#f6f1e3", display: "grid", placeItems: "center", cursor: "pointer" }}>
                <ChevronLeft size={14} />
              </button>
              <button type="button" onClick={() => setSlideIdx((p) => (p + 1) % Math.max(presets.length, 1))} aria-label="Next showcase" style={{ width: 30, height: 30, borderRadius: 999, border: "1px solid rgba(255,255,255,0.14)", background: "transparent", color: "#f6f1e3", display: "grid", placeItems: "center", cursor: "pointer" }}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
          <LiveGameplayPlayer mode={liveMode} videoUrl={activePreset?.videoUrl} />
        </div>
      </div>

      <div style={{ display: "grid", gap: 14, paddingTop: 6 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 20, color: "#f6f1e3" }}>Featured Game Worlds</h2>
          <span style={{ fontSize: 12, color: "#9e9688" }}>Select any world to generate</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
          {presets.map((item, idx) => (
            <button key={item.title} type="button" onClick={() => { setSlideIdx(idx); onSelectPrompt(item.prompt); }} className="rs-anim-card" style={{ animationDelay: `${idx * 65}ms`, textAlign: "left", padding: "14px 4px 12px", border: 0, borderTop: "1px solid rgba(223, 194, 123, 0.25)", background: "transparent", color: "#f6f1e3", cursor: "pointer", display: "grid", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <strong style={{ fontSize: 14.5 }}>{item.title}</strong>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: "#7dd3fc" }}>{item.tag}</span>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "#b6ae9c", lineHeight: 1.5 }}>{item.prompt}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}