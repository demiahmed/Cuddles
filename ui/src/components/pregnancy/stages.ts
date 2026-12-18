// Procedural shapes for the week-by-week baby simulation.
// Every shape is a fixed-size cloud of points (with surface normals, so the
// viewer can light them) and the viewer morphs smoothly between any two stages.
// Nothing here is a medical model: it is a gentle illustration of the general
// sequence of development, drawn in warm sesame / maize-seed colours.

export type Vec3 = [number, number, number];
type Rgb = readonly [number, number, number];

const PAL = {
  cream: [0.97, 0.9, 0.72],
  gold: [0.93, 0.74, 0.32],
  sand: [0.88, 0.72, 0.46],
  amber: [0.76, 0.5, 0.17],
  brown: [0.3, 0.17, 0.07],
} as const;

type Part =
  | { kind: 'ellipsoid'; c: Vec3; r: Vec3; fill: number; color: Rgb; w: number }
  | { kind: 'capsule'; a: Vec3; b: Vec3; ra: number; rb: number; color: Rgb; w: number };

const ell = (c: Vec3, r: Vec3, fill: number, color: Rgb, w: number): Part => ({
  kind: 'ellipsoid', c, r, fill, color, w,
});
const cap = (a: Vec3, b: Vec3, ra: number, rb: number, color: Rgb, w: number): Part => ({
  kind: 'capsule', a, b, ra, rb, color, w,
});
const add = (a: Vec3, d: Vec3, f: number): Vec3 => [a[0] + d[0] * f, a[1] + d[1] * f, a[2] + d[2] * f];

// ---------------------------------------------------------------- stages ----

function sperm(x: number, y: number, ang: number): Part[] {
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const pts: Vec3[] = [0, 1, 2, 3, 4].map((i) => {
    const t = i * 0.16;
    const wob = Math.sin(i * 1.6) * 0.05;
    return [x - dx * t - dy * wob, y - dy * t + dx * wob, 0];
  });
  const parts: Part[] = [ell([x, y, 0], [0.1, 0.065, 0.065], 1, PAL.cream, 0.05)];
  for (let i = 0; i < 4; i++) parts.push(cap(pts[i], pts[i + 1], 0.022, 0.012, PAL.sand, 0.014));
  return parts;
}

// Egg, surrounded by a faint halo, with a few hopeful sperm approaching.
const seed: Part[] = [
  ell([0.35, 0, 0], [0.55, 0.55, 0.55], 0.1, PAL.gold, 0.5),
  ell([0.35, 0, 0], [0.7, 0.7, 0.7], 0, PAL.cream, 0.09),
  ell([0.35, 0, 0], [0.2, 0.2, 0.2], 1, PAL.amber, 0.1),
  ...sperm(-0.45, 0.25, 0.25),
  ...sperm(-0.7, -0.35, 0.45),
  ...sperm(-0.15, -0.6, 0.7),
];

const zygote: Part[] = [
  ell([0, 0, 0], [0.55, 0.55, 0.55], 0.1, PAL.gold, 0.75),
  ell([0, 0, 0], [0.18, 0.18, 0.18], 1, PAL.amber, 0.25),
];

const blastocyst: Part[] = [
  ell([0, 0, 0], [0.6, 0.6, 0.6], 0, PAL.cream, 0.45),
  ell([0.2, 0.15, 0.05], [0.26, 0.26, 0.26], 1, PAL.gold, 0.45),
];

const disc: Part[] = [
  ell([0, 0.05, 0], [0.7, 0.07, 0.45], 0.8, PAL.gold, 0.5),
  ell([0, -0.28, 0], [0.34, 0.3, 0.3], 0.2, PAL.amber, 0.3),
  ell([0, 0, 0], [0.85, 0.55, 0.65], 0, PAL.cream, 0.1),
];

const embryoCurl: Part[] = [
  ell([0.3, 0.42, 0], [0.26, 0.26, 0.24], 0.5, PAL.sand, 0.3),
  cap([0.22, 0.25, 0], [-0.1, 0.1, 0], 0.16, 0.14, PAL.gold, 0.25),
  cap([-0.1, 0.1, 0], [-0.14, -0.2, 0], 0.14, 0.1, PAL.gold, 0.2),
  cap([-0.14, -0.2, 0], [0.05, -0.45, 0], 0.1, 0.02, PAL.amber, 0.12),
  ell([0.43, 0.46, 0.17], [0.045, 0.045, 0.045], 1, PAL.brown, 0.02),
  ell([0.43, 0.46, -0.17], [0.045, 0.045, 0.045], 1, PAL.brown, 0.02),
  ell([-0.38, 0.15, 0], [0.22, 0.22, 0.22], 0.1, PAL.amber, 0.08),
];

