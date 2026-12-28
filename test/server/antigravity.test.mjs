// Talking to Gemini through Antigravity, with a stand-in for `agy acp`.
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const FAKE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "fixtures", "fake-agy.mjs");
let gemini;
let logFile;

beforeEach(async () => {
  logFile = path.join(mkdtempSync(path.join(os.tmpdir(), "solve-out-loud-gemini-test-")), "log");
  await reload({ AGY_BIN: FAKE, FAKE_AGY_LOG: logFile });
});
afterEach(() => {
  gemini.stopAntigravity();
  vi.unstubAllEnvs();
});
/** Load antigravity.mjs with these environment variables. */
async function reload(env) {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.resetModules();
  gemini = await import("../../server/antigravity.mjs");
}

const sent = (method) =>
  readFileSync(logFile, "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l))
    .filter((l) => l.method === method)
    .map((l) => l.params);
const texts = () => sent("session/prompt").map((p) => p.prompt.find((c) => c.type === "text").text);

const system = { role: "system", content: "You are Hobbs" };
const user = (content) => ({ role: "user", content });
const assistant = (content) => ({ role: "assistant", content });
const now = (content) => ({ role: "system", content });
const ask = (messages, options) => gemini.askAntigravity(messages, { model: "helium", timeoutMs: 5000, ...options });
const defaults = { interviewer: "helium", judge: "neon", partner: "hydrogen" };

describe("a reply from Gemini", () => {
  it("streams in pieces, without its thoughts, and counts what it read", async () => {
    const pieces = [];
    const onUsage = vi.fn();
    const reply = await ask([system, user("Hi")], { onDelta: (d) => pieces.push(d), onUsage });
    expect(reply).toBe("Reply 1 from gemini-helium (low).");
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.join("")).toBe(reply);
    expect(onUsage).toHaveBeenCalledWith({ input: 100, reused: 80, output: 5 });
  });

  it("comes from our own agent, without tools or your MCP servers, in an empty folder", async () => {
    await ask([system, user("Hi")]);
    const [{ args, agent }] = sent("started");
    expect(args).toEqual(["acp", "--agent", "solve-out-loud"]);
    expect(agent).toMatch(/^tools: \[\]$/m);
    expect(agent).toMatch(/^excludeDefaultComponents: true$/m);
    expect(sent("session/new")).toEqual([{ cwd: expect.stringContaining("solve-out-loud-gemini-"), mcpServers: [] }]);
    expect(sent("initialize")[0].clientCapabilities).toEqual({ fs: { readTextFile: false, writeTextFile: false }, terminal: false });
    expect(texts()).toEqual(["<instructions>\nYou are Hobbs\n</instructions>\n\nHi"]);
  });

  it("is never allowed to do anything on your computer", async () => {
    expect(await ask([system, user("run something")])).toBe('Answer: {"outcome":{"outcome":"cancelled"}}');
  });

  it("gives the judge the picture and more thought, each run in a conversation of its own", async () => {
    const picture = { mediaType: "image/png", data: "iVBORw0KGgo=" };
    const run = () => ask([system, user("Judge this")], { model: "neon", judge: true, picture });
    expect(await Promise.all([run(), run(), run()])).toEqual(Array(3).fill("Reply 1 from gemini-4-neon (medium). Saw image/png."));
    expect(sent("session/new")).toHaveLength(3);
    await vi.waitFor(() => expect(sent("session/close")).toHaveLength(3));
  });

  it("passes on what went wrong, and works again after", async () => {
    await expect(ask([system, user("use up the plan")])).rejects.toThrow("Weekly limit reached");
    await expect(ask([system, user("say no")])).rejects.toThrow("declined to answer");
    expect(await ask([system, user("Hi")])).toContain("Reply 1");
  });

  it("gives up after a while", async () => {
    await expect(ask([system, user("write forever")], { timeoutMs: 50 })).rejects.toThrow("timed out");
    await vi.waitFor(() => expect(sent("session/cancel")).toHaveLength(1));
  });
});

