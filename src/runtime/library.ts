import type { Mat } from "./geom";

const SVG_NS = "http://www.w3.org/2000/svg";

export type PlaceOp = {
  o: "p";
  d: number;
  mv?: 1;
  id?: number;
  m?: Mat;
  cx?: number[];
  n?: string;
  cd?: number;
  r?: number;
  ca?: 1;
  f?: [string, number, number][];
  vis?: number;
};
export type RemoveOp = { o: "r"; d: number };
export type ActionOp = { o: "a" };
export type FrameOp = PlaceOp | RemoveOp | ActionOp;

export interface SpriteDef {
  t: "sprite";
  n: number;
  labels: Record<string, number>;
  frames: FrameOp[][];
}
export interface ShapeDef {
  t: "shape" | "text";
  b: number[];
}
export interface MorphDef {
  t: "morph";
  b: number[];
  b2: number[];
  paths: { d0: string; d1: string; fill?: string; fill1?: string; stroke?: string; sw?: string; so?: string }[];
}
export interface EditDef {
  t: "edit";
  b: number[];
  align: string;
  html: boolean;
  multiline: boolean;
  wordWrap: boolean;
  readOnly: boolean;
  noSelect: boolean;
  border: boolean;
  password: boolean;
  autoSize: boolean;
  useOutlines: boolean;
  var: string;
  text?: string;
  fontId?: number;
  font?: string;
  bold?: boolean;
  italic?: boolean;
  size?: number;
  color?: string;
  maxLength?: number;
  leftMargin?: number;
  rightMargin?: number;
  indent?: number;
  leading?: number;
}
export interface ButtonRecord {
  id: number;
  d: number;
  s: string;
  m: Mat;
  cx?: number[];
  f?: [string, number, number][];
}
export interface ButtonDef {
  t: "button";
  recs: ButtonRecord[];
  menu: boolean;
  snd?: number[];
}
export type CharDef = SpriteDef | ShapeDef | MorphDef | EditDef | ButtonDef | { t: "font" | "sound" };

export interface LibraryData {
  width: number;
  height: number;
  fps: number;
  bg: string;
  exports: Record<string, number>;
  root: SpriteDef;
  chars: Record<string, CharDef>;
}

/** Per-frame resolved display list of a timeline: depth -> placement state. */
export interface PlaceState {
  key: string; // identity of the placed instance (changes when a new character is placed)
  id: number;
  m: Mat;
  cx?: number[];
  n?: string;
  cd?: number;
  r?: number;
  ca?: 1;
  f?: [string, number, number][];
}

export class Library {
  readonly data: LibraryData;
  readonly prefix: string;
  readonly base: string;
  private frags: Record<string, string>;
  private defs: SVGDefsElement;
  private inserted = new Set<number>();
  private states = new WeakMap<SpriteDef, Map<number, PlaceState>[]>();
  private clipSeq = 0;

  constructor(data: LibraryData, frags: Record<string, string>, prefix: string, base: string) {
    this.data = data;
    this.frags = frags;
    this.prefix = prefix;
    this.base = base;
    const holder = document.createElementNS(SVG_NS, "svg");
    holder.setAttribute("aria-hidden", "true");
    holder.setAttribute("class", "swf-defs");
    holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;left:0;top:0";
    this.defs = document.createElementNS(SVG_NS, "defs");
    holder.appendChild(this.defs);
    document.body.appendChild(holder);
  }

  static async load(base: string, prefix: string): Promise<Library> {
    const [data, frags] = await Promise.all([
      fetch(base + "library.json").then((r) => r.json()),
      fetch(base + "shapes.json").then((r) => r.json()),
    ]);
    return new Library(data, frags, prefix, base);
  }

  char(id: number): CharDef | undefined {
    return this.data.chars[String(id)];
  }

  exportId(name: string): number | undefined {
    return this.data.exports[name];
  }

  symbolRef(id: number): string {
    this.ensure(id);
    return `#${this.prefix}${id}`;
  }