// Fetus-like poses all share the same part list and weights, so growing from one
// week to the next is a smooth stretch rather than a swirl.
//
// Proportions follow standard references: the head is about half of the crown-rump
// length at week 9 and still the largest part at term; and the usual "cute baby"
// character rules (large cranium and forehead, eyes set well BELOW the head's
// midline and wide apart, tiny nose and mouth, full cheeks, tucked chin, no
// muzzle, small low ears, short chubby limbs). Pose is the classic C-curl: chin
// to chest, knees drawn up to the tummy, hands folded up near the face.
// Face looks along +x, up is +y, the spine curves along -x.
function fetus(head: number, torso: number, limb: number, s: number): Part[] {
  const H = head;
  const hc: Vec3 = [0.16, 0.4 + H * 0.3, 0.0];
  const hr: Vec3 = [H * 0.96, H, H * 0.93];
  // a point on the head surface in a given direction
  const face = (dx: number, dy: number, dz: number, k = 1): Vec3 => {
    const l = Math.hypot(dx, dy, dz) || 1;
    return [hc[0] + (dx / l) * hr[0] * k, hc[1] + (dy / l) * hr[1] * k, hc[2] + (dz / l) * hr[2] * k];
  };

  // curved spine (C shape)
  const neck: Vec3 = [0.06, 0.28, 0];
  const mid: Vec3 = [-0.12, 0.04, 0];
  const rump: Vec3 = [-0.06, -0.24, 0];

  // thighs drawn up toward the belly, shins folded back, feet near the bottom
  const hipA: Vec3 = [-0.06, -0.2, 0.09];
  const hipB: Vec3 = [-0.06, -0.2, -0.09];
  const kneeA = add(hipA, [0.26, 0.1, 0.05], limb);
  const kneeB = add(hipB, [0.26, 0.1, -0.05], limb);
  const footA = add(kneeA, [-0.2, -0.2, -0.02], limb);
  const footB = add(kneeB, [-0.2, -0.2, 0.02], limb);
  // arms folded: hands up near the chin
  const shA: Vec3 = [0.06, 0.2, 0.15];
  const shB: Vec3 = [0.06, 0.2, -0.15];
  const elbA = add(shA, [0.1, -0.16, 0.05], limb);
  const elbB = add(shB, [0.1, -0.16, -0.05], limb);
  const handA = add(elbA, [0.12, 0.18, -0.03], limb);
  const handB = add(elbB, [0.12, 0.18, 0.03], limb);

  const eyeY = -0.14; // below the head's midline
  const parts: Part[] = [
    // cranium with a big rounded forehead and back of the head
    ell(hc, hr, 0.5, PAL.sand, 0.3),
    ell(face(0.5, 0.55, 0, 0.82), [H * 0.55, H * 0.5, H * 0.7], 0.6, PAL.sand, 0.04),
    ell(face(-0.6, 0.35, 0, 0.8), [H * 0.5, H * 0.55, H * 0.7], 0.6, PAL.sand, 0.03),
    // face: eyes (closed, wide apart, below midline), tiny nose, small mouth, small low ears
    ell(face(0.95, eyeY, 0.4, 0.985), [H * 0.035, H * 0.03, H * 0.14], 1, PAL.brown, 0.009),
    ell(face(0.95, eyeY, -0.4, 0.985), [H * 0.035, H * 0.03, H * 0.14], 1, PAL.brown, 0.009),
    ell(face(1, -0.34, 0, 1.0), [H * 0.05, H * 0.05, H * 0.05], 1, PAL.sand, 0.004),
    ell(face(0.9, -0.58, 0, 0.99), [H * 0.025, H * 0.025, H * 0.1], 1, PAL.amber, 0.004),
    ell(face(-0.15, -0.2, 1, 0.99), [H * 0.07, H * 0.12, H * 0.04], 1, PAL.sand, 0.005),
    ell(face(-0.15, -0.2, -1, 0.99), [H * 0.07, H * 0.12, H * 0.04], 1, PAL.sand, 0.005),
    // full round cheeks, soft chin tucked toward the chest
    ell(face(0.72, -0.42, 0.62, 0.93), [H * 0.24, H * 0.2, H * 0.22], 1, PAL.sand, 0.022),
    ell(face(0.72, -0.42, -0.62, 0.93), [H * 0.24, H * 0.2, H * 0.22], 1, PAL.sand, 0.022),
    ell(face(0.55, -0.82, 0, 0.9), [H * 0.2, H * 0.12, H * 0.22], 1, PAL.sand, 0.008),
    // short thick neck
    cap(face(0.1, -1, 0, 0.8), neck, H * 0.46, H * 0.46, PAL.sand, 0.012),

    // curved torso: chest, round belly, rump
    cap(neck, mid, 0.17 * torso, 0.19 * torso, PAL.gold, 0.14),
    cap(mid, rump, 0.19 * torso, 0.16 * torso, PAL.gold, 0.14),
    ell([0.08, -0.02, 0], [0.17 * torso, 0.2 * torso, 0.17 * torso], 0.6, PAL.gold, 0.05),
    ell([-0.12, -0.26, 0.07], [0.11, 0.1, 0.09], 1, PAL.gold, 0.02),
    ell([-0.12, -0.26, -0.07], [0.11, 0.1, 0.09], 1, PAL.gold, 0.02),

    // chubby legs
    cap(hipA, kneeA, 0.105, 0.09, PAL.gold, 0.07),
    cap(kneeA, footA, 0.085, 0.065, PAL.gold, 0.05),
    cap(hipB, kneeB, 0.105, 0.09, PAL.gold, 0.07),
    cap(kneeB, footB, 0.085, 0.065, PAL.gold, 0.05),
    ell(kneeA, [0.09, 0.09, 0.09], 1, PAL.gold, 0.012),
    ell(kneeB, [0.09, 0.09, 0.09], 1, PAL.gold, 0.012),
    // chubby arms, folded
    cap(shA, elbA, 0.07, 0.058, PAL.gold, 0.05),
    cap(elbA, handA, 0.058, 0.05, PAL.gold, 0.05),
    cap(shB, elbB, 0.07, 0.058, PAL.gold, 0.05),
    cap(elbB, handB, 0.058, 0.05, PAL.gold, 0.05),
    ell(shA, [0.075, 0.075, 0.075], 1, PAL.gold, 0.01),
    ell(shB, [0.075, 0.075, 0.075], 1, PAL.gold, 0.01),
    ell(elbA, [0.06, 0.06, 0.06], 1, PAL.gold, 0.008),
    ell(elbB, [0.06, 0.06, 0.06], 1, PAL.gold, 0.008),
    // little fists and feet
    ell(handA, [0.055, 0.055, 0.05], 1, PAL.cream, 0.014),
    ell(handB, [0.055, 0.055, 0.05], 1, PAL.cream, 0.014),
    ell(footA, [0.07, 0.045, 0.05], 1, PAL.cream, 0.014),
    ell(footB, [0.07, 0.045, 0.05], 1, PAL.cream, 0.014),
    // umbilical cord from the tummy
    cap([0.2, -0.04, 0.0], [0.4, -0.2, 0.08], 0.028, 0.026, PAL.amber, 0.02),
    cap([0.4, -0.2, 0.08], [0.5, -0.42, 0.22], 0.026, 0.024, PAL.amber, 0.02),
  ];

  const fingerLen = 0.05 * limb;
  for (const [hand, zs] of [[handA, 1], [handB, -1]] as const) {
    for (const o of [-0.025, 0, 0.025]) {
      const from: Vec3 = [hand[0] + 0.02, hand[1] + 0.02, hand[2] + o * zs];
      parts.push(cap(from, add(from, [0.4, 1, 0], fingerLen), 0.014, 0.01, PAL.cream, 0.004));
    }
  }
  for (const [foot, zs] of [[footA, 1], [footB, -1]] as const) {
    for (const o of [-0.03, 0, 0.03]) {
      const from: Vec3 = [foot[0] - 0.04, foot[1], foot[2] + o * zs];
      parts.push(cap(from, add(from, [-1, -0.2, 0], fingerLen), 0.014, 0.01, PAL.cream, 0.004));
    }
  }
  return scaleParts(parts, s);
}

