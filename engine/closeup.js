// Close-ups of living skin: a cut-open block with folds, fibres and a glowing edge, hairs that grow and curl, steel tools.
import { THREE, clamp, lerp, rnd, mesh, skin, paint } from "film";

// ---------- noise that repeats without seams, and textures made from it ----------
export const noise = (x, y, px = 999, py = 999, s = 0) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), h = (i, j) => rnd((((X + i) % px) + px) % px + s * 57, (((Y + j) % py) + py) % py + s * 13); return lerp(lerp(h(0, 0), h(1, 0), a), lerp(h(0, 1), h(1, 1), a), b); };
const field = (n, fn) => { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) o[y * n + x] = fn(x / n, y / n); return o; };
const tex = (n, fn, srgb) => { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const c = fn(i % n, (i / n) | 0); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
/** height field -> normal map */
const normals = (H, n, k) => tex(n, (x, y) => { const g = (a, b) => H[((b + n) % n) * n + ((a + n) % n)], dx = (g(x - 1, y) - g(x + 1, y)) * k, dy = (g(x, y - 1) - g(x, y + 1)) * k, l = 1 / Math.hypot(dx, dy, 1); return [(dx * l + 1) * 127, (dy * l + 1) * 127, (l + 1) * 127]; });
const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, mix = (a, b, t) => a.map((v, i) => clamp(lerp(v, b[i], t), 0, 255));
const line = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));

// ---------- the block ----------
/**
 * Skin seen very close, cut open towards the camera. The cut is the plane z = 0, the surface lies at y = 0 and runs back to -z.
 * Returns { top(x, z), bump(height, x, radius), red(0..1, radius), edge(0..1 glow), hairs }.
 */
