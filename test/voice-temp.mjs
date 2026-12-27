// Temporary: presses Play in Settings in a real browser and measures the sound. node test/voice-temp.mjs safari|chrome
import { spawn, execSync } from "node:child_process";
import { readFileSync } from "node:fs";
/** The loudest the Mac itself was putting out, in dB, since line `from` of the recording of its output. */
const lines = () => { try { return readFileSync("out.txt", "utf8").split("\n").filter((l) => l.includes("Peak_level")); } catch { return []; } };
const which = process.argv[2];
const APP = "http://127.0.0.1:5180";
const PORT = 4455;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bin = which === "safari" ? "safaridriver" : `${process.env.CHROMEWEBDRIVER}/chromedriver`;
const drv = spawn(bin, which === "safari" ? ["-p", String(PORT)] : [`--port=${PORT}`], { stdio: "inherit" });
await wait(2500);
const wd = async (method, path, body) => {
  const r = await fetch(`http://127.0.0.1:${PORT}${path}`, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (j.value?.error) throw new Error(`${path}: ${j.value.error} ${j.value.message}`.slice(0, 300));
  return j.value;
};
const caps = which === "safari"
  ? { browserName: "safari", "webkit:WebRTC": { DisableInsecureMediaCapture: true } }
  : { browserName: "chrome", "goog:chromeOptions": { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] } };
const s = await wd("POST", "/session", { capabilities: { alwaysMatch: caps } });
console.log(which, s.capabilities.browserVersion);
const S = `/session/${s.sessionId}`;
const js = (script, ...args) => wd("POST", `${S}/execute/sync`, { script, args });
const EL = "element-6066-11e4-a52e-4f735466cecf";
async function click(xpath, optional) {
  for (let i = 0; i < 40; i++) {
    try {
      const el = await wd("POST", `${S}/element`, { using: "xpath", value: xpath });
      await wd("POST", `${S}/element/${el[EL]}/click`, {});
      return true;
    } catch (e) {
      if (optional) return false;
      if (i === 39) throw e;
      await wait(250);
    }
  }
}
const PATCH = `
if (window.__v) return; const v = window.__v = { ctxs: [], peak: 0, first: 0, speech: 0, at: 0, tts: [] };
const NC = AudioNode.prototype.connect;
AudioNode.prototype.connect = function (d, ...a) {
  if (d instanceof AudioDestinationNode && this instanceof AudioBufferSourceNode) {
    const c = this.context;
    if (!c.__an) { c.__an = c.createAnalyser(); c.__an.fftSize = 2048; const g = c.createGain(); g.gain.value = 0; NC.call(c.__an, g); NC.call(g, c.destination); v.ctxs.push(c); }
    NC.call(this, c.__an);
  }
  return NC.call(this, d, ...a);
};
const b = new Float32Array(2048);
setInterval(() => { for (const c of v.ctxs) { c.__an.getFloatTimeDomainData(b); let m = 0; for (const x of b) m = Math.max(m, Math.abs(x)); if (m > 0.02 && !v.first) v.first = performance.now(); v.peak = Math.max(v.peak, m); } }, 30);
const sp = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = (u) => { v.speech++; sp(u); };
const f = window.fetch; window.fetch = (u, i) => { const p = f(u, i); if (u === "/api/tts") p.then((r) => v.tts.push(r.status), (e) => v.tts.push(e.name)); return p; };
addEventListener("click", (e) => { if (e.target.closest("button")?.textContent === "Play") { v.at = performance.now(); v.peak = 0; v.first = 0; } }, true);`;
const pick = (voice) => js(`const el = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => o.value === arguments[0]));
  if (!el) return "no " + arguments[0];
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(el, arguments[0]); el.dispatchEvent(new Event("change", { bubbles: true })); return el.value;`, voice);
const button = (name) => click(`//div[@class="settings-page"]//button[text()="${name}"]`);
let from = 0;
const play = async () => { await button("Stop"); await wait(700); from = lines().length; await button("Play"); };
const db = (l) => Number(l.split("=")[1]);
async function heard(name, seconds = 20) {
  let r;
  const end = Date.now() + seconds * 1000;
  do {
    await wait(200);
    r = await js(`const v = window.__v; return { ms: v.first ? Math.round(v.first - v.at) : null, browserVoice: v.speech, ctx: v.ctxs.map((c) => c.state + "@" + c.currentTime.toFixed(1) + "/" + c.sampleRate) }`);
  } while (r.ms === null && Date.now() < end);
  await wait(3000);
  r.pagePeak = await js("return +window.__v.peak.toFixed(3)");
  const out = lines().slice(from).map(db);
  const loud = out.filter((d) => d > -40);
  console.log(`${r.ms === null ? "SILENT" : "page ok"} | Mac ${loud.length > 100 ? "HEARD " : "SILENT"} ${name} ${JSON.stringify({ ...r, macPeakDb: Math.max(...out.filter(Number.isFinite), -200), loud: loud.length, of: out.length })}`);
}
const toVoice = async () => { await click(`//button[@aria-label="Settings"]`); await click(`//nav[@aria-label="Settings"]//button[contains(., "Voice")]`);
  for (let i = 0; i < 60 && String(await pick("hf_alpha")).startsWith("no"); i++) await wait(500); };
const back = () => click(`//div[@class="settings-page"]//header//button`);
try {
  await wd("POST", `${S}/url`, { url: APP });
  await wait(1500);
  await js(PATCH);
  await toVoice();
  for (const v of ["hf_alpha", "bm_george"]) { await pick(v); await play(); await heard(v); }
  try { execSync("pkill -f 'tts.py --serve'"); } catch {} await wait(500);
  await play(); await heard("voice engine was stopped", 25);
  const mic = (on) => wd("POST", `${S}/execute/async`, { script: `const done = arguments[arguments.length - 1];
    ${on} ? navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } }).then((x) => { window.__m = x; done("mic on " + x.getTracks()[0].label); }, (e) => done(e.message)) : (window.__m?.getTracks().forEach((t) => t.stop()), done("mic off"));`, args: [] });
  console.log(await mic(true)); await wait(1500);
  await play(); await heard("mic on");
  console.log(await mic(false)); await play(); await heard("just after the mic");
  await play(); await heard("a bit later");
  await back();
  // A leadership round
  await click(`//button[@data-kind="leadership"]`);
  await click(`//button[contains(., "urprise")]`);
  await click(`(//div[@class="level-choices"]/button)[1]`); await wait(400);
  await click(`(//div[@class="level-choices"]/button)[1]`);
  await click(`//button[contains(., "Start interview")]`);
  await wait(6000);
  console.log("in the interview", JSON.stringify(await js(`return { peak: window.__v.peak, ctx: window.__v.ctxs.map((c) => c.state), error: document.body.innerText.match(/.*microphone.*/i)?.[0] }`)));
  await toVoice(); await play(); await heard("over a running interview", 30); await back();
  await click(`//button[@aria-label="Pause recording"]`); await wait(500);
  await toVoice(); await play(); await heard("over a paused interview"); await back();
  await click(`//button[@aria-label="Resume recording"]`); await wait(500);
  await click(`//button[@aria-label="Stop recording"]`); await wait(3000);
  await toVoice(); await play(); await heard("after the interview, mic closed"); await play(); await heard("after the interview, again");
} catch (e) { console.log("STOPPED", e.message, await js("return document.body.innerText.slice(0, 600)").catch(() => "")); process.exitCode = 1; }
await wd("DELETE", S).catch(() => {});
drv.kill();
