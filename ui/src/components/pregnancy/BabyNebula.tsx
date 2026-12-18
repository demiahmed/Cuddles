'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { KEYFRAMES, buildShape } from './stages';
import { loadFetusClouds } from './meshCloud';

// The morph between two stages runs on the GPU (each point carries "from" and "to"
// data), so the cloud can be dense without costing anything per frame.
const POINTS = 150000;
const STAR_COUNT = 900;

const VERTEX = /* glsl */ `
  attribute vec3 aPosB;
  attribute vec3 aNorA;
  attribute vec3 aNorB;
  attribute vec3 aColA;
  attribute vec3 aColB;
  attribute float aSeed;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uMix;
  uniform float uSwirl;
  varying vec3 vColor;
  void main() {
    // morph between the two neighbouring stages, with a little swirl on the way
    float ang = uSwirl * (0.3 + 0.7 * aSeed);
    float c = cos(ang);
    float s = sin(ang);
    vec3 p = mix(position, aPosB, uMix);
    vec3 n = normalize(mix(aNorA, aNorB, uMix) + vec3(0.0001));
    p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
    n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
    p += 0.003 * vec3(
      sin(uTime * 0.8 + aSeed * 40.0),
      cos(uTime * 0.7 + aSeed * 23.0),
      sin(uTime * 0.9 + aSeed * 31.0)
    );

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uPixelRatio * (0.9 + aSeed * 0.2) * (1.0 / -mv.z);

    // soft key light from the upper left, a gentle rim, and a warm "skin glow"
    // where the light turns away, so the form reads clearly.
    vec3 vn = normalize(normalMatrix * n);
    vec3 l = normalize(vec3(-0.45, 0.65, 0.6));
    float diff = max(dot(vn, l), 0.0);
    float rim = pow(1.0 - max(vn.z, 0.0), 2.0);
    float light = 0.4 + 0.72 * diff + 0.16 * rim;
    light *= mix(0.55, 1.0, smoothstep(-0.2, 0.2, vn.z));
    vec3 base = mix(aColA, aColB, uMix);
    vec3 glow = vec3(0.32, 0.1, 0.04) * pow(1.0 - abs(dot(vn, l)), 3.0) * 0.4;
    vColor = base * light + glow;
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    // soft edge: with alpha-to-coverage this antialiases each dot without any sorting
    gl_FragColor = vec4(vColor, smoothstep(0.5, 0.22, d));
  }
`;

const STAR_VERTEX = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (1.2 + aSeed * 1.8) * uPixelRatio;
    vA = 0.25 + 0.3 * (0.5 + 0.5 * sin(uTime * 1.5 + aSeed * 50.0));
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(1.0, 0.93, 0.78, vA);
  }
`;

interface BabyNebulaProps {
  /** Gestational week to show (0-40). Changes morph smoothly. */
  week: number;
  className?: string;
}

export default function BabyNebula({ week, className }: BabyNebulaProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetWeek = useRef(week);

  useEffect(() => {
    targetWeek.current = week;
  }, [week]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0.5, 0.1, 3.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.2;
    controls.maxDistance = 6;
    controls.autoRotate = !reduceMotion;
    controls.autoRotateSpeed = 0.7;

    // ---- baby: every stage is precomputed; the GPU blends the two neighbours
    const frames = KEYFRAMES.map((k, i) => buildShape(k.parts, POINTS, 1000 + i * 17));
    const seeds = new Float32Array(POINTS);
    for (let i = 0; i < POINTS; i++) seeds[i] = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);

    const attr = (arr: Float32Array, size: number) => {
      const a = new THREE.BufferAttribute(arr, size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    const posA = attr(frames[0].pos, 3);
    const posB = attr(frames[1].pos, 3);
    const norA = attr(frames[0].nor, 3);
    const norB = attr(frames[1].nor, 3);
    const colA = attr(frames[0].col, 3);
    const colB = attr(frames[1].col, 3);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', posA);
    geometry.setAttribute('aPosB', posB);
    geometry.setAttribute('aNorA', norA);
    geometry.setAttribute('aNorB', norB);
    geometry.setAttribute('aColA', colA);
    geometry.setAttribute('aColB', colB);
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    const uniforms = {
      uTime: { value: 0 },
      uSize: { value: 5.5 },
      uPixelRatio: { value: pixelRatio },
      uMix: { value: 0 },
      uSwirl: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      alphaToCoverage: true,
    });
    const baby = new THREE.Points(geometry, material);
    baby.frustumCulled = false; // positions are morphed on the GPU, so the CPU bounds are meaningless
    scene.add(baby);

    // ---- faint background stardust
    const starPos = new Float32Array(STAR_COUNT * 3);
    const starSeed = new Float32Array(STAR_COUNT);
    for (let i = 0; i < STAR_COUNT; i++) {
      const r = 5 + Math.random() * 8;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th);
      starPos[i * 3 + 2] = r * Math.cos(ph);
      starSeed[i] = Math.random();
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uPixelRatio: uniforms.uPixelRatio },
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // ---- stage selection
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    let segment = -1;
    const useSegment = (i: number) => {
      posA.array = frames[i].pos;
      norA.array = frames[i].nor;
      colA.array = frames[i].col;
      posB.array = frames[i + 1].pos;
      norB.array = frames[i + 1].nor;
      colB.array = frames[i + 1].col;
      for (const a of [posA, posB, norA, norB, colA, colB]) a.needsUpdate = true;
      segment = i;
    };
    const showWeek = (w: number) => {
      let i = 0;
      while (i < KEYFRAMES.length - 2 && w > KEYFRAMES[i + 1].week) i++;
      if (i !== segment) useSegment(i);
      const f = clamp((w - KEYFRAMES[i].week) / (KEYFRAMES[i + 1].week - KEYFRAMES[i].week), 0, 1);
      const sm = f * f * (3 - 2 * f);
      uniforms.uMix.value = sm;
      uniforms.uSwirl.value = Math.sin(Math.PI * sm) * 1.1;
    };

    let shown = clamp(targetWeek.current, 0, 40);
    showWeek(shown);

    // Weeks 8-40 use a real sculpted fetus mesh (loaded async). Until it arrives, the
    // procedural shapes above are shown; if it fails to load, they simply stay.
    let disposed = false;
    const FIRST_FETUS = KEYFRAMES.findIndex((k) => k.week === 8);
    const FETUS_SCALES = [0.45, 0.56, 0.74, 0.92, 1.05]; // weeks 8, 12, 20, 30, 40
    loadFetusClouds(POINTS, FETUS_SCALES)
      .then((clouds) => {
        if (disposed) return;
        clouds.forEach((c, k) => {
          frames[FIRST_FETUS + k] = c;
        });
        if (segment >= FIRST_FETUS - 1) useSegment(segment);
      })
      .catch(() => {});

    const resize = () => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const clock = new THREE.Clock();
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05);
      uniforms.uTime.value += dt;

      const target = clamp(targetWeek.current, 0, 40);
      if (shown !== target) {
        shown += (target - shown) * Math.min(1, dt * 3.5);
        if (Math.abs(target - shown) < 0.002) shown = target;
        showWeek(shown);
      }

      stars.rotation.y += dt * 0.01;
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      geometry.dispose();
      starGeo.dispose();
      material.dispose();
      starMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={containerRef} className={className} aria-label="3D baby development illustration" role="img" />;
}
