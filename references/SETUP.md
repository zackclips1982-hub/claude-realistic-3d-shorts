# Setup

## Needed to make videos
| What | Check | If missing |
|---|---|---|
| Node.js 18 or newer | `node -v` | nodejs.org |
| ffmpeg | `ffmpeg -version` | ffmpeg.org |
| Google Chrome | start it | google.com/chrome |
| three.js 0.169 | folder `node_modules/three` in the project | `npm i three@0.169` (about 30 MB) |

Ask the user before downloading, naming file, source and size. Any laptop from the last eight years works; a graphics card is not needed, only faster.
Chrome in an unusual place: set the environment variable `CHROME` or pass `--chrome <path>`.

Test: `node SK/engine/render.mjs SK/examples/ears out/test --stills 25,75,170` must give three pictures in about ten seconds.

## Word times
The kit needs `words.json`: `[{ "w": "When", "a": 0.10, "b": 0.28 }, ...]` in seconds. ElevenLabs can return times with the voice. Otherwise use any speech-to-text with word times (whisper.cpp: `-ml 1 -sow -oj`).
No voice yet? Make rough times: 0.12 s + 0.045 s per letter for a word, 0.3 s pause after a full stop. Replace them later; the story needs no change.

## New people (optional)
Finished ones are in `assets/people`: boss, brunel, girl, lady, miss, worker. For more you need Blender 5 (blender.org), the add-on MPFB 2 and the pack `makehuman_system_assets_cc0.zip` (makehumancommunity.org, CC0).
1. Add an entry to `scripts/people.json`. `body` values go from 0 to 1: gender (1 = man), age (0.5 = about 25, 0.8 = old), muscle, weight, height, proportions, race. Adults only for clothes that show skin.
2. `blender --background --python SK/scripts/make_people.py -- SK/assets/people NAME` (about 7 s each). Blender must find MPFB: set `BLENDER_USER_RESOURCES` if the add-on lives in its own folder.

Parts to choose from
- clothes: male_casualsuit01-06, male_elegantsuit01, male_worksuit01, female_casualsuit01-02, female_elegantsuit01, female_sportsuit01, fedora01, fedora_cocked, shoes01-06
- hair: short01-04, bob01-02, long01, braid01, ponytail01, afro01
- eyebrows: eyebrow001-012; eyelashes: eyelashes01-04
- skin: young, middleage or old + african, asian or caucasian + male or female, for example `old_asian_male`
- eye: blue, bluegreen, brown, brownlight, deepblue, green, grey, ice, lightblue

## If something fails
- "three.js not found": run the command from the project folder that holds `node_modules`.
- A person does not load: the name must match a `.glb` in the people folder, or pass `--people <folder>`.
- `cue "..." is not in the words`: the voice says it differently; copy the words from `words.json`.
- `timeout`: close other programs that use the graphics chip, or pass `--timeout 1800`.
