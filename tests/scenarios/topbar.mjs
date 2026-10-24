// Clicks every top-bar button (New, Open, Save, Save as, Preview, Print, Help, Quit) and prints
// what each one did. Works with either harness mode; add ?posix to HARNESS_URL for macOS paths.
const R = "__player.root";

export default async (t) => {
  const center = async (path) =>
    t.eval(`(() => { const o = ${path}; const b = o.getBounds(${R}); return [(b.xMin + b.xMax) / 2, (b.yMin + b.yMax) / 2]; })()`);
  const clickOn = async (path, wait) => {
    const [x, y] = await center(path);
    await t.click(x, y, wait);
  };
  const log = (k, v) => console.log(k.padEnd(28), JSON.stringify(v));
  const calls = (re) => t.eval(`__log.filter(l => ${re}.test(l[0])).map(l => [l[0], l[1] && (l[1].path ?? l[1].message ?? l[1])])`);
  const objects = () => t.eval(`${R}.mc_stage.$children.filter(c => c.libName).map(c => c.libName)`);
  const app = await t.eval(`__app`);
  const sep = app.startsWith("/") ? "/" : "\\";
  const docs = app.startsWith("/") ? "/Users/test/Documents/" : "C:\\Users\\Test\\Documents\\";
  // the macOS shim: Tauri replaces window.print with an async IPC call
  await t.eval(`window.__printed = []; window.print = () => { window.__printed.push(document.querySelectorAll("#print-root .print-page").length); return Promise.resolve(); }`);
  await t.sleep(1200);

  // --- New on an empty story does nothing; with changes it asks, then resets
  await clickOn(`${R}.NewBtn`, 500);
  log("new (empty) dialogs", await calls(`/dialog-text/`));
  await t.drag(57, 110, 420, 260);
  await t.dialogs(true, false); // "close the current story?" yes, "save changes?" no
  await clickOn(`${R}.NewBtn`, 800);
  log("new (changed)", [await objects(), await calls(`/dialog-text/`)]);

  // --- Save, Save as
  await t.drag(57, 110, 420, 260);
  await t.drag(455, 580, 640, 140);
  await t.dialogs(docs + "top.html");
  await clickOn(`${R}.SaveBtn`, 1500);
  const under = (dir) => t.eval(`[...__files.keys()].filter(k => k.startsWith(${JSON.stringify((dir + sep).toLowerCase())})).sort()`);
  log("save", await under(docs + "top"));
  await clickOn(`${R}.SaveBtn`, 1500); // second save goes to the same folder without a dialog
  log("save again (title)", await t.eval(`${R}.csMakerClass.saveFilePath`));
  await t.dialogs(docs + "top2.html");
  await clickOn(`${R}.SaveAsBtn`, 1500);
  log("save as", await under(docs + "top2"));

  // --- Preview (saved, so it opens straight away)
  await clickOn(`${R}.PreviewBtn`, 500);
  log("preview", (await calls(`/opener/`)).slice(-1));

  // --- Print: two frames per page
  await clickOn(`${R}.btnPrintFrame`, 2500);
  log("print pages", await t.eval(`[window.__printed, document.querySelectorAll("#print-root .print-page").length]`));
  log("print-root on screen", await t.eval(`(() => { const r = document.getElementById("print-root"); return r && getComputedStyle(r).display; })()`));
  await t.shot("t01-after-print");

  // --- Help
  await clickOn(`${R}.HelpBtn`, 500);
  log("help", (await calls(`/opener/`)).slice(-1));

  // --- Open (story unchanged since Save as)
  await clickOn(`${R}.NewBtn`, 800);
  await t.dialogs(docs + "top");
  await clickOn(`${R}.openBtn`, 1500);
  log("open", [await objects(), await t.eval(`${R}.csMakerClass.saveFilePath`)]);

  // --- Quit: asks, then destroys the window
  await t.dialogs(true);
  await clickOn(`${R}.QuitBtn`, 800);
  log("quit", await calls(`/window\\|destroy|dialog-text/`));
  log("paths with backslashes", await t.eval(`[...new Set(__badPaths)]`));
};
