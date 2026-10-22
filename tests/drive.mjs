// Drives tests/harness.html in headless Edge/Chrome over the DevTools protocol.
//   node tests/drive.mjs <scenario.mjs> <outDir>
// Needs the Vite dev server (`bun run dev`) on http://localhost:1420. A scenario module exports
// `default async (t) => {...}` and uses t.click(x, y), t.drag(...), t.eval(js), t.shot(name) etc.
// Coordinates are in stage pixels (the 922x680 Flash stage).

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [, , scenarioPath, outDir = "test-output"] = process.argv;
const BROWSERS = [
  process.env.BROWSER,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean);
const exe = BROWSERS.find((p) => existsSync(p));
if (!exe && !process.env.CDP_PORT) throw new Error("no Edge/Chrome found; set BROWSER");
const url = process.env.HARNESS_URL ?? "http://localhost:1420/tests/harness.html";
// CDP_PORT: attach to an already running app instead (e.g. the Tauri window started with
// WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=<port>)
const attach = !!process.env.CDP_PORT;
const port = attach ? Number(process.env.CDP_PORT) : 9300 + Math.floor(Math.random() * 500);
mkdirSync(outDir, { recursive: true });

const profile = mkdtempSync(join(tmpdir(), "csm-cdp-"));
const browser = attach ? null : spawn(exe, [
  "--headless=new",
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  "--window-size=922,680",
  "--force-device-scale-factor=1",
  "--autoplay-policy=no-user-gesture-required",
  "--use-fake-device-for-media-stream",
  "--use-fake-ui-for-media-stream",
  "about:blank",
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 100; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    if (targets.some((t) => t.type === "page")) break;
  } catch {}
  await sleep(100);
}
const page = targets.find((t) => t.type === "page" && (!attach || /localhost:1420|tauri/.test(t.url)));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
const consoleLines = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { ok, fail } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? fail(new Error(JSON.stringify(msg.error))) : ok(msg.result);
  } else if (msg.method === "Runtime.consoleAPICalled") {
    consoleLines.push(`[${msg.params.type}] ` + msg.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
  } else if (msg.method === "Runtime.exceptionThrown") {
    consoleLines.push("[exception] " + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text));
  }
};
const send = (method, params = {}) =>
  new Promise((ok, fail) => {
    const id = ++seq;
    pending.set(id, { ok, fail });
    ws.send(JSON.stringify({ id, method, params }));
  });

await send("Runtime.enable");
await send("Page.enable");
if (!attach) {
  await send("Emulation.setDeviceMetricsOverride", { width: 922, height: 680, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url });
}

const evaluate = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
for (let i = 0; i < (process.env.NO_READY || attach ? 0 : 200); i++) {
  if (await evaluate("!!window.__ready").catch(() => false)) break;
  await sleep(100);
}

const mouse = (type, x, y, extra = {}) =>
  send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, ...extra });

const t = {
  sleep,
  eval: evaluate,
  async move(x, y) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
  },
  async click(x, y, wait = 150) {
    await t.move(x, y);
    await mouse("mousePressed", x, y);
    await sleep(40);
    await mouse("mouseReleased", x, y);
    await sleep(wait);
  },
  async down(x, y) {
    await t.move(x, y);
    await mouse("mousePressed", x, y);
  },
  async up(x, y) {
    await mouse("mouseReleased", x, y);
  },
  async drag(x1, y1, x2, y2, steps = 12, wait = 250) {
    await t.move(x1, y1);
    await mouse("mousePressed", x1, y1);
    for (let i = 1; i <= steps; i++) {
      const x = x1 + ((x2 - x1) * i) / steps;
      const y = y1 + ((y2 - y1) * i) / steps;
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "left", buttons: 1 });
      await sleep(25);
    }
    await sleep(120);
    await mouse("mouseReleased", x2, y2);
    await sleep(wait);
  },
  /** A stage point where `expr` (an object in the page) is what the mouse would hit. */
  async pointOn(expr) {
    return evaluate(`(() => {
      const o = ${expr};
      const b = o.getBounds(__player.root);
      for (let fy = 0.5, k = 0; k < 9; k++) for (let i = 0; i < 9; i++) {
        const fx = 0.5 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / 10;
        const y = b.yMin + (b.yMax - b.yMin) * (0.5 + ((k % 2 ? 1 : -1) * Math.ceil(k / 2)) / 10);
        const x = b.xMin + (b.xMax - b.xMin) * fx;
        if (__player.pick(x, y) === o) return [x, y];
      }
      return null;
    })()`);
  },
  async type(text) {
    await send("Input.insertText", { text });
    await sleep(100);
  },
  async key(key, code, keyCode) {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: keyCode });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode });
    await sleep(100);
  },
  async shot(name) {
    const r = await send("Page.captureScreenshot", { format: "png" });
    const file = resolve(outDir, name + ".png");
    writeFileSync(file, Buffer.from(r.data, "base64"));
    return file;
  },
  dialogs(...answers) {
    return evaluate(`window.__dialogs.push(...${JSON.stringify(answers)})`);
  },
  console: consoleLines,
};

let failed = false;
try {
  const mod = await import(pathToFileURL(resolve(scenarioPath)).href);
  await mod.default(t);
} catch (e) {
  failed = true;
  console.error("SCENARIO FAILED:", e);
}
writeFileSync(resolve(outDir, "console.log"), consoleLines.join("\n"));
const errors = consoleLines.filter((l) => l.startsWith("[error]") || l.startsWith("[exception]"));
if (errors.length) console.log("console errors:\n" + errors.slice(0, 20).join("\n"));
ws.close();
browser?.kill();
process.exit(failed ? 1 : 0);
