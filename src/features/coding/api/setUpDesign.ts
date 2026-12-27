// Turns a low-level design problem you typed into a whole interview: one front class, the rules its
// tests check, and a change for later. As in setUpPasted.ts, the AI only describes and writes example
// values, never code that gets run. Your words stay as they are; what it adds is kept apart from them.

import { chatCompletion } from "../../../shared/lib/ai/localMode";
import type { CodeCall, CodingProblem, CodingTest, Param } from "../../../entities/coding";
import { isJavaName, isTestType } from "../model/java";

type ClassCall = Extract<CodeCall, { kind: "class" }>;
export type OwnDesign = CodingProblem & { change: NonNullable<CodingProblem["change"]> };

const MAX_HIDDEN = 12;
const TRIES = 2;

const PROMPT = `You prepare a 45-minute low-level design interview for an app that runs Java code against tests. The candidate gives you a problem in their own words, sometimes only a line. They will design the classes themselves; the tests only use one front class. You settle the rules that the tests need, write the tests, and write one change to the requirements that comes partway through. Don't solve it and don't hint at a design.

Reply with only this JSON:
{
  "title": string,
  "className": string,
  "build": [{ "name": string, "type": string }],
  "methods": [{ "name": string, "params": [{ "name": string, "type": string }], "returns": string }],
  "rules": string,
  "limits": [string],
  "examples": [test, test],
  "hidden": [test, ...],
  "change": { "say": string, "statement": string, "examples": [test], "hidden": [test, ...] },
  "judgeNotes": [string]
}
A test is { "name": string, "build": [value for each constructor parameter], "calls": [{ "call": method name, "args": [value for each parameter], "gives": what it returns }] }.

- "title": two to four plain words that name the system.
- "className": the front class. "build" are its constructor's parameters, or [] for none. Two to five methods, small enough to build in about 25 minutes. If the problem names a class or methods, use those.
- Types must be one of: int, long, double, boolean, String, arrays of those with one dimension, List<Integer>, List<String>. A method may also return void; then "gives" is null. Values are plain JSON.
- No clock, no random numbers, no threads, no files and no printing: time comes in as a whole number, such as a minute, and every call has exactly one right answer.
- "rules": what the front class and each method do, with every special case the tests check: what comes back when something isn't there, is full or happens twice, and which one goes first when several fit. Keep to what the problem says and add as little as you can. One line for each method, starting with it in backticks, like \`drop(parcel, size)\` puts a parcel in a locker and returns its name. Then a short paragraph for rules that hold everywhere. Never name a class other than the front class, a pattern or a data structure, and never say how to split the work.
- "limits": two to four short facts about the input, such as the values a text can have.
- "examples": two short tests that show how it works. "hidden": six to eight more, each with two to eight calls, for the usual and the unusual cases in the rules. "name" says in a few words what's special about it.
- "change": new requirements that a good design takes easily and a poor one doesn't, such as another kind of something, prices that differ, or a rule that now depends on who asks. The class and its methods stay the same. "statement" tells what changes and ends by saying what stays. "say" is what the interviewer says aloud when it comes: two short sentences on what's new, without details. "examples" and "hidden" are tests under the new rules: one example, and five to eight hidden ones, among them some for old rules that still hold.
- "judgeNotes": four to six sentences for the judge on what a good design of this system keeps apart, who should own which state, and what the change should touch. No class names. The candidate never sees them.
- Nothing outside "change" and "judgeNotes" may mention that something will change.
- Go through every test call by call against the rules before you write what it gives. Leave out any test you aren't sure of.`;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const items = (value: unknown) => (Array.isArray(value) ? value : []).filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === "object");
const toParams = (value: unknown): Param[] => items(value).map((p) => ({ name: text(p.name), type: text(p.type) }));
const goodParams = (params: Param[]) => params.length <= 6 && params.every((p) => isJavaName(p.name) && isTestType(p.type));

/** Whether a value can be of this Java type. */
function fits(type: string, value: unknown): boolean {
  const inner = /^List<(.+)>$/.exec(type)?.[1] ?? (type.endsWith("[]") ? type.slice(0, -2) : undefined);
  if (inner) return Array.isArray(value) && value.every((v) => fits(inner, v));
  if (["int", "long", "Integer", "Long"].includes(type)) return Number.isInteger(value);
  if (["double", "Double"].includes(type)) return typeof value === "number";
  if (["boolean", "Boolean"].includes(type)) return typeof value === "boolean";
  return typeof value === "string";
}

