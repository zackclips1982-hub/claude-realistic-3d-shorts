// Core of the realistic 3D shorts: renderer, light, people (GLB + poses + faces), captions, camera, and the direct video encoder.
// A story file imports this and calls film({...}). One frame = one call of story.frame(f). Everything is a pure function of f.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import * as SK from "three/addons/utils/SkeletonUtils.js";
export { THREE };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const ramp = (f, a, b) => smooth((f - a) / (b - a));           // 0 before a, 1 after b
export const outBack = (x) => { x = clamp(x); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
export const rnd = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- skin: light creeps round the edges and turns red there, plus fine pores ----------
let pores = null;
export const skin = (m, bump = 1.2) => {
  m = m.clone(); pores ??= paint(512, 512, (g) => { g.fillStyle = "#999"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd(i, 1) < 0.6 ? "40,40,40" : "240,240,240"},.22)`; g.beginPath(); g.arc(512 * rnd(i, 2), 512 * rnd(i, 3), 0.8 + 1.8 * rnd(i, 4), 0, 7); g.fill(); } }, 14, 14);
  m.bumpMap = pores; m.bumpScale = bump; m.roughness = 0.52; m.metalness = 0;
  m.onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace("#include <lights_physical_pars_fragment>", THREE.ShaderChunk.lights_physical_pars_fragment.replace("reflectedLight.directDiffuse += irradiance *", "vec3 wr = vec3(.34,.13,.08); /* only the soft part creeps round; the shine must not, or it sparkles */ reflectedLight.directDiffuse += clamp((dot(geometryNormal, directLight.direction) + wr) / (1. + wr), 0., 1.) * directLight.color *")); };
  m.customProgramCacheKey = () => "skin"; return m;
};

/** cloth sits a few millimetres off the body, so that bent shoulders do not poke through */
const loose = (m) => { m = m.clone(); m.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = vec3(position) + normal * .007;"); }; m.customProgramCacheKey = () => "loose"; return m; };

// ---------- people ----------
const lib = {};
export const loadPeople = async (names, base = "/people/") => { const L = new GLTFLoader(); await Promise.all(names.map(async (n) => { lib[n] = (await L.loadAsync(`${base}${n}.glb`)).scene; })); };
// full strength looks like a grimace on a real face, so 1.0 in a story means "clearly", not "maximum"
const GAIN = { smile: 0.6, brows: 0.5, wide: 0.45, open: 0.75, angry: 0.7, sad: 0.75, frown: 0.7 };
const LIMB = { upperarm: "lowerarm", lowerarm: "hand", thigh: "calf", calf: "foot" };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = V(0, 0, 0);
/** One posable person. Directions are in the person's own space: x = their left, y = up, z = forward. */
export class Person {
  constructor(name) {
    this.root = new THREE.Group(); this.body = SK.clone(lib[name]); this.root.add(this.body); this.b = {}; this.morphs = [];
    this.body.traverse((o) => {
      if (o.isBone) this.b[o.name] = o;
      if (o.isMesh) { if (/body/i.test(o.name)) o.material = skin(o.material); else if (/suit|shirt|cloth|dress|pants/i.test(o.name)) o.material = loose(o.material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.morphTargetDictionary) this.morphs.push(o); }
    });
    this.root.updateMatrixWorld(true); this.rest = {};
    for (const k in this.b) { const o = this.b[k]; this.rest[k] = { q: o.quaternion.clone(), p: o.position.clone(), wq: o.getWorldQuaternion(new THREE.Quaternion()), wp: o.getWorldPosition(V(0, 0, 0)) }; }
    for (const s of ["l", "r"]) for (const k in LIMB) { const r = this.rest[`${k}_${s}`]; r.dir = this.rest[`${LIMB[k]}_${s}`].wp.clone().sub(r.wp); r.len = r.dir.length(); r.dir.normalize(); }
    for (const s of ["l", "r"]) this.rest[`hand_${s}`].dir = this.rest[`middle_01_${s}`].wp.clone().sub(this.rest[`hand_${s}`].wp).normalize();
    // face landmarks from the rest mesh, relative to the head bone: eyes, mouth, crown
    const bb = (re) => { const b = new THREE.Box3(); this.body.traverse((o) => { if (o.isMesh && re.test(o.name)) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); return b; }, h = this.rest.head.wp, e = bb(/eyes/i).getCenter(V(0, 0, 0)).sub(h), all = bb(/body|hair/i); e.x = 0;
    this.eyes = e.clone().add(V(0, 0, 0.03)); this.mouth = e.clone().add(V(0, -0.068, 0.03)); this.crown = V(0, all.max.y - h.y, e.z - 0.075);
  }
  /** rotate a bone in the person's space (degrees; x = nod/bend forward, y = turn to their left, z = lean) on top of its rest pose */
  turn(bone, x = 0, y = 0, z = 0) { const o = this.b[bone], r = this.rest[bone]; if (!o) return; qa.setFromEuler(new THREE.Euler(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180, "YXZ")); qb.copy(r.wq).invert().multiply(qa).multiply(r.wq); o.quaternion.copy(r.q).multiply(qb); }
  /** point a limb bone along a direction (person space); twist keeps the rest twist, roll adds degrees round the limb */
  aim(bone, dir, roll = 0) {
    const o = this.b[bone], r = this.rest[bone]; va.copy(dir).normalize(); qa.setFromUnitVectors(r.dir, va); if (roll) qa.premultiply(new THREE.Quaternion().setFromAxisAngle(va.clone(), roll * Math.PI / 180));
    const want = qa.clone().multiply(r.wq); o.parent.updateWorldMatrix(true, false); const pw = o.parent.getWorldQuaternion(qb), rw = this.root.getWorldQuaternion(new THREE.Quaternion()); o.quaternion.copy(pw.invert().multiply(rw).multiply(want)); o.updateMatrixWorld(true);
  }
  /** two-bone reach: put the wrist (or ankle) of side s at a WORLD point, elbow pushed towards pole (person space) */
  reach(kind, s, world, pole, roll = 0, handDir = null) {
    const [A, B, C] = kind === "arm" ? ["upperarm", "lowerarm", "hand"] : ["thigh", "calf", "foot"], a = this.b[`${A}_${s}`], la = this.rest[`${A}_${s}`].len, lb = this.rest[`${B}_${s}`].len;
    this.root.updateMatrixWorld(true); const inv = this.root.matrixWorld.clone().invert(), p = a.getWorldPosition(V(0, 0, 0)).applyMatrix4(inv), t = world.clone().applyMatrix4(inv).sub(p);
    const d = clamp(t.length(), 0.05, (la + lb) * 0.999), u = t.clone().normalize(), c = (la * la + d * d - lb * lb) / (2 * la * d), h = Math.sqrt(Math.max(0, 1 - c * c)); const pl = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
    const e = u.clone().multiplyScalar(c * la).addScaledVector(pl, h * la); this.aim(`${A}_${s}`, e, roll); this.aim(`${B}_${s}`, u.clone().multiplyScalar(d).sub(e), roll); if (handDir) this.aimHand(s, handDir, roll); void C;
  }
  aimHand(s, dir, roll = 0) { this.aim(`hand_${s}`, dir, roll); }
  /** finger curl 0 open .. 1 fist */
  grip(s, k) { for (const n of ["index", "middle", "ring", "pinky"]) for (let i = 1; i < 4; i++) { const o = this.b[`${n}_0${i}_${s}`], r = this.rest[`${n}_0${i}_${s}`]; if (!o) continue; const ax = V(0, 0, s === "l" ? -1 : 1).applyQuaternion(r.wq.clone().invert()); o.quaternion.copy(r.q).multiply(qa.setFromAxisAngle(ax, k * (i === 1 ? 1.2 : 1.45))); } for (let i = 2; i < 4; i++) { const o = this.b[`thumb_0${i}_${s}`], r = this.rest[`thumb_0${i}_${s}`]; if (o) o.quaternion.copy(r.q).multiply(qa.setFromAxisAngle(V(0, 1, 0).applyQuaternion(r.wq.clone().invert()), (s === "l" ? 1 : -1) * k * 0.5)); } }
  /** face: any of open, smile, frown, brows, angry, sad, blink, wide, pucker, squint (0..1) */
  face(o) { for (const m of this.morphs) { const d = m.morphTargetDictionary, w = m.morphTargetInfluences; for (const k in d) w[d[k]] = (o[k] ?? 0) * (GAIN[k] ?? 1); } }
  /** standing at ease with breathing; every other pose starts from this */
  idle(f, seed = 0) {
    const t = f / 30 + seed * 1.7, br = Math.sin(t * 1.9); for (const k in this.b) { this.b[k].quaternion.copy(this.rest[k].q); this.b[k].position.copy(this.rest[k].p); }
    this.turn("spine_01", 0.5 * Math.sin(t * 0.8), 2 * Math.sin(t * 0.5)); this.turn("spine_03", 1 + 0.9 * br); this.turn("neck_01", 2 + Math.sin(t * 0.7)); this.turn("head", 1.5 * Math.sin(t * 0.9), 4 * Math.sin(t * 0.43 + seed), 1.5 * Math.sin(t * 0.6));
    for (const [s, g] of [["l", 1], ["r", -1]]) { this.aim(`upperarm_${s}`, V(0.2 * g, -1, 0.02 + 0.02 * br)); this.aim(`lowerarm_${s}`, V(0.1 * g, -1, 0.26 + 0.03 * Math.sin(t + g))); this.aimHand(s, V(0.02 * g, -1, 0.22)); this.grip(s, 0.22); }
    this.legs(0);
  }
  legs(ph, step = 0) { for (const [s, g] of [["l", 1], ["r", -1]]) { const a = Math.sin(ph + (g > 0 ? 0 : Math.PI)) * step, k = Math.max(0, Math.cos(ph + (g > 0 ? 0 : Math.PI))) * step; this.aim(`thigh_${s}`, V(0.05 * g, -1, a * 0.75 + k * 0.25)); this.aim(`calf_${s}`, V(0.02 * g, -1, a * 0.75 - k * 0.95 - 0.02)); this.turnWorldFoot(s, k * 25 - a * 8); } }
  turnWorldFoot(s, deg) { const o = this.b[`foot_${s}`], r = this.rest[`foot_${s}`]; qa.setFromAxisAngle(V(1, 0, 0), deg * Math.PI / 180); const want = qa.clone().multiply(r.wq), pw = o.parent.getWorldQuaternion(qb), rw = this.root.getWorldQuaternion(new THREE.Quaternion()); o.quaternion.copy(pw.invert().multiply(rw).multiply(want)); o.updateMatrixWorld(true); }
  /** walk: ph advances 2*PI every two steps */
  walk(ph, step = 0.5) { this.legs(ph, step); for (const [s, g] of [["l", 1], ["r", -1]]) { const a = -Math.sin(ph + (g > 0 ? 0 : Math.PI)) * step; this.aim(`upperarm_${s}`, V(0.16 * g, -1, a * 0.8)); this.aim(`lowerarm_${s}`, V(0.05 * g, -1, a * 0.8 + 0.4)); this.aimHand(s, V(0, -1, a * 0.8 + 0.4)); } this.body.position.y = 0.025 * Math.abs(Math.cos(ph)) - 0.03 * step; }
  /** seated: thighs forward, shins down */
  sit(spread = 0.12) { for (const [s, g] of [["l", 1], ["r", -1]]) { this.aim(`thigh_${s}`, V(spread * g, -0.05, 1)); this.aim(`calf_${s}`, V(0, -1, 0.08)); this.turnWorldFoot(s, 0); } }
  /** look: head turns towards a world point, limited */
  look(world, k = 1) { this.root.updateMatrixWorld(true); const h = this.b.head.getWorldPosition(V(0, 0, 0)), d = this.root.worldToLocal(world.clone()).sub(this.root.worldToLocal(h)); const y = clamp(Math.atan2(d.x, d.z) * 57.3, -75, 75) * k, x = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)) * 57.3, -35, 40) * k; this.turn("neck_01", x * 0.35, y * 0.4); this.turn("head", x * 0.65, y * 0.6); }
  /** a point fixed to the head (this.eyes, this.mouth, this.crown or any rest-pose offset from the head bone), in world space */
  onHead(off) { this.root.updateMatrixWorld(true); const b = this.b.head, q = b.getWorldQuaternion(new THREE.Quaternion()).multiply(this.rest.head.wq.clone().invert()); return b.getWorldPosition(V(0, 0, 0)).add(off.clone().applyQuaternion(q).multiplyScalar(this.root.scale.x)); }
  /** put a hat (or glasses) on: the group's origin sits at the rest offset from the head bone */
  wear(o, off) { const i = this.rest.head.wq.clone().invert(); o.quaternion.copy(i); o.position.copy(off.clone().applyQuaternion(i)); this.b.head.add(o); return o; }
  /** recolour clothes or hair: part = piece of the mesh name, rgb may go above 1 to lift dark cloth */
  tint(part, r, g, b) { this.body.traverse((o) => { if (o.isMesh && o.name.includes(part)) { o.material = o.material.clone(); o.material.color.setRGB(r, g, b); } }); }
  head() { this.root.updateMatrixWorld(true); return this.b.head.getWorldPosition(V(0, 0, 0)); }
  hand(s) { this.root.updateMatrixWorld(true); return this.b[`hand_${s}`].getWorldPosition(V(0, 0, 0)).lerp(this.b[`middle_01_${s}`].getWorldPosition(V(0, 0, 0)), 0.9); }
}
export const blinkAt = (f, seed = 0) => { const p = 74 + Math.floor(40 * rnd(seed, 3)), n = Math.floor(f + Math.floor(97 * rnd(seed, 1))) % p; return n < 5 ? [0.5, 1, 1, 0.6, 0.2][n] : 0; };

// ---------- materials and small builders ----------
const mats = {};
export const mat = (color, o = {}) => (mats[color + JSON.stringify(o)] ??= new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, metalness: 0, ...o }));
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
export const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const cyl = (r0, r1, h, m, x, y, z, seg = 40) => mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m, x, y, z);
export const cylX = (r, l, m, x, y, z) => { const o = cyl(r, r, l, m, x, y, z); o.rotation.z = Math.PI / 2; return o; };
export const ball = (r, m, x, y, z) => mesh(new THREE.SphereGeometry(r, 32, 24), m, x, y, z);
/** a painted texture from a 2D drawing */
export const paint = (w, h, draw, rx = 1, ry = 1) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
/** fine noise used as grain on grass, stone, wood, cloth */
export const grain = (base, spread, n = 26000, size = 3, rx = 1, ry = 1, s = 512) => paint(s, s, (g) => { g.fillStyle = `hsl(${base[0]} ${base[1]}% ${base[2]}%)`; g.fillRect(0, 0, s, s); for (let i = 0; i < n; i++) { g.fillStyle = `hsla(${base[0] + (rnd(i, 1) - 0.5) * spread[0]} ${base[1] + (rnd(i, 2) - 0.5) * spread[1]}% ${base[2] + (rnd(i, 3) - 0.5) * spread[2]}% / 0.5)`; g.fillRect(rnd(i, 4) * s, rnd(i, 5) * s, size * (0.5 + rnd(i, 6)), size * (0.5 + 2 * rnd(i, 7))); } }, rx, ry);

// ---------- the film ----------
export const film = async ({ W, H, from, to, stills, build, frame, words, post, spp = 6 }) => {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" }); r.setSize(W, H, false); document.body.appendChild(r.domElement);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; r.localClippingEnabled = true; r.autoClear = false;
  const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const cam = new THREE.PerspectiveCamera(32, W / H, 0.05, 400), sun = new THREE.DirectionalLight("#fff4e2", 2.6), fill = new THREE.HemisphereLight("#dcecff", "#cbb59b", 0.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun, sun.target, fill);
  // captions: 1-3 words, white, bold, thin dark edge, 78 % down
  const cc = document.createElement("canvas"); cc.width = 1024; cc.height = 200; const cg = cc.getContext("2d"), ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace; const hud = new THREE.Scene(), hc = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, -1, 1), cm = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, W * 0.95 * 200 / 1024), new THREE.MeshBasicMaterial({ map: ct, transparent: true, toneMapped: false, depthTest: false })); cm.position.y = H * (0.5 - 0.78); hud.add(cm);
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, toneMapped: false, depthTest: false })); veil.renderOrder = -1; hud.add(veil); let last = null;
  const caption = (f) => { let s = ""; for (const c of words) if (f >= c.a && f < c.b) s = c.t; if (s === last) return; last = s; cg.clearRect(0, 0, 1024, 200); cg.font = "700 66px Tahoma,'Segoe UI',Arial"; cg.textAlign = "center"; cg.textBaseline = "middle"; cg.lineJoin = "round"; const w = cg.measureText(s).width, k = Math.min(1, 960 / w); cg.save(); cg.translate(512, 100); cg.scale(k, k); cg.shadowColor = "rgba(0,0,0,.45)"; cg.shadowBlur = 12; cg.lineWidth = 9; cg.strokeStyle = "#101014"; cg.strokeText(s, 0, 0); cg.shadowBlur = 0; cg.fillStyle = "#fff"; cg.fillText(s, 0, 0); cg.restore(); ct.needsUpdate = true; };
  // soft contact shadows (ambient occlusion): what makes simple sets look solid. Transparent things and sprites are left out of it.
  // Speed: worked out at 40 % size and multiplied straight onto the canvas. At full size through a composer it cost 80 % of the render time.
  const AW = Math.round(W * 0.4), AH = Math.round(H * 0.4), ao = new GTAOPass(scene, cam, AW, AH); ao.setSize(AW, AH); ao.pdRenderTarget.texture.minFilter = ao.pdRenderTarget.texture.magFilter = THREE.LinearFilter;
  let aoT = null; const shade = () => { const g = ao.gtaoMaterial.uniforms, p = ao.pdMaterial.uniforms, sh = r.shadowMap.autoUpdate; const bgd = scene.background; scene.background = null; /* a picture as background would be drawn as a real wall here */ r.shadowMap.autoUpdate = false; ao.overrideVisibility(); ao.renderOverride(r, ao.normalMaterial, ao.normalRenderTarget, 0x7777ff, 1); ao.restoreVisibility(); r.shadowMap.autoUpdate = sh; scene.background = bgd;
    g.cameraNear.value = cam.near; g.cameraFar.value = cam.far; g.cameraProjectionMatrix.value.copy(cam.projectionMatrix); g.cameraProjectionMatrixInverse.value.copy(cam.projectionMatrixInverse); g.cameraWorldMatrix.value.copy(cam.matrixWorld); p.cameraProjectionMatrixInverse.value.copy(cam.projectionMatrixInverse);
    ao.renderPass(r, ao.gtaoMaterial, ao.gtaoRenderTarget, 0xffffff, 1); ao.renderPass(r, ao.pdMaterial, ao.pdRenderTarget, 0xffffff, 1); ao.blendMaterial.uniforms.intensity.value = ao.blendIntensity; ao.blendMaterial.uniforms.tDiffuse.value = ao.pdRenderTarget.texture; ao.renderPass(r, ao.blendMaterial, aoT); };
  ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 9, rings: 2, samples: 16 }); ao.blendIntensity = 0.62;
  const seen = new Map(); ao.overrideVisibility = () => { seen.clear(); scene.traverse((o) => { seen.set(o, o.visible); if (o.isSprite || o.userData.noAO || (o.material && o.material.transparent)) o.visible = false; }); }; ao.restoreVisibility = () => { scene.traverse((o) => { if (seen.has(o)) o.visible = seen.get(o); }); };
  const grade = { glow: 0.35, sat: 0.98, contrast: 1, dark: 0.16 }, lens = { a: 0, at: 5 }; // lens.a = opening in metres (0 = all sharp), lens.at = sharp distance
  const ctx = { r, scene, ao, cam, sun, fill, veil: veil.material, lens, grade }; await build(ctx);
  // One picture = the mean of spp small steps in time and over the lens: real motion blur, real lens blur and smooth edges together.
  const rt = (o) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, ...o }), one = rt({}), sum = rt({ depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vs = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  const quad = (m) => { const q = new THREE.Scene(); const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; q.add(o); return q; };
  const addM = new THREE.ShaderMaterial({ uniforms: { t: { value: one.texture }, k: { value: 1 } }, vertexShader: vs, fragmentShader: "uniform sampler2D t; uniform float k; varying vec2 u; void main(){ gl_FragColor = vec4(min(texture2D(t,u).rgb, vec3(6.)) * k, 1.); }", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const outM = new THREE.ShaderMaterial({ uniforms: { t: { value: sum.texture }, g: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, flip: { value: 0 } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: `uniform sampler2D t; uniform vec4 g; uniform vec2 px; varying vec2 u;
    vec3 tone(vec3 c){ float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p; float q = 1. - 1. / (.15 * (p - n) + 1.); return mix(c, vec3(n), q); }
    vec3 bl(float l){ vec3 s = vec3(0.); float e = exp2(l); for (int i = 0; i < 8; i++) { float a = float(i) * .785; s += max(textureLod(t, u + vec2(cos(a), sin(a)) * px * e, l).rgb - .85, 0.); } return s / 8.; }
    uniform float flip; vec4 card(vec2 p, float a){ vec2 q = p * 2. - 1.; float D = 3.2, s = q.x * D / (D * cos(a) - q.x * sin(a)), y = q.y * (D + s * sin(a)) / D; return vec4(s * .5 + .5, y * .5 + .5, abs(s) < 1. && abs(y) < 1. && D * cos(a) - q.x * sin(a) > 0. ? 1. : 0., 0.); }
    void main(){ vec3 c = vec3(0.); if (abs(flip) < .001) c = texture2D(t, u).rgb; else { for (int i = 0; i < 9; i++) { vec4 k = card(u, flip + (float(i) - 4.) * .02); c += textureLod(t, k.xy, 0.).rgb * k.z / 9.; } } c += g.x * (abs(flip) < .001 ? 1. : 0.) * (bl(3.) + bl(4.5) + bl(6.)) * .6; c = tone(c); float y = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(y), c, g.y); c = clamp((c - .18) * g.z + .18, 0., 1.); vec2 d = (u - .5) * vec2(.9, 1.); c *= 1. - g.w * smoothstep(.12, .62, dot(d, d) * 1.6); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); gl_FragColor = vec4(c, 1.); }` });
  const addQ = quad(addM), outQ = quad(outM);
  const right = V(0, 0, 0), upv = V(0, 0, 0), home = V(0, 0, 0);
  const seenCam = { p: V(0, 0, 0), l: V(0, 0, 0) }, aimAt = V(0, 0, 0);
  /** fast camera moves need more steps, or the blur shows separate copies */
  const steps = (f) => { if (spp < 2) return spp; frame(f - 0.25, ctx); cam.updateMatrixWorld(); seenCam.p.copy(cam.position); cam.getWorldDirection(seenCam.l); frame(f + 0.25, ctx); cam.updateMatrixWorld(); cam.getWorldDirection(aimAt); const m = (seenCam.p.distanceTo(cam.position) / lens.at + seenCam.l.distanceTo(aimAt)) / (cam.fov * Math.PI / 180); return Math.min(28, Math.max(ctx.spp ?? spp, Math.ceil(m * 1920 / 9))); };
  const draw = (f, least = spp) => {
    const n = Math.max(steps(f), stills ? least : 1); // a story may set ctx.spp per frame: 6 for sharp shots, 16 for close-ups with strong lens blur
    r.setRenderTarget(sum); r.setClearColor(0, 0); r.clear(); addM.uniforms.k.value = 1 / n;
    for (let i = 0; i < n; i++) {
      const jx = (i + 0.5) / n, jy = (i * 0.618034 + 0.31) % 1, an = i * 2.399963, ra = lens.a * Math.sqrt(jx);
      veil.material.opacity = 0; if (n === 1 || i === 0 || ctx.moving !== false) frame(n === 1 ? f : f + 0.5 * (jx - 0.5), ctx); r.shadowMap.autoUpdate = i === 0;
      cam.updateMatrixWorld(); cam.updateProjectionMatrix(); home.copy(cam.position); right.setFromMatrixColumn(cam.matrixWorld, 0); upv.setFromMatrixColumn(cam.matrixWorld, 1); const ox = ra * Math.cos(an), oy = ra * Math.sin(an), P = cam.projectionMatrix.elements;
      cam.position.addScaledVector(right, ox).addScaledVector(upv, oy); P[8] += (-P[0] * ox) / lens.at + ((jx - 0.5) * 2) / W; P[9] += (-P[5] * oy) / lens.at + ((jy - 0.5) * 2) / H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
      r.setRenderTarget(one); r.setClearColor(0, 1); r.clear(); r.render(scene, cam); aoT = one; if (ctx.ao !== null) shade(); cam.position.copy(home); r.setRenderTarget(sum); r.render(addQ, fc);
    }
    r.shadowMap.autoUpdate = true; outM.uniforms.flip.value = ctx.flip ?? 0; outM.uniforms.g.value.set(grade.glow, grade.sat, grade.contrast, grade.dark); caption(Math.round(f)); r.setRenderTarget(null); r.clear(); r.render(outQ, fc); r.clearDepth(); r.render(hud, hc);
  };
  if (stills) { for (const f of stills) { draw(f, Math.max(spp, 8)); const b = await new Promise((k) => r.domElement.toBlob(k, "image/jpeg", 0.92)); await post(`/still?f=${f}`, b); } await post("/done", JSON.stringify({ stills: stills.length, tris: r.info.render.triangles, calls: r.info.render.calls })); return; }
  const out = []; let err = null; const enc = new VideoEncoder({ output: (c) => { const u = new Uint8Array(c.byteLength); c.copyTo(u); out.push(u); }, error: (e) => { err = e; } });
  enc.configure({ codec: "avc1.640033", width: W, height: H, bitrate: Math.round(Math.min(16e6, 94e6 * 8 / ((to - from) / 30) - 3e5)) /* whole film under 100 MB, the Instagram limit */, framerate: 30, avc: { format: "annexb" }, hardwareAcceleration: "prefer-hardware", latencyMode: "quality" }); const t0 = performance.now();
  for (let f = from; f < to; f++) { draw(f); const v = new VideoFrame(r.domElement, { timestamp: Math.round((f - from) * 1e6 / 30), duration: 33333 }); enc.encode(v, { keyFrame: (f - from) % 45 === 0 }); v.close(); while (enc.encodeQueueSize > 3) await new Promise((k) => setTimeout(k, 1)); if (err) throw err; }
  await enc.flush(); await post("/video", new Blob(out)); await post("/done", JSON.stringify({ frames: to - from, fps: +((to - from) / (performance.now() - t0) * 1000).toFixed(1) }));
};
/** words.json -> short captions (up to 3 words or 14 letters, broken at sentence ends) */
export const captions = (ws, fix = {}) => { ws = ws.map((w, i) => ({ ...w, w: fix[i] ?? w.w })); const o = []; let c = null; ws.forEach((w, i) => { const a = Math.round(w.a * 30), b = Math.round(w.b * 30), t = w.w; if (c && (c.n >= 3 || (c.t + " " + t).length > 15 || /[.,!?]$/.test(c.raw) || a - c.b > 12)) { o.push(c); c = null; } if (!c) c = { a, b, t, n: 1, raw: t }; else { c.t += " " + t; c.b = b; c.n++; c.raw = t; } void i; }); if (c) o.push(c); o.forEach((x, i) => { x.b = i + 1 < o.length ? Math.min(o[i + 1].a, x.b + 12) : x.b + 6; x.t = x.t.replace(/[.,]$/, ""); }); return o; };
