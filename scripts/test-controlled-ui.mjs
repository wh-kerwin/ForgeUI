// Browser checks for the controlled UI harness (tests/browser). Starts an isolated Vite
// server with the Tauri IPC mocked, drives an installed Chromium through playwright-core,
// then shuts both down. It never downloads browsers and never contacts external services.
//
// Usage:
//   node scripts/test-controlled-ui.mjs --mode visual|e2e --case <id|all>
//     [--task <id>] [--browser <executable>] [--port <n>] [--threshold <ratio>]
//     [--update-baseline]
// Exit codes: 0 pass, 1 check failed, 2 usage or environment error (unknown case,
// browser not found, port busy, harness failed to start).
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const harnessRoot = path.join(project, "tests", "browser");
const baselineDir = path.join(harnessRoot, "baselines");
const EXIT_FAILED = 1;
const EXIT_ENV = 2;

function fail(code, message) {
  console.error(`controlled-ui: ${message}`);
  process.exit(code);
}

let options;
try {
  ({ values: options } = parseArgs({
    options: {
      mode: { type: "string" },
      case: { type: "string" },
      task: { type: "string", default: "local" },
      browser: { type: "string" },
      port: { type: "string" },
      threshold: { type: "string", default: "0.005" },
      "update-baseline": { type: "boolean", default: false },
    },
    strict: true,
  }));
} catch (error) {
  fail(EXIT_ENV, error.message);
}

if (!["visual", "e2e"].includes(options.mode ?? "")) fail(EXIT_ENV, "--mode must be visual or e2e");
if (!options.case) fail(EXIT_ENV, "--case <id|all> is required");
if (!/^[\w-]+$/.test(options.task))
  fail(EXIT_ENV, "--task may only contain letters, digits, _ or -");
const threshold = Number(options.threshold);
if (!(threshold >= 0 && threshold < 1)) fail(EXIT_ENV, "--threshold must be in [0, 1)");
if (options["update-baseline"] && options.mode !== "visual")
  fail(EXIT_ENV, "--update-baseline only applies to --mode visual");

const { cases, viewports } = await import(
  pathToFileURL(path.join(harnessRoot, "controlledUi.spec.mjs")).href
);
const known = Object.keys(cases);
const selected = options.case === "all" ? known : [options.case];
for (const id of selected)
  if (!Object.prototype.hasOwnProperty.call(cases, id))
    fail(EXIT_ENV, `unknown case "${id}". Known cases: ${known.join(", ")}`);

async function freePort(port) {
  const server = net.createServer();
  try {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", resolve);
    });
    return server.address().port;
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

let port;
if (options.port !== undefined) {
  port = Number(options.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) fail(EXIT_ENV, "--port is invalid");
  try {
    await freePort(port);
  } catch {
    fail(EXIT_ENV, `port ${port} is already in use`);
  }
}

const { chromium } = await import("playwright-core");
function browserCandidates() {
  if (options.browser) return [options.browser];
  const list = [];
  if (process.env.FORGE_UI_BROWSER) list.push(process.env.FORGE_UI_BROWSER);
  try {
    list.push(chromium.executablePath());
  } catch {
    // playwright-core has no bundled browser registered; fall through to system browsers.
  }
  if (process.platform === "win32") {
    for (const base of [process.env["PROGRAMFILES(X86)"], process.env.PROGRAMFILES]) {
      if (!base) continue;
      list.push(path.join(base, "Microsoft", "Edge", "Application", "msedge.exe"));
      list.push(path.join(base, "Google", "Chrome", "Application", "chrome.exe"));
    }
  } else if (process.platform === "darwin") {
    list.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome");
    list.push("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge");
  } else {
    list.push("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser");
  }
  return list;
}
const executablePath = browserCandidates().find((candidate) => candidate && existsSync(candidate));
if (!executablePath)
  fail(
    EXIT_ENV,
    options.browser
      ? `browser not found at ${options.browser}`
      : "no Chromium-based browser found; pass --browser or set FORGE_UI_BROWSER",
  );

const artifactDir = path.join(project, "artifacts", "controlled-ui", options.task, options.mode);
await mkdir(artifactDir, { recursive: true });
const log = [];
const note = (line) => {
  log.push(line);
  console.log(line);
};

let server;
let browser;
let exiting = false;
async function cleanup() {
  if (browser) await browser.close().catch(() => {});
  if (server) await server.close().catch(() => {});
  browser = undefined;
  server = undefined;
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    if (exiting) return;
    exiting = true;
    cleanup().finally(() => process.exit(130));
  });

