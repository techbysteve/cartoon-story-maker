import "./runtime/runtime.css";
import { setTextLoader } from "./runtime/as2";
import { Library } from "./runtime/library";
import { Player } from "./runtime/player";
import { fileUrl, initMdm, loadText } from "./editor/mdm";
import { editorScripts } from "./editor/symbols";

async function boot() {
  await initMdm();
  setTextLoader(loadText);
  const lib = await Library.load("/swf/editor/", "e");
  const player = new Player(lib, editorScripts, document.getElementById("app")!, { resolveUrl: fileUrl });
  player.start();
}

boot().catch((e) => {
  console.error(e);
  document.body.textContent = "Cartoon Story Maker could not start: " + e;
});
