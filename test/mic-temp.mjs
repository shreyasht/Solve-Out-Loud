// Temporary: how loud the Mac really is after a page used the microphone, and what brings the sound back.
import { spawn } from "node:child_process";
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
  for (let i = 0; i < 40; i++) { const r = await wd("POST", `${S}/execute/sync`, { script: "return window.r", args: [] }); if (r) return r; await wait(100); }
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
await load(); await level("fresh page");
for (const [name, ec, body] of [
  ["echo cancelling on", true, ""],
  ["echo cancelling off", false, ""],
]) {
  await load(); await level(`${name}: before`); await micOn(ec); await level(`${name}: mic on, old context`);
  await level(`${name}: mic on, new context`, "window.c = new AudioContext();");
  await go(OFF); await level(`${name}: mic off`); await wait(8000); await level(`${name}: mic off, 10 s later`);
  await level(`${name}: old context closed, new one`, "await window.c.close(); window.c = new AudioContext();");
  await level(`${name}: audioSession playback`, `navigator.audioSession.type = "playback";`);
  await level(`${name}: audioSession auto`, `navigator.audioSession.type = "auto";`);
}
await load(); await level("after a reload");
await wd("DELETE", S); await wait(1500);
drv.kill(); process.exit(0);
