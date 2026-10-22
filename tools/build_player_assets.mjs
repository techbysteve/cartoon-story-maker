// Packs the player's converted SWF library into data/player/assets.js (a classic script, so it
// loads from file:// where fetch() is blocked) and copies its sounds next to it.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const src = "public/swf/player";
const out = "src-tauri/resources/app/data/player";
mkdirSync(out, { recursive: true });
const library = readFileSync(`${src}/library.json`, "utf8");
const shapes = readFileSync(`${src}/shapes.json`, "utf8");
writeFileSync(`${out}/assets.js`, `window.CSM_PLAYER={library:${library},shapes:${shapes}};\n`);
if (existsSync(`${src}/sounds`)) cpSync(`${src}/sounds`, `${out}/sounds`, { recursive: true });
console.log(`wrote ${out}/assets.js`);