function scaleParts(parts: Part[], s: number): Part[] {
  const v = (a: Vec3): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
  return parts.map((p) =>
    p.kind === 'ellipsoid'
      ? { ...p, c: v(p.c), r: v(p.r) }
      : { ...p, a: v(p.a), b: v(p.b), ra: p.ra * s, rb: p.rb * s },
  );
}

export interface Keyframe {
  week: number;
  parts: Part[];
}

export const KEYFRAMES: Keyframe[] = [
  { week: 0, parts: seed },
  { week: 2, parts: zygote },
  { week: 3, parts: blastocyst },
  { week: 4, parts: disc },
  { week: 6, parts: embryoCurl },
  { week: 8, parts: fetus(0.34, 0.85, 0.55, 0.62) },
  { week: 12, parts: fetus(0.33, 0.92, 0.75, 0.7) },
  { week: 20, parts: fetus(0.3, 1.0, 1.0, 0.85) },
  { week: 30, parts: fetus(0.28, 1.1, 1.1, 1.0) },
  { week: 40, parts: fetus(0.27, 1.18, 1.15, 1.1) },
];

// ---------------------------------------------------------- point sampling ----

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

export interface Cloud {
  pos: Float32Array;
  col: Float32Array;
  nor: Float32Array;
}

export function buildShape(parts: Part[], n: number, seedValue: number): Cloud {
  const rnd = mulberry32(seedValue);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const dir = (): Vec3 => {
    const x = gauss(), y = gauss(), z = gauss();
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };

  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const total = parts.reduce((s, p) => s + p.w, 0);
  let i = 0;

  parts.forEach((part, pi) => {
    const count = pi === parts.length - 1 ? n - i : Math.round((n * part.w) / total);
    for (let k = 0; k < count && i < n; k++, i++) {
      const d = dir();
      let x: number, y: number, z: number;
      let nx = d[0], ny = d[1], nz = d[2];
      if (part.kind === 'ellipsoid') {
        const rad = (1 - part.fill + part.fill * Math.cbrt(rnd())) * (1 + 0.02 * gauss());
        x = part.c[0] + d[0] * part.r[0] * rad;
        y = part.c[1] + d[1] * part.r[1] * rad;
        z = part.c[2] + d[2] * part.r[2] * rad;
        nx = d[0] / part.r[0]; ny = d[1] / part.r[1]; nz = d[2] / part.r[2];
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
      } else {
        const t = rnd();
        const radius = part.ra + (part.rb - part.ra) * t;
        x = part.a[0] + (part.b[0] - part.a[0]) * t + d[0] * radius;
        y = part.a[1] + (part.b[1] - part.a[1]) * t + d[1] * radius;
        z = part.a[2] + (part.b[2] - part.a[2]) * t + d[2] * radius;
      }
      const shade = 0.92 + 0.16 * rnd();
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      nor[i * 3] = nx; nor[i * 3 + 1] = ny; nor[i * 3 + 2] = nz;
      col[i * 3] = Math.min(1, part.color[0] * shade);
      col[i * 3 + 1] = Math.min(1, part.color[1] * shade);
      col[i * 3 + 2] = Math.min(1, part.color[2] * shade);
    }
  });
  return { pos, col, nor };
}

