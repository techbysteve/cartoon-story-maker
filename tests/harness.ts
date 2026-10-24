// Runs the editor in a plain browser with Tauri's IPC mocked by an in-memory file system,
// so tests/drive.mjs can script it over CDP. Dialog answers are queued in window.__dialogs.

import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import { currentPlayer } from "../src/runtime/player";

// ?posix runs the editor against macOS-style paths; any path that reaches the "OS" with a
// backslash in it is recorded in window.__badPaths (on macOS it would become part of a name)
const POSIX = new URLSearchParams(location.search).has("posix");
const APP = POSIX ? "/Users/test/Library/Application Support/org.cartoonstorymaker.desktop/" : "C:\\CSM\\";
const PERSONAL = POSIX ? "/Users/test/Documents/" : "C:\\Users\\Test\\Documents\\";
const SEP = POSIX ? "/" : "\\";
/** A Windows-style relative path in the platform's form. */
const rel = (p: string) => (POSIX ? p.replace(/\\/g, "/") : p);
const files = new Map<string, Uint8Array>();
const log: any[] = [];
const badPaths: string[] = [];
const key = (p: string) => {
  if (POSIX) {
    if (p.includes("\\")) badPaths.push(p);
    return p.replace(/\/+/g, "/").replace(/\/$/, "").toLowerCase();
  }
  return p.replace(/[\\/]+/g, "\\").replace(/\\$/, "").toLowerCase();
};
const enc = new TextEncoder();
const urls = new Map<string, string>();

function put(path: string, data: Uint8Array | string) {
  files.set(key(path), typeof data === "string" ? enc.encode(data) : data);
  urls.delete(key(path));
}
function dirOf(p: string) {
  const k = key(p);
  return k.substring(0, k.lastIndexOf(SEP));
}
function isDir(p: string) {
  const k = key(p) + SEP;
  for (const f of files.keys()) if (f.startsWith(k)) return true;
  return dirs.has(key(p));
}
const dirs = new Set<string>([key(APP + rel("data\\media\\foreground")), key(APP + rel("data\\media\\background"))]);

function utf16(text: string) {
  const out = new Uint8Array(2 + text.length * 2);
  out[0] = 0xff;
  out[1] = 0xfe;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    out[2 + i * 2] = c & 255;
    out[3 + i * 2] = c >> 8;
  }
  return out;
}
function decode(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b.subarray(2));
  return new TextDecoder().decode(b).replace(/^\uFEFF/, "");
}

const dialogs: any[] = [];
(window as any).__dialogs = dialogs;
(window as any).__files = files;
(window as any).__fsKey = key;
(window as any).__log = log;
(window as any).__badPaths = badPaths;
(window as any).__app = APP;
(window as any).__put = put;
(window as any).__readText = (p: string) => {
  const b = files.get(key(p));
  return b ? decode(b) : null;
};

async function seed() {
  const accent = await fetch("/src-tauri/resources/app/accent_panel.txt").then((r) => r.arrayBuffer());
  put(APP + "accent_panel.txt", new Uint8Array(accent));
  put(APP + "player.html", "<html>player</html>");
  put(APP + rel("data\\player.swf"), "FWS");
  put(APP + rel("data\\player\\player.js"), "//player");
}

