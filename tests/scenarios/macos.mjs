// The file features against macOS-style paths. Run with HARNESS_URL=http://localhost:1420/tests/harness.html?posix
// Imports a picture, a background and a sound, saves, reopens, saves again and previews, then
// checks the story folder's layout and that no path reached the file system with a backslash.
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
  const filesUnder = (dir) => t.eval(`[...__files.keys()].filter(k => k.startsWith(${JSON.stringify(dir.toLowerCase())})).sort()`);
  await t.sleep(1200);

  await t.drag(57, 110, 420, 260);
  await t.drag(455, 580, 640, 140);

  // --- foreground picture
  await t.eval(`(async () => {
    const c = document.createElement("canvas"); c.width = 120; c.height = 90;
    const g = c.getContext("2d"); g.fillStyle = "#2a7"; g.fillRect(0, 0, 120, 90);
    const b = await new Promise(r => c.toBlob(r, "image/png"));
    __put("/Users/test/Pictures/photo.png", new Uint8Array(await b.arrayBuffer()));
    const c2 = document.createElement("canvas"); c2.width = 800; c2.height = 600;
    const b2 = await new Promise(r => c2.toBlob(r, "image/jpeg"));
    __put("/Users/test/Pictures/beach.jpg", new Uint8Array(await b2.arrayBuffer()));
  })()`);
  await t.dialogs(["/Users/test/Pictures/photo.png"]);
  await clickOn(`${R}.lib_minor1.browse_btn`, 800);
  log("foreground list", await state(`${R}.userPicList`));
  await t.drag(320, 590, 700, 300);
  log("picture placed", await state(`(() => { const p = ${R}.mc_stage.$children.find(c => c.libName === "minor1"); return p && [p.imgLoader_mc._width > 0, p.imgLoader_mc._height > 0]; })()`));

  // --- background picture (resized through setJpgSize/bmpToJpg)
  await t.dialogs(["/Users/test/Pictures/beach.jpg"]);
  await clickOn(`${R}.lib_minor2.btnBrowse`, 800);
  log("background list", await state(`${R}.bgPicList`));
  const [gx, gy] = await center(`${R}.lib_minor2.mc_obj`);
  await t.drag(gx, gy, 500, 230);

  // --- audio bubble with an attached mp3
  await t.eval(`__put("/Users/test/Music/hello.mp3", new Uint8Array([0xff, 0xfb, 0x90, 0x00]))`);
  const [vx, vy] = await center(`${R}.panel_bubble.tg3.input_voice`);
  await t.drag(vx, vy, 300, 330);
  const panel = `${R}.mc_stage.$children.find(c => c.$name.startsWith("mc_recordPanel"))`;
  await clickOn(`${panel}.addSound_btn`, 400);
  await t.dialogs("/Users/test/Music/hello.mp3");
  await clickOn(`${panel}.btnBrowse`, 800);
  log("sound attached", await state(`[${panel}._currentframe, ${panel}.owner.filePath]`));

  // --- save
  await t.dialogs("/Users/test/Documents/round.html");
  await clickOn(`${R}.SaveBtn`, 1500);
  log("window title", await state(`${R}.csMakerClass.saveFilePath`));
  log("story folder", await filesUnder("/Users/test/Documents/round/"));
  const savedXml = await t.eval(`__readText("/Users/test/Documents/round/data/export.xml")`);
  log("media in xml", (savedXml ?? "").match(/media\/[^<]*/g));

  // --- new, then open the saved story
  await clickOn(`${R}.NewBtn`, 800);
  await t.dialogs("/Users/test/Documents/round");
  await clickOn(`${R}.openBtn`, 1500);
  log("after open", await state(`[${R}.mc_stage.$children.filter(c => c.libName).map(c => c.libName), ${R}.txtFrameIndex1.text]`));
  log("reopened pictures", await state(`[${R}.userPicList, ${R}.bgPicList]`));
  await t.shot("m01-reopened");

  // --- save as, then preview
  await t.dialogs("/Users/test/Documents/round2.html");
  await clickOn(`${R}.SaveAsBtn`, 1500);
  const resaved = await t.eval(`__readText("/Users/test/Documents/round2/data/export.xml")`);
  log("round trip identical", savedXml !== null && savedXml === resaved);
  await clickOn(`${R}.PreviewBtn`, 500);
  log("preview opened", await t.eval(`__log.filter(l => /opener/.test(l[0])).map(l => l[1].path)`));

  log("paths with backslashes", await t.eval(`[...new Set(__badPaths)]`));
  log("dialog texts", await t.eval(`__log.filter(l => l[0] === "dialog-text").map(l => l[1])`));
};
