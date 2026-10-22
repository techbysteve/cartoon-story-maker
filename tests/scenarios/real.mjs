// End-to-end against the real Tauri backend (attach with CDP_PORT=<port>; the app must have been
// started with WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=<port>).
// Env: STORY_DIR = folder (must not exist) to save into, JPG = a jpeg to import as background.
const R = `document.querySelector(".swf-stage").firstChild.$do`;

export default async (t) => {
  await t.sleep(1500);
  const story = process.env.STORY_DIR;
  const jpg = process.env.JPG;
  const log = (k, v) => console.log(k.padEnd(24), JSON.stringify(v));

  // import a jpeg as background: exercises image_jpg_size / image_set_jpg_size / image_bmp_to_jpg
  await t.eval(`${R}.loadminor2Background(${JSON.stringify(jpg)})`);
  await t.sleep(1500);
  const bg = await t.eval(`(async () => {
    const inv = window.__TAURI_INTERNALS__.invoke;
    const ap = (await inv("app_info")).app_path;
    const files = await inv("fs_get_file_list", { dir: ap + "data\\\\media\\\\background\\\\", mask: "*.*" });
    const size = files.length ? await inv("image_jpg_size", { path: ap + "data\\\\media\\\\background\\\\" + files[0] }) : null;
    const thumb = ${R}.lib_minor2.mc_obj.minor2.imgLoader_mc;
    return { files, size, counter: ${R}.lib_minor2.counter_txt.text, thumb: [thumb._width, thumb._height] };
  })()`);
  log("imported background", bg);

  // place the imported background and a character
  await t.drag(208, 585, 500, 230);
  await t.drag(57, 110, 420, 260);
  await t.sleep(800);
  log("on stage", await t.eval(`${R}.mc_stage.$children.filter(c => c.libName).map(c => [c.libName, c._x, c._y, Math.round(c._width), Math.round(c._height)])`));
  await t.shot("real-placed");

  // mp3 encoding through the rspmp3dll stand-in
  const mp3 = await t.eval(`(async () => {
    const inv = window.__TAURI_INTERNALS__.invoke;
    const ap = (await inv("app_info")).app_path;
    const n = 44100, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
    const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 44100, true); v.setUint32(28, 176400, true);
    v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) { const s = Math.sin(i / 10) * 8000; v.setInt16(44 + i * 4, s, true); v.setInt16(46 + i * 4, s, true); }
    const base = ap + "data\\\\media\\\\frame0_sound99";
    await inv("fs_write_bytes", new Uint8Array(buf), { headers: { path: encodeURIComponent(base + ".wav") } });
    const { mdm } = await import("/src/editor/mdm.ts");
    const lib = new mdm.DLL("rspmp3dll.dll");
    for (const p of [base + ".wav", base + ".mp3", "128", "stereo", "normal", "0", "0"]) lib.addParameter("string", p);
    const clip = { stopped: 0, played: 0, stop() { this.stopped++; }, play() { this.played++; } };
    lib.call("integer", "mp3encode", clip);
    for (let i = 0; i < 100 && !clip.played; i++) await new Promise(r => setTimeout(r, 100));
    const bytes = new Uint8Array(await inv("fs_read_bytes", { path: base + ".mp3" }));
    return { resumed: clip.played, mp3Bytes: bytes.length, frameSync: bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 };
  })()`);
  log("mp3 encode", mp3);

  // save without a dialog: an existing save path goes straight to the folder logic
  await t.eval(`(() => { ${R}.csMakerClass.saveFilePath = ${JSON.stringify(story)}; ${R}.doExport("Save"); })()`);
  await t.sleep(2500);
  log("saved title", await t.eval(`document.title`));
};
