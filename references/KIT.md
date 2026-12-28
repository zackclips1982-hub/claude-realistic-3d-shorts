# The kit: a new story as a short plan

`engine/kit.js` holds ready-made places, inside views, things, poses, cameras and lights. A 30 s story is 60-90 lines.
Start by copying `examples/ears/story.js`. `examples/gallery/story.js` shows every part once.

## Plan
```js
import { shot, room, act, poses, surf } from "kit";
export default {
  people: { dad: { file: "worker", tint: { hair: [1, .8, .6] } } },   // files in assets/people
  mood: "curious",                       // music: curious | bright | dark
  sets(S) { room(S.group("kitchen"), {}); },   // build everything once
  beats: [
    { at: "When you", set: "kitchen", sfx: [["thud", 10, 0.6]],
      cam: (k, u, S) => shot([0, 1.3, 0], 0.8, { k, from: [20, 5] }),
      do(k, u, S) { const p = act(S, "dad", { face: "scared", from: "calm", k: u }); poses.panic(p, S.f); } },
  ],
};
```
- `at`: the words spoken at that moment. The kit finds their time itself (always searching forward), so a new voice needs no new numbers. An unknown phrase stops with a clear error.
- `set`: left out = same place, and the camera **glides** there in `move` frames (18). Another place = cut with a short fast pan and a whoosh. `cut: true` forces a cut; `whip: 0` switches the pan and whoosh off. `flip: true` turns the picture like a card into this beat: good for "but do this instead".
- `k` = frames since the beat began, `u` = 0..1 through the beat. Everything must follow from `k`, `u`, `S.f` or `S.t` only, because stills jump.
- Without `do`, the last beat's `do` runs on. Without `light`, the place brings its own.
- `light`: studio, day, room, night, danger, inside, flesh, grim. `shake: 0.03` for an impact. `always(f, S)` runs every frame, for things that never stop.

## Camera
`shot(point, size, { k, from: [round, up], push, orbit, fov, blur, roll })`. `size` = metres seen from top to bottom; lens blur follows from it.
`SIZE`: eye .16, face .42, bust .75, waist 1.15, body 2.3, wide 4.5. `from: [0, 0]` looks from +z, `[90, 0]` from +x. Keep `k` in it so that the picture never stands still.

## Places
- `studio(g, color, floor)`: plain background, for one object, a hand or a person. Fastest and clearest. `floor: -3` = things float.
- `room(g, { wall, floor, window, w, d, h, wallMat })`, `cabin(g)` (plane, bus, train; seat at [0, 0, 0] facing +x: `turn: 90`, then `poses.sit(p)`), `outdoor(g, S)` (grass and sky; add `box` houses).

## Inside views
- `cutaway(g, outline, holes, { front, back, depth })`: any block cut open. Points are [x, y] and get smoothed. Works for ears, lungs, pipes, walls, locks, soil. Put moving parts at z -0.05 to -0.4. Spaces that belong together are ONE hole with a wall placed inside it.
- `skinCut(g, { dark, tone, pale, inside, hairs, depth })`: skin seen very close, cut open towards the camera with a glowing edge. The most real-looking inside view: use it for hair, splinters, bites, burns, pimples. Gives `bump(height, x, radius)`, `red(0..1, radius)`, `edge(0..1)`, `hairs((x, z, i) => 0..1)` (shave and regrow). Cut at z = 0, surface at y = 0. Look with `shot(..., 2.5 to 3.5, { from: [-15..15, 20..30], blur: 3 to 5 })`.
- `strand()`: one thick rough hair, root or worm. `.set(length, curls.spiral | hook | straight, { angle, r0, r1 })` every frame: a longer length = it grows; mix two curves = it uncurls. `.tip` = its end.
- `rod()`: steel tip with a real shine; two of them are tweezers. `.lean(x, y, z, degrees)`.
- `skinBlock(g)` (cheaper, shows the fat layer and roots) gives `bump(height, x, radius)`, `red(0..1)`, `top(x, z)`.
- `tube(points, r, material)` with `.grow(0..1)`; its curve: `.userData.curve.getPoint(t)`.
- `dots(n, r, color)` with `.each((i, set) => set(x, y, z, size))`: air, blood, germs. `smoke(n, color).rise(f, from, {...})`. `arrow(color, size).place(x, y, z, degrees)`. `sign(height, color).set("15:00")`. `glow(thing, color, 0..1)`: the part being named.

## Things and surfaces
`things`: knife, tweezers (`.close(k)`), glassOf(color), table, phone, bulb. Build others from `rounded(w, h, d, r)`, `cyl`, `ball`, `tube`: rounded edges catch light and look real, sharp boxes look like toys.
`surf`: wood, concrete, cloth, steel, dark, gloss, plain, glass, wet, flesh(hue, light, colour).

## People
`act(S, name, { at, turn, face, from, k, seed })` first, then a pose: `sit, panic, toHead, ear, point, hands, walk, run, thumbsUp, lie`. Then `p.turn("head", nod, turn, lean)` or `p.look(point)`.
Faces: calm, happy, laugh, worried, scared, pain, angry, wow, think, asleep, dull, or your own mix. `open` above 0.7 tears the mouth.
Touch with the hand on the camera's side: seen from the person's right, use `"r"`.

## Sound names for `sfx`
whoosh pop thud click metal cut squish grow water wind engine fire alarm ding heart zap step riser. `[name, frames after the beat starts, volume]`.

## Adding a part
Missing something twice? Add it to `kit.js` with a line here. That is how the next video gets faster.
