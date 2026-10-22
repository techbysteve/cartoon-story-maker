// Exercises the editor features one by one and prints observable state after each step.
const R = "__player.root";

export default async (t) => {
  const center = async (path) =>
    t.eval(`(() => { const o = ${path}; const b = o.getBounds(${R}); return [(b.xMin + b.xMax) / 2, (b.yMin + b.yMax) / 2]; })()`);
  const clickOn = async (path, wait) => {
    const [x, y] = await center(path);
    await t.click(x, y, wait);
  };
  const state = (js) => t.eval(js);
  const log = (k, v) => console.log(k.padEnd(28), JSON.stringify(v));
  await t.sleep(1200);

  // --- prompts: "next frame" on the last frame
  await clickOn(`${R}.btnNextFrame`, 900);
  log("promt4 after next (empty)", await state(`${R}.promt4_mc._currentframe`));
  await t.shot("f01-prompt");
  await clickOn(`${R}.promt4_mc.close_btn`, 900);
  log("promt4 after close", await state(`${R}.promt4_mc._currentframe`));

  // --- place a character and a bubble
  await t.drag(57, 110, 420, 260);
  await t.drag(455, 580, 640, 140);
  await clickOn(`${R}.btnNextFrame`, 900);
  log("promt2 (add frame?)", await state(`${R}.promt2_mc._currentframe`));
  await clickOn(`${R}.promt2_mc.yes_btn`, 900);
  log("label after yes", await state(`${R}.txtFrameIndex1.text`));
  await clickOn(`${R}.btnPrevFrame`, 300);
  log("label after prev", await state(`${R}.txtFrameIndex1.text`));

  // --- palette: focus the bubble text, open the palette, pick red
  const bubble = `${R}.mc_stage.$children.find(c => c.libName === "bubble_oval")`;
  const [bx, by] = await t.eval(`(() => { const f = ${bubble}["bubbleText1_txt"]; const r = f.$input.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await t.click(bx, by);
  await clickOn(`${R}.colorPallete_mc.showBox`, 600);
  log("palette frame", await state(`${R}.colorPallete_mc._currentframe`));
  log("palette boxes", await state(`${R}.colorPallete_mc.$children.filter(c => /^colBox\\d/.test(c.$name)).length`));
  await t.shot("f02-palette");
  await clickOn(`${R}.colorPallete_mc.colBox180`, 400);
  log("bubble color", await state(`${bubble}.format.color`));
  log("palette closed", await state(`${R}.colorPallete_mc._currentframe`));

  // --- accent panel: open, insert a character into the focused bubble
  await clickOn(`${R}.btnAccentPanel`, 300);
  log("accent visible", await state(`${R}.AccentPanel._visible`));
  await t.click(bx, by);
  await t.eval(`document.activeElement.setSelectionRange(5, 5)`);
  await t.sleep(250);
  await clickOn(`${R}.AccentPanel.S3`, 300);
  log("bubble text", await state(`${bubble}.bubbleText1_txt.text`));
  await t.shot("f03-accent");
  await clickOn(`${R}.AccentPanel.btnClose`, 200);
  log("accent closed", await state(`${R}.AccentPanel._visible`));

  // --- style arrows on the bubble
  await clickOn(`${bubble}.btnNext`, 300);
  log("bubble style", await state(`${bubble}._currentframe + " " + ${bubble}["bubbleText2_txt"].text`));

  // --- character: flip, depth, delete, undo
  const ch = `${R}.mc_stage.$children.find(c => c.libName === "main1")`;
  const [cx, cy] = await t.pointOn(ch);
  await t.click(cx, cy);
  log("selected", await state(`${R}.objColl._currObj && ${R}.objColl._currObj.libName`));
  await clickOn(`${R}.btnFlip_H`, 200);
  log("flipped xscale", await state(`${ch}._xscale`));
  await clickOn(`${R}.btnDeleteObj`, 200);
  log("after delete", await state(`!!${ch}`));
  await clickOn(`${R}.btnUndoDeleteObj`, 300);
  log("after undo", await state(`[!!${ch}, ${ch} && ${ch}._xscale]`));
  // depth: the character goes in front of the bubble and back again
  const [cx2, cy2] = await t.pointOn(ch);
  await t.click(cx2, cy2);
  const depths = `[${ch}.getDepth(), ${bubble}.getDepth()]`;
  log("depths before", await state(depths));
  await clickOn(`${R}.btnDepth_up`, 200);
  log("depths after up", await state(depths));
  await clickOn(`${R}.btnDepth_Down`, 200);
  log("depths after down", await state(depths));

  // --- imported foreground picture
  await t.eval(`(async () => {
    const c = document.createElement("canvas"); c.width = 120; c.height = 90;
    const g = c.getContext("2d"); g.fillStyle = "#2a7"; g.fillRect(0, 0, 120, 90); g.fillStyle = "#fff"; g.fillText("photo", 40, 45);
    const b = await new Promise(r => c.toBlob(r, "image/png"));
    __put("C:\\\\Pictures\\\\photo.png", new Uint8Array(await b.arrayBuffer()));
  })()`);
  await t.dialogs(["C:\\Pictures\\photo.png"]);
  await clickOn(`${R}.lib_minor1.browse_btn`, 800);
  log("foreground counter", await state(`${R}.lib_minor1.counter_txt.text`));
  await t.drag(320, 590, 700, 300);
  log("picture placed", await state(`(() => { const p = ${R}.mc_stage.$children.find(c => c.libName === "minor1"); return p && [p.fileName, p.imgLoader_mc._width, p.imgLoader_mc._height]; })()`));
  await t.shot("f04-picture");

  // --- audio bubble: drop, open "add sound", attach an mp3
  await t.eval(`__put("C:\\\\Music\\\\hello.mp3", new Uint8Array([0xff, 0xfb, 0x90, 0x00]))`);
  const [vx, vy] = await center(`${R}.panel_bubble.tg3.input_voice`);
  await t.drag(vx, vy, 300, 330);
  const panel = `${R}.mc_stage.$children.find(c => c.$name.startsWith("mc_recordPanel"))`;
  log("record panel frame", await state(`${panel} && ${panel}._currentframe`));
  await t.shot("f05-voice");
  await clickOn(`${panel}.addSound_btn`, 400);
  log("record panel frame", await state(`${panel}._currentframe`));
  await t.dialogs("C:\\Music\\hello.mp3");
  await clickOn(`${panel}.btnBrowse`, 800);
  log("after attach", await state(`[${panel}._currentframe, ${panel}.owner.filePath]`));
  await t.shot("f06-voice-attached");

  // --- save, start a new story, open the saved one again
  await t.dialogs("C:\\Users\\Test\\Documents\\round.html");
  await clickOn(`${R}.SaveBtn`, 1500);
  const savedXml = await t.eval(`__readText("C:\\\\Users\\\\Test\\\\Documents\\\\round\\\\data\\\\export.xml")`);
  log("saved media", await t.eval(`[...__files.keys()].filter(k => k.includes("round\\\\data\\\\media"))`));
  await clickOn(`${R}.NewBtn`, 800);
  log("after new", await state(`[${R}.mc_stage.$children.filter(c => c.libName).length, ${R}.txtFrameIndex1.text]`));
  await t.dialogs("C:\\Users\\Test\\Documents\\round");
  await clickOn(`${R}.openBtn`, 1500);
  log("after open", await state(`[${R}.mc_stage.$children.filter(c => c.libName).map(c => c.libName), ${R}.txtFrameIndex1.text]`));
  await t.shot("f07-reopened");
  const again = await t.eval(`(() => { let s = "<?xml version='1.0' ?>\\r\\n<frames>\\r\\n"; const a = window.__player && ${R}; return null; })()`);
  void again;
  await t.dialogs("C:\\Users\\Test\\Documents\\round2.html");
  await clickOn(`${R}.SaveAsBtn`, 1500);
  const resaved = await t.eval(`__readText("C:\\\\Users\\\\Test\\\\Documents\\\\round2\\\\data\\\\export.xml")`);
  log("round trip identical", savedXml === resaved);
  if (savedXml !== resaved) {
    console.log("--- first save\n" + savedXml + "\n--- after reopen\n" + resaved);
  }
  log("dialog texts", await t.eval(`__log.filter(l => l[0] === "dialog-text").map(l => l[1])`));
};
