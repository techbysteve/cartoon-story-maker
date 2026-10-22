// Print, Help, recording and Quit.
const R = "__player.root";

export default async (t) => {
  const log = (k, v) => console.log(k.padEnd(26), JSON.stringify(v));
  const center = async (path) =>
    t.eval(`(() => { const o = ${path}; const b = o.getBounds(${R}); return [(b.xMin + b.xMax) / 2, (b.yMin + b.yMax) / 2]; })()`);
  const clickOn = async (path, wait) => {
    const [x, y] = await center(path);
    await t.click(x, y, wait);
  };
  await t.sleep(1200);
  await t.drag(70, 580, 500, 230);
  await t.drag(57, 110, 420, 260);
  await t.drag(455, 580, 640, 140);
  await t.click(620, 476, 400); // add frame
  await t.drag(161, 210, 520, 250);

  // --- print: capture the page layout when the print dialog would open
  await t.eval(`window.print = () => { window.__printed = [...document.querySelectorAll("#print-root .print-page")].map(p => p.textContent.replace(/\\s+/g, " ").trim()); const keep = document.getElementById("print-root").cloneNode(true); keep.id = "print-copy"; document.body.appendChild(keep); }`);
  await clickOn(`${R}.btnPrintFrame`, 1500);
  log("printed pages", await t.eval(`window.__printed`));
  await t.eval(`(() => { const r = document.getElementById("print-copy"); if (r) { r.style.display = "block"; r.style.position = "absolute"; r.style.top = "0"; r.style.left = "0"; r.style.background = "#fff"; r.style.zIndex = 9; r.style.transform = "scale(0.7)"; r.style.transformOrigin = "0 0"; } })()`);
  await t.shot("m01-print");
  await t.eval(`document.getElementById("print-copy")?.remove()`);
  await t.sleep(1200);

  // --- help
  await clickOn(`${R}.HelpBtn`, 300);
  log("help opened", await t.eval(`__log.filter(l => String(l[0]).includes("opener")).map(l => l[1])`));

  // --- record a voice bubble with the (fake) microphone
  const [vx, vy] = await center(`${R}.panel_bubble.tg3.input_voice`);
  await t.drag(vx, vy, 300, 330);
  const panel = `${R}.mc_stage.$children.find(c => c.$name.startsWith("mc_recordPanel"))`;
  await clickOn(`${panel}.addSound_btn`, 300);
  await clickOn(`${panel}.newSound_btn`, 300);
  log("panel frame (record UI)", await t.eval(`${panel}._currentframe`));
  await clickOn(`${panel}.btnRecordStop`, 1500);
  log("recording", await t.eval(`(async () => (await import("/src/editor/mdm.ts")).mdm.Audio.isRecording())()`));
  await t.shot("m02-recording");
  await clickOn(`${panel}.btnRecordStop`, 200);
  for (let i = 0; i < 40; i++) {
    if ((await t.eval(`${panel}._currentframe`)) === 31) break;
    await t.sleep(250);
  }
  log("panel frame after encode", await t.eval(`${panel}._currentframe`));
  log("written", await t.eval(`__log.filter(l => l[0] === "fs_write_bytes").map(l => [l[1], __files.get(__fsKey(l[1]))?.length])`));
  log("save enabled", await t.eval(`${panel}.btnSave.enabled`));
  await t.shot("m03-recorded");
  await clickOn(`${panel}.btnSave`, 400);
  log("owner sound", await t.eval(`[${panel}._currentframe, ${panel}.owner.filePath, __files.has(__fsKey(${panel}.owner.filePath.replace(".mp3", ".wav")))]`));

  // --- quit with unsaved changes, answer "no" to saving
  await t.dialogs(false);
  await clickOn(`${R}.QuitBtn`, 800);
  log("quit dialogs", await t.eval(`__log.filter(l => l[0] === "dialog-text").map(l => l[1])`));
  log("window destroyed", await t.eval(`__log.some(l => String(l[0]).includes("destroy"))`));
  log("media cleared", await t.eval(`[...__files.keys()].filter(k => k.startsWith("c:\\\\csm\\\\data\\\\media"))`));
};