// ------------------------------------------------------------ descriptions ----

export interface StageInfo {
  from: number;
  title: string;
  blurb: string;
}

// Weeks are counted the usual way: from the first day of the last period.
export const STAGES: StageInfo[] = [
  { from: 0, title: 'The seed', blurb: 'An egg and its hopeful travellers. Weeks are counted from your last period, so the first two weeks come before conception.' },
  { from: 2, title: 'Fertilisation', blurb: 'One egg, one winner: a single cell that holds everything needed to begin.' },
  { from: 3, title: 'Blastocyst', blurb: 'The cell divides again and again into a tiny hollow ball and travels towards the womb.' },
  { from: 4, title: 'Settling in', blurb: 'The ball nestles into the womb lining, and a flat disc of cells starts to organise.' },
  { from: 5, title: 'Tiny curl', blurb: 'A curved little embryo takes shape. The heart begins to flutter around week 6.' },
  { from: 8, title: 'Little person', blurb: 'Arms, legs and a head are all there, and the major organs are underway.' },
  { from: 12, title: 'End of first trimester', blurb: 'Fingers and toes are formed, and movement starts, though it is too small to feel yet.' },
  { from: 20, title: 'Halfway', blurb: 'Movements may start to be felt around now. Growth speeds up.' },
  { from: 28, title: 'Third trimester', blurb: 'Growing and gaining weight, with busier sleeping and waking patterns.' },
  { from: 37, title: 'Ready soon', blurb: 'Full term is reached from week 37. Baby is getting ready to meet you.' },
];

export function stageFor(week: number): StageInfo {
  let s = STAGES[0];
  for (const st of STAGES) if (week >= st.from) s = st;
  return s;
}

// Approximate size comparisons (commonly used, rough).
const FRUIT: Record<number, string> = {
  4: 'poppy seed', 5: 'sesame seed', 6: 'lentil', 7: 'blueberry', 8: 'raspberry',
  9: 'grape', 10: 'kumquat', 11: 'fig', 12: 'lime', 13: 'lemon', 14: 'peach',
  15: 'apple', 16: 'avocado', 17: 'pomegranate', 18: 'bell pepper', 19: 'mango',
  20: 'banana', 21: 'carrot', 22: 'papaya', 23: 'grapefruit', 24: 'ear of corn',
  25: 'rutabaga', 26: 'scallion bunch', 27: 'cauliflower', 28: 'aubergine',
  29: 'butternut squash', 30: 'cabbage', 31: 'coconut', 32: 'jicama', 33: 'pineapple',
  34: 'cantaloupe', 35: 'honeydew melon', 36: 'romaine lettuce', 37: 'chard bunch',
  38: 'leek', 39: 'mini watermelon', 40: 'small pumpkin',
};

export function sizeComparison(week: number): string | null {
  return FRUIT[Math.round(week)] ?? null;
}