async function startHarness() {
  const { createServer } = await import("vite");
  const { default: react } = await import("@vitejs/plugin-react");
  const tauriMock = path.join(harnessRoot, "tauriMock.ts");
  const selectedPort = port ?? (await freePort(0));
  const instance = await createServer({
    configFile: false,
    root: harnessRoot,
    logLevel: "warn",
    clearScreen: false,
    plugins: [react()],
    resolve: {
      alias: [
        { find: /^@tauri-apps\/api\/core$/, replacement: tauriMock },
        { find: /^@tauri-apps\/api\/event$/, replacement: tauriMock },
      ],
    },
    server: {
      host: "127.0.0.1",
      port: selectedPort,
      strictPort: true,
      hmr: false,
      fs: { allow: [project] },
      watch: { ignored: ["**/*"] },
    },
  });
  server = instance;
  await instance.listen();
  return `http://127.0.0.1:${selectedPort}`;
}

async function stablePage(context, base, fixture) {
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") log.push(`console.error: ${message.text()}`);
  });
  await page.clock.setFixedTime(new Date("2026-11-16T10:00:00+08:00"));
  await page.goto(`${base}/index.html?case=${encodeURIComponent(fixture)}`);
  await page.waitForFunction(() => window.__cuiReady || window.__cuiError, null, {
    timeout: 60_000,
  });
  const harnessError = await page.evaluate(() => window.__cuiError);
  if (harnessError) throw new Error(harnessError);
  await page.addStyleTag({
    content:
      "*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}",
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  return { page, problems };
}

async function newContext(base, viewport, blocked) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
    reducedMotion: "reduce",
  });
  // Only the local harness may be reached; anything else is recorded and aborted.
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(`${base}/`) || url === base) return route.continue();
    blocked.push(url);
    return route.abort();
  });
  return context;
}

async function layoutProblems(page) {
  return page.evaluate(() => {
    const issues = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1)
      issues.push(`page overflows horizontally (${doc.scrollWidth} > ${doc.clientWidth})`);
    for (const button of document.querySelectorAll("button")) {
      const rect = button.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (button.closest("[data-cui-allow-scroll], .ant-table-content, .ant-table-body")) continue;
      if (rect.left < -1 || rect.right > window.innerWidth + 1) {
        const name = button.getAttribute("aria-label") || button.textContent?.trim() || "button";
        issues.push(`button "${name}" is outside the viewport`);
      }
    }
    return issues;
  });
}

async function compare(actual, expected) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    return await page.evaluate(
      async ({ actual, expected }) => {
        const load = (src) =>
          new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error("cannot decode screenshot"));
            image.src = `data:image/png;base64,${src}`;
          });
        const [a, b] = await Promise.all([load(actual), load(expected)]);
        if (a.width !== b.width || a.height !== b.height)
          return { size: `${a.width}x${a.height} vs baseline ${b.width}x${b.height}` };
        const pixels = (image) => {
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext("2d");
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height);
        };
        const left = pixels(a);
        const right = pixels(b);
        const canvas = document.createElement("canvas");
        canvas.width = a.width;
        canvas.height = a.height;
        const context = canvas.getContext("2d");
        const diff = context.createImageData(a.width, a.height);
        let changed = 0;
        for (let i = 0; i < left.data.length; i += 4) {
          const delta = Math.max(
            Math.abs(left.data[i] - right.data[i]),
            Math.abs(left.data[i + 1] - right.data[i + 1]),
            Math.abs(left.data[i + 2] - right.data[i + 2]),
          );
          const hit = delta > 24;
          if (hit) changed++;
          diff.data[i] = hit ? 255 : left.data[i] / 4;
          diff.data[i + 1] = hit ? 0 : left.data[i + 1] / 4;
          diff.data[i + 2] = hit ? 0 : left.data[i + 2] / 4;
          diff.data[i + 3] = 255;
        }
        context.putImageData(diff, 0, 0);
        return {
          ratio: changed / (a.width * a.height),
          diff: canvas.toDataURL("image/png").split(",")[1],
        };
      },
      { actual: actual.toString("base64"), expected: expected.toString("base64") },
    );
  } finally {
    await context.close();
  }
}

