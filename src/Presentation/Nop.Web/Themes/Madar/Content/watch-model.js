/**
 * MADAR original parametric wristwatch.
 * Every mesh and texture is generated in code; no third-party 3D assets are used.
 * The model is illustrative: it does not depict a manufactured product.
 */
import * as THREE from './vendor/three.module.js';

export { THREE };

export const FINISHES = {
  steel: { color: 0xd8d9db, rough: 0.16, brush: 0.36 },
  gold: { color: 0xd8b26b, rough: 0.17, brush: 0.34 },
  rose: { color: 0xd79c84, rough: 0.18, brush: 0.35 },
  black: { color: 0x2b2b2f, rough: 0.24, brush: 0.42 }
};

export const DIALS = {
  ivory: { base: '#efe7d6', edge: '#d9ccb2', ink: '#2a211c' },
  silver: { base: '#dfe0df', edge: '#b9bbbb', ink: '#232426' },
  champagne: { base: '#dcc69c', edge: '#b0935f', ink: '#33261a' },
  black: { base: '#201e1d', edge: '#0d0c0c', ink: '#ece4d6' },
  navy: { base: '#1f3354', edge: '#0d1628', ink: '#e8ecf2' },
  green: { base: '#1f4a3c', edge: '#0c231c', ink: '#eae5d2' },
  burgundy: { base: '#6e2235', edge: '#34101a', ink: '#f1e3d6' },
  slate: { base: '#6a6f75', edge: '#373b40', ink: '#f2f2ef' }
};

export const STRAPS = {
  bracelet: { kind: 'bracelet' },
  'leather-brown': { kind: 'leather', color: 0x5a3521, stitch: 0xd7bd9b },
  'leather-black': { kind: 'leather', color: 0x1d1b1b, stitch: 0x8d857c },
  'leather-burgundy': { kind: 'leather', color: 0x571a2a, stitch: 0xd2a9a3 },
  'leather-green': { kind: 'leather', color: 0x203c30, stitch: 0xc3bea0 },
  'leather-navy': { kind: 'leather', color: 0x1c2a45, stitch: 0xaeb8c9 },
  'leather-tan': { kind: 'leather', color: 0x8e5f36, stitch: 0xf0dcc0 },
  'rubber-black': { kind: 'rubber', color: 0x17181a },
  'rubber-navy': { kind: 'rubber', color: 0x1b2942 }
};

export const DEFAULT_SPEC = { style: 'classic', size: 40, finish: 'steel', dial: 'ivory', strap: 'bracelet', date: true };

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;

/* ---------- lighting environment ---------- */

/** A soft photographic studio rendered once into a prefiltered environment map. */
export function createEnvironment(renderer, { dark = false } = {}) {
  const scene = new THREE.Scene();
  const sky = new THREE.SphereGeometry(20, 48, 32);
  const colors = [];
  const top = new THREE.Color(dark ? 0x8a817a : 0xf4f1ec);
  const mid = new THREE.Color(dark ? 0x24201f : 0x9b948d);
  const low = new THREE.Color(dark ? 0x0b0a0a : 0x55504b);
  const c = new THREE.Color();
  const position = sky.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const h = position.getY(i) / 20;
    if (h > 0) c.copy(mid).lerp(top, Math.pow(h, 0.7));
    else c.copy(mid).lerp(low, Math.pow(-h, 0.5));
    colors.push(c.r, c.g, c.b);
  }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  const panel = (w, h, x, y, z, power, tint = 0xffffff) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel(7, 12, -11, 5, 6, dark ? 4.2 : 2.6, 0xfff4e8);
  panel(3, 14, 12, 1, 4, dark ? 3.4 : 2.0);
  panel(14, 4, 0, 13, 4, dark ? 2.6 : 2.2);
  panel(10, 2, 2, -12, 7, dark ? 0.9 : 1.1, 0xffe8d0);
  panel(2, 16, -6, 0, 13, dark ? 0.7 : 0.55);
  // Dark cards give polished metal its contrast.
  panel(3, 16, 7, 0, 11, 0.04, 0x222222);
  panel(12, 3, -3, -7, 10, 0.06, 0x222222);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(scene, 0.015).texture;
  pmrem.dispose();
  scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return texture;
}

