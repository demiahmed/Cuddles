// Turns a real 3D fetus mesh (glTF) into the same point-cloud format the viewer uses.
//
// Model: "Fetus" by gelmi.com.br (https://sketchfab.com/rodrigogelmi), CC BY 4.0
// https://sketchfab.com/3d-models/fetus-cdbadf8ba54e44ec9533a546dcd52830
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Cloud } from './stages';

export const FETUS_MODEL_URL = '/models/fetus.glb';
export const FETUS_CREDIT = 'Fetus model by gelmi.com.br, CC BY 4.0';

// warm sesame / maize palette (matches stages.ts)
const SAND: [number, number, number] = [0.88, 0.72, 0.46];
const GOLD: [number, number, number] = [0.93, 0.74, 0.32];
const CREAM: [number, number, number] = [0.97, 0.9, 0.72];
const AMBER: [number, number, number] = [0.76, 0.5, 0.17];

function mulberry32(seedValue: number) {
  let a = seedValue >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One normalised sampling of the mesh: points sit on the surface, height ~ 1.5 units. */
function sampleMesh(root: THREE.Object3D, n: number, seed: number): Cloud {
  root.updateMatrixWorld(true);
  const pos: number[] = [];
  const nor: number[] = [];
  const tri: number[] = []; // vertex index triples into pos/nor
  const box = new THREE.Box3();
  const v = new THREE.Vector3();

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry.clone();
    g.applyMatrix4(mesh.matrixWorld);
    const p = g.getAttribute('position');
    const nn = g.getAttribute('normal');
    const base = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      box.expandByPoint(v);
      pos.push(v.x, v.y, v.z);
      if (nn) nor.push(nn.getX(i), nn.getY(i), nn.getZ(i));
      else nor.push(0, 1, 0);
    }
    const idx = g.index;
    const count = idx ? idx.count : p.count;
    for (let i = 0; i < count; i++) tri.push(base + (idx ? idx.getX(i) : i));
    g.dispose();
  });

  // centre on the bounding box and scale to a fixed height
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const k = 1.5 / Math.max(size.x, size.y, size.z);
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (pos[i] - c.x) * k;
    pos[i + 1] = (pos[i + 1] - c.y) * k;
    pos[i + 2] = (pos[i + 2] - c.z) * k;
  }

  // triangle areas for area-weighted sampling
  const nTri = tri.length / 3;
  const cum = new Float64Array(nTri);
  let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let t = 0; t < nTri; t++) {
    const i0 = tri[t * 3] * 3, i1 = tri[t * 3 + 1] * 3, i2 = tri[t * 3 + 2] * 3;
    a.set(pos[i1] - pos[i0], pos[i1 + 1] - pos[i0 + 1], pos[i1 + 2] - pos[i0 + 2]);
    b.set(pos[i2] - pos[i0], pos[i2 + 1] - pos[i0 + 1], pos[i2 + 2] - pos[i0 + 2]);
    total += d.crossVectors(a, b).length() * 0.5;
    cum[t] = total;
  }

  const rnd = mulberry32(seed);
  const out: Cloud = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), col: new Float32Array(n * 3) };
  const half = size.clone().multiplyScalar(k * 0.5);
  const radius = Math.hypot(half.x, half.y, half.z);

  for (let i = 0; i < n; i++) {
    // pick a triangle by area (binary search)
    const r = rnd() * total;
    let lo = 0, hi = nTri - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (cum[m] < r) lo = m + 1;
      else hi = m;
    }
    const i0 = tri[lo * 3] * 3, i1 = tri[lo * 3 + 1] * 3, i2 = tri[lo * 3 + 2] * 3;
    let u = rnd(), w = rnd();
    if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const s = 1 - u - w;
    const o = i * 3;
    let nx = 0, ny = 0, nz = 0;
    for (let j = 0; j < 3; j++) {
      out.pos[o + j] = pos[i0 + j] * s + pos[i1 + j] * u + pos[i2 + j] * w;
      const nv = nor[i0 + j] * s + nor[i1 + j] * u + nor[i2 + j] * w;
      out.nor[o + j] = nv;
    }
    nx = out.nor[o]; ny = out.nor[o + 1]; nz = out.nor[o + 2];
    const nl = Math.hypot(nx, ny, nz) || 1;
    out.nor[o] = nx / nl; out.nor[o + 1] = ny / nl; out.nor[o + 2] = nz / nl;

    // colour: golden body, creamier toward the extremities, a touch of amber in the
    // creases (where the surface faces down), plus a little per-point grain
    const px = out.pos[o], py = out.pos[o + 1], pz = out.pos[o + 2];
    const far = Math.min(1, Math.hypot(px, py, pz) / radius);
    const tips = far * far;
    const crease = Math.max(0, -out.nor[o + 1]) * 0.35;
    const shade = 0.93 + 0.14 * rnd();
    for (let j = 0; j < 3; j++) {
      const body = GOLD[j] * (1 - tips * 0.7) + CREAM[j] * (tips * 0.7);
      const toned = body * 0.55 + SAND[j] * 0.45;
      out.col[o + j] = Math.min(1, (toned * (1 - crease) + AMBER[j] * crease) * shade);
    }
  }
  return out;
}

/** Same sampling, uniformly scaled (a younger fetus is a smaller one). */
function scaled(base: Cloud, s: number): Cloud {
  const pos = new Float32Array(base.pos.length);
  for (let i = 0; i < pos.length; i++) pos[i] = base.pos[i] * s;
  return { pos, nor: base.nor, col: base.col };
}

/** Loads the model and returns one cloud per requested scale (same point order). */
export async function loadFetusClouds(n: number, scalesByStage: number[], seed = 4242): Promise<Cloud[]> {
  const gltf = await new GLTFLoader().loadAsync(FETUS_MODEL_URL);
  const base = sampleMesh(gltf.scene, n, seed);
  return scalesByStage.map((s) => scaled(base, s));
}