  /** Inserts the svg fragment for a shape/text symbol into the shared <defs> on first use. */
  ensure(id: number) {
    if (this.inserted.has(id)) return;
    this.inserted.add(id);
    const frag = this.frags[String(id)];
    const g = document.createElementNS(SVG_NS, "g");
    g.id = `${this.prefix}${id}`;
    if (frag) g.innerHTML = frag;
    this.defs.appendChild(g);
  }

  private clipCache = new Map<number, string[]>();

  /**
   * A symbol's outlines as `<path>` markup (with the transforms of enclosing groups folded in).
   * clipPath children must be basic shapes, so masks cannot simply `<use>` the symbol group.
   */
  clipMarkup(id: number): string[] {
    let out = this.clipCache.get(id);
    if (out) return out;
    this.ensure(id);
    const g = document.getElementById(`${this.prefix}${id}`);
    out = [];
    if (g) {
      for (const p of Array.from(g.querySelectorAll("path"))) {
        const inner = p.closest("defs");
        if (inner && g.contains(inner)) continue;
        const ts: string[] = [];
        for (let n: Element | null = p; n && n !== g; n = n.parentElement) {
          const t = n.getAttribute("transform");
          if (t) ts.unshift(t);
        }
        const d = p.getAttribute("d");
        if (d) out.push(`<path d="${d}"${ts.length ? ` transform="${ts.join(" ")}"` : ""}/>`);
      }
    }
    this.clipCache.set(id, out);
    return out;
  }

  /** Adds an element (clipPath / filter) to the shared defs and returns its id. */
  addDef(el: SVGElement, kind: string): string {
    const id = `${this.prefix}${kind}${++this.clipSeq}`;
    el.id = id;
    this.defs.appendChild(el);
    return id;
  }

  soundUrl(id: number): string {
    return `${this.base}sounds/${id}.mp3`;
  }

  /** Resolved display-list state for every frame of a timeline (computed once per sprite). */
  timelineStates(def: SpriteDef): Map<number, PlaceState>[] {
    let out = this.states.get(def);
    if (out) return out;
    out = [];
    let cur = new Map<number, PlaceState>();
    def.frames.forEach((ops, fi) => {
      cur = new Map(cur);
      for (const op of ops) {
        if (op.o === "r") {
          cur.delete(op.d);
        } else if (op.o === "p") {
          const prev = cur.get(op.d);
          if (op.mv && prev) {
            const next: PlaceState = { ...prev };
            if (op.id !== undefined && op.id !== prev.id) {
              next.id = op.id;
              next.key = `${fi}:${op.d}:${op.id}`;
            }
            if (op.m) next.m = op.m;
            if (op.cx) next.cx = op.cx;
            if (op.r !== undefined) next.r = op.r;
            if (op.n) next.n = op.n;
            if (op.cd) next.cd = op.cd;
            if (op.f) next.f = op.f;
            cur.set(op.d, next);
          } else if (op.id !== undefined) {
            cur.set(op.d, {
              key: `${fi}:${op.d}:${op.id}`,
              id: op.id,
              m: op.m ?? [1, 0, 0, 1, 0, 0],
              cx: op.cx,
              n: op.n,
              cd: op.cd,
              r: op.r,
              ca: op.ca,
              f: op.f,
            });
          }
        }
      }
      out!.push(cur);
    });
    this.states.set(def, out);
    return out;
  }
}

/** Interpolates two path strings with identical command structure. */
export function lerpPath(d0: string, d1: string, t: number): string {
  if (t <= 0 || d0 === d1) return d0;
  if (t >= 1) return d1;
  const n1 = d1.match(/-?\d+(?:\.\d+)?/g) ?? [];
  let i = 0;
  return d0.replace(/-?\d+(?:\.\d+)?/g, (s) => {
    const a = parseFloat(s);
    const b = i < n1.length ? parseFloat(n1[i]) : a;
    i++;
    return String(Math.round((a + (b - a) * t) * 100) / 100);
  });
}
