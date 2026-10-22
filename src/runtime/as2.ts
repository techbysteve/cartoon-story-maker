// The parts of the ActionScript 2 standard library the ported scripts use.

import { MovieClip, TextField } from "./display";
import { currentPlayer } from "./player";

/** AS2 string conversion (SWF 7+): undefined -> "undefined", null -> "null". */
export function str(v: any): string {
  if (v === undefined) return "undefined";
  if (v === null) return "null";
  if (typeof v === "number") return numStr(v);
  return String(v);
}

/** Flash prints numbers with at most 15 significant digits. */
export function numStr(n: number): string {
  if (!isFinite(n) || Number.isInteger(n)) return String(n);
  const s = n.toPrecision(15);
  if (s.includes("e")) return String(Number(s));
  return s.replace(/\.?0+$/, "");
}

/** AS2 int(): truncates toward zero, NaN becomes 0. */
export function int(v: any): number {
  const n = Number(v);
  return isFinite(n) ? Math.trunc(n) : 0;
}

/** AS2 Number.toString(radix) on a value that may be null/undefined (yields undefined in AS2). */
export function hex(v: any): string | undefined {
  if (v === undefined || v === null) return undefined;
  return Number(v).toString(16);
}

// ---------------------------------------------------------------------------- XML

function escapeXml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function decodeXml(s: string) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (m, e: string) => {
    const k = e.toLowerCase();
    if (k === "lt") return "<";
    if (k === "gt") return ">";
    if (k === "amp") return "&";
    if (k === "quot") return '"';
    if (k === "apos") return "'";
    if (k.startsWith("#x")) return String.fromCodePoint(parseInt(k.slice(2), 16));
    if (k.startsWith("#")) return String.fromCodePoint(parseInt(k.slice(1), 10));
    return m;
  });
}

export class XMLNode {
  nodeType: number;
  nodeName: string | null;
  nodeValue: string | null;
  attributes: Record<string, string> = {};
  childNodes: XMLNode[] = [];
  parentNode: XMLNode | null = null;

  constructor(type: number, value: string | null) {
    this.nodeType = type;
    this.nodeName = type === 1 ? value : null;
    this.nodeValue = type === 3 ? value : null;
  }

  get firstChild(): XMLNode | null {
    return this.childNodes[0] ?? null;
  }
  get lastChild(): XMLNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  get nextSibling(): XMLNode | null {
    const p = this.parentNode;
    if (!p) return null;
    return p.childNodes[p.childNodes.indexOf(this) + 1] ?? null;
  }

  appendChild(n: XMLNode) {
    n.parentNode = this;
    this.childNodes.push(n);
  }

  toString(): string {
    if (this.nodeType === 3) return escapeXml(this.nodeValue ?? "");
    const inner = this.childNodes.map((c) => c.toString()).join("");
    if (this.nodeName === null) return inner;
    const attrs = Object.entries(this.attributes)
      .map(([k, v]) => ` ${k}="${escapeXml(v)}"`)
      .join("");
    if (!this.childNodes.length) return `<${this.nodeName}${attrs} />`;
    return `<${this.nodeName}${attrs}>${inner}</${this.nodeName}>`;
  }
}

/** AS2 XML document: a lenient parser with Flash's ignoreWhite handling. */
export class XML extends XMLNode {
  ignoreWhite = false;
  xmlDecl: string | undefined;
  status = 0;
  loaded = false;
  onLoad: ((success: boolean) => void) | undefined;
  onData: ((src: string | undefined) => void) | undefined;

  constructor(src?: any) {
    super(1, null);
    if (src !== undefined && src !== null) this.parseXML(String(src));
  }

