---
name: realistic-3d-short
description: Make a 30-70 s vertical short with realistic 3D people, real-looking sets, cutaways and short white word captions, in the style of Zack D. Films explainers (our own people, colours and stories). A new script becomes a short plan of ready-made shots; a 30 s film renders in about 4 minutes on a normal laptop. Use it whenever the user asks for a "Zack D. Films" style video, a realistic 3D short, 3D people, a cutaway or "how it works / what happens if" animation, or a new video from a voiceover when the realistic look is wanted.
---

# Realistic 3D short

One page draws the film in headless Chrome with real lens blur, motion blur and skin light, the video chip encodes it, and the sound is calculated. People are real 3D bodies, made once by Blender. **A story is a short plan (60-90 lines) made of ready parts**: read `references/KIT.md`, copy `examples/ears/story.js`.

Read `references/STYLE_STUDY.md` before the first video: it says what makes this look work. If people files or Blender are missing, read `references/SETUP.md`.

## First message after installing
Talk simply, short lines, one question at a time.
1. Say it is installed. Check what the computer has (`references/SETUP.md`) and say in one line what is missing, with size. Download only after a yes.
2. Ask for a topic, or offer three (topic test in `references/SCRIPT_GUIDE.md`). Check the facts, then give the script in one block, ready to paste into ElevenLabs.
3. Ask: "Shall I make the voice too? Then connect ElevenLabs. Or paste this there yourself and send me the sound file."
   - **No:** stop and wait for the sound file.
   - **Yes:** show the steps for connecting in their app (at most four short lines), then wait until they say "connected". Make a short test first and say what the full voice costs in their credits. Never buy credits.
4. With the voice there: make the video with the steps below, show it, ask what to change. Then the next one, one by one.

## What stays ours
Learn the format from the reference channel, never copy its scripts, titles, shots, characters, logo or sounds, and never use its name in a video. Give our people their own faces and clothes, so that nobody takes the video for theirs.

## Steps
`SK` = this skill's folder. Run `npm install` in it once. Work in the user's project folder.

1. **Facts and words.** Check the facts with two sources. Word times: `words.json`, a list of `{w, a, b}` in seconds. Compare it with the script and list misheard words for `FIX`.
2. **People.** Look in the people folder (`assets/people`). Reuse one, or add an entry to `scripts/people.json` and make it (about 7 s each, see SETUP.md). Clothes must fit the time and place of the story: hats, colours (`tint`) and rugs hide modern clothes.
3. **Shot list.** One row per phrase: words | what changes on screen | size of the picture. Use one or two places. Each row shows the thing the voice says at that word. The first picture already moves and shows the odd thing; the last leads back to the first.
4. **Write `story.js`** from the kit. Give every story its own place, colours, person and music mood, so that no two look alike.
5. **Stills**, all in one call, one per beat (about 8 s for 14 pictures):
   `node SK/engine/render.mjs <storyDir> out/<name> --words <words.json> --stills 30,120,190 --w 400`
   Put them on one sheet and look. Two rounds should do. Finish the picture here, before the film.
6. **Film with sound**, one command:
   `node SK/engine/render.mjs <storyDir> out/<name> --words <words.json> --voice <voice.mp3>`
   It renders, calculates effects and music, puts them under the voice at -15 LUFS and writes `final.mp4` (1080x1920). It prints how far the voice stands above the rest: at least 5 LU. `--w 1440` for 2K (slower), `--spp 3` for a quick draft, `--audio` for your own finished mix.
7. **Check** the whole film: black, white and frozen frames, loudness, one picture per second on a sheet, faces and hands at full size.

## Helpers (`engine/film.js`)
- Numbers: `ramp(f, a, b)` 0 to 1 softly between two frames, `outBack` for a snap, `lerp`, `clamp`, `rnd(i, j)` fixed random.
- Things: `mat`, `box`, `cyl`, `cylX`, `ball`, `mesh`, `paint` (texture from a 2D drawing), `grain`.
- `new Person(name)`: call `idle(f, seed)` first, then `sit`, `walk(ph)`, `turn(bone, nod, turn, lean)`, `aim(bone, dir)`, `reach("arm", "l", worldPoint, elbowDirection)`, `aimHand`, `grip(side, 0..1)`, `look(point)`, `face({smile, open, brows, wide, angry, sad, frown, blink, pucker})`.
- `wear(hat, person.crown)`, `onHead(person.mouth)`, `tint("part of mesh name", r, g, b)`.
- `ctx`: `scene, cam, sun, fill, veil, ao`.

## Lessons (each one cost a round)
- Bend the body first, then place hands. Hands placed first drift away when the back moves.
- Put hats with `person.crown`, never a guessed height: every head differs.
- People were too small at first. In a talking or reacting shot the face should fill about a fifth of the width.
- Keep walls and rails below the chest of seated people. Take side walls off in cutaways.
- Strong faces look scary on real people. Values near 1 are already softened; still use 0.3-0.8.
- Air and wind: long thin streaks. Round dots look like bubbles.
- Living things seen close need three things to look real: a glowing thin edge, fibres of uneven strength, and strong blur behind. `skinCut` has all three; flat colours look like plastic.
- Compare colours on stills AND in the finished film: a file without a colour label looks too pink in some players. render.mjs writes the label.
- Contact shadows make simple sets look solid, but are worked out small for speed. Set `userData.noAO = true` on the sea and other huge flat things or the horizon gets grainy.
- Keep captions free: nothing important at 74-82 % of the height.

## Speed (Intel UHD 620, no graphics card)
14 stills: 7 s. A 29 s film at 1080x1920 with lens and motion blur: about 4 min; up to 8 min when most of it is close-ups with strong lens blur (the kit adds steps there by itself). A person: 7 s.
- Most time goes into thinking, not rendering. Reuse kit parts, give all fixes of a round in one edit, one sheet per round.
- Several videos in a row: write the next plan while the last film renders. One render at a time.
- Anything built twice belongs in `kit.js`.
