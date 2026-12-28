// usage:
//   node render.mjs <storyDir> <outDir> --stills 10,200,900 [--w 540]        look at single frames (jpg)
//   node render.mjs <storyDir> <outDir> [--w 1440] [--voice voice.mp3]       the whole film with sound -> <outDir>/final.mp4
// storyDir holds story.js. The page draws with three.js in headless Chrome and hands frames straight to the video chip.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), [dir, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i < 0 ? d : rest[i + 1]; };
const up = (d) => { while (!fs.existsSync(path.join(d, "node_modules/three"))) { const p = path.dirname(d); if (p === d) return null; d = p; } return d; };
const root = up(process.cwd()) ?? up(here); if (!root) throw new Error("three.js not found: run this from the project root (npm i three)"); const nm = path.join(root, "node_modules");
// people: next to the engine, else in the project (an installed skill does not carry them)
const pdir = [path.join(here, "../assets/people"), path.join(root, "skills/realistic-3d-short/assets/people")].find((d) => fs.existsSync(d)) ?? here;
const stills = opt("stills"), W = +opt("w", stills ? 540 : 1080), H = Math.round(W * 16 / 9), people = path.resolve(opt("people", pdir)), story = path.resolve(dir), words = path.resolve(opt("words", path.join(story, "words.json"))), chrome = opt("chrome", process.env.CHROME ?? ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => fs.existsSync(p)) ?? "google-chrome"), tmp = opt("tmp", path.join(out, "tmp"));
fs.mkdirSync(tmp, { recursive: true }); let done; const fin = new Promise((r) => (done = r)), t0 = Date.now();
const roots = { "/nm/": nm, "/people/": people, "/story/": story, "/engine/": here }, types = { ".js": "text/javascript", ".glb": "model/gltf-binary", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png" };
const page = `<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/nm/three/build/three.module.js","three/addons/":"/nm/three/examples/jsm/","film":"/engine/film.js","kit":"/engine/kit.js"}}</script><script type="module">
const post=(p,b)=>fetch(p,{method:"POST",body:b});window.addEventListener("unhandledrejection",e=>post("/done",JSON.stringify({error:String(e.reason?.stack||e.reason)})));window.addEventListener("error",e=>post("/done",JSON.stringify({error:String(e.error?.stack||e.message)})));
const ce=console.error;console.error=(...a)=>{post("/log",a.map(String).join(" ").slice(0,1500));ce(...a)};
try{const F=await import("film"),M=await import("/story/story.js"),w=await(await fetch("/words.json")).json(),S=M.default?(await import("kit")).make(M.default,w):M;await post("/cues",JSON.stringify({total:S.TOTAL,name:"${path.basename(story)}",cues:S.cues??[],mood:S.mood}));await F.film({W:${W},H:${H},from:${+opt("from", 0)},to:${opt("to") ? +opt("to") : "S.TOTAL"},stills:${stills ? `[${stills}]` : "null"},build:S.build,frame:S.frame,words:F.captions(w,S.FIX),spp:${+opt("spp", 6)},post});}catch(e){await post("/done",JSON.stringify({error:String(e.stack||e)}));}</script>`;
const server = http.createServer((q, s) => {
  const u = new URL(q.url, "http://x"), p = decodeURIComponent(u.pathname);
  if (q.method === "POST") { const b = []; q.on("data", (d) => b.push(d)); q.on("end", () => { const d = Buffer.concat(b); if (p === "/video") fs.writeFileSync(path.join(tmp, "v.h264"), d); if (p === "/still") fs.writeFileSync(path.join(out, `s_${u.searchParams.get("f")}.jpg`), d); if (p === "/cues") fs.writeFileSync(path.join(out, "cues.json"), d); if (p === "/log") console.log("page:", d.toString()); s.end("ok"); if (p === "/done") done(JSON.parse(d.toString())); }); return; }
  if (p === "/") { s.setHeader("content-type", "text/html"); return s.end(page); } if (p === "/words.json") { s.setHeader("content-type", types[".json"]); return s.end(fs.readFileSync(words)); }
  for (const k in roots) if (p.startsWith(k)) { const f = path.join(roots[k], p.slice(k.length)); if (f.startsWith(roots[k]) && fs.existsSync(f)) { s.setHeader("content-type", types[path.extname(f)] ?? "application/octet-stream"); return fs.createReadStream(f).pipe(s); } }
  s.statusCode = 404; s.end();
}).listen(0, "127.0.0.1"); await new Promise((r) => server.on("listening", r));
// the graphics chip is shared with other renders: take turns when the project has scripts/gpu.mjs
let gpu = null; const gp = path.join(path.dirname(nm), "scripts/gpu.mjs"); if (fs.existsSync(gp)) { gpu = await import("file:///" + gp.replace(/\\/g, "/")); await gpu.takeGpu(stills ? "stills" : "render"); }
const c = spawn(chrome, ["--headless=new", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : []), "--enable-gpu", "--ignore-gpu-blocklist", "--no-first-run", `--user-data-dir=${path.resolve(tmp, "profile")}`, `http://127.0.0.1:${server.address().port}/`], { stdio: "ignore" });
const res = await Promise.race([fin, new Promise((r) => setTimeout(() => r({ error: "timeout" }), 1000 * +opt("timeout", 900)))]); c.kill(); gpu?.freeGpu(); server.close();
console.log(JSON.stringify(res), ((Date.now() - t0) / 1000).toFixed(1) + " s"); if (res.error) process.exit(1);
if (!stills) { let a = opt("audio"); const whole = !opt("from") && !opt("to"); if (!a && whole && JSON.parse(fs.readFileSync(path.join(out, "cues.json"), "utf8")).cues.length) a = (await import("./sound.mjs")).mix(path.join(out, "cues.json"), opt("voice", "none"), path.join(out, "mix.wav")); execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "30", "-i", path.join(tmp, "v.h264"), ...(a ? ["-i", a, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "256k"] : []), "-c:v", "copy", /* say which colours these are, or some players show skin too pink */ "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0", "-movflags", "+faststart", path.join(out, "final.mp4")]); console.log("film ready:", path.join(out, "final.mp4")); }
process.exit(0);