describe("an interview", () => {
  it("stays in one conversation and sends only what's new", async () => {
    const first = await ask([system, user("Hi"), now("Clock: 1")]);
    expect(await ask([system, user("Hi"), assistant(first), user("A queue"), now("Clock: 2")])).toContain("Reply 2");
    expect(sent("session/new")).toHaveLength(1);
    expect(texts()).toEqual([
      "<instructions>\nYou are Hobbs\n</instructions>\n\nHere is the conversation so far:\n\nUser: Hi\n\nClock: 1",
      "User: A queue\n\nClock: 2",
    ]);
  });

  it("goes on in it when you talk over a reply, and says what you said in full", async () => {
    await ask([system, user("Hi"), now("Clock: 1")]);
    const talkOver = new AbortController();
    const history = [system, user("Hi"), assistant("Reply 1"), user("write forever")];
    const dropped = ask([...history, now("Clock: 2")], { signal: talkOver.signal, onDelta: () => talkOver.abort() });
    await expect(dropped).rejects.toThrow("Cancelled");
    expect(sent("session/cancel")).toHaveLength(1);
    await ask([...history.slice(0, -1), user("Write forever, or stop."), now("Clock: 3")]);
    expect(sent("session/new")).toHaveLength(1);
    expect(texts()[2]).toBe(
      "(This replaces the last message and your reply to it, which nobody heard.)\n\nUser: Write forever, or stop.\n\nClock: 3",
    );
  });

  it("moves to a new conversation, with everything said, once the old one has grown long", async () => {
    const history = [system, user("Hi")];
    for (const clock of [1, 2, 3]) {
      const reply = await ask([...history, now(`Clock: ${clock} ${"x".repeat(60_000)}`)]);
      history.push(assistant(reply), user("Next"));
    }
    await ask([...history, now("Clock: 4")]);
    expect(sent("session/new")).toHaveLength(2);
    expect(texts()[3]).toMatch(/^<instructions>[^]*User: Hi[^]*User: Next[^]*Clock: 4$/);
  });
});

describe("antigravityStatus", () => {
  it("names the models it will use", async () => {
    expect(await gemini.antigravityStatus(defaults)).toEqual({
      ok: true,
      detail: "Antigravity 1.6.4, signed in (interviewer gemini-helium, judge gemini-4-neon, AI partner gemini-4-hydrogen)",
    });
  });
  it("uses Helium for the judge on a free account", async () => {
    await reload({ FAKE_AGY_PLAN: "free" });
    expect((await gemini.antigravityStatus(defaults)).detail).toContain("judge gemini-helium,");
  });
  it.each([
    [{ FAKE_AGY_SIGNED_OUT: "1" }, /isn't signed in.*agy login/],
    [{ FAKE_AGY_OLD: "1" }, /unknown command.*agy update/],
    [{ AGY_BIN: "no-such-agy" }, /no-such-agy/],
  ])("says what's wrong", async (env, message) => {
    await reload(env);
    const { ok, detail } = await gemini.antigravityStatus(defaults);
    expect(ok).toBe(false);
    expect(detail).toMatch(message);
  });
});

describe("the AI partner", () => {
  const partner = { model: "hydrogen", only: "hydrogen" };
  it("stops when Antigravity switches to another model", async () => {
    await expect(ask([system, user("send me elsewhere")], partner)).rejects.toThrow("switched to gemini-4-neon");
  });
  it("doesn't answer when there's no model for it", async () => {
    await reload({ FAKE_AGY_NO_HYDROGEN: "1" });
    await expect(ask([system, user("Hi")], partner)).rejects.toThrow("no Hydrogen");
    expect(await gemini.antigravityStatus(defaults)).toMatchObject({ ok: true, detail: expect.stringContaining("AI partner none, because your account has no hydrogen") });
  });
});

describe("pickGeminiModel", () => {
  const models = [{ value: "gemini-pro-orchestrator", name: "Orchestrator (Neon)" }, { value: "gemini-4-neon", name: "Gemini Neon" }, { value: "gemini-helium", name: "Gemini Helium" }];
  it.each([
    ["neon", "gemini-4-neon"],
    ["Helium", "gemini-helium"],
    ["carbon", "gemini-helium"], // not in this account
    ["gemini-4-neon", "gemini-4-neon"],
    ["", "gemini-helium"],
  ])("%s means %s", (wanted, model) => expect(gemini.pickGeminiModel(wanted, models)).toBe(model));

  it("picks the level by name where each one is a model of its own", async () => {
    await reload({ FAKE_AGY_LEVELS_IN_NAMES: "1" });
    expect(await ask([system, user("Hi")])).toBe("Reply 1 from gemini-helium-low.");
    expect(await ask([system, user("Hi")], { model: "neon", judge: true })).toBe("Reply 1 from gemini-4-neon-medium.");
  });
});
