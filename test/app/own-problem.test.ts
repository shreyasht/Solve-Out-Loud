// Interviews on a problem you typed yourself: what Hobbs makes of a line, and how a
// low-level design problem gets its rules, tests and change.

import { readFileSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import "./setup";
import { designOpening } from "../../src/features/chatbot";
import { buildChatbotSystemPrompt } from "../../src/features/chatbot/api/buildChatbotPrompt";
import { buildLowLevelSystemPrompt } from "../../src/features/chatbot/api/buildLowLevelPrompt";
import { DESIGN_PROBLEMS, setUpDesign, starterCode, withChange } from "../../src/features/coding";
import { readDesignSetup, type OwnDesign } from "../../src/features/coding/api/setUpDesign";
import { runTests } from "../../src/features/coding/lib/runTests";
import { createCodingSession, problemOf, problemText, toRecord } from "../../src/features/coding/lib/sessions";
import { isJavaName } from "../../src/features/coding/model/java";
import { buildStrongAnswerPrompt } from "../../src/features/judge/api/buildJudgePrompt";
import { ownTitle } from "../../src/features/questions";
import { installBrowserStorage } from "../../src/shared/lib/storage/browserStorage";
import { loadChatDraft } from "../../src/shared/lib/storage/sessionDrafts";
// @ts-expect-error plain JavaScript, no types
import { runCode, runInfo } from "../../server/code-runner.mjs";

afterEach(() => vi.restoreAllMocks());

const reply = JSON.parse(readFileSync("test/fixtures/own-design.json", "utf8")) as Record<string, unknown> & { change: Record<string, unknown> };
const line = "A locker system for parcel pickup";
const lockers = readDesignSetup(`${line}\n`, reply) as OwnDesign;

describe("a system design problem of your own", () => {
  it.each([
    ["Design a food delivery app for small towns", "Food delivery app for small towns"],
    ["design the backend. It has to be fast.", "Backend"],
    ["# Ticket sales\n\nPeople buy tickets.", "Ticket sales"],
    ["Uber", "Uber"],
    ["Design", "Design"],
    ["**", "My own problem"],
  ])("is named after its first line: %s", (statement, title) => expect(ownTitle(statement)).toBe(title));

  it("gets a short name from a long line, cut between words", () => {
    const title = ownTitle(`Design a ${"very big system ".repeat(20)}`);
    expect(title.length).toBeLessThanOrEqual(61);
    expect(title).toMatch(/(very|big|system)…$/);
  });

  it("has Hobbs build on it, and only on the need", () => {
    const own = buildChatbotSystemPrompt(line, "em", "Hobbs", true);
    expect(own).toContain("The candidate brought this problem themselves");
    expect(own).toContain("never about the solution");
    expect(buildChatbotSystemPrompt(line)).not.toContain("brought this problem");
  });

  it("is what Hobbs opens with", () => {
    const says = designOpening("Hobbs", "Food App", "Design a food app\n- riders", undefined, true);
    expect(says).toContain("You've brought a problem of your own today. Design a food app. Tell me how you see it");
    expect(designOpening("Hobbs", "Food App", "word ".repeat(80), undefined, true)).toContain("It's about this: Food App.");
  });
});

describe("a low-level design problem of your own", () => {
  it("keeps your words, and the added rules apart from them", () => {
    expect(lockers.statement).toBe(line);
    expect(lockers.rules).toContain("The tests only use the class `Lockers`");
    expect(starterCode(lockers)).toContain("public String drop(String parcel, String size) {");
    // The three that don't fit the class are gone.
    expect(lockers.hidden.map((t) => t.name)).toEqual(["lowest number after a collect", "collecting twice"]);
  });

  it("tells Hobbs and the AI partner the rules and examples, and never the change", () => {
    const brief = problemText(lockers);
    expect(brief).toContain(line);
    expect(brief).toContain("empties the locker and returns its name");
    expect(brief).toContain('drop("P1", "small")');
    for (const secret of ["cooled", "cold", lockers.judgeNotes![0]]) expect(buildLowLevelSystemPrompt(brief)).not.toContain(secret);
  });

  it("gives the judge's answer key the change and the notes", () => {
    const record = toRecord(lockers, { language: "java", code: "", problem: lockers }, true);
    expect(record.problem.rules).toBe(lockers.rules);
    expect(JSON.stringify(record)).not.toContain("collecting twice");
    const asked = JSON.stringify(buildStrongAnswerPrompt(problemText(lockers), "em", record));
    expect(asked).toContain("cooled");
    expect(asked).toContain("is one rule in one place");
  });

  it.each([
    ["no change", { ...reply, change: undefined }],
    ["no rules", { ...reply, rules: "" }],
    ["a type tests can't use", { ...reply, build: [{ name: "small", type: "Locker" }] }],
    ["code hidden in a name", { ...reply, className: "A { } class B" }],
    ["a Java word for a method", { ...reply, methods: [{ name: "return", params: [], returns: "int" }] }],
    ["tests that call nothing it has", { ...reply, methods: [{ name: "other", params: [], returns: "int" }] }],
    ["nothing at all", {}],
  ])("isn't an interview with %s", (_name, raw) => expect(readDesignSetup(line, raw)).toBeUndefined());

  it("knows Java's own words", () => {
    expect(isJavaName("return")).toBe(false);
    expect(isJavaName("returnBook")).toBe(true);
  });

  const answers = (...replies: string[]) =>
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(`${JSON.stringify({ done: true, content: replies.shift() })}\n`));

  it("asks once more when the reply can't be used, then says so", async () => {
    answers("Sure!", `Here you go: ${JSON.stringify(reply)}`);
    expect((await setUpDesign(line)).title).toBe("Parcel Lockers");
    vi.restoreAllMocks();
    const asked = answers("Sure!", "{}");
    await expect(setUpDesign(line)).rejects.toThrow("couldn't make an interview out of that");
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it("stops when you cancel", async () => {
    answers(JSON.stringify(reply));
    await expect(setUpDesign(line, AbortSignal.abort())).rejects.toThrow();
  });
});

describe("saving it", () => {
  beforeAll(() => installBrowserStorage());

  it("keeps the whole problem with the interview, as a low-level design", async () => {
    expect(await createCodingSession(lockers, "em")).toBe("low-level-design");
    const [canvas] = (await window.canvasAPI.list()).canvases;
    expect(canvas).toMatchObject({ name: "Parcel Lockers", kind: "low-level-design" });
    expect(problemOf((await window.canvasAPI.load(canvas.id)).coding)).toEqual(lockers);
    expect((await loadChatDraft(canvas.id))?.interviewQuestionFull).toBe(problemText(lockers));
  });
});

const java = ((await runInfo()) as { languages: { java: { ok: boolean } } }).languages.java.ok;

describe.skipIf(!java)("running its tests", () => {
  const code = (last: string) => `import java.util.*;
class Lockers {
  private final TreeMap<String, String> held = new TreeMap<>();
  private final int small, large;
  public Lockers(int small, int large) { this.small = small; this.large = large; }
  public String drop(String parcel, String size) {
    ${last}
    if (size.equals("small")) for (int i = 1; i <= small; i++) if (!held.containsKey("S" + i)) return put("S" + i, parcel);
    for (int i = 1; i <= large - cooled(); i++) if (!held.containsKey("L" + i)) return put("L" + i, parcel);
    return "FULL";
  }
  private int cooled() { return ${last ? 1 : 0}; }
  private String put(String name, String parcel) { held.put(name, parcel); return name; }
  public String collect(String parcel) {
    for (String name : held.keySet()) if (held.get(name).equals(parcel)) { held.remove(name); return name; }
    return "NOT HERE";
  }
  public int free() { return small + large - held.size(); }
}`;

  it("passes good code before and after the change, and fails the old code after it", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => new Response(JSON.stringify(await runCode(JSON.parse(String(init?.body))))));
    const passed = async (problem: OwnDesign, source: string) => (await runTests(problem, "java", source)).tests.map((t) => t.status);
    const cold = 'if (size.equals("cold")) return held.containsKey("L" + large) ? "FULL" : put("L" + large, parcel);';
    const changed = withChange(lockers)!;
    expect(new Set(await passed(lockers, code("")))).toEqual(new Set(["passed"]));
    expect(await passed(changed, code(""))).toContain("failed");
    expect(new Set(await passed(changed, code(cold)))).toEqual(new Set(["passed"]));
  }, 60_000);
});

it("leaves the built-in problems as they were", () => {
  expect(DESIGN_PROBLEMS.every((p) => !("rules" in p) && !problemText(p).includes("Rules, as the tests"))).toBe(true);
});
