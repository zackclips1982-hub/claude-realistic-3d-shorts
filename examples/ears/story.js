// Example made with the kit: why ears pop on a plane. Our own script; the word times are made up (no voice yet).
import { V, ramp, lerp, clamp, rnd, outBack, ball, mesh, THREE, surf, shot, cabin, cutaway, dots, arrow, glow, act, poses } from "kit";
let ear, tr;
// eardrum bulge: + = outward (towards the canal)
const drum = (g) => { const geo = new THREE.SphereGeometry(0.47, 40, 24), m = mesh(geo, surf.wet("#f4c9b4"), 0.52, 0.17, -0.22); m.scale.set(0.1, 1, 0.6); g.add(m); return m; };
export default {
  people: { flyer: { file: "girl" } },
  sets(S) {
    cabin(S.group("plane"), {});
    const g = (ear = S.group("ear"));
    cutaway(g, [[-3.6, -2.6], [3.4, -2.6], [3.4, 2.4], [-3.6, 2.4]], [
      [[3.1, 0.5], [1.8, 0.45], [0.75, 0.52], [0.36, 0.6], [-0.1, 0.92], [-0.6, 0.7], [-0.85, 0.2], [-1.35, -0.45], [-2.0, -1.15], [-2.45, -1.75], [-2.2, -2.0], [-1.7, -1.45], [-1.05, -0.75], [-0.5, -0.3], [0.1, -0.42], [0.36, -0.28], [0.75, -0.2], [1.8, -0.1], [3.1, -0.05]],
    ], { depth: 0.6 });
    S.drum = drum(g);
    // the soft walls that keep the tube shut
    S.lips = [1, -1].map((s) => { const o = ball(0.3, surf.flesh(4, 56), 0, 0, -0.24); o.scale.set(1.5, 0.62, 0.8); o.rotation.z = 0.8; o.userData.s = s; g.add(o); return o; });
    S.air = dots(90, 0.035, "#9fe0ff", 0.9); S.out = dots(40, 0.035, "#9fe0ff", 0.9); g.add(S.air, S.out);
    S.push = [0, 1, 2].map((i) => { const a = arrow("#ffffff", 0.34); g.add(a); a.userData.i = i; return a; });
    tr = (o, b) => { // o = tube open 0..1, b = bulge
      S.drum.position.x = 0.52 + 0.1 * b; S.drum.scale.x = 0.1 + 0.2 * Math.abs(b);
      for (const l of S.lips) { const s = l.userData.s, d = 0.12 + 0.3 * o; l.position.set(-1.42 - s * d * 0.72, -0.78 + s * d * 0.72, -0.24); }
    };
  },
  always(f, S) {
    if (!S.G.ear.visible) return; const b = S.bulge ?? 0, o = S.open ?? 0;
    S.air.each((i, set) => { const a = 6.28 * rnd(i, 1) + S.t * (0.6 + rnd(i, 2)), r = 0.5 * Math.sqrt(rnd(i, 3)) * (1 + 0.06 * Math.sin(S.t * 3 + i)); set(-0.2 + r * Math.cos(a) * 1.05, 0.22 + r * Math.sin(a) * 0.95, -0.12 - 0.3 * rnd(i, 4), i < 45 + 45 * b ? 1 : 0); });
    S.out.each((i, set) => { const t = (S.t * 0.9 + rnd(i, 5)) % 1, w = 0.12 * (rnd(i, 6) - 0.5); set(lerp(-0.7, -2.3, t) + w, lerp(-0.05, -1.8, t) - w, -0.15 - 0.2 * rnd(i, 7), o > 0.4 ? 1 : 0); });
    S.push.forEach((a, i) => { a.visible = b > 0.15 && b < 1.1 && o < 0.1; a.place(0.38 + 0.05 * Math.sin(S.t * 9), 0.42 - i * 0.25, 0.02, 0); });
  },
  beats: [
    { at: "When a plane", sfx: [["engine", 0, 0.5]], set: "plane", cam: (k) => shot([0.05, 1.1, 0], 1.25, { from: [48, 6], k, push: 0.12 }), do(k, u, S) { S.G.plane.userData.out.position.y = 1.4 - 0.01 * k; const p = act(S, "flyer", { turn: 90, face: "calm" }); poses.sit(p); } },
    { at: "your ears can", cam: (k) => shot([0.05, 1.2, 0], 0.62, { from: [38, 4], k }), do(k, u, S) { const p = act(S, "flyer", { turn: 90, face: "worried", from: "calm", k: ramp(k, 0, 10) }); poses.sit(p); p.turn("head", 6, 4, -8); poses.ear(p, "r", 1); } },
    { at: "Behind each eardrum", set: "ear", cam: (k) => shot([0.6, 0.15, 0], 4.2, { from: [16, 6], k, push: 0.03 }), do(k, u, S) { S.bulge = 0; S.open = 0; tr(0, 0); glow(S.drum, "#ff8a5a", 0.35 * ramp(k, 2, 8) * (1 - ramp(k, 24, 34))); } },
    { at: "tiny room", cam: (k) => shot([-0.05, 0.2, 0], 2.3, { from: [-8, 4], k, push: 0.06 }), do(k, u, S) { S.bulge = 0; S.open = 0; tr(0, 0); glow(S.drum, "#000", 0); } },
    { at: "As the cabin", sfx: [["grow", 30], ["grow", 75, 0.7]], cam: (k) => shot([0.45, 0.2, 0], 2.0, { from: [18, 6], k, push: 0.07 }), do(k, u, S) { S.open = 0; S.bulge = ramp(k, 20, 105) * 1.0; tr(0, S.bulge); } },
    { at: "and sounds", set: "plane", cam: (k) => shot([0.05, 1.2, 0], 0.6, { from: [26, 3], k }), do(k, u, S) { const p = act(S, "flyer", { turn: 90, face: "dull" }); poses.sit(p); p.turn("head", 5, 0, 7 * Math.sin(k * 0.35)); poses.ear(p, "r", 1); } },
    { at: "But a narrow", set: "ear", cam: (k) => shot([-0.3, 0.0, 0], 3.0, { from: [-6, 4], k }), do(k, u, S) { S.open = 0; S.bulge = 1; tr(0, 1); } },
    { at: "to the back", cam: (k) => shot([-1.6, -1.0, 0], 2.6, { from: [-14, 2], k }), do(k, u, S) { S.open = 0; S.bulge = 1; tr(0, 1); } },
    { at: "It's usually closed", sfx: [["squish", 4]], cam: (k) => shot([-1.42, -0.78, 0], 1.6, { from: [6, 4], k }), do(k, u, S) { S.open = 0; S.bulge = 1; tr(0, 1); for (const l of S.lips) glow(l, "#ff3a3a", 0.35 * Math.sin(Math.PI * clamp(k / 26))); } },
    { at: "When you swallow", set: "plane", cam: (k) => shot([0.05, 1.2, 0], 0.62, { from: [52, 2], k, push: 0.1 }), do(k, u, S) { const o = ramp(k, 16, 28); const p = act(S, "flyer", { turn: 90, face: { open: 0.62, blink: 0.8, sad: 0.6, brows: 0.6 }, from: "dull", k: o }); poses.sit(p); p.turn("head", -9 * o); poses.toHead(p, "r", p.mouth.clone().add(V(-0.05, -0.1, 0.06)), o, 0.15); } },
    { at: "small muscles", sfx: [["squish", 10]], set: "ear", cam: (k) => shot([-1.3, -0.7, 0], 2.0, { from: [-10, 5], k }), do(k, u, S) { for (const l of S.lips) glow(l, "#000", 0); S.open = ramp(k, 10, 26); S.bulge = 1; tr(S.open, 1); } },
    { at: "the extra air", sfx: [["wind", 0, 0.6]], cam: (k) => shot([-1.1, -0.6, 0], 3.0, { from: [-12, 6], k }), do(k, u, S) { S.open = 1; S.bulge = 1 - 0.5 * ramp(k, 6, 40); tr(1, S.bulge); } },
    { at: "and the eardrum", sfx: [["pop", 17, 1.4]], cam: (k) => shot([0.45, 0.2, 0], 1.7, { from: [20, 5], k }), move: 12, do(k, u, S) { S.open = 1; S.bulge = 0.5 * (1 - outBack((k - 16) / 8)); tr(1, S.bulge); } },
    { at: "That's the pop", sfx: [["ding", 14, 0.5]], set: "plane", cam: (k) => shot([0.05, 1.14, 0], 0.95, { from: [48, 5], k, push: 0.02 }), do(k, u, S) { const p = act(S, "flyer", { turn: 90, face: "happy", from: "wow", k: ramp(k, 10, 24) }); poses.sit(p); } },
  ],
};