  parseXML(src: string) {
    this.childNodes = [];
    this.xmlDecl = undefined;
    this.status = 0;
    const stack: XMLNode[] = [this];
    let i = 0;
    const top = () => stack[stack.length - 1];
    const addText = (t: string, raw: boolean) => {
      if (this.ignoreWhite && /^\s*$/.test(t)) return;
      top().appendChild(new XMLNode(3, raw ? t : decodeXml(t)));
    };
    while (i < src.length) {
      const lt = src.indexOf("<", i);
      if (lt < 0) {
        addText(src.slice(i), false);
        break;
      }
      if (lt > i) addText(src.slice(i, lt), false);
      if (src.startsWith("<?", lt)) {
        const end = src.indexOf("?>", lt);
        const decl = src.slice(lt, end < 0 ? src.length : end + 2);
        if (/^<\?xml/i.test(decl)) this.xmlDecl = decl;
        i = end < 0 ? src.length : end + 2;
      } else if (src.startsWith("<!--", lt)) {
        const end = src.indexOf("-->", lt);
        i = end < 0 ? src.length : end + 3;
      } else if (src.startsWith("<![CDATA[", lt)) {
        const end = src.indexOf("]]>", lt);
        addText(src.slice(lt + 9, end < 0 ? src.length : end), true);
        i = end < 0 ? src.length : end + 3;
      } else if (src.startsWith("<!", lt)) {
        const end = src.indexOf(">", lt);
        i = end < 0 ? src.length : end + 1;
      } else if (src.startsWith("</", lt)) {
        const end = src.indexOf(">", lt);
        const name = src.slice(lt + 2, end < 0 ? src.length : end).trim();
        for (let k = stack.length - 1; k > 0; k--) {
          if (stack[k].nodeName === name) {
            stack.length = k;
            break;
          }
        }
        i = end < 0 ? src.length : end + 1;
      } else {
        const m = /^<([^\s/>]+)((?:\s+[^\s=>/]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/.exec(src.slice(lt));
        if (!m) {
          this.status = -2;
          addText(src.slice(lt), false);
          break;
        }
        const el = new XMLNode(1, m[1]);
        const re = /([^\s=>/]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
        let a: RegExpExecArray | null;
        while ((a = re.exec(m[2]))) el.attributes[a[1]] = decodeXml(a[3] ?? a[4] ?? "");
        top().appendChild(el);
        if (!m[3]) stack.push(el);
        i = lt + m[0].length;
      }
    }
  }

  toString(): string {
    return (this.xmlDecl ?? "") + super.toString();
  }

  /** Loads a document; `fetcher` is supplied by the host (Tauri file access or HTTP). */
  load(url: string) {
    const fetcher = xmlFetcher;
    fetcher(url).then(
      (text) => {
        if (typeof this.onData === "function") {
          this.onData(text);
          return;
        }
        this.parseXML(text);
        this.loaded = true;
        this.onLoad?.call(this, true);
        currentPlayer.flush();
      },
      () => {
        this.loaded = false;
        this.onLoad?.call(this, false);
        currentPlayer.flush();
      },
    );
  }
}

let xmlFetcher: (url: string) => Promise<string> = (url) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(r.statusText);
    return r.text();
  });

export function setTextLoader(fn: (url: string) => Promise<string>) {
  xmlFetcher = fn;
}

/** Concatenated text of a node list, the way AS2 coerces `childNodes` arrays to strings. */
export function nodesText(nodes: XMLNode[] | undefined): string {
  return nodes === undefined ? "undefined" : nodes.map((n) => n.toString()).join(",");
}

// ---------------------------------------------------------------------------- LoadVars

export class LoadVars {
  [k: string]: any;
  onData: ((src: string | undefined) => void) | undefined;
  onLoad: ((success: boolean) => void) | undefined;

  load(url: string) {
    xmlFetcher(url).then(
      (text) => {
        text = text.replace(/^﻿/, "");
        if (this.onData) this.onData.call(this, text);
        else {
          for (const pair of text.split("&")) {
            const [k, v] = pair.split("=");
            if (k) this[decodeURIComponent(k)] = decodeURIComponent((v ?? "").replace(/\+/g, " "));
          }
          this.onLoad?.call(this, true);
        }
        currentPlayer.flush();
      },
      () => {
        if (this.onData) this.onData.call(this, undefined);
        else this.onLoad?.call(this, false);
        currentPlayer.flush();
      },
    );
    return true;
  }
}

// ---------------------------------------------------------------------------- Color

export class Color {
  private target: any;
  constructor(target: any) {
    this.target = target;
  }
  setRGB(v: any) {
    const t = this.target;
    if (!t || !t.$el) return;
    const n = Number(v) & 0xffffff;
    t.$cx = [0, 0, 0, t.$cx[3], (n >> 16) & 255, (n >> 8) & 255, n & 255, t.$cx[7]];
    t.$applyColor();
  }
  getRGB() {
    const t = this.target;
    if (!t || !t.$el) return 0;
    return ((t.$cx[4] & 255) << 16) | ((t.$cx[5] & 255) << 8) | (t.$cx[6] & 255);
  }
}

// ---------------------------------------------------------------------------- Sound

const liveSounds = new Set<Sound>();

export class Sound {
  [k: string]: any;
  private audio: HTMLAudioElement | null = null;
  private url: string | undefined;
  onSoundComplete: (() => void) | undefined;
  onLoad: ((ok: boolean) => void) | undefined;

  constructor(_target?: any) {}

  loadSound(url: any, _streaming?: any) {
    this.url = currentPlayer.resolveUrl(String(url));
    this.audio?.pause();
    this.audio = new Audio(this.url);
    this.audio.addEventListener("ended", () => {
      liveSounds.delete(this);
      this.onSoundComplete?.call(this);
      currentPlayer.flush();
    });
    this.audio.addEventListener("canplaythrough", () => this.onLoad?.call(this, true), { once: true });
    this.audio.addEventListener("error", () => this.onLoad?.call(this, false), { once: true });
  }

  attachSound(_id: any) {}

  start(offset?: any, _loops?: any) {
    if (!this.audio) return;
    try {
      this.audio.currentTime = Number(offset) || 0;
    } catch {
      /* not seekable yet */
    }
    liveSounds.add(this);
    this.audio.play().catch(() => {});
  }