async function runVisual(base, id, spec, results) {
  for (const name of spec.viewports) {
    const label = `${id}@${name}`;
    const blocked = [];
    const context = await newContext(base, viewports[name], blocked);
    let page;
    try {
      const opened = await stablePage(context, base, spec.fixture);
      page = opened.page;
      const issues = [...opened.problems, ...(await layoutProblems(page))];
      const shot = await page.screenshot({ fullPage: true, animations: "disabled", caret: "hide" });
      const baselinePath = path.join(baselineDir, `${id}-${name}.png`);
      if (options["update-baseline"]) {
        await mkdir(baselineDir, { recursive: true });
        await writeFile(baselinePath, shot);
        note(`WROTE ${label} baseline ${path.relative(project, baselinePath)} (review it)`);
      } else if (!existsSync(baselinePath)) {
        await writeFile(path.join(artifactDir, `${id}-${name}.actual.png`), shot);
        issues.push(`missing baseline ${path.relative(project, baselinePath)}`);
      } else {
        const result = await compare(shot, await readFile(baselinePath));
        if (result.size || result.ratio > threshold) {
          await writeFile(path.join(artifactDir, `${id}-${name}.actual.png`), shot);
          if (result.diff)
            await writeFile(
              path.join(artifactDir, `${id}-${name}.diff.png`),
              Buffer.from(result.diff, "base64"),
            );
          issues.push(
            result.size
              ? `screenshot size changed: ${result.size}`
              : `pixel difference ${(result.ratio * 100).toFixed(3)}% exceeds ${(threshold * 100).toFixed(3)}%`,
          );
        } else note(`  ${label} pixel difference ${(result.ratio * 100).toFixed(3)}%`);
      }
      if (blocked.length) issues.push(`blocked external requests: ${blocked.join(", ")}`);
      results.push({ label, issues });
    } catch (error) {
      results.push({ label, issues: [error.message] });
    } finally {
      if (page && results.at(-1).issues.length)
        await page
          .screenshot({ path: path.join(artifactDir, `${id}-${name}.failure.png`), fullPage: true })
          .catch(() => {});
      await context.close();
    }
  }
}

async function runE2e(base, id, spec, results) {
  const label = `${id}@desktop`;
  const blocked = [];
  const context = await newContext(base, viewports.desktop, blocked);
  let page;
  try {
    const opened = await stablePage(context, base, spec.fixture);
    page = opened.page;
    await spec.e2e({ page });
    const invokes = await page.evaluate(() => window.__cuiInvokes ?? []);
    const issues = [...opened.problems];
    if (blocked.length) issues.push(`blocked external requests: ${blocked.join(", ")}`);
    if (invokes.length)
      issues.push(`unexpected Tauri IPC calls: ${invokes.map((call) => call.command).join(", ")}`);
    results.push({ label, issues });
  } catch (error) {
    results.push({ label, issues: [error.message.split("\n")[0]] });
  } finally {
    if (page && results.at(-1).issues.length)
      await page
        .screenshot({ path: path.join(artifactDir, `${id}.failure.png`), fullPage: true })
        .catch(() => {});
    await context.close();
  }
}

const results = [];
let exitCode = 0;
try {
  let base;
  try {
    base = await startHarness();
  } catch (error) {
    await cleanup();
    fail(EXIT_ENV, `harness server failed to start: ${error.message}`);
  }
  try {
    browser = await chromium.launch({ executablePath, headless: true });
  } catch (error) {
    await cleanup();
    fail(EXIT_ENV, `browser failed to launch (${executablePath}): ${error.message.split("\n")[0]}`);
  }
  note(`controlled-ui ${options.mode}: ${selected.join(", ")} via ${executablePath}`);
  note(`browser ${browser.version()}, node ${process.version}`);
  for (const id of selected) {
    const spec = cases[id];
    if (options.mode === "visual") await runVisual(base, id, spec, results);
    else if (spec.e2e) await runE2e(base, id, spec, results);
    else results.push({ label: id, issues: [`case "${id}" has no e2e scenario`] });
  }
} finally {
  await cleanup();
}
for (const { label, issues } of results) {
  if (issues.length) {
    exitCode = EXIT_FAILED;
    note(`FAIL ${label}`);
    for (const issue of issues) note(`  - ${issue}`);
  } else note(`PASS ${label}`);
}
await writeFile(path.join(artifactDir, "run.log"), `${log.join("\n")}\n`);
await writeFile(path.join(artifactDir, "results.json"), JSON.stringify(results, null, 2));
process.exit(exitCode);