export const skinCut = (g, { depth = 1.35, dark = "#a4685c", tone = "#cd8e7e", pale = "#eeb4a2", inside = ["#d08e7f", "#ffe2d2"], hairs = 90, clear = 1.2, hairColor = ["#3e3c39", "#c4c0b8"], length = 0.46, seed = 1 } = {}) => {
  const U = { red: { value: 0 }, spot: { value: new THREE.Vector2(0, 0.42) }, rim: { value: 1 } }, st = { k: 0, x: 0, r: 0.42 };
  const flesh = (map, normalMap, ns, face) => {
    const m = skin(new THREE.MeshPhysicalMaterial({ map, normalMap }), 0), base = m.onBeforeCompile; m.bumpMap = null; m.normalScale.set(ns, ns); m.roughness = 0.45;
    m.onBeforeCompile = (h) => {
      base(h); h.fragmentShader = h.fragmentShader.replace("vec3(.34,.13,.08)", "vec3(.3,.2,.17)"); Object.assign(h.uniforms, { uRed: U.red, uSpot: U.spot, uRim: U.rim });
      h.vertexShader = "attribute float deep; varying float vDeep; varying float vX;\n" + h.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vDeep = deep; vX = position.x;");
      h.fragmentShader = "uniform float uRed, uRim; uniform vec2 uSpot; varying float vDeep, vX;\n" + h.fragmentShader
        .replace("#include <map_fragment>", `#include <map_fragment>\n float str = diffuseColor.g; vec2 q = vec2(vX - uSpot.x, vDeep * ${face ? "1.05" : ".62"}); float rd = uRed * exp(-dot(q, q) / (uSpot.y * uSpot.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.88, .03, .045) * (.3 + 1.35 * str), clamp(rd * 1.6, 0., .97));`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n float e = uRim * ${face ? "(3.4 * exp(-vDeep * vDeep / .0016) + 1.3 * exp(-vDeep / .075))" : "1.1 * exp(-vDeep / .03)"}; totalEmissiveRadiance += e * mix(vec3(1., .72, .36), vec3(1., .3, .2), clamp(rd * 1.1, 0., .8)) * (.6 + .9 * str) * (1. - .65 * clamp(rd, 0., 1.)) + rd * vec3(.24, .0, .008);`);
    };
    m.customProgramCacheKey = () => "skincut" + face; return m;
  };
  const o = seed * 7.3, hill = (x, z) => (1 + 1.6 * clamp((Math.abs(z) - 1) / 3)) * 0.1 * (noise(x * 0.45 + 40 + o, z * 0.7 + 40) - 0.5) + 0.07 * (noise(x * 1.1 + 40 + o, z * 2.2 + 40) - 0.5) + 0.035 * (noise(x * 2.6 + 90, z * 5 + 90 + o) - 0.5);
  const lift = (x, z) => st.k * Math.exp(-Math.pow(Math.abs(x - st.x) / st.r, 1.35)) * Math.exp(-(z * z) / 0.16), top = (x, z) => hill(x, z) + lift(x, z);
  // surface: folds that run across. cut: thin layers of fibres
  const N = 1024, A = field(N, (u, v) => { const w = 0.35 * noise(u * 5, v * 5, 5, 5, 9), a = noise(u * 9 + w, v * 17 + w * 3, 9, 17, 1), b = noise(u * 20 + w * 2, v * 44 + w * 4, 20, 44, 2); return 2.1 * a + 0.6 * (1 - Math.abs(2 * b - 1)) + 0.1 * noise(u * 48, v * 96, 48, 96, 3); });
  const F = field(N, (u, v) => { const y = v + 0.05 * noise(u * 3, v * 3, 3, 3, 11) + 0.006 * noise(u * 14, v * 14, 14, 14, 12), a = noise(u * 2, y * 58, 2, 9999, 13), b = noise(u * 5, y * 140, 5, 9999, 14), k = noise(u * 7, v * 9, 7, 9, 16), wisp = clamp((noise(u * 4, y * 34, 4, 9999, 17) - 0.7) * 5); return (0.75 * (1 - Math.abs(2 * a - 1)) + 0.4 * b) * (0.35 + 0.9 * k) + 0.7 * noise(u * 3, y * 13, 3, 9999, 15) + 0.75 * wisp * k; });
  const [d, t, p, i0, i1] = [dark, tone, pale, ...inside].map(rgb), tC = tex(N, (x, y) => mix(mix(d, p, clamp((A[y * N + x] - 0.9) / 1.5)), t, 0.35 * noise(x / 128, y / 128, 8, 8, 7)), true), fC = tex(N, (x, y) => mix(i0, i1, 1.35 * clamp((F[y * N + x] - 0.55) / 1.3) ** 2), true);
  // grids: fine near the middle, coarse far away
  const xs = line(190, (q) => { const s = q * 2 - 1; return Math.sign(s) * (Math.abs(s) * 3 + 9 * s ** 4); }), wob = (x) => 0.02 * Math.sin(x * 5.3 + o) + 0.015 * Math.sin(x * 11 + 1);
  const grid = (ys, fn, m) => { const n = xs.length, k = ys.length, geo = new THREE.BufferGeometry(), P = new Float32Array(n * k * 3), Q = new Float32Array(n * k * 2), E = new Float32Array(n * k), I = []; for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const v = fn(xs[i], ys[j]), c = j * n + i; P.set(v[0], c * 3); Q.set(v[1], c * 2); E[c] = v[2]; if (i && j) I.push(c - n - 1, c - 1, c, c - n - 1, c, c - n); } geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(Q, 2)); geo.setAttribute("deep", new THREE.BufferAttribute(E, 1)); geo.setIndex(I); geo.computeVertexNormals(); const q = mesh(geo, m); q.frustumCulled = false; q.refresh = () => { for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) if (Math.abs(xs[i] - st.x) < 2.5) P[(j * n + i) * 3 + 1] = fn(xs[i], ys[j])[0][1]; geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); }; g.add(q); return q; };
  const T = grid(line(110, (q) => -(3.2 * (1 - q) + 15 * (1 - q) ** 3)), (x, q) => { const z = q === 0 ? wob(x) : q; return [[x, top(x, z), z], [x / 4.2, -z / 4.2], Math.abs(q)]; }, flesh(tC, normals(A, N, 17), 1, 0));
  const C = grid(line(36, (q) => q ** 1.3), (x, v) => { const y0 = top(x, wob(x)), y = lerp(y0, -depth + 0.035 * noise(x * 5 + 50, 1, 999, 99, 21) + 0.03 * noise(x * 14 + 50, 1, 999, 99, 22) + 0.1 * lift(x, 0), v); return [[x, y, wob(x) + 0.03 * Math.sin(v * Math.PI) * noise(x * 2 + 50, v * 6, 999, 999, 23)], [x / 3.4, 1 - v * 0.62], y0 - y]; }, flesh(fC, normals(F, N, 4), 0.75, 1));
  // hairs standing on it; clear = free space round the middle of the cut
  const H = []; for (let i = 0; H.length < hairs && i < hairs * 12; i++) { const x = -6 + 12 * rnd(i, seed), z = -0.25 - 9 * rnd(i, seed + 1); if (Math.hypot(x, z) < clear || H.some((h) => Math.hypot(h.x - x, h.z - z) < 0.45)) continue; H.push({ x, z, k: 1, h: length * (0.8 + 0.4 * rnd(i, 3)), a: 0.16 * (rnd(i, 6) - 0.5), b: 0.2 * (rnd(i, 7) - 0.5), w: 0.62 + 0.25 * rnd(i, 8) }); }
  const cg = new THREE.CylinderGeometry(0.052, 0.085, 1, 9, 5).translate(0, 0.5, 0), I = new THREE.InstancedMesh(cg, hairMat(...hairColor), H.length), M = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p4 = new THREE.Vector3(), s4 = new THREE.Vector3(), e4 = new THREE.Euler(); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; g.add(I);
  const put = () => { H.forEach((h, i) => I.setMatrixAt(i, M.compose(p4.set(h.x, top(h.x, h.z) - 0.02, h.z), q4.setFromEuler(e4.set(h.b, h.x * 7, h.a)), s4.set(h.w, Math.max(0.03, h.h * h.k), h.w)))); I.instanceMatrix.needsUpdate = true; }; put();
  g.userData.light = "flesh"; g.userData.span = 3.4; g.userData.backdrop = paint(270, 480, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#968a87"); q.addColorStop(0.68, "#968a87"); q.addColorStop(0.85, "#766b69"); q.addColorStop(1, "#383232"); c.fillStyle = q; c.fillRect(0, 0, w, h); });
  return { top, bump: (k, x = 0, r = 0.42) => { U.spot.value.x = x; if (k === st.k && x === st.x && r === st.r) return; st.k = k; st.x = x; st.r = r; T.refresh(); C.refresh(); put(); }, red: (k, r = 0.42) => { U.red.value = k; U.spot.value.y = r; }, edge: (k) => { U.rim.value = k; },
    /** length of every hair: fn(x, z, i) -> 0 (shaved) .. 1 */ hairs: (fn) => { H.forEach((h, i) => { h.k = fn(h.x, h.z, i); }); put(); } };
};

// ---------- hair ----------
const hm = {};
export const hairMat = (a = "#3e3c39", b = "#c4c0b8") => (hm[a + b] ??= (() => { const x = rgb(a), y = rgb(b), n = 128; return new THREE.MeshPhysicalMaterial({ roughness: 0.62, map: tex(n, (u, v) => mix(x, y, (noise(u / 8, v / 32, 16, 4, 31) * 0.7 + 0.3 * noise(u / 4, v / 8, 32, 16, 32)) ** 1.6), true), normalMap: normals(field(n, (u, v) => noise(u * 16, v * 4, 16, 4, 31) + 0.5 * noise(u * 32, v * 12, 32, 12, 32)), n, 4) }); })());
/** curves for strand: how fast it turns (radians per unit) at length s */
export const curls = { straight: () => -0.4, spiral: (s) => (s < 0.24 ? -0.5 : s < 0.32 ? lerp(-0.5, -7, (s - 0.24) / 0.08) : -7 - 8.5 * clamp((s - 0.7) / 0.6) ** 1.1), hook: (s) => (s < 0.4 ? -0.45 : s < 0.52 ? lerp(-0.45, -7.6, (s - 0.4) / 0.12) : s < 0.83 ? -7.6 : lerp(-7.6, 3, clamp((s - 0.83) / 0.12))) };
/** One thick rough hair (or root, worm, thread). set(length, curve, { angle, r0, r1 }) every frame: grow it by length, uncurl it by mixing two curves. */
export const strand = (m = hairMat(), N = 60, R = 12) => {
  const g = new THREE.BufferGeometry(), P = new Float32Array(((N + 1) * (R + 1) + 2) * 3), Q = new Float32Array(((N + 1) * (R + 1) + 2) * 2), I = [], end = (N + 1) * (R + 1); for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } for (let j = 0; j < R; j++) I.push(N * (R + 1) + j, N * (R + 1) + j + 1, end, j + 1, j, end + 1);
  g.setIndex(I); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.BufferAttribute(Q, 2)); const o = mesh(g, m); o.frustumCulled = false; o.tip = [0, 0];
  o.set = (L, curve = curls.straight, { angle = 86, r0 = 0.045, r1 = 0.032 } = {}) => { let x = 0, y = 0, a = angle * Math.PI / 180; const h = L / N; for (let i = 0; i <= N; i++) { const s = i * h, t = i / N, c = Math.cos(a), e = Math.sin(a), rr = lerp(r0, r1, t) * (0.74 + 0.46 * noise(s * 17 + 3, 1, 999, 9, 41) + 0.12 * noise(s * 46 + 3, 1, 999, 9, 42)) * (t < 0.04 ? 0.75 + 6 * t : 1); for (let j = 0; j <= R; j++) { const w = (j / R) * Math.PI * 2, q = rr * (0.88 + 0.26 * noise(s * 22 + 5, (j % R) * 0.5, 999, R / 2, 43)), n = Math.cos(w) * q, k = i * (R + 1) + j; P[k * 3] = x - e * n; P[k * 3 + 1] = y + c * n; P[k * 3 + 2] = Math.sin(w) * q; Q[k * 2] = (j / R) * 2; Q[k * 2 + 1] = s * 2.2; } if (i < N) { const v = curve(s + h / 2) * h; x += Math.cos(a + v / 2) * h; y += Math.sin(a + v / 2) * h; a += v; } } P.set([x, y, 0, 0, 0, 0], end * 3); o.tip = [x, y]; g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true; g.computeVertexNormals(); };
  return o;
};

// ---------- steel rods with a painted shine: tips of tweezers, needles, probes ----------
let shine = null;
/** tip at the origin, the rod goes up. lean(o, x, y, z, degrees to the right) puts the tip at a point */
export const rod = (r = 0.094, l = 6) => { shine ??= paint(256, 8, (g) => { const q = g.createLinearGradient(0, 0, 256, 0); [[0, "#7a706e"], [0.07, "#a89e9c"], [0.115, "#ffffff"], [0.17, "#ffffff"], [0.205, "#8f8583"], [0.25, "#5c5452"], [0.5, "#5c5452"], [0.75, "#6f6664"], [0.8, "#c9c0be"], [0.85, "#d8d0ce"], [0.91, "#8d8381"], [1, "#7a706e"]].forEach(([a, c]) => q.addColorStop(a, c)); g.fillStyle = q; g.fillRect(0, 0, 256, 8); }); const o = mesh(new THREE.CapsuleGeometry(r, l, 6, 28).translate(0, l / 2 + r, 0), new THREE.MeshPhysicalMaterial({ color: "#1c1a1a", roughness: 0.3, emissiveMap: shine, emissive: "#ffffff", emissiveIntensity: 1.1 })); o.castShadow = false; o.lean = (x, y, z, deg) => { o.position.set(x, y, z); o.rotation.set(0.16, 0, -deg * Math.PI / 180); }; return o; };
