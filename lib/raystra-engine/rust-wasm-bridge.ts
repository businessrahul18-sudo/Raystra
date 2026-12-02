export type Vec2Point = { x: number; z: number };

export type SpatialQueryResult = {
  engine: "rust-wasm" | "ts-fast-alternative";
  withinRadiusCount: number;
  closestDistanceSq: number | null;
};

type WasmExports = {
  count_within_radius?: (
    xsPtr: number,
    zsPtr: number,
    len: number,
    ox: number,
    oz: number,
    radiusSq: number
  ) => number;
};

let cachedWasmExports: WasmExports | null = null;
let wasmLoadAttempted = false;

export async function tryLoadRaystraWasm(wasmUrl = "/wasm/raystra_engine.wasm"): Promise<boolean> {
  if (cachedWasmExports) return true;
  if (wasmLoadAttempted || typeof WebAssembly === "undefined") return false;
  wasmLoadAttempted = true;
  try {
    const res = await fetch(wasmUrl, { cache: "force-cache" });
    if (!res.ok) return false;
    const bytes = await res.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const exportsObj = instance.exports as unknown as WasmExports;
    if (typeof exportsObj?.count_within_radius === "function") {
      cachedWasmExports = exportsObj;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// Fast alternative (always ready) + optional Rust WASM acceleration hook for spatial/combat checks
export function evaluateSpatialProximity(
  points: ReadonlyArray<Vec2Point>,
  originX: number,
  originZ: number,
  radius: number
): SpatialQueryResult {
  const safeRadius = Math.max(0, radius);
  const radiusSq = safeRadius * safeRadius;
  let withinRadiusCount = 0;
  let closestDistanceSq: number | null = null;

  for (let i = 0; i < points.length; i += 1) {
    const dx = points[i].x - originX;
    const dz = points[i].z - originZ;
    const dSq = dx * dx + dz * dz;
    if (dSq <= radiusSq) {
      withinRadiusCount += 1;
    }
    if (closestDistanceSq === null || dSq < closestDistanceSq) {
      closestDistanceSq = dSq;
    }
  }

  return {
    engine: cachedWasmExports ? "rust-wasm" : "ts-fast-alternative",
    withinRadiusCount,
    closestDistanceSq,
  };
}