# Claude Realistic 3D Shorts

![Pictures from videos made with this skill](media/banner.jpg)

A free Claude skill that turns a script into a realistic 3D "how it works" short: real-looking people, inside-the-body views, gliding cameras, lens blur, captions, sound effects and music.

Everything is rendered on your own computer. No AI video generator, no graphics card, no paid software. A 30-second video renders in about **4 minutes** on a normal laptop, up to 8 with many blurry close-ups.

![Preview](media/preview.gif)

## Install

Copy this line and send it to Claude Code:

```
Install this skill: https://github.com/zackclips1982-hub/claude-realistic-3d-shorts
```

Claude installs it, checks what your computer needs, and asks you for a topic. That is all.

## How it goes

1. **You give a topic.** Or let Claude suggest three.
2. **Claude checks the facts and writes the script**, ready to paste into ElevenLabs.
3. **The voice.** Send Claude the sound file, or connect your own ElevenLabs account and let Claude make it.
4. **Claude makes the video:** scenes, camera, captions, effects and music, all timed to the voice.
5. **You say what to change.** Then the next one.

## What's inside

| Path | What it is |
|---|---|
| `SKILL.md` | The skill: every step from topic to finished video |
| `references/KIT.md` | All ready-made parts: places, people, poses, cameras, inside views, sounds |
| `references/SCRIPT_GUIDE.md` | How to write a script people watch to the end, with four story shapes |
| `references/STYLE_STUDY.md` | What makes this kind of short work: cameras, colours, cuts, captions |
| `references/SETUP.md` | What your computer needs, and how to make new people |
| `engine/` | The renderer, the kit, the close-up skin and the sound maker |
| `examples/ears/` | A complete video as a plan of about 60 lines: why ears pop on a plane |
| `examples/gallery/` | Every ready-made part, once |
| `assets/people/` | Six 3D people, ready to act |

## What you need

- Claude Code, which comes with a paid Claude plan
- [Node.js](https://nodejs.org) 18 or newer, [ffmpeg](https://ffmpeg.org) and Google Chrome
- A voice: ElevenLabs or your own recording

Tested on Windows 11 with a small laptop chip (Intel UHD 620). Mac and Linux should work but are not tested yet.

## By hand

1. Copy this folder to `~/.claude/skills/realistic-3d-short/`.
2. Run `npm install` inside it.
3. Test it: `node engine/render.mjs examples/ears out/test --stills 25,75,170`
4. In Claude Code, say: *"Use the realistic 3D short skill and make a video about ..."*

## Notes

- Use your own stories, voices and characters. Learn from big channels, never copy them.
- Check facts before you post, above all about health and safety.
- This is an independent project. It is not connected to Anthropic, ElevenLabs or any YouTube channel.

## License

Code and guides: MIT (see `LICENSE`). The people were made with MakeHuman / MPFB and its CC0 asset pack.
