// Builds a saved-story folder (as the editor writes it) from an export.xml for player tests.
//   node tests/make_story.mjs <export.xml (utf-8)> <outDir>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const [, , xmlPath, out] = process.argv;
const xml = readFileSync(xmlPath, "utf8");
const app = "src-tauri/resources/app";
mkdirSync(join(out, "data", "media", "foreground"), { recursive: true });
mkdirSync(join(out, "data", "media", "background"), { recursive: true });
cpSync(join(app, "player.html"), join(out, basename(out) + ".html"));
cpSync(join(app, "data", "player"), join(out, "data", "player"), { recursive: true });
const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(xml, "utf16le")]);
writeFileSync(join(out, "data", "export.xml"), utf16);
writeFileSync(join(out, "data", "export.js"), "window.CSM_EXPORT_XML = " + JSON.stringify(xml) + ";\n");
console.log(join(out, basename(out) + ".html"));
