// What Codex (codex.mjs) and Gemini (antigravity.mjs) have in common: a program that's started
// once and kept running, asked with lines of JSON, where an interview stays in one conversation.

import { spawn } from "node:child_process";
import { rm } from "node:fs/promises";

import { forSpawn } from "./windows.mjs";

const REPLACED = "(This replaces the last message and your reply to it, which nobody heard.)";

/**
 * Start the program and talk to it.
 * - `envelope`: what every message carries besides its own fields.
 * - `conversationOf(params)`: which conversation a notification is about. `state.turns` has who listens to it.
 * - `decline(message)`: the answer when the program asks us for something. Nothing is ever needed here.
 * - `onStop()`: it ended, by itself or not.
 */
export function connect({ label, bin, args, dir, envelope = {}, conversationOf, decline, onStop }) {
  const start = forSpawn(bin, args);
  const child = spawn(start.cmd, start.args, { cwd: dir, shell: start.shell, windowsHide: true });
  const state = { child, dir, waiting: new Map(), turns: new Map(), talks: [] };
  let nextId = 0;
  let stderr = "";
  let buffer = "";
  const send = (message) => child.stdin.write(`${JSON.stringify({ ...envelope, ...message })}\n`);
  state.notify = (method, params = {}) => send({ method, params });
  state.request = (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (state.stopped) return reject(state.stopped);
      const id = (nextId += 1);
      state.waiting.set(id, { resolve, reject });
      send({ id, method, params });
    });
  const receive = (msg) => {
    if (msg.method && msg.id !== undefined) {
      send({ id: msg.id, ...decline(msg) });
    } else if (msg.method) {
      state.turns.get(conversationOf(msg.params ?? {}))?.(msg.method, msg.params);
    } else {
      const job = state.waiting.get(msg.id);
      state.waiting.delete(msg.id);
      if (msg.error) job?.reject(Object.assign(new Error(`${label} reported an error: ${msg.error.message}`), { code: msg.error.code }));
      else job?.resolve(msg.result);
    }
  };
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (data) => {
    buffer += data;
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 1);
      let msg = null;
      try {
        msg = JSON.parse(line);
      } catch {
        // Not a message.
      }
      if (msg) receive(msg);
    }
  });
  child.stderr.on("data", (d) => (stderr = (stderr + d).slice(-2000)));
  child.stdin.on("error", () => {}); // it stopped; "close" says so below
  const stopped = (why) => {
    if (state.stopped) return;
    state.stopped = new Error(why);
    onStop(child);
    for (const job of state.waiting.values()) job.reject(state.stopped);
    for (const turn of state.turns.values()) turn("stopped", {});
    void rm(dir, { recursive: true, force: true, maxRetries: 5 }).catch(() => {}); // Windows keeps it busy for a moment
  };
  child.on("error", (err) => stopped(`Could not start "${bin}": ${err.message}`));
  child.on("close", (code) => stopped(`${label} stopped (exit ${code}). ${stderr.trim()}`));
  return state;
}

/**
 * The conversation that already holds this one, if it hasn't grown past `maxGrowth` tokens.
 * Only its last message may differ: you went on with your answer.
 */
export function findTalk(talks, model, system, parts, maxGrowth) {
  return talks.find(
    (t) =>
      t.model === model &&
      t.system === system &&
      (!t.turn || t.stopping) &&
      t.read - t.firstRead < maxGrowth &&
      parts.length >= t.sent.length &&
      t.sent.slice(0, parts.length > t.sent.length ? undefined : -1).every((part, i) => part === parts[i]),
  );
}

/** What a conversation hasn't been told yet. */
export function newPieces({ sent, reply }, parts) {
  if (!sent.length) return parts;
  // You kept talking (or asked again), so the last message comes again, now complete.
  if (parts.length === sent.length) return [REPLACED, parts.at(-1)];
  const added = parts.slice(sent.length);
  // It knows its own reply, unless you cut it short.
  return added[0] === `Assistant: ${reply}` ? added.slice(1) : added;
}
