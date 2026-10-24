// Replacement for the Multidmedia Zinc ("mdm") projector API the editor was written against.
// Zinc calls were synchronous; here anything that touches the OS returns a Promise and the
// ported ActionScript awaits it at the same point in the flow.

import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { Mp3Encoder } from "@breezystack/lamejs";
import { currentPlayer } from "../runtime/player";

let appPath = "";
let personalPath = "";

// The ported scripts build and split paths with "\" only. On macOS/Linux the editor still sees
// Windows-style paths ("/Users/a/b" is "\Users\a\b"); they are turned back into native paths
// wherever they leave for the OS. On Windows both conversions are no-ops.
let posix = false;

/** Native path -> the form the editor works with. */
function toEditor(p: string) {
  return posix ? p.replace(/\//g, "\\") : p;
}

/** Editor path -> native path. Repeated separators (the original builds a few) are collapsed. */
function toNative(p: string) {
  return posix ? String(p).replace(/[\\/]+/g, "/") : p;
}

export async function initMdm() {
  const info = await invoke<{ app_path: string; personal: string }>("app_info");
  posix = info.app_path.startsWith("/");
  appPath = toEditor(info.app_path);
  personalPath = toEditor(info.personal);
}

/** Local paths become asset-protocol URLs; repeated separators (the original builds a few) are collapsed. */
export function fileUrl(path: string) {
  if (posix) return /^[\\/]/.test(path) ? convertFileSrc(toNative(path)) : path.replace(/\\/g, "/");
  if (/^[a-zA-Z]:[\\/]/.test(path)) return convertFileSrc(path.replace(/[\\/]+/g, "\\"));
  if (/^\\\\/.test(path)) return convertFileSrc("\\\\" + path.slice(2).replace(/[\\/]+/g, "\\"));
  return path;
}

/** Loads a text file for LoadVars/XML.load; relative URLs resolve against the application folder. */
export function loadText(url: string): Promise<string> {
  const absolute = posix ? /^[\\/]/.test(url) : /^[a-zA-Z]:[\\/]|^\\\\/.test(url);
  const path = absolute ? url : appPath + url.replace(/\//g, "\\");
  return invoke<string>("fs_load_text", { path: toNative(path) });
}

/** Splits a Zinc filter list ("desc|*.a;*.b" or "*.html") into dialog filters. */
function filters(list: string | undefined) {
  if (!list) return undefined;
  const parts = list.split("|");
  const pats = parts.length > 1 ? parts[1] : parts[0];
  const extensions = pats
    .split(/[;,]/)
    .map((p) => p.trim().replace(/^\*\./, ""))
    .filter((e) => e && e !== "*");
  if (!extensions.length) return undefined;
  return [{ name: parts.length > 1 ? parts[0] : extensions.join(", "), extensions }];
}

const BrowseFile = {
  title: "",
  filterList: "",
  defaultFilename: "",
  buttonText: "",
  dialogText: "",
  creatorCode: "",
  defaultDirectory: "",
  allowMultiple: false,
  /** Zinc used one dialog for both; the port marks the "save story" call explicitly. */
  mode: "open" as "open" | "save",

  /** Resolves to a path, an array of paths (allowMultiple) or the string "false" when cancelled. */
  async show(): Promise<any> {
    const defaultPath = this.defaultDirectory
      ? this.defaultFilename
        ? this.defaultDirectory.replace(/\\?$/, "\\") + this.defaultFilename
        : this.defaultDirectory
      : this.defaultFilename || undefined;
    const opts = {
      title: this.title || undefined,
      filters: filters(this.filterList),
      defaultPath: defaultPath && toNative(defaultPath),
    };
    const mode = this.mode;
    this.mode = "open";
    if (mode === "save") {
      const r = await save(opts);
      return r == null ? "false" : toEditor(r);
    }
    const r = await open({ ...opts, multiple: !!this.allowMultiple, directory: false });
    if (r === null || (Array.isArray(r) && r.length === 0)) return "false";
    return Array.isArray(r) ? r.map(toEditor) : toEditor(r);
  },
};

const BrowseFolder = {
  title: "",
  defaultDirectory: "",
  /** Zinc returned the folder with a trailing backslash; callers rely on that. */
  async show(): Promise<string> {
    const r = await open({ directory: true, title: this.title || undefined, defaultPath: this.defaultDirectory ? toNative(this.defaultDirectory) : undefined });
    if (!r || Array.isArray(r)) return "false";
    return toEditor(r).replace(/\\?$/, "\\");
  },
};

// ---------------------------------------------------------------------------- recording

let recording: { ctx: AudioContext; stream: MediaStream; node: ScriptProcessorNode; left: Float32Array[]; right: Float32Array[]; path: string; rate: number } | null = null;
let pendingWrite: Promise<unknown> = Promise.resolve();

function encodeWav(left: Float32Array, right: Float32Array, rate: number): Uint8Array {
  const n = left.length;
  const buf = new ArrayBuffer(44 + n * 4);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + n * 4, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, n * 4, true);
  let o = 44;
  for (let i = 0; i < n; i++) {
    v.setInt16(o, Math.max(-1, Math.min(1, left[i])) * 0x7fff, true);
    v.setInt16(o + 2, Math.max(-1, Math.min(1, right[i])) * 0x7fff, true);
    o += 4;
  }
  return new Uint8Array(buf);
}

function concat(chunks: Float32Array[]) {
  const out = new Float32Array(chunks.reduce((s, c) => s + c.length, 0));
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

async function writeBytes(path: string, bytes: Uint8Array) {
  await invoke("fs_write_bytes", bytes, { headers: { path: encodeURIComponent(toNative(path)) } });
}

const Recorder = {
  isRecording() {
    return recording !== null;
  },
  startRecording(path: string, rate: number, _channels: number) {
    const ctx = new AudioContext({ sampleRate: Number(rate) || 44100 });
    const state = { ctx, stream: null as any, node: null as any, left: [] as Float32Array[], right: [] as Float32Array[], path, rate: ctx.sampleRate };
    recording = state;
    navigator.mediaDevices
      .getUserMedia({ audio: { channelCount: 2, echoCancellation: false, noiseSuppression: false } })
      .then((stream) => {
        if (recording !== state) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        state.stream = stream;
        const src = ctx.createMediaStreamSource(stream);
        const node = ctx.createScriptProcessor(4096, 2, 2);
        node.onaudioprocess = (e) => {
          const ib = e.inputBuffer;
          state.left.push(new Float32Array(ib.getChannelData(0)));
          state.right.push(new Float32Array(ib.numberOfChannels > 1 ? ib.getChannelData(1) : ib.getChannelData(0)));
        };
        src.connect(node);
        node.connect(ctx.destination);
        state.node = node;
      })
      .catch((e) => {
        console.error(e);
        message("No microphone is available for recording.", { title: "Cartoon Story Maker", kind: "error" });
      });
    return true;
  },
  stopRecording() {
    const r = recording;
    recording = null;
    if (!r) return false;
    r.node?.disconnect();
    r.stream?.getTracks().forEach((t: MediaStreamTrack) => t.stop());
    r.ctx.close();
    const wav = encodeWav(concat(r.left), concat(r.right), r.rate);
    pendingWrite = writeBytes(r.path, wav);
    return true;
  },
};

/** Stand-in for rspmp3dll.dll (LAME): the record panel feeds it parameters frame by frame. */
class DLL {
  private params: any[] = [];
  constructor(_path: string) {}
  addParameter(_type: string, value: any) {
    this.params.push(value);
    return this.params.length;
  }
  clear() {
    this.params = [];
  }
  close() {}
  /** mp3encode(wavIn, mp3Out, kbps, "stereo"|"mono", mode, ...). Holds the calling clip until done. */
  call(_ret: string, fn: string, clip?: any) {
    if (fn !== "mp3encode") return 0;
    const [wavPath, mp3Path, kbps] = this.params;
    clip?.stop?.();
    pendingWrite
      .then(() => invoke<ArrayBuffer>("fs_read_bytes", { path: toNative(wavPath) }))
      .then((buf) => writeBytes(mp3Path, mp3FromWav(new Uint8Array(buf), Number(kbps) || 128)))
      .catch((e) => console.error("mp3encode failed", e))
      .finally(() => {
        clip?.play?.();
        currentPlayer.flush();
      });
    return 1;
  }
}

function mp3FromWav(bytes: Uint8Array, kbps: number): Uint8Array {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 12;
  let channels = 2, rate = 44100, dataOff = 44, dataLen = bytes.length - 44;
  while (o + 8 <= bytes.length) {
    const id = String.fromCharCode(...bytes.slice(o, o + 4));
    const len = v.getUint32(o + 4, true);
    if (id === "fmt ") {
      channels = v.getUint16(o + 10, true);
      rate = v.getUint32(o + 12, true);
    } else if (id === "data") {
      dataOff = o + 8;
      dataLen = Math.min(len, bytes.length - dataOff);
      break;
    }
    o += 8 + len + (len & 1);
  }
  const frames = Math.floor(dataLen / (2 * channels));
  const left = new Int16Array(frames);
  const right = new Int16Array(frames);
  for (let i = 0; i < frames; i++) {
    left[i] = v.getInt16(dataOff + i * 2 * channels, true);
    right[i] = channels > 1 ? v.getInt16(dataOff + i * 2 * channels + 2, true) : left[i];
  }
  const enc = new Mp3Encoder(2, rate, kbps);
  const out: Uint8Array[] = [];
  const block = 1152;
  for (let i = 0; i < frames; i += block) {
    const chunk = enc.encodeBuffer(left.subarray(i, i + block), right.subarray(i, i + block));
    if (chunk.length) out.push(new Uint8Array(chunk));
  }
  const end = enc.flush();
  if (end.length) out.push(new Uint8Array(end));
  const total = new Uint8Array(out.reduce((s, c) => s + c.length, 0));
  let p = 0;
  for (const c of out) {
    total.set(c, p);
    p += c.length;
  }
  return total;
}

// ---------------------------------------------------------------------------- exit handling

let exitHandler: (() => void) | undefined;
let exiting = false;

async function exitApp() {
  exiting = true;
  await getCurrentWindow().destroy();
}

export const mdm = {
  Application: {
    get path() {
      return appPath;
    },
    exit() {
      exitApp();
    },
    set onAppExit(fn: () => void) {
      exitHandler = fn;
    },
    enableExitHandler() {
      getCurrentWindow().onCloseRequested((e) => {
        if (exiting || !exitHandler) return;
        e.preventDefault();
        exitHandler();
      });
    },
    async promptModal(_kind: string, msg: string, _buttons?: string, _icon?: string) {
      return ask(msg, { title: "Cartoon Story Maker", kind: "warning" });
    },
  },
  Dialogs: {
    BrowseFile,
    BrowseFolder,
    async prompt(msg: any) {
      await message(String(msg), { title: "Cartoon Story Maker" });
    },
    async promptModal(msg: any, _buttons?: string, icon?: string) {
      return ask(String(msg), { title: "Cartoon Story Maker", kind: icon === "alert" ? "warning" : "info" });
    },
    async promptAdv(msg: any, icon?: string) {
      await message(String(msg), { title: "Cartoon Story Maker", kind: icon === "error" ? "error" : "info" });
      return true;
    },
  },
  FileSystem: {
    copyFile: (src: string, dst: string) => invoke<boolean>("fs_copy_file", { src: toNative(src), dst: toNative(dst) }),
    deleteFile: (path: string) => invoke<boolean>("fs_delete_file", { path: toNative(path) }),
    deleteFolder: (path: string, _mode?: string) => invoke<boolean>("fs_delete_folder", { path: toNative(path) }),
    makeFolder: (path: string) => invoke<boolean>("fs_make_folder", { path: toNative(path) }),
    folderExists: (path: string) => invoke<boolean>("fs_folder_exists", { path: toNative(path) }),
    fileExists: (path: string) => invoke<boolean>("fs_file_exists", { path: toNative(path) }),
    getFileList: (dir: string, mask: string) => invoke<string[]>("fs_get_file_list", { dir: toNative(dir), mask }),
    saveFileUnicode: (path: string, text: string) => invoke<boolean>("fs_save_file_unicode", { path: toNative(path), text }),
    loadFileUnicode: (path: string) => invoke<string>("fs_load_text", { path: toNative(path) }),
    // not part of Zinc: used to ship the HTML5 player with saved stories
    saveFileUtf8: (path: string, text: string) => invoke<boolean>("fs_save_file_utf8", { path: toNative(path), text }),
    copyFolder: (src: string, dst: string) => invoke<boolean>("fs_copy_folder", { src: toNative(src), dst: toNative(dst) }),
    getCurrentDir: () => appPath,
  },
  Image: {
    getJpgSize: (path: string) => invoke<number[]>("image_jpg_size", { path: toNative(path) }),
    setJpgSize: (src: string, w: number, h: number, dst: string, _q?: number) =>
      invoke<boolean>("image_set_jpg_size", { src: toNative(src), w, h, dst: toNative(dst) }),
    bmpToJpg: (path: string) => invoke<boolean>("image_bmp_to_jpg", { path: toNative(path) }),
  },
  Input: {
    Mouse: {
      setCursor(kind: string) {
        const c = kind === "HourGlass" ? "wait" : "";
        currentPlayer.busyCursor = c;
        currentPlayer.host.style.cursor = c;
      },
    },
  },
  String: {
    replace(s: string, a: string, b: string) {
      return String(s).split(a).join(b);
    },
  },
  System: {
    exec(path: string) {
      return openPath(toNative(path)).catch((e) => console.error("exec failed", path, e));
    },
    Paths: {
      get personal() {
        return personalPath;
      },
    },
  },
  Forms: {
    MainForm: {
      set title(t: string) {
        getCurrentWindow().setTitle(t);
      },
    },
  },
  Exception: {
    DebugWindow: {
      trace(s: any) {
        console.debug(s);
      },
    },
  },
  FileExplorer: {
    TreeView: {
      hide() {},
      show() {},
      getPath() {
        return "";
      },
      getSelected() {
        return "";
      },
    },
  },
  Audio: Recorder,
  DLL,
};