export function createRenderer({ canvas, alpha = true, preserve = false, maxPixelRatio = 2 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, preserveDrawingBuffer: preserve, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  return renderer;
}

/* ---------- shared helpers ---------- */

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

function canvasTexture(canvas, srgb = true) {
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Deterministic noise so that renders are reproducible. */
function rng(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function grainNormalMap(seed, cells, strength) {
  const size = 256, canvas = makeCanvas(size), ctx = canvas.getContext('2d'), random = rng(seed);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < cells; i++) {
    const x = random() * size, y = random() * size, r = 1.5 + random() * 4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = random() > 0.5 ? 200 : 60;
    g.addColorStop(0, `rgba(${v},${v},${v},.65)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const height = ctx.getImageData(0, 0, size, size).data;
  const out = ctx.createImageData(size, size);
  const at = (x, y) => height[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = new V3((at(x - 1, y) - at(x + 1, y)) * strength, (at(x, y - 1) - at(x, y + 1)) * strength, 1).normalize();
      const i = (y * size + x) * 4;
      out.data[i] = (n.x * 0.5 + 0.5) * 255;
      out.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      out.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  const texture = canvasTexture(canvas, false);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function roundedRect(w, h, r) {
  const shape = new THREE.Shape(), x = -w / 2, y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

/** Bevelled block centred on the origin: width x, length y, thickness z. */
function block(w, l, t, bevel = 0.02) {
  const geometry = new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, l - bevel * 2, Math.min(w, l) * 0.18), {
    depth: Math.max(t - bevel * 2, 0.002), bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6
  });
  geometry.center();
  return geometry;
}

function lathe(points, segments = 160) {
  const geometry = new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), segments);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/* ---------- dial artwork ---------- */

function drawDial(spec, size) {
  const palette = DIALS[spec.dial] || DIALS.ivory;
  const canvas = makeCanvas(size), ctx = canvas.getContext('2d');
  const half = size / 2;
  ctx.translate(half, half);

  const radial = ctx.createRadialGradient(0, 0, 0, 0, 0, half);
  radial.addColorStop(0, palette.base);
  radial.addColorStop(0.62, palette.base);
  radial.addColorStop(1, palette.edge);
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(0, 0, half, 0, TAU);
  ctx.fill();

  // Sunray brushing.
  const random = rng(17);
  for (let i = 0; i < 900; i++) {
    const a = random() * TAU;
    ctx.strokeStyle = random() > 0.5 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.05)';
    ctx.lineWidth = 0.6 + random() * size * 0.0016;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * half, Math.sin(a) * half);
    ctx.stroke();
  }

  const ink = palette.ink;
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const R = half;

  const ticks = (inner, outer, width, count, skipFives) => {
    ctx.lineWidth = width;
    for (let i = 0; i < count; i++) {
      if (skipFives && i % 5 === 0) continue;
      const a = i / count * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.sin(a) * inner, -Math.cos(a) * inner);
      ctx.lineTo(Math.sin(a) * outer, -Math.cos(a) * outer);
      ctx.stroke();
    }
  };
  const ring = (r, width) => { ctx.lineWidth = width; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); };

  if (spec.style === 'classic') {
    ring(R * 0.955, size * 0.0022);
    ring(R * 0.895, size * 0.0022);
    ticks(R * 0.895, R * 0.955, size * 0.0022, 60);
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.font = `600 ${size * 0.092}px "Madar Serif", Georgia, serif`;
    numerals.forEach((n, i) => {
      if (spec.date && i === 3) return;
      ctx.save();
      ctx.rotate(i / 12 * TAU);
      ctx.translate(0, -R * 0.745);
      ctx.scale(0.78, 1.18);
      ctx.fillText(n, 0, 0);
      ctx.restore();
    });
    ring(R * 0.57, size * 0.0016);
  } else if (spec.style === 'sport') {
    ticks(R * 0.9, R * 0.96, size * 0.004, 60, true);
    ticks(R * 0.93, R * 0.96, size * 0.0016, 300);
    ctx.font = `${size * 0.03}px "Madar Sans", sans-serif`;
    for (let i = 1; i <= 12; i++) {
      const a = i / 12 * TAU;
      ctx.fillText(String(i * 5).padStart(2, '0'), Math.sin(a) * R * 0.84, -Math.cos(a) * R * 0.84);
    }
  } else if (spec.style === 'automatic') {
    ring(R * 0.93, size * 0.0018);
    ticks(R * 0.93, R * 0.965, size * 0.0022, 60);
  } else {
    ticks(R * 0.94, R * 0.962, size * 0.0018, 60, true);
    ring(R * 0.62, size * 0.001);
  }

  const brandY = spec.style === 'classic' ? -R * 0.3 : -R * 0.34;
  ctx.font = `${size * 0.052}px "Madar Sans", "Tenor Sans", sans-serif`;
  ctx.fillText('MADAR', 0, brandY);
  ctx.font = `italic ${size * 0.027}px "Madar Serif", Georgia, serif`;
  ctx.fillText('Maison du Temps', 0, brandY + size * 0.042);

  const movement = spec.style === 'automatic' || spec.style === 'classic' ? 'AUTOMATIC' : 'QUARTZ';
  if (spec.style === 'automatic') {
    ctx.font = `${size * 0.022}px "Madar Sans", sans-serif`;
    ctx.fillText(movement, 0, brandY + size * 0.082);
    // Open-heart aperture at six o'clock.
    ctx.save();
    ctx.translate(0, R * 0.42);
    ctx.fillStyle = '#17120f';
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.235, 0, TAU);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.font = `${size * 0.023}px "Madar Sans", sans-serif`;
    ctx.fillText(movement, 0, R * (spec.style === 'classic' ? 0.34 : 0.36));
  }
  return canvas;
}

function drawBezelInsert(finish, size) {
  const canvas = makeCanvas(size), ctx = canvas.getContext('2d'), half = size / 2;
  ctx.translate(half, half);
  ctx.fillStyle = finish === 'gold' || finish === 'rose' ? '#221b17' : '#15171b';
  ctx.beginPath();
  ctx.arc(0, 0, half, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = ctx.fillStyle = '#e9e6de';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${size * 0.05}px "Madar Sans", sans-serif`;
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU;
    ctx.save();
    ctx.rotate(a);
    if (i % 10 === 0 && i) ctx.fillText(String(i), 0, -half * 0.915);
    else if (i === 0) {
      ctx.beginPath();
      ctx.moveTo(-size * 0.022, -half * 0.965);
      ctx.lineTo(size * 0.022, -half * 0.965);
      ctx.lineTo(0, -half * 0.87);
      ctx.fill();
    } else {
      ctx.lineWidth = size * (i % 5 === 0 ? 0.008 : 0.0035);
      ctx.beginPath();
      ctx.moveTo(0, -half * (i % 5 === 0 ? 0.87 : 0.9));
      ctx.lineTo(0, -half * 0.955);
      ctx.stroke();
    }
    ctx.restore();
  }
  return canvas;
}

function drawDate(size) {
  const canvas = makeCanvas(size), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f5f2ea';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#17120f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${size * 0.62}px "Madar Serif", Georgia, serif`;
  ctx.fillText('19', size / 2, size * 0.54);
  return canvas;
}

function drawCaseback(size) {
  const canvas = makeCanvas(size), ctx = canvas.getContext('2d'), half = size / 2;
  ctx.fillStyle = '#c9c9c9';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(half, half);
  ctx.fillStyle = '#4a4a4a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = 'MADAR  ·  MAISON DU TEMPS  ·  ILLUSTRATIVE TIMEPIECE  ·  ';
  ctx.font = `${size * 0.04}px "Madar Sans", sans-serif`;
  [...text].forEach((char, i, all) => {
    ctx.save();
    ctx.rotate(i / all.length * TAU);
    ctx.fillText(char, 0, -half * 0.78);
    ctx.restore();
  });
  ctx.font = `${size * 0.09}px "Madar Sans", sans-serif`;
  ctx.fillText('مدار', 0, 0);
  return canvas;
}

/* ---------- hands ---------- */

function handShape(points) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  return shape;
}

function handGeometry(shape) {
  return new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
}

/* ---------- straps ---------- */

function wristCurve(scale) {
  const points = [[0.93, -0.05], [1.38, -0.14], [1.9, -0.52], [2.1, -1.24], [1.62, -2.08], [0, -2.5],
    [-1.62, -2.08], [-2.1, -1.24], [-1.9, -0.52], [-1.38, -0.14], [-0.93, -0.05]];
  return new THREE.CatmullRomCurve3(points.map(([y, z]) => new V3(0, y * scale, z * scale)), false, 'centripetal');
}

const LOOP_CENTRE = new V3(0, 0, -1.2);
const SIDE = new V3(1, 0, 0);

function frameAt(curve, t) {
  const point = curve.getPointAt(t), tangent = curve.getTangentAt(t).normalize();
  const normal = new V3().crossVectors(SIDE, tangent).normalize();
  if (normal.dot(point.clone().sub(LOOP_CENTRE)) < 0) normal.negate();
  return { point, tangent, normal };
}

/** Distance from the nearest lug, 0 at the lugs and 1 at the clasp. */
const reach = t => 1 - Math.abs(t - 0.5) * 2;

function sweptStrap(curve, width, thickness) {
  const segments = 260, around = 36, positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, { point, normal } = frameAt(curve, t);
    const taper = Math.min(1, reach(t) * 2.4);
    const w = width * (1 - 0.2 * taper), h = thickness * (1.35 - 0.45 * taper);
    for (let j = 0; j <= around; j++) {
      const a = j / around * TAU, c = Math.cos(a), s = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.42) * w / 2;
      const n = Math.sign(s) * Math.pow(Math.abs(s), 0.6) * h / 2;
      const p = point.clone().addScaledVector(SIDE, x).addScaledVector(normal, n);
      positions.push(p.x, p.y, p.z);
      uvs.push(j / around * 3, t * 16);
    }
  }
  const row = around + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * row + j, b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

function placeAlong(curve, t, x, lift, scaleX) {
  const { point, tangent, normal } = frameAt(curve, t);
  const side = new V3().crossVectors(tangent, normal).normalize();
  const matrix = new THREE.Matrix4().makeBasis(side, tangent, normal);
  matrix.scale(new V3(scaleX, 1, 1));
  matrix.setPosition(point.addScaledVector(SIDE, x).addScaledVector(normal, lift));
  return matrix;
}

function buildStrap(group, spec, materials, scale) {
  const strap = STRAPS[spec.strap] || STRAPS.bracelet;
  const curve = wristCurve(scale);
  const length = curve.getLength();
  const width = (spec.style === 'dress' ? 0.84 : spec.style === 'sport' ? 0.94 : 0.9) * scale;

  if (strap.kind === 'bracelet') {
    const pitch = 0.168 * scale, count = Math.floor(length / pitch);
    const parts = [
      { geometry: block(width * 0.345, pitch * 0.985, 0.12 * scale, 0.022 * scale), material: materials.polished, x: 0 },
      { geometry: block(width * 0.318, pitch * 0.93, 0.104 * scale, 0.016 * scale), material: materials.brushed, x: -width * 0.338 },
      { geometry: block(width * 0.318, pitch * 0.93, 0.104 * scale, 0.016 * scale), material: materials.brushed, x: width * 0.338 }
    ];
    parts.forEach(part => {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, count);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const taper = 1 - 0.2 * Math.min(1, reach(t) * 2.4);
        mesh.setMatrixAt(i, placeAlong(curve, t, part.x * taper, 0, taper));
      }
      group.add(mesh);
    });
    const clasp = add(group, block(width * 0.86, 0.62 * scale, 0.13 * scale, 0.025 * scale), materials.brushed);
    clasp.applyMatrix4(placeAlong(curve, 0.5, 0, 0.03 * scale, 1));
    return;
  }

  const rubber = strap.kind === 'rubber';
  const grain = grainNormalMap(rubber ? 5 : 11, rubber ? 240 : 2600, rubber ? 0.6 : 2.2);
  grain.repeat.set(1, 1);
  const material = new THREE.MeshPhysicalMaterial({
    color: strap.color, roughness: rubber ? 0.68 : 0.5, metalness: 0, normalMap: grain,
    normalScale: new THREE.Vector2(rubber ? 0.35 : 0.8, rubber ? 0.35 : 0.8),
    clearcoat: rubber ? 0 : 0.22, clearcoatRoughness: 0.55, envMapIntensity: 0.7, side: THREE.DoubleSide
  });
  add(group, sweptStrap(curve, width, 0.11 * scale), material);

  if (rubber) {
    const rib = block(width * 0.62, 0.035 * scale, 0.03 * scale, 0.008 * scale);
    for (let i = 4; i < 46; i += 2) {
      const t = i / 100;
      [t, 1 - t].forEach(at => {
        const mesh = add(group, rib, material);
        mesh.applyMatrix4(placeAlong(curve, at, 0, 0.066 * scale, 1));
      });
    }
  } else {
    const stitch = block(0.016 * scale, 0.07 * scale, 0.014 * scale, 0.004 * scale);
    const thread = new THREE.MeshStandardMaterial({ color: strap.stitch, roughness: 0.75 });
    const count = Math.floor(length / (0.105 * scale));
    const mesh = new THREE.InstancedMesh(stitch, thread, count * 2);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const taper = Math.min(1, reach(t) * 2.4);
      const offset = width * (1 - 0.2 * taper) * 0.39;
      const lift = 0.11 * scale * (1.35 - 0.45 * taper) / 2 - 0.001;
      mesh.setMatrixAt(i * 2, placeAlong(curve, t, -offset, lift, 1));
      mesh.setMatrixAt(i * 2 + 1, placeAlong(curve, t, offset, lift, 1));
    }
    group.add(mesh);
    [0.3, 0.335].forEach(t => {
      const keeper = add(group, block(width * 0.9, 0.085 * scale, 0.19 * scale, 0.02 * scale), material);
      keeper.applyMatrix4(placeAlong(curve, t, 0, 0, 1));
    });
  }
  const buckle = new THREE.Group();
  const bar = block(0.08 * scale, 0.4 * scale, 0.07 * scale, 0.018 * scale);
  add(buckle, bar, materials.polished, -width * 0.42, 0, 0);
  add(buckle, bar, materials.polished, width * 0.42, 0, 0);
  const cross = block(width * 0.92, 0.075 * scale, 0.07 * scale, 0.018 * scale);
  add(buckle, cross, materials.polished, 0, 0.19 * scale, 0);
  add(buckle, cross, materials.polished, 0, -0.19 * scale, 0);
  add(buckle, block(0.05 * scale, 0.4 * scale, 0.05 * scale, 0.012 * scale), materials.polished, 0, 0, 0.03 * scale);
  buckle.applyMatrix4(placeAlong(curve, 0.5, 0, 0.09 * scale, 1));
  group.add(buckle);
}