mockWindows("main");
mockIPC((cmd, args: any) => {
  log.push([cmd, args]);
  switch (cmd) {
    case "app_info":
      return { app_path: APP, personal: PERSONAL };
    case "fs_copy_file": {
      const b = files.get(key(args.src));
      if (!b || !isDir(dirOf(args.dst))) return false;
      put(args.dst, b);
      return true;
    }
    case "fs_delete_file":
      return files.delete(key(args.path));
    case "fs_delete_folder": {
      const k = key(args.path);
      for (const f of [...files.keys()]) if (f === k || f.startsWith(k + SEP)) files.delete(f);
      for (const d of [...dirs]) if (d === k || d.startsWith(k + SEP)) dirs.delete(d);
      return true;
    }
    case "fs_make_folder":
      dirs.add(key(args.path));
      return true;
    case "fs_folder_exists":
      return isDir(args.path);
    case "fs_file_exists":
      return files.has(key(args.path));
    case "fs_get_file_list": {
      const d = key(args.dir) + SEP;
      const ext = String(args.mask).toLowerCase().replace("*", "");
      return [...files.keys()]
        .filter((f) => f.startsWith(d) && !f.slice(d.length).includes(SEP))
        .map((f) => f.slice(d.length))
        .filter((n) => args.mask === "*.*" || n.endsWith(ext))
        .sort();
    }
    case "fs_save_file_unicode":
      put(args.path, utf16(args.text));
      return true;
    case "fs_save_file_utf8":
      put(args.path, args.text);
      return true;
    case "fs_load_text": {
      const b = files.get(key(args.path));
      if (!b) throw new Error("not found " + args.path);
      return decode(b);
    }
    case "fs_copy_folder": {
      const s = key(args.src) + SEP;
      for (const [f, b] of [...files]) if (f.startsWith(s)) put(args.dst + SEP + f.slice(s.length), b);
      dirs.add(key(args.dst));
      return true;
    }
    case "fs_read_bytes":
      return files.get(key(args.path))?.buffer;
    case "fs_write_bytes":
      return undefined;
    case "image_jpg_size":
      return [800, 600];
    case "image_set_jpg_size":
      put(args.dst, files.get(key(args.src)) ?? new Uint8Array());
      return true;
    case "image_bmp_to_jpg":
      put(args.path.replace(/\.bmp$/i, ".jpg"), files.get(key(args.path)) ?? new Uint8Array());
      return true;
    case "plugin:dialog|open":
    case "plugin:dialog|save":
      return dialogs.length ? dialogs.shift() : null;
    case "plugin:dialog|ask":
    case "plugin:dialog|confirm":
    case "plugin:dialog|message": {
      const a = dialogs.length ? dialogs.shift() : true;
      log.push(["dialog-text", args?.message]);
      // ask() and confirm() go through "message" and compare its answer with the button label
      if (cmd === "plugin:dialog|message" && typeof a === "boolean") {
        const b = args?.buttons;
        if (b === "YesNo") return a ? "Yes" : "No";
        if (b === "OkCancel") return a ? "Ok" : "Cancel";
        if (b && typeof b === "object") return a ? (b.OkCancelCustom?.[0] ?? b.OkCustom ?? "Ok") : (b.OkCancelCustom?.[1] ?? "Cancel");
        return "Ok";
      }
      return a;
    }
    default:
      return undefined;
  }
});

// raw-body invokes carry their target in a header, which mockIPC drops
const mockedInvoke = (window as any).__TAURI_INTERNALS__.invoke;
(window as any).__TAURI_INTERNALS__.invoke = (cmd: string, args: any, options: any) => {
  if (cmd === "fs_write_bytes") {
    const path = decodeURIComponent(options?.headers?.path ?? "");
    log.push([cmd, path]);
    put(path, new Uint8Array(args));
    return Promise.resolve(null);
  }
  return mockedInvoke(cmd, args, options);
};

// in-memory files are shown through blob URLs instead of the asset protocol
(window as any).__TAURI_INTERNALS__.convertFileSrc = (p: string) => {
  const k = key(p);
  const b = files.get(k);
  if (!b) return "about:blank#" + encodeURIComponent(p);
  let u = urls.get(k);
  if (!u) {
    const type = /\.png$/.test(k) ? "image/png" : /\.gif$/.test(k) ? "image/gif" : /\.mp3$/.test(k) ? "audio/mpeg" : "image/jpeg";
    u = URL.createObjectURL(new Blob([b as BlobPart], { type }));
    urls.set(k, u);
  }
  return u;
};

seed().then(async () => {
  await import("../src/main");
  const wait = () => new Promise((r) => setTimeout(r, 50));
  while (!currentPlayer?.root) await wait();
  (window as any).__player = currentPlayer;
  (window as any).__ready = true;
});
