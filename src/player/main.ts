// Entry point of the story player bundled into saved stories (data/player/player.js).
// It is a classic script so the story can be opened straight from disk (file://).

import css from "../runtime/runtime.css?inline";
import { setTextLoader } from "../runtime/as2";
import { Library, type LibraryData } from "../runtime/library";
import { Player } from "../runtime/player";
import { playerScripts } from "./scripts";

declare global {
  interface Window {
    CSM_PLAYER?: { library: LibraryData; shapes: Record<string, string> };
    CSM_EXPORT_XML?: string;
  }
}

function decode(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b.subarray(2));
  return new TextDecoder("utf-8").decode(b);
}

async function loadText(url: string): Promise<string> {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(r.statusText);
    return decode(await r.arrayBuffer());
  } catch (e) {
    // file:// pages cannot fetch; saved stories carry a copy of export.xml in data/export.js
    if (url === "data/export.xml" && typeof window.CSM_EXPORT_XML === "string") return window.CSM_EXPORT_XML;
    throw e;
  }
}

function boot() {
  const assets = window.CSM_PLAYER;
  const host = document.getElementById("player");
  if (!assets || !host) return;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);
  setTextLoader(loadText);
  const lib = new Library(assets.library, assets.shapes, "p", "data/player/");
  new Player(lib, playerScripts, host).start();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