/* ---------- movement ---------- */

function gearGeometry(radius, teeth, depth, spokes = 5) {
  const shape = new THREE.Shape(), step = TAU / teeth, root = radius * 0.9;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const at = (r, f) => [Math.cos(a + step * f) * r, Math.sin(a + step * f) * r];
    if (i === 0) shape.moveTo(...at(root, 0));
    else shape.lineTo(...at(root, 0));
    shape.lineTo(...at(radius, 0.18));
    shape.lineTo(...at(radius, 0.45));
    shape.lineTo(...at(root, 0.63));
  }
  shape.closePath();
  if (spokes) {
    const outer = radius * 0.72, inner = radius * 0.24, gap = 0.16;
    for (let i = 0; i < spokes; i++) {
      const a0 = i * TAU / spokes + gap, a1 = (i + 1) * TAU / spokes - gap;
      const hole = new THREE.Path();
      hole.absarc(0, 0, outer, a0, a1, false);
      hole.absarc(0, 0, inner, a1 - 0.12, a0 + 0.12, true);
      hole.closePath();
      shape.holes.push(hole);
    }
  }
  return new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: 0.006, bevelSize: 0.004, bevelSegments: 1, curveSegments: 10 });
}

function balanceWheel(materials, radius) {
  const wheel = new THREE.Group();
  add(wheel, new THREE.TorusGeometry(radius, radius * 0.075, 12, 72), materials.brass);
  add(wheel, block(radius * 1.95, radius * 0.1, radius * 0.07, 0.006), materials.brass);
  add(wheel, new THREE.CylinderGeometry(radius * 0.1, radius * 0.1, radius * 0.3, 24).rotateX(Math.PI / 2), materials.polished);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    add(wheel, new THREE.SphereGeometry(radius * 0.055, 10, 8), materials.polished, Math.cos(a) * radius * 1.08, Math.sin(a) * radius * 1.08, 0);
  }
  const spiral = [];
  for (let i = 0; i <= 420; i++) {
    const a = i / 420 * TAU * 6, r = radius * (0.14 + 0.54 * i / 420);
    spiral.push(new V3(Math.cos(a) * r, Math.sin(a) * r, radius * 0.1));
  }
  add(wheel, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 500, radius * 0.011, 5), materials.blued);
  return wheel;
}