  stop() {
    if (!this.audio) return;
    this.audio.pause();
    liveSounds.delete(this);
  }

  setVolume(v: any) {
    if (this.audio) this.audio.volume = Math.max(0, Math.min(1, Number(v) / 100));
  }
  getVolume() {
    return this.audio ? this.audio.volume * 100 : 100;
  }
  get duration() {
    return this.audio && isFinite(this.audio.duration) ? this.audio.duration * 1000 : 0;
  }
  get position() {
    return this.audio ? this.audio.currentTime * 1000 : 0;
  }
}

export function stopAllSounds() {
  for (const s of [...liveSounds]) s.stop();
}

// ---------------------------------------------------------------------------- Key / Mouse / Selection

export const Key = {
  BACKSPACE: 8, TAB: 9, ENTER: 13, SHIFT: 16, CONTROL: 17, CAPSLOCK: 20, ESCAPE: 27, SPACE: 32,
  PGUP: 33, PGDN: 34, END: 35, HOME: 36, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, INSERT: 45, DELETEKEY: 46,
  isDown(code: any) {
    return currentPlayer.keys.has(Number(code));
  },
  getCode() {
    return currentPlayer.lastKey;
  },
  getAscii() {
    return currentPlayer.lastAscii;
  },
  addListener(l: any) {
    const ls = currentPlayer.keyListeners;
    if (!ls.includes(l)) ls.push(l);
  },
  removeListener(l: any) {
    const ls = currentPlayer.keyListeners;
    const i = ls.indexOf(l);
    if (i >= 0) ls.splice(i, 1);
    return i >= 0;
  },
};

export const Mouse = {
  addListener(l: any) {
    const ls = currentPlayer.mouseListeners;
    if (!ls.includes(l)) ls.push(l);
  },
  removeListener(l: any) {
    const ls = currentPlayer.mouseListeners;
    const i = ls.indexOf(l);
    if (i >= 0) ls.splice(i, 1);
  },
  show() {
    currentPlayer.host.style.cursor = "";
  },
  hide() {
    currentPlayer.host.style.cursor = "none";
  },
};

export const Selection = {
  getFocus(): string | null {
    const tf = currentPlayer.focusTF;
    return tf ? tf.toString() : null;
  },
  setFocus(target: any): boolean {
    if (target instanceof TextField && target.$input) {
      if (document.activeElement !== target.$input) target.$input.focus({ preventScroll: true });
      return true;
    }
    if (target === null) {
      (document.activeElement as HTMLElement | null)?.blur?.();
      return true;
    }
    return false;
  },
  getBeginIndex(): number {
    const tf = currentPlayer.focusTF;
    return tf?.$input ? tf.$input.selectionStart ?? -1 : -1;
  },
  getEndIndex(): number {
    const tf = currentPlayer.focusTF;
    return tf?.$input ? tf.$input.selectionEnd ?? -1 : -1;
  },
  getCaretIndex(): number {
    const tf = currentPlayer.focusTF;
    return tf?.$input ? tf.$input.selectionEnd ?? -1 : -1;
  },
  setSelection(b: any, e: any) {
    const tf = currentPlayer.focusTF;
    if (!tf?.$input) return;
    const len = tf.$input.value.length;
    const s = Math.max(0, Math.min(Number(b) || 0, len));
    const t = Math.max(0, Math.min(Number(e) || 0, len));
    tf.$input.setSelectionRange(Math.min(s, t), Math.max(s, t));
  },
};

export const Stage = {
  showMenu: true,
  scaleMode: "showAll",
  get width() {
    return currentPlayer.lib.data.width;
  },
  get height() {
    return currentPlayer.lib.data.height;
  },
};

// ---------------------------------------------------------------------------- MovieClipLoader

export class MovieClipLoader {
  private listeners: any[] = [];
  addListener(l: any) {
    if (!this.listeners.includes(l)) this.listeners.push(l);
    return true;
  }
  removeListener(l: any) {
    this.listeners = this.listeners.filter((x) => x !== l);
    return true;
  }
  loadClip(url: any, target: any) {
    if (!(target instanceof MovieClip)) return false;
    for (const l of this.listeners) l.onLoadStart?.(target);
    target.$loadImage(String(url), (mc) => {
      for (const l of this.listeners) {
        l.onLoadComplete?.(mc);
        l.onLoadInit?.(mc);
      }
    });
    return true;
  }
  unloadClip(target: any) {
    if (target instanceof MovieClip) target.unloadMovie();
    return true;
  }
}

/** setInterval/clearInterval that flush the render pass after each callback, like the Flash player. */
export function setAs2Interval(fn: (...a: any[]) => void, ms: any, ...args: any[]) {
  return window.setInterval(() => {
    currentPlayer.safe(() => fn(...args));
    currentPlayer.flush();
  }, Number(ms));
}
export function clearAs2Interval(id: any) {
  window.clearInterval(Number(id));
}
