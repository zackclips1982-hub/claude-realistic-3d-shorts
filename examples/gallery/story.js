// Every ready-made part once, one second each. Run it with --stills 15,45,75,... to see what the kit offers.
import { V, ramp, lerp, rnd, surf, shot, room, studio, outdoor, skinBlock, skinCut, strand, curls, rod, things, tube, dots, smoke, arrow, sign, glow, act, poses, box, mesh, rounded, ball } from "kit";
const one = (i, o) => ({ at: i * 30, ...o });
export default {
  total: 450,
  people: { man: { file: "worker" }, girl: { file: "girl" }, boss: { file: "boss" } },
  sets(S) {
    const r = S.group("room"); room(r, {}); r.add(things.table());
    room(S.group("cell"), { wallMat: surf.concrete(), floor: surf.concrete(80, 6, 40), window: false, w: 3.4, d: 5 }); S.G.cell.userData.light = "grim";
    const st = S.group("studio"); studio(st); S.box = mesh(rounded(0.5, 0.5, 0.5, 0.04), surf.gloss("#c8281e"), 0, 0.25, 0); st.add(S.box); st.position.y = 0;
    outdoor(S.group("land"), S);
    for (let i = 0; i < 14; i++) { const h = 5 + 12 * rnd(i, 1); S.G.land.add(box(5, h, 5, surf.plain(["#c9b8a0", "#a7b4bd", "#b98f78"][i % 3]), -34 + i * 5.4, h / 2, -26 - 9 * rnd(i, 2))); }
    const k = S.group("skin"); S.skin = skinBlock(k, {}); S.tw = things.tweezers(); k.add(S.tw);
    const t = S.group("things"); studio(t, "#e0a94a", -3); S.items = [things.knife(), things.glassOf(), things.phone(), things.bulb()]; S.items.forEach((o, i) => { o.position.set((i % 2 ? 0.1 : -0.12), i < 2 ? 0.16 : -0.08, 0); t.add(o); });
    const fx = S.group("fx"); studio(fx, "#3a4a66", -3); S.tube = tube([[-1, -0.6, 0], [-0.3, 0.1, 0.1], [0.3, -0.1, 0], [0.9, 0.6, 0]], 0.09, surf.wet("#c3202c")); S.dots = dots(60, 0.03, "#ffe14a", 1.2); S.smoke = smoke(30, "#7dff6a", 0.5); S.arrow = arrow("#8fd0ff", 0.6); S.sign = sign(0.35); S.sign.position.set(0, 1.1, 0.3); fx.add(S.tube, S.dots, S.smoke, S.arrow, S.sign);
    const c = S.group("cut"); S.cut = skinCut(c); S.hair = strand(); S.hair.position.set(0, -0.42, 0.045); S.rods = [rod(), rod()]; c.add(S.hair, ...S.rods);
  },
  beats: [
    one(0, { set: "room", cam: (k) => shot([0, 1.1, -0.6], 1.5, { k, from: [10, 6] }), do(k, u, S) { const p = act(S, "man", { at: [0, 0, -0.75], face: "think" }); p.turn("spine_02", 10); poses.hands(p, [0.25, 0.8, -0.2], [-0.25, 0.8, -0.2]); } }),
    one(1, { set: "cell", cam: (k) => shot([0, 1.35, 0], 1.3, { k, from: [-14, 10], roll: 0.06 }), do(k, u, S) { poses.panic(act(S, "man", { face: "scared" }), S.f); } }),
    one(2, { cam: (k) => shot([0, 1.0, 0.4], 3.4, { k, from: [0, 14] }), do(k, u, S) { poses.point(act(S, "man", { face: "wow" }), "r", [-1.6, 1.9, 1]); poses.walk(act(S, "girl", { at: [0.8, 0, 0.6], turn: -30, face: "worried" }), S.f); } }),
    one(3, { set: "studio", light: "studio", cam: (k) => shot([0, 1.35, 0], 0.8, { k, from: [-18, 3] }), do(k, u, S) { S.box.visible = false; poses.thumbsUp(act(S, "girl", { face: "happy" }), "r"); } }),
    one(4, { cam: (k) => shot([0, 0.9, 0], 2.4, { k, from: [30, 8] }), do(k, u, S) { S.box.visible = false; const p = act(S, "boss", { at: [0, 0, 0], turn: 20, face: "calm" }); void p; } }),
    one(5, { set: "land", cam: (k) => shot([0, 1.0, 0], 2.8, { k, from: [40, 5] }), do(k, u, S) { poses.run(act(S, "man", { turn: 50, face: "scared" }), S.f); } }),
    one(6, { set: "skin", cam: (k) => shot([0.1, 0, 0], 2.6, { k, from: [8, 14] }), do(k, u, S) { S.skin.bump(0); S.skin.red(0); S.tw.visible = false; } }),
    one(7, { cam: (k) => shot([0.1, 0.1, 0], 2.2, { k, from: [-6, 8] }), do(k, u, S) { S.skin.bump(0.42, 0.1, 0.6); S.skin.red(1); S.tw.visible = true; S.tw.position.set(0.2, 0.45, -0.1); S.tw.close(u); } }),
    one(8, { set: "things", cam: (k) => shot([0, 0.05, 0], 0.7, { k, from: [12, 14] }), do() {} }),
    one(9, { set: "fx", cam: (k) => shot([0, 0.3, 0], 2.9, { k, from: [0, 4] }), do(k, u, S) { S.tube.grow(ramp(k, 0, 25)); S.dots.each((i, set) => { const c = S.tube.userData.curve.getPoint((rnd(i, 1) + S.t * 0.4) % 1); set(c.x + 0.16 * (rnd(i, 2) - 0.5), c.y + 0.16 * (rnd(i, 3) - 0.5), c.z + 0.12); }); S.smoke.rise(S.f, [0.6, -0.8, 0], { up: 1.2 }); S.arrow.place(-0.6, 0.6, 0.2, -30); S.sign.set(`0${Math.floor(k / 6)}:00`); } }),
    one(10, { set: "cell", light: "danger", cam: (k) => shot([0, 0.2, 0.5], 2.6, { k, from: [15, 35] }), do(k, u, S) { poses.lie(act(S, "girl", { at: [0.8, 0, 0.5], face: "asleep" }), 0.12); } }),
    one(11, { set: "studio", light: "studio", cam: (k) => shot([0, 0.3, 0], 1.3, { k, from: [30, 20] }), do(k, u, S) { S.box.visible = true; glow(S.box, "#ffd040", ramp(k, 0, 15)); } }),
    one(12, { set: "cut", cam: (k) => shot([0.1, -0.2, 0], 3.2, { k, from: [-14, 28], blur: 3 }), do(k, u, S) { S.cut.bump(0.1 * u, 0.12); S.cut.red(0.5 * u); S.cut.hairs((x, z, i) => (i % 3 ? 1 : 0.1)); S.hair.set(0.3 + 0.5 * u, curls.spiral); S.rods.forEach((r) => { r.visible = false; }); } }),
    one(13, { cam: (k) => shot([0.1, -0.2, 0], 2.6, { k, from: [10, 22], blur: 5 }), do(k, u, S) { S.cut.bump(0.25, 0.12); S.cut.red(0.95); S.hair.set(1.27, curls.spiral); S.rods.forEach((r) => { r.visible = true; }); S.rods[0].lean(-0.12, -0.2, 0.15, 11); S.rods[1].lean(0.42, -0.35, 0.17, 24); } }),
    one(14, { flip: true, cam: (k) => shot([0.1, -0.2, 0], 2.8, { k, from: [8, 21], blur: 5 }), do(k, u, S) { S.cut.bump(0); S.cut.red(0.3, 0.5); S.hair.set(1.1, curls.hook, { angle: 88 }); S.rods.forEach((r) => { r.visible = false; }); } }),
  ],
};
void V; void lerp; void ball;
