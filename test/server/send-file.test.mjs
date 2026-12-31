import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { sendFile } from "../../server/send-file.mjs";

const dir = mkdtempSync(path.join(os.tmpdir(), "solve-out-loud-send-"));
let base;
const files = { "/a.txt": path.join(dir, "a.txt"), "/folder": dir, "/missing": path.join(dir, "nope"), "/broken": "/proc/self/mem" };
const server = http.createServer(async (req, res) => {
  const file = Object.entries(files).find(([url]) => url === req.url)[1];
  if (!(await sendFile(res, file, { "Content-Type": "text/plain" }))) res.writeHead(404).end();
});
beforeAll(async () => {
  writeFileSync(path.join(dir, "a.txt"), "hello");
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

it("sends a file, and nothing for a folder or a missing one", async () => {
  expect(await (await fetch(`${base}/a.txt`)).text()).toBe("hello");
  expect((await fetch(`${base}/folder`)).status).toBe(404);
  expect((await fetch(`${base}/missing`)).status).toBe(404);
});

// This one opens, but reading it fails.
it.runIf(process.platform === "linux")("goes on working after a file it can't read", async () => {
  await expect(fetch(`${base}/broken`).then((r) => r.text())).rejects.toThrow();
  expect((await fetch(`${base}/a.txt`)).status).toBe(200);
});
