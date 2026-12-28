// Sound without any downloads: effects and a quiet music bed are calculated here, ffmpeg mixes them under the voice.
// usage: node sound.mjs <cues.json> <voice file or "none"> <mix.wav>     cues.json is written by render.mjs: { total, name, cues: [{ f, s, v }] }
import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
const R = 48000, TAU = 2 * Math.PI, noise = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 1073741823.5 - 1); })();
// each effect: seconds, and a function of (time, 0..1 position, state) -> sample
const low = (st, x, hz, k = "l") => (st[k] = (st[k] ?? 0) + (x - (st[k] ?? 0)) * Math.min(1, (TAU * hz) / R));
const band = (st, x, a, b, k = "b") => low(st, x, b, k + 1) - low(st, x, a, k + 2);
const tone = (st, hz, k = "p") => Math.sin((st[k] = (st[k] ?? 0) + (TAU * hz) / R));
export const FX = {
  whoosh: [0.42, (t, u, s) => band(s, noise(), 250, 700 + 2600 * Math.sin(Math.PI * u)) * Math.sin(Math.PI * u) ** 2 * 1.5],
  pop: [0.13, (t, u, s) => tone(s, 260 + 900 * u) * Math.exp(-t * 34) * 0.9],
  thud: [0.5, (t, u, s) => tone(s, 95 * Math.exp(-t * 6) + 38) * Math.exp(-t * 9) + band(s, noise(), 60, 400) * Math.exp(-t * 30) * 0.8],
  click: [0.05, (t, u, s) => (band(s, noise(), 1500, 7000) * 1.6 + tone(s, 2100) * 0.3) * Math.exp(-t * 130)],
  metal: [1.1, (t, u, s) => (tone(s, 1870, "a") * 0.5 + tone(s, 2790, "c") * 0.32 + tone(s, 4210, "d") * 0.2) * Math.exp(-t * 6) * 0.5 + band(s, noise(), 2000, 9000) * Math.exp(-t * 70)],
  cut: [0.3, (t, u, s) => band(s, noise(), 1800, 7500) * Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(t * 190)) * 0.9],
  squish: [0.4, (t, u, s) => band(s, noise(), 150, 500 + 900 * Math.abs(Math.sin(t * 23))) * Math.sin(Math.PI * u) * (0.5 + 0.5 * Math.sin(t * 61)) * 2],
  grow: [0.9, (t, u, s) => (tone(s, 120 + 260 * u * u) * 0.35 + band(s, noise(), 200, 900) * 0.5) * Math.sin(Math.PI * u)],
  water: [1.6, (t, u, s) => band(s, noise(), 400, 2600) * (0.7 + 0.3 * Math.sin(t * 17 + 3 * Math.sin(t * 7))) * Math.min(1, u * 8, (1 - u) * 4) * 0.8],
  wind: [2.4, (t, u, s) => band(s, noise(), 120, 500 + 300 * Math.sin(t * 2.2)) * Math.sin(Math.PI * u) * 1.1],
  engine: [2.4, (t, u, s) => (tone(s, 58, "a") * 0.5 + tone(s, 87.4, "c") * 0.3 + low(s, noise(), 220) * 1.6) * Math.min(1, u * 6, (1 - u) * 6) * 0.7],
  fire: [1.8, (t, u, s) => (low(s, noise(), 500) * 1.2 + (noise() > 0.9992 ? noise() * 3 : 0)) * Math.min(1, u * 6, (1 - u) * 4)],
  alarm: [1.2, (t, u, s) => Math.sign(tone(s, Math.floor(t / 0.3) % 2 ? 660 : 880)) * 0.16 * Math.min(1, (1 - u) * 10)],
  ding: [1.3, (t, u, s) => (tone(s, 1318, "a") + 0.5 * tone(s, 2637, "c")) * Math.exp(-t * 4.2) * 0.4],
  heart: [0.9, (t, u, s) => tone(s, 52) * (Math.exp(-(((t - 0.08) / 0.05) ** 2)) + 0.7 * Math.exp(-(((t - 0.36) / 0.06) ** 2)))],
  zap: [0.45, (t, u, s) => band(s, noise(), 900, 6000) * (Math.sin(t * 380) > 0 ? 1 : 0.15) * Math.exp(-t * 6)],
  step: [0.16, (t, u, s) => band(s, noise(), 90, 900) * Math.exp(-t * 34) * 1.6],
  riser: [1.6, (t, u, s) => (tone(s, 160 + 520 * u ** 2) * 0.22 + band(s, noise(), 500, 1200 + 5000 * u) * 0.5) * u ** 2],
};
const wav = (file, x) => { const b = Buffer.alloc(44 + x.length * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-1, Math.min(1, x[i])) * 32767, 44 + i * 2); fs.writeFileSync(file, b); };
export const mix = (cueFile, voice, out) => {
  const { total, name, cues, mood = "curious" } = JSON.parse(fs.readFileSync(cueFile, "utf8")), n = Math.ceil((total / 30) * R), fx = new Float32Array(n), bed = new Float32Array(n), seed = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  for (const c of cues) { const e = FX[c.s]; if (!e) throw new Error(`unknown sound "${c.s}". Known: ${Object.keys(FX).join(", ")}`); const st = {}, a = Math.max(0, Math.round((c.f / 30) * R)), L = Math.round(e[0] * R); for (let i = 0; i < L && a + i < n; i++) fx[a + i] += e[1](i / R, i / L, st) * (c.v ?? 1) * 0.5 * Math.min(1, (L - i) / 200); }
  // music: slow soft chords with a light pulse; key, tempo and order come from the story's name, so no two are the same
  const scale = { curious: [0, 2, 3, 7, 10], bright: [0, 2, 4, 7, 9], dark: [0, 1, 3, 7, 8] }[mood], root = 98 * 2 ** ((seed % 9) / 12), bar = 2.2 + (seed % 7) * 0.13, hz = (k) => root * 2 ** (scale[((k % 5) + 5) % 5] / 12 + Math.floor(k / 5));
  for (let b = 0; b * bar < total / 30; b++) { const base = [0, 3, 1, 4, 2][(b * (1 + (seed % 3)) + seed) % 5]; for (const [j, v] of [[0, 0.5], [2, 0.3], [4, 0.24], [7, 0.12]]) { const h = hz(base + j), a = Math.floor(b * bar * R), L = Math.floor(bar * 1.5 * R); for (let i = 0; i < L && a + i < n; i++) { const u = i / L, t = i / R; bed[a + i] += v * 0.2 * Math.sin(Math.PI * u) ** 1.3 * (Math.sin(TAU * h * t) + 0.35 * Math.sin(TAU * h * 1.003 * t) + 0.16 * Math.sin(TAU * 2 * h * t)); } } for (let p = 0; p < 4; p++) { const h = hz(base + 5 + ((seed * (p + 1) + b * 3) % 5)) * 2, a = Math.floor((b + p / 4) * bar * R); for (let i = 0; i < R * 0.7 && a + i < n; i++) { const t = i / R; bed[a + i] += 0.05 * Math.exp(-t * 6) * Math.sin(TAU * h * t + 0.8 * Math.sin(TAU * 2 * h * t) * Math.exp(-t * 9)); } } }
  const F = out.replace(/\.wav$/, ""), secs = String(total / 30); wav(F + "-fx.wav", fx); wav(F + "-bed.wav", bed); const ff = (a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
  if (voice && voice !== "none") ff(["-i", voice, "-i", F + "-fx.wav", "-i", F + "-bed.wav", "-filter_complex", "[0:a]aresample=48000,aformat=channel_layouts=mono,loudnorm=I=-16:TP=-2:LRA=7,aresample=48000,apad,asplit=2[v][k];[1:a]volume=0.95[f];[2:a]volume=0.85[b];[f][b]amix=2:normalize=0[u];[u][k]sidechaincompress=threshold=0.03:ratio=4:attack=15:release=260[d];[d]asplit=2[d1][d2];[v]asplit=2[v1][v2];[v1][d1]amix=2:normalize=0[m]", "-map", "[m]", "-t", secs, F + "-raw.wav", "-map", "[v2]", "-t", secs, F + "-voice.wav", "-map", "[d2]", "-t", secs, F + "-under.wav"]);
  else ff(["-i", F + "-fx.wav", "-i", F + "-bed.wav", "-filter_complex", "[0:a][1:a]amix=2:normalize=0,volume=1", "-t", secs, F + "-raw.wav"]);
  // one steady gain to -15 LUFS (with a voice) and a peak limit; no pumping
  const lufs = (x) => +/I:\s+(-?[\d.]+) LUFS\s+Threshold/.exec(spawnSync("ffmpeg", ["-hide_banner", "-i", x, "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8" }).stderr.split("Summary:")[1])[1], has = voice && voice !== "none";
  ff(["-i", F + "-raw.wav", "-af", `volume=${(has ? -18 : -25) /* two equal channels add 3 */ - lufs(F + "-raw.wav")}dB,alimiter=limit=0.82:level=0,pan=stereo|c0=c0|c1=c0`, "-ar", "48000", out]);
  if (has) { const d = lufs(F + "-voice.wav") - lufs(F + "-under.wav"); console.log(`voice is ${d.toFixed(1)} LU above music and effects${d < 5 ? "  <-- TOO CLOSE, lower the effect volumes" : ""}`); }
  return out;
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const [a, b, c] = process.argv.slice(2); console.log("sound ready:", mix(a, b, c)); }