function movementMaterials() {
  return {
    brass: new THREE.MeshPhysicalMaterial({ color: 0xc8a35c, metalness: 1, roughness: 0.3 }),
    plate: new THREE.MeshPhysicalMaterial({ color: 0x9a9c9e, metalness: 1, roughness: 0.42 }),
    bridge: new THREE.MeshPhysicalMaterial({ color: 0xc4c6c8, metalness: 1, roughness: 0.24 }),
    polished: new THREE.MeshPhysicalMaterial({ color: 0xe2e2e2, metalness: 1, roughness: 0.1 }),
    blued: new THREE.MeshPhysicalMaterial({ color: 0x26376b, metalness: 1, roughness: 0.22 }),
    ruby: new THREE.MeshPhysicalMaterial({ color: 0x8e1433, metalness: 0.1, roughness: 0.08, clearcoat: 1 })
  };
}

/** An illustrative gear train. Returns the group and a tick(seconds) animator. */
export function createMovement() {
  const group = new THREE.Group(), m = movementMaterials(), rotors = [];
  add(group, new THREE.CylinderGeometry(0.9, 0.9, 0.08, 96).rotateX(Math.PI / 2), m.plate, 0, 0, -0.08);
  const gear = (r, teeth, x, y, z, speed, material = m.brass, spokes = 5) => {
    const mesh = add(group, gearGeometry(r, teeth, 0.035, spokes), material, x, y, z);
    rotors.push({ mesh, speed, swing: 0 });
    add(group, new THREE.CylinderGeometry(0.05, 0.05, 0.09, 24).rotateX(Math.PI / 2), m.polished, x, y, z + 0.03);
    add(group, new THREE.SphereGeometry(0.028, 16, 12), m.ruby, x, y, z + 0.085);
  };
  gear(0.42, 56, -0.3, 0.3, 0, 0.22);
  gear(0.3, 40, 0.34, 0.38, 0.04, -0.31);
  gear(0.2, 28, 0.55, -0.02, 0, 0.46);
  gear(0.34, 46, -0.46, -0.3, 0.05, -0.27, m.bridge, 4);
  gear(0.13, 18, 0.03, 0.04, 0.07, 0.7, m.polished, 0);
  gear(0.11, 16, -0.05, -0.62, 0.02, -0.85, m.polished, 0);

  const wheel = balanceWheel(m, 0.27);
  wheel.position.set(0.3, -0.42, 0.11);
  group.add(wheel);
  rotors.push({ mesh: wheel, speed: 0, swing: 1.9 });

  const bridge = (points, z) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new V3(x, y, z)));
    add(group, new THREE.TubeGeometry(curve, 48, 0.035, 10), m.bridge);
    [0, 1].forEach(t => {
      const p = curve.getPointAt(t);
      add(group, new THREE.CylinderGeometry(0.065, 0.065, 0.06, 32).rotateX(Math.PI / 2), m.bridge, p.x, p.y, p.z);
      add(group, new THREE.CylinderGeometry(0.035, 0.035, 0.075, 24).rotateX(Math.PI / 2), m.blued, p.x, p.y, p.z + 0.01);
    });
  };
  bridge([[-0.76, 0.28], [-0.4, 0.55], [0.08, 0.42], [0.62, 0.52]], 0.13);
  bridge([[0.72, -0.34], [0.42, -0.42], [0.3, -0.42], [0.02, -0.66]], 0.17);
  bridge([[-0.78, -0.2], [-0.4, -0.05], [0.04, 0.04], [0.5, 0.14]], 0.15);

  return {
    group,
    tick(seconds) {
      rotors.forEach(r => { r.mesh.rotation.z = r.swing ? Math.sin(seconds * 7) * r.swing : seconds * r.speed; });
    }
  };
}

