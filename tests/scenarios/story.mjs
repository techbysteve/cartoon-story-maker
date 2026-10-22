// Builds a two-frame story through the UI, saves it, and checks what was written.
const STAGE = "__player.root";

export default async (t) => {
  await t.sleep(1200);
  // background: library slot -> stage
  await t.drag(70, 580, 500, 230);
  // main character
  await t.drag(57, 110, 420, 260);
  // speech bubble from the text bubbles panel
  await t.drag(455, 580, 640, 140);
  await t.shot("01-placed");

  const placed = await t.eval(`${STAGE}.mc_stage.$children.filter(c => c.libName).map(c => [c.$name, c.libName, c._x, c._y, c._xscale])`);
  console.log("placed", JSON.stringify(placed));

  // type into the bubble
  const tf = await t.eval(`(() => { const b = ${STAGE}.mc_stage.$children.find(c => c.libName === "bubble_oval"); const f = b["bubbleText" + b._currentframe + "_txt"]; const r = f.$input.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, f.text]; })()`);
  console.log("bubble text before", tf[2]);
  await t.click(tf[0], tf[1]);
  await t.eval(`document.activeElement.select()`);
  await t.type("Hello there");
  await t.click(279, 478); // bold
  await t.sleep(200);

  // select the character and enlarge for a moment
  await t.click(420, 260);
  await t.down(279, 444);
  await t.sleep(500);
  await t.up(279, 444);
  await t.sleep(200);
  await t.click(342, 444); // rotate left (press: one step per frame while held)
  await t.shot("02-edited");

  const xml1 = await t.eval(`__player.root.csMakerClass && (window.G = undefined, String(${STAGE}.objColl.constructor.allFrames.length))`);
  console.log("frames in memory", xml1);

  // add a frame and put a different character on it
  await t.click(620, 476);
  await t.sleep(300);
  await t.drag(161, 210, 520, 250);
  await t.shot("03-frame2");
  console.log("label", await t.eval(`${STAGE}.txtFrameIndex1.text`));

  // back to frame 1
  await t.click(704, 445);
  await t.sleep(300);
  console.log("label after prev", await t.eval(`${STAGE}.txtFrameIndex1.text`));
  await t.shot("04-back-to-1");

  // Save -> choose a file name in the (mocked) dialog
  await t.dialogs("C:\\Users\\Test\\Documents\\mystory.html");
  await t.click(113, 14);
  await t.sleep(1500);
  const saved = await t.eval(`(() => {
    const keys = [...__files.keys()].filter(k => k.startsWith("c:\\\\users\\\\test\\\\documents\\\\mystory"));
    return { keys, xml: __readText("C:\\\\Users\\\\Test\\\\Documents\\\\mystory\\\\data\\\\export.xml") };
  })()`);
  console.log("saved files", JSON.stringify(saved.keys));
  console.log(saved.xml);
  console.log("title calls", JSON.stringify(await t.eval(`__log.filter(l => String(l[0]).includes("title")).map(l => l[1])`)));
  await t.shot("05-saved");
};