const allFit = (params: Param[], values: unknown): values is unknown[] =>
  Array.isArray(values) && values.length === params.length && params.every((p, i) => fits(p.type, values[i]));

/** The tests that call the front class the way it's described. The others are dropped. */
function toTests(value: unknown, call: ClassCall): CodingTest[] {
  return items(value).flatMap((t, n) => {
    const calls = items(t.calls);
    const build = t.build ?? [];
    const holds =
      calls.length > 0 &&
      allFit(call.params, build) &&
      calls.every((c) => {
        const method = call.methods.find((m) => m.name === c.call);
        return method && allFit(method.params, c.args ?? []) && (method.returns === "void" ? c.gives == null : fits(method.returns, c.gives));
      });
    if (!holds) return [];
    return [
      {
        name: text(t.name).slice(0, 80) || `case ${n + 1}`,
        args: { ops: [call.name, ...calls.map((c) => c.call as string)], args: [build as unknown[], ...calls.map((c) => (c.args ?? []) as unknown[])] },
        expected: [null, ...calls.map((c) => c.gives ?? null)],
      },
    ];
  });
}

const withoutNames = (tests: CodingTest[]) => tests.map(({ args, expected }) => ({ args, expected }));

/** The AI's description as a problem, or undefined if there's no interview in it. The statement is your own, unchanged. */
export function readDesignSetup(statement: string, raw: Record<string, unknown>): OwnDesign | undefined {
  const call: ClassCall = {
    kind: "class",
    name: text(raw.className),
    params: toParams(raw.build),
    methods: items(raw.methods).map((m) => ({ name: text(m.name), params: toParams(m.params), returns: text(m.returns) })),
  };
  const names = call.methods.map((m) => m.name);
  const usable =
    isJavaName(call.name) &&
    goodParams(call.params) &&
    names.length > 0 &&
    names.length <= 8 &&
    new Set(names).size === names.length &&
    call.methods.every((m) => isJavaName(m.name) && goodParams(m.params) && (isTestType(m.returns) || m.returns === "void"));
  const rules = text(raw.rules);
  const change = (raw.change ?? {}) as Record<string, unknown>;
  const changed = text(change.statement);
  if (!usable || !rules || !changed) return undefined;

  const examples = toTests(raw.examples, call).slice(0, 3);
  const hidden = toTests(raw.hidden, call).slice(0, MAX_HIDDEN);
  const newExamples = toTests(change.examples, call).slice(0, 2);
  const newHidden = toTests(change.hidden, call).slice(0, MAX_HIDDEN);
  if (!examples.length || !hidden.length || !newExamples.length || !newHidden.length) return undefined;

  const say = text(change.say).slice(0, 300) || "There's something new in the requirements.";
  return {
    title: text(raw.title).slice(0, 60) || call.name,
    statement: statement.trim(),
    rules: `The tests only use the class \`${call.name}\`. Everything behind it is up to you: which classes there are, what they're called and what each one takes care of.\n\n${rules}`,
    examples: withoutNames(examples),
    constraints: [
      ...(Array.isArray(raw.limits) ? raw.limits : []).map(text).filter(Boolean).slice(0, 5),
      "All in memory; the tests make one call at a time",
      "Keep everything in this one file",
    ],
    call,
    hidden,
    followUp: `Okay, let me bring in a change. ${say} The details are on your screen, above the question. Before you touch the code, tell me which parts of your design this affects.`,
    change: { statement: changed, examples: withoutNames(newExamples), hidden: newHidden },
    judgeNotes: (Array.isArray(raw.judgeNotes) ? raw.judgeNotes : []).map(text).filter(Boolean).slice(0, 8),
  };
}

export async function setUpDesign(statement: string, signal?: AbortSignal): Promise<OwnDesign> {
  for (let i = 0; i < TRIES; i++) {
    const reply = await chatCompletion(
      "interviewer",
      [
        { role: "system", content: PROMPT },
        { role: "user", content: `The problem:\n\n${statement.trim()}` },
      ],
      // Streaming is what makes it possible to stop it.
      { temperature: 0.4, onDelta: () => undefined, signal },
    );
    signal?.throwIfAborted();
    try {
      const problem = readDesignSetup(statement, JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1)) as Record<string, unknown>);
      if (problem) return problem;
    } catch {
      // Not JSON; asked once more, and said below if that doesn't help either.
    }
  }
  throw new Error("The AI couldn't make an interview out of that. Say a little more about what the system does, or try again.");
}