/* ---------- complete watch ---------- */

export function createWatch(options = {}, { textureSize = 1024 } = {}) {
  const spec = { ...DEFAULT_SPEC, ...options };
  const finish = FINISHES[spec.finish] || FINISHES.steel;
  const materials = {
    polished: new THREE.MeshPhysicalMaterial({ color: finish.color, metalness: 1, roughness: finish.rough, clearcoat: 0.25, clearcoatRoughness: 0.2 }),
    brushed: new THREE.MeshPhysicalMaterial({ color: finish.color, metalness: 1, roughness: finish.brush })
  };
  const scale = spec.size / 40;
  const group = new THREE.Group();
  group.name = 'madar-watch';
  const parts = {};
  const part = name => { const g = new THREE.Group(); g.name = name; group.add(g); parts[name] = g; return g; };

  const head = part('case');
  add(head, lathe([[0.001, -0.3], [0.78, -0.3], [0.93, -0.265], [1.02, -0.19], [1.075, -0.07], [1.08, 0.05], [1.045, 0.13], [0.99, 0.17], [0.93, 0.17], [0.915, 0.1], [0.9, 0.085]]), materials.polished);
  add(head, lathe([[1.079, -0.075], [1.091, -0.06], [1.091, 0.035], [1.079, 0.052]]), materials.brushed);

  // Lugs.
  const lugShape = new THREE.Shape();
  lugShape.moveTo(0.74, 0.045);
  lugShape.bezierCurveTo(1.04, 0.075, 1.27, 0.0, 1.42, -0.15);
  lugShape.quadraticCurveTo(1.44, -0.22, 1.36, -0.235);
  lugShape.bezierCurveTo(1.2, -0.17, 1.0, -0.2, 0.74, -0.22);
  lugShape.closePath();
  const lug = new THREE.ExtrudeGeometry(lugShape, { depth: 0.13, bevelThickness: 0.028, bevelSize: 0.022, bevelSegments: 4, curveSegments: 24 });
  lug.translate(0, 0, -0.065);
  lug.applyMatrix4(new THREE.Matrix4().makeBasis(new V3(0, 1, 0), new V3(0, 0, 1), new V3(1, 0, 0)));
  const strapWidth = spec.style === 'dress' ? 0.84 : spec.style === 'sport' ? 0.94 : 0.9;
  const lugX = strapWidth / 2 + 0.095;
  [1, -1].forEach(sign => {
    add(head, lug, materials.polished, sign * lugX, 0, 0);
    const lower = add(head, lug, materials.polished, sign * lugX, 0, 0);
    lower.rotation.z = Math.PI;
    lower.position.x = sign * lugX;
  });

  // Crown.
  const crown = new THREE.Group();
  const crownRadius = spec.style === 'dress' ? 0.11 : spec.style === 'sport' ? 0.165 : 0.14;
  const stem = new THREE.CylinderGeometry(crownRadius * 0.6, crownRadius * 0.6, 0.1, 32).rotateZ(Math.PI / 2);
  add(crown, stem, materials.brushed, 1.11, 0, -0.04);
  add(crown, new THREE.CylinderGeometry(crownRadius, crownRadius, 0.14, 48).rotateZ(Math.PI / 2), materials.polished, 1.21, 0, -0.04);
  const tooth = block(0.13, 0.024, 0.02, 0.005);
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * TAU;
    const mesh = add(crown, tooth, materials.polished, 1.21, Math.cos(a) * crownRadius, -0.04 + Math.sin(a) * crownRadius);
    mesh.rotation.x = a;
  }
  const cap = add(crown, new THREE.SphereGeometry(crownRadius * 0.62, 32, 16), spec.style === 'dress'
    ? new THREE.MeshPhysicalMaterial({ color: 0x5e1730, roughness: 0.06, clearcoat: 1 }) : materials.brushed, 1.285, 0, -0.04);
  cap.scale.x = 0.45;
  if (spec.style === 'sport') {
    [1, -1].forEach(sign => {
      const guard = add(crown, block(0.2, 0.14, 0.2, 0.04), materials.polished, 1.08, sign * (crownRadius + 0.085), -0.04);
      guard.rotation.z = -sign * 0.22;
    });
  }
  head.add(crown);
  parts.crown = crown;

  // Bezel.
  const bezel = part('bezel');
  if (spec.style === 'sport') {
    const ring = lathe([[1.1, 0.14], [1.135, 0.17], [1.13, 0.235], [1.095, 0.26], [1.085, 0.26], [0.895, 0.262], [0.875, 0.24], [0.875, 0.17]], 240);
    const position = ring.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), r = Math.hypot(x, y);
      if (r < 1.1) continue;
      const k = 1 + Math.cos(Math.atan2(y, x) * 60) * 0.006;
      position.setXY(i, x * k, y * k);
    }
    ring.computeVertexNormals();
    add(bezel, ring, materials.polished);
    const insert = new THREE.RingGeometry(0.9, 1.085, 160);
    const uv = insert.attributes.uv, p = insert.attributes.position;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.17 + 0.5, p.getY(i) / 2.17 + 0.5);
    add(bezel, insert, new THREE.MeshPhysicalMaterial({
      map: canvasTexture(drawBezelInsert(spec.finish, textureSize)), roughness: 0.14, metalness: 0.2, clearcoat: 1
    }), 0, 0, 0.2655);
  } else if (spec.style === 'automatic') {
    const ring = lathe([[1.05, 0.155], [1.045, 0.2], [1.0, 0.245], [0.945, 0.255], [0.915, 0.23], [0.9, 0.17]], 480);
    const position = ring.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), r = Math.hypot(x, y), z = position.getZ(i);
      if (r < 0.93 || r > 1.042) continue;
      position.setZ(i, z + Math.abs(Math.sin(Math.atan2(y, x) * 45)) * 0.022 - 0.008);
    }
    ring.computeVertexNormals();
    add(bezel, ring, materials.polished);
  } else if (spec.style === 'dress') {
    add(bezel, lathe([[1.035, 0.155], [1.02, 0.195], [0.985, 0.222], [0.95, 0.215], [0.935, 0.17]]), materials.polished);
  } else {
    add(bezel, lathe([[1.055, 0.155], [1.045, 0.195], [1.0, 0.243], [0.955, 0.25], [0.915, 0.222], [0.9, 0.17]]), materials.polished);
  }

  // Dial.
  const dialRadius = spec.style === 'dress' ? 0.945 : spec.style === 'sport' ? 0.885 : 0.91;
  const dial = part('dial');
  add(dial, new THREE.CircleGeometry(dialRadius, 160), new THREE.MeshPhysicalMaterial({
    map: canvasTexture(drawDial(spec, textureSize * 2)), metalness: 0.22, roughness: 0.46, envMapIntensity: 0.75,
    clearcoat: 0.18, clearcoatRoughness: 0.3
  }), 0, 0, 0.1);

  const marker = (angle, radius, w, l, t = 0.03) => {
    const mesh = add(dial, block(w, l, t, Math.min(0.01, w / 4)), materials.polished, Math.sin(angle) * radius, Math.cos(angle) * radius, 0.116);
    mesh.rotation.z = -angle;
  };
  if (spec.style === 'automatic') {
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, r = dialRadius * 0.76;
      if (i === 6 || (spec.date && i === 3)) continue;
      if (i === 0) [-0.032, 0.032].forEach(dx => { const m = add(dial, block(0.04, 0.19, 0.035, 0.01), materials.polished, dx, r, 0.116); m.rotation.z = 0; });
      else marker(a, r, 0.038, 0.17, 0.032);
    }
  } else if (spec.style === 'dress') {
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, r = dialRadius * 0.79;
      if (i % 3 === 0) marker(a, r, 0.018, 0.2, 0.024);
      else add(dial, new THREE.SphereGeometry(0.016, 16, 12), materials.polished, Math.sin(a) * r, Math.cos(a) * r, 0.108);
    }
  } else if (spec.style === 'sport') {
    const lume = new THREE.MeshStandardMaterial({ color: 0xe9eadb, roughness: 0.55, emissive: 0x1d2118 });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, r = dialRadius * 0.66;
      if (spec.date && i === 3) continue;
      const big = i % 3 === 0;
      marker(a, r, big ? 0.1 : 0.085, big ? 0.17 : 0.085, 0.028);
      const fill = add(dial, block(big ? 0.064 : 0.052, big ? 0.132 : 0.052, 0.012, 0.004), lume, Math.sin(a) * r, Math.cos(a) * r, 0.132);
      fill.rotation.z = -a;
    }
  }
  if (spec.date && spec.style !== 'dress') {
    const x = dialRadius * 0.7;
    add(dial, block(0.21, 0.165, 0.022, 0.008), materials.polished, x, 0, 0.104);
    add(dial, new THREE.PlaneGeometry(0.168, 0.125), new THREE.MeshStandardMaterial({ map: canvasTexture(drawDate(256)), roughness: 0.6 }), x, 0, 0.119);
  }
  let balance = null;
  if (spec.style === 'automatic') {
    const m = movementMaterials();
    const centreY = -dialRadius * 0.42;
    add(dial, new THREE.TorusGeometry(dialRadius * 0.237, 0.017, 16, 96), materials.polished, 0, centreY, 0.11);
    const cog = add(dial, gearGeometry(dialRadius * 0.15, 26, 0.008), m.brass, -0.06, centreY + 0.05, 0.102);
    balance = balanceWheel(m, dialRadius * 0.135);
    balance.position.set(0.04, centreY - 0.02, 0.118);
    balance.userData.cog = cog;
    dial.add(balance);
  }

  // Hands, posed at about ten past ten.
  const hands = part('hands');
  const dark = DIALS[spec.dial]?.ink.startsWith('#2') || DIALS[spec.dial]?.ink.startsWith('#3');
  const handMaterial = spec.style === 'classic' && dark
    ? new THREE.MeshPhysicalMaterial({ color: 0x23325f, metalness: 1, roughness: 0.2 })
    : materials.polished;
  const hand = (shape, z, angle, material = handMaterial) => {
    const pivot = new THREE.Group();
    add(pivot, handGeometry(shape), material, 0, 0, 0);
    pivot.position.z = z;
    pivot.rotation.z = -angle;
    hands.add(pivot);
    return pivot;
  };
  const L = dialRadius;
  const hourShape = spec.style === 'sport'
    ? handShape([[-0.045, -0.1], [-0.052, L * 0.42], [0, L * 0.52], [0.052, L * 0.42], [0.045, -0.1]])
    : spec.style === 'dress'
      ? handShape([[-0.012, -0.08], [-0.02, L * 0.3], [-0.038, L * 0.4], [0, L * 0.52], [0.038, L * 0.4], [0.02, L * 0.3], [0.012, -0.08]])
      : handShape([[0, -0.12], [-0.048, 0.02], [0, L * 0.52], [0.048, 0.02]]);
  const minuteShape = spec.style === 'sport'
    ? handShape([[-0.032, -0.12], [-0.038, L * 0.7], [0, L * 0.8], [0.038, L * 0.7], [0.032, -0.12]])
    : spec.style === 'dress'
      ? handShape([[-0.01, -0.1], [-0.015, L * 0.55], [-0.027, L * 0.66], [0, L * 0.82], [0.027, L * 0.66], [0.015, L * 0.55], [0.01, -0.1]])
      : handShape([[0, -0.14], [-0.034, 0.02], [0, L * 0.82], [0.034, 0.02]]);
  const hour = hand(hourShape, 0.142, -55 / 180 * Math.PI);
  const minute = hand(minuteShape, 0.165, 54 / 180 * Math.PI);
  let second = null;
  if (spec.style !== 'dress') {
    const accent = new THREE.MeshPhysicalMaterial({ color: spec.dial === 'burgundy' ? 0xe0c48a : 0x9d1f3c, metalness: 0.5, roughness: 0.3 });
    second = hand(handShape([[-0.007, -0.2], [-0.004, L * 0.86], [0.004, L * 0.86], [0.007, -0.2]]), 0.19, 212 / 180 * Math.PI, accent);
    add(second, new THREE.CylinderGeometry(0.03, 0.03, 0.012, 32).rotateX(Math.PI / 2), accent, 0, -0.17, 0.006);
  }
  add(hands, new THREE.CylinderGeometry(0.048, 0.052, 0.05, 48).rotateX(Math.PI / 2), materials.polished, 0, 0, 0.2);

  // Sapphire-look crystal (visual only).
  const crystal = part('crystal');
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.075,
    clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, envMapIntensity: 1.5
  });
  const domeRadius = 4.2, rim = dialRadius + 0.012;
  const dome = new THREE.SphereGeometry(domeRadius, 96, 24, 0, TAU, 0, Math.asin(rim / domeRadius));
  dome.rotateX(Math.PI / 2);
  dome.translate(0, 0, 0.228 - domeRadius * Math.cos(Math.asin(rim / domeRadius)));
  add(crystal, dome, glass);

  const back = part('back');
  add(back, new THREE.CircleGeometry(0.78, 96), new THREE.MeshPhysicalMaterial({
    map: canvasTexture(drawCaseback(textureSize)), color: finish.color, metalness: 1, roughness: 0.33
  }), 0, 0, -0.302).rotation.y = Math.PI;

  const strapGroup = part('strap');
  buildStrap(strapGroup, spec, materials, 1);

  group.scale.setScalar(scale);

  return {
    group, parts, spec, hands: { hour, minute, second }, balance,
    /** Advance the hands and the open-heart balance. */
    tick(seconds) {
      if (second) second.rotation.z = -(212 / 180 * Math.PI) - seconds * TAU / 60;
      minute.rotation.z = -(54 / 180 * Math.PI) - seconds * TAU / 3600;
      if (balance) {
        balance.rotation.z = Math.sin(seconds * 7) * 1.8;
        balance.userData.cog.rotation.z = seconds * 0.6;
      }
    },
    dispose() { disposeObject(group); }
  };
}

export function disposeObject(object) {
  const materials = new Set(), textures = new Set();
  object.traverse(node => {
    node.geometry?.dispose();
    if (node.isInstancedMesh) node.dispose();
    [].concat(node.material || []).forEach(material => materials.add(material));
  });
  materials.forEach(material => {
    Object.values(material).forEach(value => { if (value?.isTexture) textures.add(value); });
    material.dispose();
  });
  textures.forEach(texture => texture.dispose());
}

/** Resolve the brand fonts before any canvas text is drawn. */
export async function loadFonts() {
  if (!document.fonts) return;
  await Promise.all([
    document.fonts.load('48px "Madar Sans"'),
    document.fonts.load('600 48px "Madar Serif"'),
    document.fonts.load('italic 48px "Madar Serif"')
  ]).catch(() => {});
}
