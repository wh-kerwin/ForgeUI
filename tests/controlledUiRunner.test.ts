import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { harnessFixtures } from "./browser/fixtures.ts";
import { cases, viewports } from "./browser/controlledUi.spec.mjs";

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runner = path.join(project, "scripts", "test-controlled-ui.mjs");

function run(...args: string[]) {
  const result = spawnSync(process.execPath, [runner, ...args], {
    cwd: project,
    encoding: "utf8",
    timeout: 60_000,
    windowsHide: true,
  });
  return { status: result.status, stderr: result.stderr, stdout: result.stdout };
}

test("an unknown case exits non-zero and lists the known cases", () => {
  const result = run("--mode", "visual", "--case", "does-not-exist");
  assert.equal(result.status, 2);
  assert.match(result.stderr, /unknown case "does-not-exist"/);
  assert.match(result.stderr, /baseline/);
});

test("a missing browser exits non-zero instead of skipping", () => {
  const missing = path.join(project, "artifacts", "no-such-browser", "chrome.exe");
  const result = run("--mode", "e2e", "--case", "baseline", "--browser", missing);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /browser not found/);
});

test("a busy port exits non-zero before starting the harness", async () => {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as net.AddressInfo;
  try {
    const result = run("--mode", "e2e", "--case", "baseline", "--port", String(port));
    assert.equal(result.status, 2);
    assert.match(result.stderr, new RegExp(`port ${port} is already in use`));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("invalid arguments exit non-zero", () => {
  assert.equal(run("--case", "baseline").status, 2);
  assert.equal(run("--mode", "visual").status, 2);
  assert.equal(run("--mode", "e2e", "--case", "baseline", "--update-baseline").status, 2);
  assert.equal(run("--mode", "e2e", "--case", "baseline", "--task", "../escape").status, 2);
  assert.equal(run("--mode", "visual", "--case", "baseline", "stray").status, 2);
});

test("every browser case names an existing fixture and known viewports", () => {
  for (const [id, spec] of Object.entries(cases)) {
    assert.ok(spec.fixture in harnessFixtures, `${id} fixture ${spec.fixture}`);
    assert.ok(spec.viewports.length > 0, `${id} has no viewports`);
    for (const name of spec.viewports) assert.ok(name in viewports, name);
  }
});
