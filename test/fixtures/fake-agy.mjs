#!/usr/bin/env node
// Stands in for Google's `agy acp` in tests: the few Agent Client Protocol requests antigravity.mjs makes, no network.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";

const env = process.env;
const args = process.argv.slice(2);
if (args[0] === "--version") {
  console.log("1.6.4 (fake agy)");
  process.exit(0);
}
if (args[0] !== "acp" || env.FAKE_AGY_OLD) {
  console.error(`Error: unknown command "${args[0]}" for "agy"`);
  process.exit(1);
}
const log = (entry) => env.FAKE_AGY_LOG && appendFileSync(env.FAKE_AGY_LOG, `${JSON.stringify(entry)}\n`);
const agent = args[args.indexOf("--agent") + 1];
const agentFile = path.join(".agents", "agents", `${agent}.md`);
if (!existsSync(agentFile)) {
  console.error(`Error: no agent called ${agent}`);
  process.exit(1);
}
log({ method: "started", params: { args, agent: readFileSync(agentFile, "utf8") } });

const send = (message) => console.log(JSON.stringify({ jsonrpc: "2.0", ...message }));
const levels = ["low", "medium", "high"];
const paid = env.FAKE_AGY_PLAN !== "free";
const models = [
  ...(paid ? [["gemini-pro-orchestrator", "Orchestrator (Neon)"], ["gemini-4-neon", "Gemini Neon"], ["gemini-4-carbon", "Gemini Carbon"]] : []),
  ["gemini-helium", "Gemini Helium"],
  ...(env.FAKE_AGY_NO_HYDROGEN ? [] : [["gemini-4-hydrogen", "Gemini Hydrogen"]]),
  // Some accounts list a model once for every thinking level instead.
].flatMap(([value, name]) => (env.FAKE_AGY_LEVELS_IN_NAMES ? levels.map((l) => ({ value: `${value}-${l}`, name: `${name} (${l})` })) : [{ value, name }]));
const select = (id, category, currentValue, options) => ({ id, name: id, category, type: "select", currentValue, options });
const sessions = new Map();
const configOptions = ({ model, level }) => [
  select("mode", "mode", "default", [{ value: "default", name: "Default" }]),
  select("model", "model", model, [{ group: "gemini", name: "Gemini", options: models }]),
  ...(env.FAKE_AGY_LEVELS_IN_NAMES ? [] : [select("thought_level", "thought_level", level, levels.map((l) => ({ value: l, name: l[0].toUpperCase() + l.slice(1) })))]),
];

function prompt(id, { sessionId, prompt: content }) {
  const session = sessions.get(sessionId);
  session.turns += 1;
  const update = (sessionUpdate, fields) => send({ method: "session/update", params: { sessionId, update: { sessionUpdate, ...fields } } });
  const say = (text, kind = "agent_message_chunk") => update(kind, { content: { type: "text", text } });
  const end = (stopReason) => send({ id, result: { stopReason, usage: { totalTokens: 105, inputTokens: 100, cachedReadTokens: 80, outputTokens: 5 } } });
  const text = content.find((c) => c.type === "text").text;
  if (text.includes("write forever")) {
    say("Well ");
    session.cancel = () => end("cancelled");
    return;
  }
  if (text.includes("send me elsewhere")) {
    update("config_option_update", { configOptions: configOptions({ ...session, model: "gemini-4-neon" }) });
    session.cancel = () => end("cancelled");
    return;
  }
  if (text.includes("use up the plan")) return send({ id, error: { code: -32003, message: "Weekly limit reached" } });
  if (text.includes("say no")) return end("refusal");
  if (text.includes("run something")) {
    session.asked = (answer) => {
      say(`Answer: ${JSON.stringify(answer)}`);
      end("end_turn");
    };
    send({ id: `ask-${sessionId}`, method: "session/request_permission", params: { sessionId, toolCall: { toolCallId: "t" }, options: [{ optionId: "yes", name: "Allow", kind: "allow_once" }] } });
    return;
  }
  say("Let me think. ", "agent_thought_chunk");
  const pictures = content.filter((c) => c.type === "image").map((c) => c.mimeType);
  const reply = `Reply ${session.turns} from ${session.model}${env.FAKE_AGY_LEVELS_IN_NAMES ? "" : ` (${session.level})`}.${pictures.length ? ` Saw ${pictures}.` : ""}`;
  for (const word of reply.split(/(?<= )/)) say(word);
  end("end_turn");
}

for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params, result } = JSON.parse(line);
  log({ method: method ?? "answer", params: params ?? result });
  const answer = (value) => send({ id, result: value });
  if (!method) sessions.get(String(id).replace("ask-", "")).asked(result);
  else if (method === "initialize") {
    answer({
      protocolVersion: 1,
      agentInfo: { name: "antigravity", title: "Antigravity ACP Server", version: "1.6.4" },
      agentCapabilities: { promptCapabilities: { image: true }, sessionCapabilities: { close: {} } },
      authMethods: [],
    });
  } else if (method === "session/new") {
    if (env.FAKE_AGY_SIGNED_OUT) send({ id, error: { code: -32000, message: "Authentication required" } });
    else {
      const sessionId = `s${sessions.size + 1}`;
      const session = { model: models[0].value, level: "high", turns: 0 };
      sessions.set(sessionId, session);
      answer({ sessionId, configOptions: configOptions(session) });
    }
  } else if (method === "session/set_config_option") {
    const session = sessions.get(params.sessionId);
    if (params.configId === "model") session.model = params.value;
    else session.level = params.value;
    answer({ configOptions: configOptions(session) });
  } else if (method === "session/prompt") prompt(id, params);
  else if (method === "session/cancel") sessions.get(params.sessionId).cancel?.();
  else if (id !== undefined) answer({});
}
