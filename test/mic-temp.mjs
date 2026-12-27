// Temporary: how loud the Mac really is after a page used the microphone, and what brings the sound back.
import { execSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lines = () => readFileSync("out.txt", "utf8").split("\n").filter((l) => l.includes("Peak_level"));
createServer((q, r) => { r.setHeader("Content-Type", "text/html"); r.end("<button id=b style='width:300px;height:200px'>go</button>"); }).listen(5199, "127.0.0.1");
const drv = spawn("safaridriver", ["-p", "4455"], { stdio: "inherit" });
await wait(2000);
const wd = async (m, p, b) => { const j = await (await fetch(`http://127.0.0.1:4455${p}`, { method: m, body: b ? JSON.stringify(b) : undefined })).json(); if (j.value?.error) throw new Error(j.value.error + " " + j.value.message); return j.value; };
const s = await wd("POST", "/session", { capabilities: { alwaysMatch: { browserName: "safari", "webkit:WebRTC": { DisableInsecureMediaCapture: true } } } });
const S = `/session/${s.sessionId}`;
/** Runs `body` (async) in a real click. */
async function go(body) {
  await wd("POST", `${S}/execute/sync`, { script: `window.r = undefined; b.onclick = async () => { try { r = (await (async () => { ${body} })()) ?? "ok"; } catch (e) { r = String(e); } };`, args: [] });
  const el = await wd("POST", `${S}/element`, { using: "css selector", value: "#b" });
  await wd("POST", `${S}/element/${Object.values(el)[0]}/click`, {});
  for (let i = 0; i < 80; i++) { const r = await wd("POST", `${S}/execute/sync`, { script: "return window.r", args: [] }); if (r) return r; await wait(100); }
  return "no answer";
}
const load = () => wd("POST", `${S}/url`, { url: "http://127.0.0.1:5199/" });
const TONE = `const o = c.createOscillator(), g = c.createGain(); g.gain.value = 0.5; o.connect(g); g.connect(c.destination); if (c.state !== "running") await c.resume(); o.start(); o.stop(c.currentTime + 1.2); return c.state + "/" + c.sampleRate;`;
async function level(name, body = "") {
  const from = lines().length;
  const r = await go(`${body} const c = window.c ??= new AudioContext(); ${TONE}`);
  await wait(1700);
  const out = lines().slice(from).map((l) => Number(l.split("=")[1])).filter(Number.isFinite);
  console.log(`LEVEL ${Math.max(-200, ...out).toFixed(1)} dB  ${name}  (${r})`);
}
const micOn = (ec) => go(`window.m = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: ${ec} } }); return "on";`);
const OFF = `window.m.getTracks().forEach((t) => t.stop());`;
const kill = (what) => { try { execSync(`pkill -9 -f ${what}`); } catch {} };
const reset = async () => { kill("com.apple.WebKit.GPU"); await wait(1500); await load(); await level("  reset"); };
const NEW = "window.c = new AudioContext();";
const CAPTURE = `const x = window.x ??= new AudioContext({ sampleRate: 16000 }); await x.resume(); window.src = x.createMediaStreamSource(window.m); window.n = x.createAnalyser(); src.connect(n);`;
async function session(ec, off, before = "") {
  await reset(); if (before) await go(before);
  await micOn(ec); await go(CAPTURE); await level("  mic on"); await wait(3000); await go(off);
}
await load(); await level("fresh");
await session(true, OFF); await wait(4000); await level("A plain: 5 s after");
await wait(25000); await level("A plain: 35 s after"); await load(); await level("A plain: then a reload");
kill("com.apple.WebKit.GPU"); await wait(1500); await level("A plain: Safari's sound process restarted, same page", NEW);
await session(true, `await window.m.getTracks()[0].applyConstraints({ echoCancellation: false }); await new Promise((r) => setTimeout(r, 3500)); ${OFF}`); await wait(5000); await level("B echo cancelling off for 4 s before the mic closes");
await session(true, `await c.suspend(); await x.suspend(); ${OFF}`); await wait(5000); await level("C contexts suspended first");
await session(true, `await c.close(); await x.close(); window.x = undefined; ${OFF}`); await wait(5000); await level("D contexts closed first, new one after", NEW);
await session(true, `${OFF} await x.close(); window.x = undefined;`); await wait(5000); await level("E mic's context closed after");
await session(true, OFF, `navigator.audioSession.type = "play-and-record";`); await go(`navigator.audioSession.type = "playback";`); await wait(5000); await level("F audioSession types");
await session(false, OFF); await wait(5000); await level("G never any echo cancelling");
await reset(); await micOn(true); await wait(3000); await go(OFF); await wait(5000); await level("H nothing played during the mic, first sound after", NEW);
await micOn(false); await wait(4500); await go(OFF); await wait(4000); await level("I then the mic opened again without echo cancelling for 4.5 s and closed");
await wd("DELETE", S); await wait(1500);
drv.kill(); process.exit(0);
