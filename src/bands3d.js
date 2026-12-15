/* HomeLoopz v5: one sticky 3D stage. The products are actors that move between section poses
   (hero, kit flat-lay, In the box, 30-day track) as the page scrolls. One WebGLRenderer, one camera
   matched to the viewport (1 CSS px at z = 0 equals PX world units), real soft shadows on a
   transparent catcher plane, render on demand. Falls back to the SVG/CSS art if anything fails. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HL = window.HL;
const root = document.documentElement;
const PX = 0.01;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

function start() {
  const canvas = document.getElementById('gl');
  const mobileMQ = matchMedia('(max-width: 760px)');
  const reduced = () => HL.reduced();
  const isMobile = () => mobileMQ.matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no webgl');
  const dprCap = () => Math.min(window.devicePixelRatio || 1, isMobile() ? 1.5 : 2);
  renderer.setPixelRatio(dprCap());
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  pmrem.dispose();
  const LDIR = new THREE.Vector3(-0.3, 0.5, 1.6).normalize();
  const key = new THREE.DirectionalLight(0xffffff, 1.05);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(isMobile() ? 1024 : 2048);
  key.shadow.radius = isMobile() ? 4 : 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xfff4e0, 0.45); rim.position.set(4, 3, -4); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 1000);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: 0x3a2f1f, opacity: 0.16, depthWrite: false }));
  catcher.receiveShadow = true; catcher.renderOrder = 1;
  scene.add(catcher);

  /* ================= materials ================= */
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const BANDS = [
    { key: 'black', name: 'X-Heavy', level: 5, color: '#1d1d20', give: 0.26 },
    { key: 'red', name: 'Heavy', level: 4, color: '#e3352a', give: 0.4 },
    { key: 'yellow', name: 'Medium', level: 3, color: '#f6d01f', give: 0.58 },
    { key: 'blue', name: 'Light', level: 2, color: '#1f3fb4', give: 0.78 },
    { key: 'green', name: 'X-Light', level: 1, color: '#3bbf3a', give: 1.0 }
  ];
  const BAND_INDEX = { black: 0, red: 1, yellow: 2, blue: 3, green: 4 };
  const REST = { a: 2.3, r: 0.11, rMid: 0.025, w: 1, t: 0.016 };
  const PRINT_U = 0.095, TEXT_U = 0.055;
  function bandTexture(b, plain) {
    const W = 2048, H = 300, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = b.color; g.fillRect(0, 0, W, H);
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, 'rgba(255,255,255,0.05)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.05)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    if (!plain) {
      const cx = PRINT_U * W, dotR = H * 0.046, step = H * 0.125;
      g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = H * 0.012;
      for (let k = 0; k < 5; k++) {
        const y = H / 2 + (k - 2) * step;
        g.beginPath(); g.arc(cx, y, k < b.level ? dotR : dotR - g.lineWidth / 2, 0, Math.PI * 2);
        if (k < b.level) g.fill(); else g.stroke();
      }
      g.save(); g.translate(TEXT_U * W, H / 2); g.rotate(-Math.PI / 2);
      g.font = '500 ' + Math.round(H * 0.13) + 'px Archivo, Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.name, 0, 0); g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
  }
  function bandMaterial(b, plain) {
    const dark = b.key === 'black';
    return new THREE.MeshPhysicalMaterial({
      map: bandTexture(dark ? Object.assign({}, b, { color: '#0c0c0e' }) : b, plain), roughness: dark ? 0.5 : 0.52, metalness: 0,
      sheen: dark ? 0.12 : 0.5, sheenRoughness: 0.55, sheenColor: new THREE.Color(dark ? 0x3a3a40 : 0x595959),
      clearcoat: dark ? 0.04 : 0.08, clearcoatRoughness: 0.6, envMapIntensity: dark ? 0.45 : 1
    });
  }
  const bandMats = BANDS.map(b => bandMaterial(b));
  const plainRed = bandMaterial(BANDS[1], true);
  const black = new THREE.MeshPhysicalMaterial({ color: 0x1a1a1c, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const redRubber = new THREE.MeshPhysicalMaterial({ color: 0xe3352a, roughness: 0.62, sheen: 0.3, sheenColor: new THREE.Color(0x553333) });
  const steel = new THREE.MeshStandardMaterial({ color: 0xd8dade, metalness: 1, roughness: 0.28 });
  const orange = new THREE.MeshPhysicalMaterial({ color: 0xf0591f, roughness: 0.45, clearcoat: 0.3 });
  const fabric = new THREE.MeshPhysicalMaterial({ color: 0x0f0f11, roughness: 0.68, sheen: 0.8, sheenColor: new THREE.Color(0x4a4a52), sheenRoughness: 0.38, envMapIntensity: 0.7 });
  const cord = new THREE.MeshStandardMaterial({ color: 0x2e2e34, roughness: 0.55 });
  const handleMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 });
  const ropeMat = new THREE.MeshPhysicalMaterial({ color: 0x2a86d8, roughness: 0.5, metalness: 0 });

  /* ================= flat loop band geometry (from v3/v4) ================= */
  class LoopStrip {
    constructor(nRun, nFold) {
      this.nRun = nRun; this.nFold = nFold; this.N = 2 * nRun + 2 * nFold;
      const N = this.N, V = N * 8;
      this.cx = new Float32Array(N); this.cz = new Float32Array(N); this.u = new Float32Array(N); this.seg = new Float32Array(N);
      this.side = new Int8Array(N);
      this.pos = new Float32Array(V * 3); this.nor = new Float32Array(V * 3); this.uv = new Float32Array(V * 2);
      const idx = [];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, a = i * 8, b = j * 8;
        idx.push(a, b, a + 1, a + 1, b, b + 1, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2, a + 4, a + 5, b + 4, a + 5, b + 5, b + 4, a + 6, b + 6, a + 7, a + 7, b + 6, b + 7);
      }
      this.geo = new THREE.BufferGeometry();
      this.geo.setIndex(idx);
      this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
      this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
      this.geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
      this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
      this.key = '';
      this.update({});
      this.fixWinding();
    }
    update(p) {
      const a = p.a ?? REST.a, r = p.r ?? REST.r, w0 = p.w ?? REST.w, t0 = p.t ?? REST.t;
      const rMid = Math.min(r, p.rMid ?? REST.rMid), waist = p.waist ?? 0, z0 = r - rMid;
      const k8 = [a, r, rMid, w0, waist, p.pullF ? p.pullF.amp : 0, p.pullB ? p.pullB.amp : 0, p.pullF ? p.pullF.x : 0].map(n => n.toFixed(4)).join();
      if (k8 === this.key) return; this.key = k8;
      const lift = (x) => { const e = clamp01((Math.abs(x) / a - 0.6) / 0.4); return e * e * (3 - 2 * e); };
      const { nRun, nFold, N, cx, cz, side } = this;
      const bump = (x, pull) => { if (!pull || !pull.amp) return 0; const d = Math.abs(x - pull.x) / pull.span; if (d >= 1) return 0; const s = 1 - d; return pull.amp * s * s * (3 - 2 * s); };
      let k = 0;
      for (let i = 0; i < nRun; i++, k++) { const x = -a + 2 * a * (i / nRun); cx[k] = x; cz[k] = rMid + 2 * z0 * lift(x) + bump(x, p.pullF); side[k] = 1; }
      for (let i = 0; i < nFold; i++, k++) { const th = Math.PI / 2 - Math.PI * (i / nFold); cx[k] = a + r * Math.cos(th); cz[k] = z0 + r * Math.sin(th); side[k] = 0; }
      for (let i = 0; i < nRun; i++, k++) { const x = a - 2 * a * (i / nRun); cx[k] = x; cz[k] = -rMid - bump(x, p.pullB); side[k] = -1; }
      for (let i = 0; i < nFold; i++, k++) { const th = -Math.PI / 2 - Math.PI * (i / nFold); cx[k] = -a + r * Math.cos(th); cz[k] = z0 + r * Math.sin(th); side[k] = 0; }
      const seg = this.seg; let L = 0;
      for (let i = 0; i < N; i++) { const j = (i + 1) % N; seg[i] = Math.hypot(cx[j] - cx[i], cz[j] - cz[i]); L += seg[i]; }
      if (!this.uDone) { let s = 0; for (let i = 0; i < N; i++) { this.u[i] = s / L; s += seg[i]; } this.uDone = true; }
      const runSeg = (2 * a) / nRun, foldSeg = (Math.PI * r) / nFold;
      const baseSeg = (i) => side[i] === 0 ? foldSeg : runSeg;
      const pos = this.pos, nor = this.nor, uv = this.uv, U = this.u;
      for (let i = 0; i < N; i++) {
        const ip = (i - 1 + N) % N, j = (i + 1) % N;
        let tx = cx[j] - cx[ip], tz = cz[j] - cz[ip]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const nx = -tz, nz = tx;
        const st = Math.max(0.6, Math.min(3, (seg[i] + seg[ip]) / (baseSeg(i) + baseSeg(ip))));
        const thin = 1 / Math.sqrt(st);
        const wst = side[i] !== 0 ? 1 - waist * Math.sin(Math.PI * clamp01((cx[i] + a) / (2 * a))) : 1;
        const hw = (w0 * thin * wst) / 2, ht = (t0 * thin) / 2;
        const ox = cx[i] + nx * ht, oz = cz[i] + nz * ht, ix = cx[i] - nx * ht, iz = cz[i] - nz * ht;
        const v = i * 8;
        const P = [ox, hw, oz, ox, -hw, oz, ix, hw, iz, ix, -hw, iz, ox, hw, oz, ix, hw, iz, ox, -hw, oz, ix, -hw, iz];
        const Nn = [nx, 0, nz, nx, 0, nz, -nx, 0, -nz, -nx, 0, -nz, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0];
        pos.set(P, v * 3); nor.set(Nn, v * 3);
        const blank = 0.72 + U[i] * 0.2;
        uv.set([U[i], 1, U[i], 0, blank, 1, blank, 0, blank, 1, blank, 0.98, blank, 0, blank, 0.02], v * 2);
      }
      this.geo.boundingSphere.radius = a + r + w0 + 0.5;
      this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true; this.geo.attributes.uv.needsUpdate = true;
    }
    fixWinding() {
      const idx = this.geo.index.array, pos = this.pos, nor = this.nor;
      const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n = new THREE.Vector3();
      for (let f = 0; f < 4; f++) {
        const o = f * 6;
        A.fromArray(pos, idx[o] * 3); B.fromArray(pos, idx[o + 1] * 3); C.fromArray(pos, idx[o + 2] * 3);
        const fn = B.sub(A).cross(C.sub(A)); n.fromArray(nor, idx[o] * 3);
        if (fn.dot(n) < 0) for (let i = 0; i < this.N; i++) { const base = i * 24 + o; for (let q = 0; q < 6; q += 3) { const t = idx[base + q + 1]; idx[base + q + 1] = idx[base + q + 2]; idx[base + q + 2] = t; } }
      }
      this.geo.index.needsUpdate = true;
    }
  }

  /* ================= tube along points, updated in place (rope, drawstring) ================= */
  class DynTube {
    constructor(n, radial) {
      this.n = n; this.R = radial;
      const V = n * radial;
      this.pos = new Float32Array(V * 3); this.nor = new Float32Array(V * 3);
      const idx = [];
      for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
        const a = i * radial + j, b = i * radial + (j + 1) % radial, c = a + radial, d = b + radial;
        idx.push(a, c, b, b, c, d);
      }
      this.geo = new THREE.BufferGeometry(); this.geo.setIndex(idx);
      this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
      this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
      this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
    }
    update(P, radius) {
      const { n, R, pos, nor } = this;
      let nx0 = 0, ny0 = 0, nz0 = 1, maxR = 0;
      for (let i = 0; i < n; i++) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
        let tx = P[i1 * 3] - P[i0 * 3], ty = P[i1 * 3 + 1] - P[i0 * 3 + 1], tz = P[i1 * 3 + 2] - P[i0 * 3 + 2];
        const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        if (i === 0) { if (Math.abs(tz) > 0.9) { nx0 = 1; ny0 = 0; nz0 = 0; } }
        /* parallel transport: remove the tangent part from the previous normal */
        const d = nx0 * tx + ny0 * ty + nz0 * tz; let nx = nx0 - tx * d, ny = ny0 - ty * d, nz = nz0 - tz * d;
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; nx0 = nx; ny0 = ny; nz0 = nz;
        const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
        for (let j = 0; j < R; j++) {
          const ang = (j / R) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
          const ox = c * nx + s * bx, oy = c * ny + s * by, oz = c * nz + s * bz, v = (i * R + j) * 3;
          pos[v] = P[i * 3] + ox * radius; pos[v + 1] = P[i * 3 + 1] + oy * radius; pos[v + 2] = P[i * 3 + 2] + oz * radius;
          nor[v] = ox; nor[v + 1] = oy; nor[v + 2] = oz;
        }
        maxR = Math.max(maxR, Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
      }
      this.geo.boundingSphere.radius = maxR + radius + 0.1;
      this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
    }
  }
  function curvePoints(pts, n, closed = false) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2] || 0)), closed, 'centripetal');
    const out = new Float32Array(n * 3);
    c.getSpacedPoints(n - 1).forEach((v, i) => { out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; });
    return out;
  }
  const tubeGeo = (pts, r, seg = 24, rad = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2] || 0)), false, 'centripetal'), seg, r, rad, false);
  function capped(pts, r, seg, rad) {
    /* tube plus two spheres to close the ends */
    const g = [tubeGeo(pts, r, seg, rad)];
    for (const p of [pts[0], pts[pts.length - 1]]) { const s = new THREE.SphereGeometry(r, rad, 6); s.translate(p[0], p[1], p[2] || 0); g.push(s); }
    return mergeGeometries(g.map(x => x.toNonIndexed ? x.index ? x.toNonIndexed() : x : x));
  }

  /* ================= procedural products (built after first paint) ================= */
  function buildGrip() {
    /* modelled lying flat in XY, 1 unit = 5 cm, about 11 x 16 cm */
    const g = new THREE.Group();
    const frame = mergeGeometries([
      capped([[-0.95, 0.55, 0], [-0.3, 0.66, 0], [0.38, 0.74, 0]], 0.27, 12, 12),
      capped([[0.38, 0.74, 0], [0.52, 1.3, 0], [0.18, 1.78, 0], [-0.32, 1.74, 0], [-0.52, 1.4, 0]], 0.17, 24, 10),
      capped([[-0.55, 0.5, 0], [-0.64, -0.35, 0], [-0.8, -1.55, 0]], 0.19, 16, 10),
      capped([[0.3, 0.62, 0], [0.62, -0.38, 0], [0.96, -1.68, 0]], 0.21, 16, 10)
    ]);
    const sleeves = mergeGeometries([
      capped([[-0.63, -0.3, 0], [-0.72, -0.9, 0], [-0.81, -1.5, 0]], 0.245, 14, 12),
      capped([[0.56, -0.2, 0], [0.76, -0.95, 0], [0.96, -1.64, 0]], 0.27, 16, 12)
    ]);
    const helix = []; const A = new THREE.Vector3(-0.45, 1.36, 0), B = new THREE.Vector3(0.06, 0.82, 0);
    const ax = B.clone().sub(A), len = ax.length(); ax.normalize();
    const n1 = new THREE.Vector3(-ax.y, ax.x, 0), n2 = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= 140; i++) { const t = i / 140, ang = t * Math.PI * 2 * 7, p = A.clone().addScaledVector(ax, t * len).addScaledVector(n1, Math.cos(ang) * 0.2).addScaledVector(n2, Math.sin(ang) * 0.2); helix.push([p.x, p.y, p.z]); }
    const spring = tubeGeo(helix, 0.035, 140, 6);
    const dial = new THREE.CylinderGeometry(0.3, 0.3, 0.32, 24); dial.rotateZ(Math.PI / 2 + 0.1); dial.translate(-1.12, 0.53, 0);
    const parts = [new THREE.Mesh(frame, black), new THREE.Mesh(sleeves, redRubber), new THREE.Mesh(spring, steel), new THREE.Mesh(dial, orange)];
    parts.forEach(m => { m.castShadow = true; g.add(m); });
    g.userData.tris = parts.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
    return g;
  }

  const ROPE_STYLES = {
    blue: { body: 0x17171a, accent: 0x2f8fd8, top: 0x17171a, cap: 0x2f8fd8, rings: true, rope: 0x2a86d8, ropeR: 0.11, metal: 0 },
    'gray-pink': { body: 0x8e9094, accent: 0xf2a6b8, top: 0xf2a6b8, cap: 0x8e9094, rings: false, rope: 0xbfc2c8, ropeR: 0.07, metal: 0.85 },
    'gray-blue': { body: 0x8e9094, accent: 0x7cc8e6, top: 0x7cc8e6, cap: 0x8e9094, rings: false, rope: 0xbfc2c8, ropeR: 0.07, metal: 0.85 }
  };
  function handleGeometry() {
    const prof = [[0, 0], [0.2, 0.02], [0.28, 0.12], [0.3, 0.34], [0.31, 0.36], [0.31, 0.6], [0.31, 0.75], [0.31, 1.1], [0.31, 1.25], [0.31, 1.6], [0.31, 1.75], [0.32, 2.1], [0.33, 2.2], [0.33, 2.25], [0.33, 2.9], [0.3, 3.08], [0.2, 3.18], [0, 3.2]];
    const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 18);
    g.translate(0, -1.6, 0);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    return g;
  }
  function paintHandle(g, st) {
    const pos = g.attributes.position, col = g.attributes.color, c = new THREE.Color();
    const ring = (y) => st.rings && [0.6, 1.1, 1.6, 2.1].some(r => y >= r - 0.001 && y <= r + 0.15);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + 1.6;
      let hex = st.body;
      if (y < 0.35) hex = st.cap; else if (ring(y)) hex = st.accent; else if (y > 2.2) hex = st.top;
      c.setHex(hex).convertSRGBToLinear(); col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }
  const ROPE_N = 150;
  function ropeCoil() {
    /* flat-lay: handles side by side, rope coiled in a figure-eight between them, like the photos */
    const pts = [[-1.62, 1.72, 0.1], [-1.3, 2.15, 0.1], [-0.6, 2.05, 0.12]];
    for (let lap = 0; lap < 2; lap++) {
      const sc = lap ? 0.9 : 1;
      for (let i = 0; i <= 24; i++) { const t = (i / 24) * Math.PI * 2; pts.push([0.75 * sc * Math.sin(2 * t), 1.55 * sc * Math.cos(t) + 0.2, 0.08 + 0.1 * Math.cos(t) + lap * 0.14]); }
    }
    pts.push([0.6, 2.05, 0.12], [1.3, 2.15, 0.1], [1.62, 1.72, 0.1]);
    return curvePoints(pts, ROPE_N);
  }
  const coilPts = ropeCoil();
  function buildRope() {
    const g = new THREE.Group();
    const hg = handleGeometry();
    const hl = new THREE.Mesh(hg, handleMat), hr = new THREE.Mesh(hg, handleMat);
    const tube = new DynTube(ROPE_N, 7);
    const rope = new THREE.Mesh(tube.geo, ropeMat);
    [hl, hr, rope].forEach(m => { m.castShadow = true; g.add(m); });
    g.userData = { hl, hr, tube, hg, pts: new Float32Array(ROPE_N * 3), style: '', tris: hg.index.count / 3 * 2 + (ROPE_N - 1) * 7 * 2 };
    return g;
  }
  function setRopeStyle(rope, id) {
    const st = ROPE_STYLES[id] || ROPE_STYLES.blue; if (rope.userData.style === id) return;
    rope.userData.style = id; paintHandle(rope.userData.hg, st);
    ropeMat.color.setHex(st.rope); ropeMat.metalness = st.metal; ropeMat.roughness = st.metal ? 0.32 : 0.5;
    rope.userData.ropeR = st.ropeR;
  }

  function buildBag() {
    /* drawstring pouch, about 18 x 30 cm: puffy body, gathered at the cord, ruffled neck above it */
    const nu = 20, nv = 30, verts = [], idx = [];
    const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
    const shape = (u, v, side) => {
      const yy = -3 + 6 * v;
      const g = sstep(0.62, 0.84, v), neck = sstep(0.86, 1, v);
      let half = lerp(1.86, 1.72, v) * (1 - 0.66 * g) + 0.45 * neck;
      let x = (u - 0.5) * 2 * half;
      x += Math.sin(u * Math.PI * 11) * 0.05 * neck;
      const body = Math.pow(Math.sin(Math.PI * u), 0.65) * Math.pow(Math.sin(Math.PI * Math.min(1, v / 0.84)), 0.5);
      const puff = side > 0 ? 0.55 * body * (1 - 0.6 * g) + 0.16 * neck * Math.sin(Math.PI * u) : -0.3 * body;
      /* creases that run into the gather, plus the ruffle above the cord */
      const crease = Math.sin(u * Math.PI * 9) * 0.13 * g * (1 - neck) + Math.sin(u * Math.PI * 13 + 0.6) * 0.09 * neck;
      const wr = 0.04 * Math.sin(3.1 * x + 4.3 * yy) + 0.03 * Math.sin(7 * yy - 2.2 * x);
      const z = side > 0 ? puff + (crease + wr) * Math.sin(Math.PI * u) : puff;
      return [x, yy, z];
    };
    for (const side of [1, -1]) {
      const base = verts.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) verts.push(...shape(i / nu, j / nv, side));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
      }
    }
    const body = new THREE.BufferGeometry(); body.setIndex(idx); body.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); body.computeVertexNormals();
    const gy = -3 + 6 * 0.8;
    const loop = capped([[0.5, gy, 0.36], [-0.2, gy + 0.08, 0.42], [-0.9, gy + 0.12, 0.42], [-1.55, gy - 0.15, 0.38], [-1.85, gy - 0.8, 0.34], [-1.7, gy - 1.25, 0.32], [-1.4, gy - 0.75, 0.36], [-0.95, gy - 0.12, 0.4], [-0.4, gy - 0.02, 0.42]], 0.07, 48, 8);
    const ends = capped([[-1.78, gy - 1.3, 0.32], [-1.86, gy - 1.75, 0.3], [-1.8, gy - 2.1, 0.3]], 0.06, 10, 6);
    const toggle = new THREE.CylinderGeometry(0.19, 0.17, 0.5, 16); toggle.rotateZ(0.25); toggle.translate(-1.76, gy - 1.25, 0.34);
    const g = new THREE.Group();
    const m1 = new THREE.Mesh(body, fabric), m2 = new THREE.Mesh(mergeGeometries([loop, ends, toggle.toNonIndexed()]), cord);
    [m1, m2].forEach(m => { m.castShadow = true; g.add(m); });
    g.userData.tris = idx.length / 3 + m2.geometry.attributes.position.count / 3;
    return g;
  }

  /* ================= actors ================= */
  const EXT = { band: [2.41, 0.5], bag: [2.1, 3.1], grip: [1.3, 1.95], rope: [2.0, 2.3] };
  const qE = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
  const Q_ID = new THREE.Quaternion();
  const actors = [];
  function makeActor(id, kind, obj, opts = {}) {
    const holder = new THREE.Group(); holder.add(obj); scene.add(holder);
    const a = Object.assign({ id, kind, obj, holder, set: 1, enter: HLSpring.create(0), pres: HLSpring.create(0), hold: HLSpring.create(1),
      kx: HLSpring.create(0), ky: HLSpring.create(0), ks: HLSpring.create(0.05), kr: HLSpring.create(0), flight: null, pose: null }, opts);
    actors.push(a); return a;
  }
  const strips = {};
  BANDS.forEach((b, i) => {
    for (const set of [1, 2]) {
      const isRed = b.key === 'red' && set === 1;
      const strip = new LoopStrip(isRed ? 90 : 36, isRed ? 24 : 12);
      const m = new THREE.Mesh(strip.geo, bandMats[i]); m.castShadow = true;
      const a = makeActor(b.key + set, 'band', m, { band: b, strip, set, order: i, mesh: m });
      if (isRed) { a.isRed = true; strips.red = a; }
    }
  });
  let bag1 = null, bag2 = null, grip = null, rope = null;
  /* accents for the quieter sections */
  const accents = [['shipTitle', 4, 0.34], ['faqTitle', 3, -0.4]].map(([target, bi, tilt]) => {
    const strip = new LoopStrip(30, 12); strip.update({ r: 0.5, rMid: 0.42 });
    const m = new THREE.Mesh(strip.geo, bandMats[bi]); m.castShadow = true;
    return makeActor('accent-' + target, 'accent', m, { strip, target: document.getElementById(target), tilt });
  });
  /* proxy band for add to cart when the flat-lay is off screen */
  const proxyStrip = new LoopStrip(30, 12);
  const proxy = makeActor('proxy', 'proxy', new THREE.Mesh(proxyStrip.geo, plainRed), { strip: proxyStrip });
  actors.forEach(a => { if (a.kind === 'band' && a.set === 1 && a.band) a.boxStretch = HLSpring.create(1); });

  /* ================= hero text mask: letters write depth, so objects behind z = 0 pass behind the type ================= */
  const h1 = document.getElementById('heroTitle');
  const lines = Array.from(h1.querySelectorAll('.ln'));
  const mcan = document.createElement('canvas'), mctx = mcan.getContext('2d');
  const mtex = new THREE.CanvasTexture(mcan);
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: mtex, colorWrite: false, alphaTest: 0.5 }));
  mask.renderOrder = -1; mask.visible = false; scene.add(mask);
  const STRETCH = { '125%': 'expanded', '112.5%': 'semi-expanded', '100%': 'normal' };
  let maskKey = '';
  function stretchWord(value) {
    const n = parseFloat(value);
    if (!n) return STRETCH[value] || 'expanded';
    if (n < 106) return 'normal';
    if (n < 119) return 'semi-expanded';
    return 'expanded';
  }
  function drawMask(hr) {
    const rects = lines.map(l => l.getBoundingClientRect());
    const key = rects.map((r, i) => [Math.round((r.left - hr.left) / 2), Math.round((r.top - hr.top) / 2), Math.round((r.width / Math.max(1, lines[i].offsetWidth)) * 20)].join()).join('|') + Math.round(hr.width / 2);
    if (key === maskKey) return; maskKey = key;
    const W = Math.ceil(hr.width), H = Math.ceil(hr.height);
    if (mcan.width !== W || mcan.height !== H) { mcan.width = W; mcan.height = H; }
    mctx.clearRect(0, 0, W, H); mctx.fillStyle = '#fff';
    lines.forEach((l, i) => {
      const node = l.firstElementChild || l;
      const cs = getComputedStyle(node), fs = parseFloat(cs.fontSize), r = rects[i];
      mctx.font = cs.fontWeight + ' ' + fs + 'px Archivo';
      mctx.fontStretch = stretchWord(cs.fontStretch);
      if ('letterSpacing' in mctx) mctx.letterSpacing = getComputedStyle(l).letterSpacing;
      const m = mctx.measureText(l.textContent), A = m.fontBoundingBoxAscent || fs * 0.8, D = m.fontBoundingBoxDescent || fs * 0.2;
      const lh = l.offsetHeight, base = (lh - (A + D)) / 2 + A;
      mctx.save(); mctx.translate(r.left - hr.left, r.top - hr.top); mctx.scale(r.width / Math.max(1, l.offsetWidth), 1);
      mctx.fillText(l.textContent, 0, base + (parseFloat(cs.paddingTop) || 0)); mctx.restore();
    });
    mtex.needsUpdate = true;
  }

  /* ================= hero layout ================= */
  const heroEl = document.getElementById('hero'), heroStage = document.getElementById('heroStage'), l2 = document.getElementById('heroL2');
  /* u, v inside the hero stage box; z in px (negative = behind the type); len = biggest side as a share of the box height */
  const HERO_D = {
    bag1: [0.8, 0.45, -100, 0.6, [0.3, -0.55, 0.16]], grip: [0.16, 0.56, 120, 0.4, [0.35, 0.65, -0.35]], rope: [0.46, 0.24, 50, 0.66, [0.12, -0.2, 0.04]],
    black1: [0.93, 0.7, 40, 0.32, [1.05, 0.35, 0.55]], green1: [0.22, -0.02, -230, 0.42, [1.25, -0.3, -0.35]], blue1: [0.34, 0.86, -60, 0.32, [1.2, 0.25, -0.25]], yellow1: [-0.16, 1.0, 90, 0.28, [0.95, -0.5, 0.4]]
  };
  const HERO_M = {
    bag1: [0.86, 0.5, -60, 0.64, [0.3, -0.5, 0.2]], grip: [0.16, 0.56, 90, 0.44, [0.35, 0.65, -0.35]], rope: [0.52, 0.3, 40, 0.56, [0.12, -0.2, 0.05]],
    black1: [0.1, 0.2, 30, 0.26, [1.2, 0.35, 0.5]], green1: [0.93, 0.08, 50, 0.26, [1.2, -0.4, -0.3]], blue1: [0.58, 0.7, 50, 0.26, [1.25, 0.25, -0.25]], yellow1: [0.36, 0.76, 70, 0.24, [1.1, -0.5, 0.4]]
  };
  const DIM = { band: 2 * (REST.a + 0.45), bag: 6.3, grip: 3.9, rope: 6.2 };
  const pointer = { x: HLSpring.create(0), y: HLSpring.create(0) };
  const fineMQ = matchMedia('(hover: hover) and (pointer: fine)');
  window.addEventListener('pointermove', (e) => {
    if (!fineMQ.matches || reduced() || e.pointerType !== 'mouse') return;
    pointer.x.target = (e.clientX / innerWidth) * 2 - 1; pointer.y.target = (e.clientY / innerHeight) * 2 - 1; request();
  }, { passive: true });

  /* red band springs: intro stretch, hover lean, drag pull */
  const sStretch = HLSpring.create(0), sPullF = HLSpring.create(0), sPullB = HLSpring.create(0), sDrag = HLSpring.create(0), bandThwack = HLSpring.create(0);
  let pullX = 0, dragging = false, dragFront = true, touchStart = null, lastRed = { cxPx: 0, aPx: 1, cy: 0, fs: 100 };
  function local(e) { const r = heroEl.getBoundingClientRect(); return { lx: (e.clientX - lastRed.cxPx) / Math.max(1, lastRed.aPx), dy: e.clientY - lastRed.cy, fs: lastRed.fs, r }; }
  heroEl.addEventListener('pointermove', (e) => {
    if (reduced() || sStretch.x < 0.9) return;
    const L = local(e);
    if (e.pointerType === 'touch') {
      if (!touchStart) return;
      const dx = e.clientX - touchStart.x, dy = e.clientY - touchStart.y;
      if (Math.abs(dx) > Math.abs(dy)) { sDrag.target = Math.min(1.6, Math.abs(dx) / L.fs * 0.9); sPullF.target = Math.min(1, Math.abs(dy) / L.fs + 0.2); pullX = Math.max(-0.9, Math.min(0.9, L.lx)); request(); }
      return;
    }
    if (Math.abs(L.lx) > 1.05 && !dragging) { sPullF.target = sPullB.target = 0; request(); return; }
    pullX = Math.max(-0.92, Math.min(0.92, L.lx));
    if (dragging) {
      const amt = Math.min(1.6, Math.abs(L.dy) / L.fs * 1.4);
      if (dragFront) { sPullF.target = amt; sPullB.target = 0; } else { sPullB.target = amt; sPullF.target = 0; }
      sDrag.target = Math.min(1.2, Math.abs(L.lx) * 0.6);
    } else if (fineMQ.matches) {
      const near = Math.max(0, 1 - Math.abs(Math.abs(L.dy) - 0.3 * L.fs) / (0.9 * L.fs)), amt = 0.22 * near * near;
      if (L.dy > 0) { sPullF.target = amt; sPullB.target = 0; } else { sPullB.target = amt; sPullF.target = 0; }
    }
    request();
  });
  heroEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('#scrollBand')) return;
    if (reduced() || sStretch.x < 0.9) return;
    const L = local(e);
    if (Math.abs(L.lx) > 1.1 || Math.abs(L.dy) > 1.3 * L.fs) return;
    if (e.pointerType === 'touch') { touchStart = { x: e.clientX, y: e.clientY }; return; }
    dragging = true; dragFront = L.dy > 0; heroEl.setPointerCapture(e.pointerId); e.preventDefault();
  });
  const release = () => {
    const pulled = Math.abs(sPullF.x) + Math.abs(sPullB.x) + Math.abs(sDrag.x);
    if (touchStart) { sPullF.v += 4; touchStart = null; }
    dragging = false;
    sPullF.target = sPullB.target = 0;
    sDrag.target = 0;
    if (pulled > 0.12 && !reduced()) {
      sPullF.v -= sPullF.x * 4;
      sPullB.v -= sPullB.x * 4;
      sDrag.v -= sDrag.x * 4;
      bandThwack.target = 0;
      bandThwack.v += 9;
      if (HL.buzz) HL.buzz();
    }
    request();
  };
  heroEl.addEventListener('pointerup', release); heroEl.addEventListener('pointercancel', release);
  heroEl.addEventListener('pointerleave', () => { if (!dragging) { sPullF.target = sPullB.target = 0; request(); } });

  /* ================= kit flat-lay layouts (model units, v grows downward) ================= */
  const stackAt = (set, u0, v0) => { const o = {}; BANDS.forEach((b, i) => { o[b.key + set] = [u0, v0 - 2.5 + i * 1.25, 0]; }); return o; };
  const LAYOUTS = {
    starter: Object.assign(stackAt(1, 0, 0), { bag1: [5.0, 0, 0.06] }),
    duo: Object.assign(stackAt(1, 0, 0), stackAt(2, 5.6, 0), { bag1: [0.4, 6.2, Math.PI / 2], bag2: [6.2, 6.2, Math.PI / 2 + 0.05] }),
    grip: Object.assign(stackAt(1, 0, 0), { grip: [4.6, -1.3, -0.18], bag1: [5.6, 2.4, Math.PI / 2] }),
    full: Object.assign(stackAt(1, 0, 0), { bag1: [5.2, -0.1, 0.06], grip: [0.2, 5.8, -0.15], rope: [5.0, 5.9, 0] })
  };
  const extOf = (a, rot) => { const e = EXT[a.kind === 'band' ? 'band' : a.id.replace(/\d$/, '')] || EXT.band; const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)); return [e[0] * c + e[1] * s, e[0] * s + e[1] * c]; };
  let kitId = (HL.state && HL.state.kit) || 'starter';
  let kitVisible = HLSpring.create(1);
  function applyLayout(snap) {
    const L = LAYOUTS[kitId];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const a of actors) { const p = L[a.id]; if (!p) continue; const e = extOf(a, p[2]); x0 = Math.min(x0, p[0] - e[0]); x1 = Math.max(x1, p[0] + e[0]); y0 = Math.min(y0, p[1] - e[1]); y1 = Math.max(y1, p[1] + e[1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, bw = x1 - x0, bh = y1 - y0;
    for (const a of actors) {
      if (a.kind === 'accent' || a.kind === 'proxy') continue;
      const p = L[a.id];
      if (p) { a.lastKx = p[0] - cx; a.kx.target = a.lastKx; a.ky.target = p[1] - cy; a.kr.target = p[2]; a.pres.target = 1; }
      else { a.kx.target = (a.lastKx ?? 0) + 4; a.pres.target = 0; }
      a.kbw = bw; a.kbh = bh;
      if (snap || reduced()) [a.kx, a.ky, a.kr, a.pres].forEach(s => s.snap());
    }
    request();
  }
  HL.on('kit', (id) => { kitId = id; applyLayout(false); });
  HL.on('rope', (id) => { if (rope) setRopeStyle(rope.obj, id); request(); });
  HL.on('panel', (k) => { kitVisible.target = k === '3d' ? 1 : 0; if (reduced()) kitVisible.snap(); request(); });

  /* ================= poses ================= */
  const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion();
  const Z_AXIS = new THREE.Vector3(0, 0, 1);
  const pose = (x, y, z, s, q, p, shape) => ({ x, y, z, s, q, p, shape });
  function blend(A, B, t) {
    if (t <= 0) return A; if (t >= 1) return B;
    const q = A.q.clone().slerp(B.q, t);
    let shape = A.shape || B.shape;
    if (A.shape && B.shape) { shape = {}; for (const k of ['a', 'r', 'rMid', 'w', 'waist']) shape[k] = lerp(A.shape[k] ?? REST[k] ?? 0, B.shape[k] ?? REST[k] ?? 0, t); shape.pullF = t < 0.5 ? A.shape.pullF : null; shape.pullB = t < 0.5 ? A.shape.pullB : null; }
    return pose(lerp(A.x, B.x, t), lerp(A.y, B.y, t), lerp(A.z, B.z, t), lerp(A.s, B.s, t), q, lerp(A.p, B.p, t), shape);
  }
  const FLOAT_SHAPE = { a: REST.a, r: 0.48, rMid: 0.42, w: 1, waist: 0 };
  const FLAT_SHAPE = { a: REST.a, r: REST.r, rMid: REST.rMid, w: 1, waist: 0 };
  let time = 0;
  function heroPose(a, R) {
    if (a.isRed) {
      const fs = parseFloat(getComputedStyle(h1).fontSize), r2 = l2.getBoundingClientRect();
      const s = Math.max(0, sStretch.x), scroll = reduced() ? 0 : clamp01(scrollY / Math.max(1, heroEl.offsetHeight));
      const base = fs * 1.9, full = R.h1.width * 0.98;
      const total = base + (full - base) * s + innerWidth * 0.35 * scroll + sDrag.x * fs;
      const wPx = 0.2 * fs * (1 - 0.1 * s - 0.25 * scroll);
      const theta = 0.5 + pointer.y.x * 0.06, sn = Math.sin(theta), cs = Math.cos(theta);
      const lh = l2.offsetHeight / fs, baseY = r2.top + ((lh - 1.088) / 2 + 0.878) * fs;
      const tf = baseY + 0.1 * fs + 0.5 * wPx * cs, tb = baseY - 0.62 * fs;
      const Dpx = camera.position.z / PX, H2 = innerHeight / 2;
      let cy = (tf + tb) / 2, rPx = fs * 0.8;
      for (let it = 0; it < 10; it++) {
        const yf = cy + rPx * sn, yb = cy - rPx * sn;
        const Yf = H2 + (yf - H2) * Dpx / (Dpx - rPx * cs), Yb = H2 + (yb - H2) * Dpx / (Dpx + rPx * cs);
        const ef = tf - Yf, eb = tb - Yb; cy += (ef + eb) / 2; rPx = Math.max(fs * 0.2, rPx + (ef - eb) / (2 * sn));
      }
      const aPx = Math.max(fs * 0.25, total / 2 - rPx), cxPx = r2.left - 0.2 * fs + total / 2;
      lastRed = { cxPx, aPx, cy, fs };
      const span = Math.max(fs * 1.6, aPx * 0.55) / wPx;
      const shape = { a: aPx / wPx, r: rPx / wPx, rMid: rPx / wPx, w: 1, waist: 0,
        pullF: { amp: Math.max(0, sPullF.x) * fs / wPx, x: pullX * aPx / wPx, span }, pullB: { amp: Math.max(0, sPullB.x) * fs / wPx, x: pullX * aPx / wPx, span } };
      const q = qE(theta, pointer.x.x * 0.12, 0);
      const pulse = 1 + Math.max(-0.25, bandThwack.x) * 0.14;
      return pose(cxPx, cy, 0, wPx * pulse, q, 1, shape);
    }
    const T = isMobile() ? HERO_M : HERO_D, d = T[a.id];
    if (!d) return null;
    const hs = R.heroStage, H = hs.height;
    const dim = a.kind === 'band' ? DIM.band : DIM[a.id.replace(/\d$/, '')];
    const s = d[3] * H / dim;
    const ph = a.order * 1.7 + (a.id.length * 0.9), amp = reduced() ? 0 : 1;
    const dx = amp * (Math.sin(time * 0.55 + ph) * 7) + pointer.x.x * d[2] * 0.12;
    const dy = amp * (Math.cos(time * 0.47 + ph * 1.3) * 9) + pointer.y.x * d[2] * 0.08;
    const enter = a.enter.x;
    const q = qE(d[4][0] + amp * Math.sin(time * 0.3 + ph) * 0.08 + pointer.y.x * 0.25, d[4][1] + amp * Math.cos(time * 0.27 + ph) * 0.1 + pointer.x.x * 0.35, d[4][2]);
    return pose(hs.left + d[0] * hs.width + dx, hs.top + d[1] * H + dy - (1 - enter) * 160, d[2], s, q, enter, a.kind === 'band' ? FLOAT_SHAPE : null);
  }
  function kitPose(a, R) {
    const st = R.stage, fit = Math.min(st.width * 0.84 / (a.kbw || 10), st.height * 0.82 / (a.kbh || 7));
    const s = fit;
    const q = tmpQ.setFromAxisAngle(Z_AXIS, -a.kr.x).clone();
    const p = clamp01(a.pres.x) * kitVisible.x;
    const z = a.kind === 'band' ? 4 : a.id.startsWith('bag') ? 10 : 18;
    return pose(st.left + st.width / 2 + a.kx.x * s, st.top + st.height / 2 + a.ky.x * s, z, s * Math.max(0, a.pres.x > 1 ? a.pres.x : 1), q, p, a.kind === 'band' ? FLAT_SHAPE : null);
  }
  const qUp = qE(-0.1, -0.3, Math.PI / 2);
  function boxPose(a, R, pBox) {
    const lab = R.labels[4 - a.order], b = R.box;
    const sStr = a.boxStretch ? a.boxStretch.x : 1;
    const scale = Math.min((b.width / 5) * 0.42, (b.height * 0.86) / (2 * (REST.a * 1.75 + 0.13)));
    const halfLen = (REST.a * sStr + 0.13) * scale, floorY = b.bottom - b.height * 0.08;
    const shape = { a: REST.a * sStr, r: 0.13, rMid: 0.05, w: 1 / Math.sqrt(sStr), waist: 0.03 + 0.12 * (sStr - 1) };
    return pose(lab.left + lab.width / 2, floorY - halfLen, 0, scale, qUp, 1, shape);
  }
  function howPose(R) {
    const t = R.track, p = HL.howP ?? 0, mob = isMobile();
    const wPx = mob ? 12 : 15, rPx = mob ? 15 : 19, len = Math.max(rPx * 2.4, 12 + p * t.width + 14);
    const shape = { a: Math.max(0.2, (len / 2 - rPx) / wPx), r: rPx / wPx, rMid: rPx / wPx, w: 1, waist: 0 };
    return pose(t.left - 12 + len / 2, t.top + 71, 0, wPx, qE(0.55, 0, 0), 1, shape);
  }

  /* ================= frame ================= */
  let last = 0, built = false, dead = false, pending = null;
  const perf = { frames: 0, js: 0, calls: 0, tris: 0 };
  const els = {
    stage: document.getElementById('stage'), box: document.getElementById('boxStage'), how: document.getElementById('how'), track: document.getElementById('track'),
    labels: Array.from(document.querySelectorAll('#boxLabels li')), cart: document.querySelector('.cart-btn')
  };
  let flights = null;
  function rects() {
    return {
      hero: heroEl.getBoundingClientRect(), heroStage: heroStage.getBoundingClientRect(), h1: h1.getBoundingClientRect(),
      stage: els.stage.getBoundingClientRect(), box: els.box.getBoundingClientRect(), how: els.how.getBoundingClientRect(), track: els.track.getBoundingClientRect(),
      labels: els.labels.map(l => l.getBoundingClientRect()), cart: els.cart.getBoundingClientRect()
    };
  }
  let camKey = '', lastPh = '';
  function frame(now) {
    if (dead || !pending) return false;
    const R = pending.R, vw = pending.vw, vh = pending.vh;
    const t0 = performance.now();
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    time += dt;
    const ck = vw + 'x' + vh;
    if (ck !== camKey) {
      camKey = ck;
      const D = (vh * PX / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.aspect = vw / vh; camera.position.set(0, 0, D); camera.near = D * 0.1; camera.far = D * 4; camera.updateProjectionMatrix();
      const sc = key.shadow.camera, hw = vw * PX * 0.75, hh = vh * PX * 0.8;
      sc.left = -hw; sc.right = hw; sc.top = hh; sc.bottom = -hh; sc.near = 0.5; sc.far = 60; sc.updateProjectionMatrix();
      key.position.copy(LDIR).multiplyScalar(25); key.target.position.set(0, 0, 0);
      catcher.scale.set(vw * PX * 1.4, vh * PX * 1.4, 1);
    }

    /* scroll story weights */
    const stageDocTop = R.stage.top + scrollY;
    let tKit = clamp01(scrollY / Math.max(1, stageDocTop - vh * 0.16));
    const pBox = reduced() ? 1 : HL.progress(els.box, 0.95, 0.42);
    let tBox = clamp01(pBox / 0.42);
    let tHow = clamp01((vh * 0.8 - R.how.top) / (vh * 0.4));
    if (reduced()) { tKit = tKit > 0.5 ? 1 : 0; tBox = tBox > 0.5 ? 1 : 0; tHow = tHow > 0.5 ? 1 : 0; }
    else { tKit = smooth(tKit); tBox = smooth(tBox); tHow = smooth(tHow); }

    /* Springs are stepped by HLSpring before this runs. */
    let busy = false;

    /* text mask follows the headline */
    const heroOn = R.hero.bottom > 0 && tKit < 1;
    mask.visible = heroOn && HL.lettersDone;
    if (mask.visible) {
      drawMask(R.h1);
      mask.scale.set(R.h1.width * PX, R.h1.height * PX, 1);
      mask.position.set((R.h1.left + R.h1.width / 2 - vw / 2) * PX, -(R.h1.top + R.h1.height / 2 - vh / 2) * PX, 0);
    }
    catcher.position.z = lerp(-110, -6, tKit) * PX;
    const ph = (1 - smooth((tKit - 0.55) / 0.4)).toFixed(3);
    if (ph !== lastPh) { lastPh = ph; els.stage.style.setProperty('--ph', ph); }

    for (const a of actors) {
      let P = null;
      if (a.kind === 'accent') {
        const r = a.target.getBoundingClientRect();
        const near = r.bottom > -200 && r.top < vh + 200;
        const k = (r.top / vh);
        P = pose(Math.min(vw - 60, r.right + (isMobile() ? 34 : 70)), r.top + r.height * 0.45, 20, isMobile() ? 9 : 14, qE(0.9 + k * 0.7, 0.4 + k * 0.5, a.tilt + k * 0.4), near ? 1 : 0, { a: REST.a, r: 0.5, rMid: 0.42, w: 1, waist: 0 });
        if (isMobile() && r.width > vw - 120) P.p = 0;
      } else if (a.kind === 'proxy') {
        P = pose(0, 0, 0, 1, Q_ID, 0, null);
      } else {
        const K = kitPose(a, R);
        const Hh = heroPose(a, R) || Object.assign({}, K, { p: 0 });
        P = blend(Hh, K, tKit);
        if (a.set === 1 && a.kind === 'band') { const B = boxPose(a, R, pBox); B.p = 1; P = blend(P, B, tBox); }
        if (a.isRed) P = blend(P, howPose(R), tHow);
      }
      /* add to cart flight */
      if (flights && a.flight) {
        const f = a.flight, e = clamp01((time - f.t0) / f.dur);
        if (e > 0) {
          if (!f.from) f.from = f.start || P;
          const C = R.cart, ee = e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
          const to = pose(C.left + 24, C.top + C.height / 2, 120, f.from.s * 0.09, f.from.q.clone().multiply(qE(0.5, 1.4, 0.8)), 1, f.from.shape);
          const src = f.start ? f.start : P;
          P = blend(src, to, ee); P.y -= Math.sin(Math.PI * e) * 120; P.p = src.p;
          if (e >= 1) { a.flight = null; a.hold.x = 0; a.hold.v = 0; a.hold.target = 0; a.restock = time + 0.25; }
        }
        busy = true;
      }
      if (a.restock && time >= a.restock) { a.restock = 0; a.hold.target = 1; busy = true; }
      a.pose = P;
      const pr = P.p * a.hold.x;
      const sc = P.s * Math.max(0, pr) * PX;
      let stretch = 1;
      if (a.kind === 'band' && HL.pull && !reduced()) {
        const pv = Math.max(0, HL.pull.x);
        if (pv > 0.02) {
          const give = a.band ? a.band.give : 0.5;
          stretch = 1 + pv * 0.16 * (0.4 + 0.6 * give);
        }
      }
      a.holder.visible = sc > 1e-6 && P.y > -vh && P.y < vh * 2;
      if (!a.holder.visible) continue;
      a.holder.position.set((P.x - vw / 2) * PX, -(P.y - vh / 2) * PX, P.z * PX);
      a.holder.quaternion.copy(P.q);
      a.holder.scale.set(sc * stretch, sc / Math.sqrt(stretch), sc);
      if (a.strip && P.shape) a.strip.update(P.shape);
      if (a.isRed) a.mesh.material = P.shape && P.shape.a > 3.2 ? plainRed : bandMats[1];
      if (a === rope) updateRope(a, tKit, P);
    }
    if (flights && !actors.some(a => a.flight)) { const d = flights.done; flights = null; canvas.classList.remove('top'); d(); }

    const heroMoving = heroOn && !reduced() && R.hero.bottom > 0;
    const ropeSwing = rope && heroOn && !reduced();
    renderer.info.reset();
    renderer.render(scene, camera);
    perf.frames++; perf.js += performance.now() - t0; perf.calls = renderer.info.render.calls; perf.tris = renderer.info.render.triangles;
    if (!built) { built = true; setTimeout(buildExtras, 60); }
    return !!(heroMoving || ropeSwing || busy);
  }

  function updateRope(a, tKit, P) {
    const u = a.obj.userData;
    /* hero: handles apart, rope hangs and swings; flat-lay: coiled between the handles */
    const sw = reduced() ? 0 : Math.sin(time * 1.6) * 0.9, sw2 = reduced() ? 0 : Math.cos(time * 1.6) * 0.6;
    const t = tKit;
    const Lh = [lerp(-2.7, -1.62, t), lerp(0.6, 0, t), 0], Rh = [lerp(2.7, 1.62, t), lerp(0.2, 0, t), 0];
    const rotL = lerp(-0.35, 0, t), rotR = lerp(0.45, 0, t);
    u.hl.position.set(Lh[0], Lh[1], Lh[2]); u.hl.rotation.set(0, 0, rotL);
    u.hr.position.set(Rh[0], Rh[1], Rh[2]); u.hr.rotation.set(0, 0, rotR);
    const top = (h, rot) => [h[0] - Math.sin(rot) * 1.62, h[1] + Math.cos(rot) * 1.62, h[2]];
    const A = top(Lh, rotL), B = top(Rh, rotR);
    const pts = u.pts;
    for (let i = 0; i < ROPE_N; i++) {
      const s = i / (ROPE_N - 1), bell = 4 * s * (1 - s);
      const hx = lerp(A[0], B[0], s) + sw2 * bell * 0.4, hy = lerp(A[1], B[1], s) - 3.4 * bell + 0.5 * Math.sin(s * Math.PI * 2) * bell, hz = sw * bell * 1.4;
      pts[i * 3] = lerp(hx, coilPts[i * 3], t); pts[i * 3 + 1] = lerp(hy, coilPts[i * 3 + 1], t); pts[i * 3 + 2] = lerp(hz, coilPts[i * 3 + 2], t);
    }
    /* keep the rope attached to the handle tops */
    u.tube.update(pts, u.ropeR || 0.11);
  }

  function buildExtras() {
    const g = buildGrip(), r = buildRope(), b1 = buildBag(), b2 = buildBag();
    grip = makeActor('grip', 'grip', g, { order: 6 });
    rope = makeActor('rope', 'rope', r, { order: 7 });
    bag1 = makeActor('bag1', 'bag', b1, { order: 5 });
    bag2 = makeActor('bag2', 'bag', b2, { order: 8, set: 2 });
    setRopeStyle(r, (HL.state && HL.state.rope) || 'blue');
    [grip, rope, bag1].forEach((a, i) => { if (reduced()) { a.enter.target = 1; a.enter.snap(); } else setTimeout(() => { a.enter.target = 1; request(); }, i * 140); });
    applyLayout(true);
    window.HL3D.tris.grip = g.userData.tris; window.HL3D.tris.rope = r.userData.tris; window.HL3D.tris.bag = b1.userData.tris;
    request();
  }

  /* Off-screen sections skip the render. The shared loop still runs for other springs. */
  function request() { HLSpring.wake(); }
  HLSpring.before(() => {
    if (dead || document.hidden) { pending = null; return; }
    const vw = innerWidth, vh = innerHeight, R = rects();
    const pad = 360;
    const near = (r) => r && r.bottom > -pad && r.top < vh + pad;
    if (!flights && !(near(R.hero) || near(R.stage) || near(R.box) || near(R.track))) { pending = null; return; }
    pending = { R, vw, vh };
    if (reduced()) {
      sPullF.target = sPullB.target = sDrag.target = bandThwack.target = 0;
      pointer.x.target = pointer.y.target = 0;
      [sStretch, sPullF, sPullB, sDrag, pointer.x, pointer.y, kitVisible, bandThwack].forEach(s => s.snap());
      actors.forEach(a => { [a.enter, a.pres, a.hold, a.kx, a.ky, a.kr, a.boxStretch].forEach(s => { if (s) s.snap(); }); });
      return;
    }
    const boxOn = R.box.bottom > vh * 0.08 && R.box.top < vh * 0.92;
    actors.forEach(a => {
      if (!a.boxStretch) return;
      a.boxStretch.target = boxOn ? 1 + 0.75 * a.band.give : 1;
    });
  });
  HLSpring.after(() => frame(performance.now()));
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', () => { renderer.setPixelRatio(dprCap()); renderer.setSize(innerWidth, innerHeight, false); camKey = ''; maskKey = ''; request(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) request(); });
  HL.on('letters', request);

  /* add to cart: the kit in the flat-lay flies into the header cart and is restocked */
  HL.fly3d = (btn, target, done) => {
    if (flights) { done(); return; }
    const R = rects(), vh = innerHeight;
    const onStage = R.stage.bottom > 60 && R.stage.top < vh - 60 && kitVisible.x > 0.5;
    const inKit = actors.filter(a => LAYOUTS[kitId][a.id] && a.kind !== 'accent' && a.kind !== 'proxy');
    if (onStage) inKit.filter(a => a.pose && a.pose.p > 0.5 && a.holder.visible).forEach((a, i) => { a.flight = { t0: time + i * 0.05, dur: 0.72 }; });
    else {
      /* flat-lay is off screen: the kit pops out of the button and flies into the cart */
      const b = btn.getBoundingClientRect(), n = inKit.length;
      inKit.forEach((a, i) => {
        const x = b.left + b.width * (0.15 + 0.7 * (n > 1 ? i / (n - 1) : 0.5)), y = b.top + b.height / 2;
        a.flight = { t0: time + i * 0.045, dur: 0.78, start: pose(x, y, 60, a.kind === 'band' ? 11 : 9, qE(0.35, 0, 0), 1, a.kind === 'band' ? FLAT_SHAPE : null) };
      });
    }
    flights = { done };
    canvas.classList.add('top');
    request();
  };
  proxy.hold.x = 0; proxy.hold.target = 0;

  /* hero entrance */
  const order = ['bag1', 'black1', 'green1', 'blue1', 'yellow1'];
  function beginIntro() {
    if (reduced()) { sStretch.target = 1; sStretch.snap(); actors.forEach(a => { a.enter.target = 1; a.enter.snap(); }); request(); return; }
    setTimeout(() => { sStretch.target = 1; request(); }, 300);
    actors.filter(a => order.includes(a.id) || a.isRed).forEach(a => setTimeout(() => { a.enter.target = 1; request(); }, 380 + order.indexOf(a.id) * 110));
  }
  actors.forEach(a => { if (a.isRed) { a.enter.x = 1; a.enter.target = 1; } });
  applyLayout(true);
  kitVisible.x = kitVisible.target = 1;

  root.classList.remove('no-3d'); root.classList.add('has-3d');
  HL.has3d = true;
  if (HL.rebuildGallery) HL.rebuildGallery();
  HL.refresh && HL.refresh();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    dead = true;
    pending = null;
    root.classList.remove('has-3d');
    root.classList.add('no-3d');
    HL.has3d = false;
    if (HL.rebuildGallery) HL.rebuildGallery();
    if (HL.refresh) HL.refresh();
  });
  if (root.classList.contains('is-loaded')) beginIntro(); else HL.on('loaded', beginIntro);
  request();

  window.HL3D = {
    perf: () => ({ frames: perf.frames, avgJsMs: perf.frames ? +(perf.js / perf.frames).toFixed(3) : 0, lastDrawCalls: perf.calls, lastTriangles: perf.tris }),
    reset: () => { perf.frames = 0; perf.js = 0; },
    request, tris: {}
  };
}

HL.fontsReady.then(() => {
  try { start(); }
  catch (err) {
    console.warn('3D unavailable, showing the illustrations instead.', err);
    root.classList.remove('has-3d'); root.classList.add('no-3d'); HL.has3d = false;
  }
});
