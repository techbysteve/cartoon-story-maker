// AS2-style display list rendered with DOM + SVG.
//
// Every object is wrapped in a Proxy so ported ActionScript can read named children
// (`mc.btnNext`) and attach arbitrary variables (`obj.libName = ...`) like it did in Flash.
// Internal members are prefixed with `$` so they never collide with script variables.

import {
  type Mat,
  type Rect,
  apply,
  concat,
  cssMatrix,
  invert,
  rectFromArray,
  transformRect,
  twips,
  unionRect,
} from "./geom";
import type { ButtonDef, EditDef, MorphDef, PlaceState, SpriteDef } from "./library";
import { lerpPath } from "./library";
import type { Player } from "./player";
import { TextFormat } from "./textformat";

const SVG_NS = "http://www.w3.org/2000/svg";
const DEG = 180 / Math.PI;

export type Handler = ((this: any, ...args: any[]) => any) | undefined;

const proxyHandler: ProxyHandler<any> = {
  get(t, p, r) {
    if (typeof p === "string" && !(p in t) && t.$children) {
      const c = t.$childByName(p);
      if (c) return c;
    }
    return Reflect.get(t, p, r);
  },
};

export abstract class DisplayObject {
  [key: string]: any;
  $player: Player;
  $el: HTMLDivElement;
  $parent: any = null;
  $name = "";
  $depth = 0;
  /** Set when the timeline placed this object; cleared once it is moved out of timeline control. */
  $tlKey: string | undefined;
  $tlDepth: number | undefined;
  /** True once script changed the transform, so later timeline frames leave it alone. */
  $scripted = false;
  $self: any;

  // transform, cached the way Flash caches it (scale/rotation survive round trips)
  $sx = 1;
  $sy = 1;
  $rotX = 0;
  $rotY = 0;
  /** _rotation as last set by script (Flash returns the cached value, not one derived from the matrix). */
  $rotDeg: number | undefined;
  $tx = 0;
  $ty = 0;
  /** Color transform [rMul,gMul,bMul,aMul,rAdd,gAdd,bAdd,aAdd]. */
  $cx: number[] = [1, 1, 1, 1, 0, 0, 0, 0];
  $filters: [string, number, number][] | undefined;
  $visible = true;
  $maskClip: DisplayObject | null = null; // object masking this one
  $maskFor: DisplayObject[] = []; // objects this one masks

  constructor(player: Player) {
    this.$player = player;
    this.$el = document.createElement("div");
    this.$el.className = "do";
    const proxy = new Proxy(this, proxyHandler);
    this.$self = proxy;
    (this.$el as any).$do = proxy;
    return proxy;
  }

  // ---------------------------------------------------------------- transform
  $matrix(): Mat {
    return [
      this.$sx * Math.cos(this.$rotX),
      this.$sx * Math.sin(this.$rotX),
      -this.$sy * Math.sin(this.$rotY),
      this.$sy * Math.cos(this.$rotY),
      this.$tx,
      this.$ty,
    ];
  }

  $setMatrix(m: Mat) {
    const [a, b, c, d, tx, ty] = m;
    this.$sx = Math.sqrt(a * a + b * b);
    this.$sy = Math.sqrt(c * c + d * d);
    this.$rotX = Math.atan2(b, a);
    this.$rotY = Math.atan2(-c, d);
    this.$rotDeg = undefined;
    this.$tx = tx;
    this.$ty = ty;
    this.$applyTransform();
  }

  $applyTransform() {
    this.$el.style.transform = cssMatrix(this.$matrix());
    this.$player.invalidate();
  }

  $touch() {
    this.$scripted = true;
  }

  /** Bounds of this object's content in its own coordinate space. */
  abstract $localBounds(): Rect | null;

  $concatMatrix(): Mat {
    let m = this.$matrix();
    let p = this.$parent;
    while (p) {
      m = concat(p.$matrix(), m);
      p = p.$parent;
    }
    return m;
  }

  $boundsIn(space: DisplayObject | null): Rect | null {
    const local = this.$localBounds();
    if (!local) return null;
    let m = this.$concatMatrix();
    if (space) m = concat(invert(space.$concatMatrix()), m);
    return transformRect(m, local);
  }

  $parentBounds(): Rect | null {
    return transformRect(this.$matrix(), this.$localBounds());
  }

  get _x() {
    return twips(this.$tx);
  }
  set _x(v: any) {
    v = Number(v);
    if (!isFinite(v)) return;
    this.$touch();
    this.$tx = twips(v);
    this.$applyTransform();
  }
  get _y() {
    return twips(this.$ty);
  }
  set _y(v: any) {
    v = Number(v);
    if (!isFinite(v)) return;
    this.$touch();
    this.$ty = twips(v);
    this.$applyTransform();
  }
  get _xscale() {
    return this.$sx * 100;
  }
  set _xscale(v: any) {
    v = Number(v);
    if (!isFinite(v)) return;
    this.$touch();
    this.$sx = v / 100;
    this.$applyTransform();
  }
  get _yscale() {
    return this.$sy * 100;
  }
  set _yscale(v: any) {
    v = Number(v);
    if (!isFinite(v)) return;
    this.$touch();
    this.$sy = v / 100;
    this.$applyTransform();
  }
  get _rotation() {
    if (this.$rotDeg !== undefined) return this.$rotDeg;
    let r = this.$rotX * DEG;
    r = ((r + 180) % 360 + 360) % 360 - 180;
    if (r === -180) r = 180;
    return r;
  }
  set _rotation(v: any) {
    v = Number(v);
    if (!isFinite(v)) return;
    this.$touch();
    v = v % 360;
    if (v > 180) v -= 360;
    else if (v < -180) v += 360;
    const r = v / DEG;
    this.$rotY += r - this.$rotX;
    this.$rotX = r;
    this.$rotDeg = v;
    this.$applyTransform();
  }
  get _width() {
    const b = this.$parentBounds();
    return b ? twips(b.xMax - b.xMin) : 0;
  }
  set _width(v: any) {
    this.$setSize(Number(v), true);
  }
  get _height() {
    const b = this.$parentBounds();
    return b ? twips(b.yMax - b.yMin) : 0;
  }
  set _height(v: any) {
    this.$setSize(Number(v), false);
  }

  /**
   * _width/_height setter: solves for the scale that gives the requested parent-space bounding
   * box size, keeping the other axis' scale. Like Flash, the result is a positive scale and an
   * empty object cannot be resized.
   */
  $setSize(value: number, isWidth: boolean) {
    if (!isFinite(value)) return;
    const b = this.$localBounds();
    const w = b ? b.xMax - b.xMin : 0;
    const h = b ? b.yMax - b.yMin : 0;
    if (w <= 0 && h <= 0) return;
    this.$touch();
    const cos = Math.abs(Math.cos(this.$rotX));
    const sin = Math.abs(Math.sin(this.$rotX));
    const sx = Math.abs(this.$sx);
    const sy = Math.abs(this.$sy);
    if (isWidth) {
      // width = cos*sx*w + sin*sy*h
      if (cos * w > 1e-9) this.$sx = Math.max(0, (value - sin * sy * h) / (cos * w));
      else if (sin * h > 1e-9) this.$sy = Math.max(0, value / (sin * h));
    } else {
      // height = sin*sx*w + cos*sy*h
      if (cos * h > 1e-9) this.$sy = Math.max(0, (value - sin * sx * w) / (cos * h));
      else if (sin * w > 1e-9) this.$sx = Math.max(0, value / (sin * w));
    }
    this.$applyTransform();
  }

  get _alpha() {
    return this.$cx[3] * 100;
  }
  set _alpha(v: any) {
    v = Number(v);
    if (!isFinite(v)) return;
    this.$cx = [...this.$cx];
    this.$cx[3] = v / 100;
    this.$applyColor();
  }
  get _visible() {
    return this.$visible;
  }
  set _visible(v: any) {
    this.$visible = !!(typeof v === "string" ? Number(v) || v === "true" : v);
    this.$applyVisibility();
  }
  $applyVisibility() {
    this.$el.style.display = this.$visible && this.$maskFor.length === 0 ? "" : "none";
    this.$player.invalidate();
  }
  get _name() {
    return this.$name;
  }
  set _name(v: any) {
    this.$name = String(v);
  }
  get _parent() {
    return this.$parent ?? undefined;
  }
  get _xmouse() {
    const [x] = apply(invert(this.$concatMatrix()), this.$player.mouseX, this.$player.mouseY);
    return x;
  }
  get _ymouse() {
    const [, y] = apply(invert(this.$concatMatrix()), this.$player.mouseX, this.$player.mouseY);
    return y;
  }
  get _target() {
    return this.toString().replace(/^_level0/, "").replace(/\./g, "/") || "/";
  }

  getDepth() {
    return this.$depth;
  }

  toString() {
    if (!this.$parent) return "_level0";
    return this.$parent.toString() + "." + this.$name;
  }

  $applyColor() {
    const [rm, gm, bm, am, ra, ga, ba, aa] = this.$cx;
    const opacity = Math.max(0, Math.min(1, am + aa / 255));
    const parts: string[] = [];
    if (rm !== 1 || gm !== 1 || bm !== 1 || ra !== 0 || ga !== 0 || ba !== 0) {
      parts.push(`url(#${this.$player.colorFilter(rm, gm, bm, ra, ga, ba)})`);
    }
    if (this.$filters) {
      for (const f of this.$filters) if (f[0] === "blur") parts.push(`blur(${Math.max(f[1], f[2]) / 2}px)`);
    }
    this.$el.style.filter = parts.join(" ");
    this.$el.style.opacity = opacity === 1 ? "" : String(opacity);
  }

  getBounds(target?: any) {
    const space: DisplayObject | null = target && target.$el ? target : null;
    let b: Rect | null;
    if (space === (this.$self as DisplayObject)) b = this.$localBounds();
    else b = this.$boundsIn(space);
    if (!b) return { xMin: 6710886.35, xMax: 6710886.35, yMin: 6710886.35, yMax: 6710886.35 };
    return { xMin: twips(b.xMin), xMax: twips(b.xMax), yMin: twips(b.yMin), yMax: twips(b.yMax) };
  }

  hitTest(x: any, y?: any, shapeFlag?: any): boolean {
    if (x && typeof x === "object" && x.$el) {
      const a = this.$boundsIn(null);
      const b = (x as DisplayObject).$boundsIn(null);
      if (!a || !b) return false;
      return a.xMin <= b.xMax && b.xMin <= a.xMax && a.yMin <= b.yMax && b.yMin <= a.yMax;
    }
    x = Number(x);
    y = Number(y);
    if (shapeFlag) return this.$player.shapeHit(this, x, y);
    const b = this.$boundsIn(null);
    return !!b && x >= b.xMin && x <= b.xMax && y >= b.yMin && y <= b.yMax;
  }

  swapDepths(target: any) {
    const p = this.$parent;
    if (!p) return;
    p.$swapChildDepth(this.$self, target);
  }

  removeMovieClip() {
    if (!this.$parent) return;
    if (this.$depth < 0 || this.$depth > 1048575) return;
    this.$parent.$removeChild(this.$self);
  }

  /** Removes the element and releases player-level references. */
  $destroy() {
    this.$player.forget(this.$self);
    for (const m of this.$maskFor) m.$maskClip = null;
    this.$maskFor = [];
    if (this.$maskClip) {
      this.$maskClip.$maskFor = this.$maskClip.$maskFor.filter((o) => o !== this.$self);
      this.$maskClip.$applyVisibility();
      this.$maskClip = null;
    }
    // WebKit (the macOS webview) doesn't repaint where a removed element was painted inside
    // the transformed, clip-pathed stage, so e.g. the editor's per-frame selection box leaves
    // trails; hide it instead and only detach it once that has been painted
    const el = this.$el;
    el.style.visibility = "hidden";
    requestAnimationFrame(() => requestAnimationFrame(() => el.remove()));
  }

  $destroyTree() {
    this.$destroy();
  }

  /** Hook for per-frame work (timeline advance, enterFrame). */
  $collect(_out: DisplayObject[]) {}
}

// ---------------------------------------------------------------------------- graphics

/** Leaf shape / static text / morph shape from the library. */
export class Graphic extends DisplayObject {
  $id: number;
  $bounds: Rect | null;
  $morph: MorphDef | undefined;
  $ratio = 0;
  $svg: SVGSVGElement;

  constructor(player: Player, id: number) {
    super(player);
    this.$id = id;
    const def = player.lib.char(id) as any;
    this.$svg = document.createElementNS(SVG_NS, "svg");
    this.$svg.setAttribute("class", "shape");
    this.$el.appendChild(this.$svg);
    if (def?.t === "morph") {
      this.$morph = def as MorphDef;
      this.$bounds = unionRect(rectFromArray(def.b), rectFromArray(def.b2));
      this.$renderMorph();
    } else {
      this.$bounds = rectFromArray(def?.b);
      const use = document.createElementNS(SVG_NS, "use");
      use.setAttribute("href", player.lib.symbolRef(id));
      this.$svg.appendChild(use);
    }
    this.$sizeSvg();
  }

  $sizeSvg() {
    const b = this.$bounds;
    if (!b) return;
    const w = Math.max(b.xMax - b.xMin, 0.05);
    const h = Math.max(b.yMax - b.yMin, 0.05);
    this.$svg.setAttribute("width", String(w));
    this.$svg.setAttribute("height", String(h));
    this.$svg.setAttribute("viewBox", `${b.xMin} ${b.yMin} ${w} ${h}`);
    this.$svg.style.left = b.xMin + "px";
    this.$svg.style.top = b.yMin + "px";
  }

  $setRatio(r: number | undefined) {
    if (!this.$morph) return;
    const v = (r ?? 0) / 65535;
    if (v === this.$ratio) return;
    this.$ratio = v;
    this.$renderMorph();
  }

  $renderMorph() {
    const m = this.$morph!;
    this.$svg.innerHTML = "";
    for (const p of m.paths) {
      const el = document.createElementNS(SVG_NS, "path");
      el.setAttribute("d", lerpPath(p.d0, p.d1, this.$ratio));
      el.setAttribute("fill", p.fill ?? "none");
      el.setAttribute("stroke", p.stroke ?? "none");
      if (p.sw) el.setAttribute("stroke-width", p.sw);
      if (p.so) el.setAttribute("stroke-opacity", p.so);
      this.$svg.appendChild(el);
    }
  }

  /** Outline markup for clip-paths, in this graphic's local coordinates. */
  $clipGeometry(): string[] {
    if (this.$morph) {
      return this.$morph.paths.filter((p) => p.fill !== "none").map((p) => `<path d="${lerpPath(p.d0, p.d1, this.$ratio)}"/>`);
    }
    return this.$player.lib.clipMarkup(this.$id);
  }

  $localBounds() {
    return this.$bounds;
  }
}

// ---------------------------------------------------------------------------- movie clip

interface DrawCmd {
  t: "M" | "L" | "S" | "F" | "E";
  x?: number;
  y?: number;
  w?: number;
  c?: number;
  a?: number;
}

export class MovieClip extends DisplayObject {
  $def: SpriteDef | null;
  $symbolId: number;
  $frame = 1;
  $playing = true;
  $children: DisplayObject[] = [];
  $drawSvg: SVGSVGElement | null = null;
  $draw: DrawCmd[] = [];
  $drawBounds: Rect | null = null;
  $image: HTMLImageElement | null = null;
  $imageBounds: Rect | null = null;
  $clipEvents: Record<string, Handler> | undefined;
  $enabled = true;

  constructor(player: Player, symbolId: number, def: SpriteDef | null) {
    super(player);
    this.$symbolId = symbolId;
    this.$def = def;
    this.$el.classList.add("mc");
  }

  get _currentframe() {
    return this.$frame;
  }
  get _totalframes() {
    return this.$def ? this.$def.n : 1;
  }
  get _framesloaded() {
    return this._totalframes;
  }
  get enabled() {
    return this.$enabled;
  }
  set enabled(v: any) {
    this.$enabled = !!v;
  }

  $childByName(name: string): DisplayObject | undefined {
    for (let i = this.$children.length - 1; i >= 0; i--) {
      const c = this.$children[i];
      if (c.$name === name) return c.$self;
    }
    return undefined;
  }

  $childAtDepth(depth: number): DisplayObject | undefined {
    return this.$children.find((c) => c.$depth === depth);
  }

  $insertChild(child: DisplayObject, depth: number) {
    const existing = this.$childAtDepth(depth);
    if (existing) this.$removeChild(existing);
    child.$parent = this.$self;
    child.$depth = depth;
    let i = 0;
    while (i < this.$children.length && this.$children[i].$depth < depth) i++;
    const before = this.$children[i];
    this.$children.splice(i, 0, child.$self);
    this.$el.insertBefore(child.$el, before ? before.$el : null);
    this.$player.invalidate();
  }

  $removeChild(child: DisplayObject) {
    const i = this.$children.indexOf(child);
    if (i < 0) return;
    this.$children.splice(i, 1);
    child.$destroyTree();
    child.$parent = null;
    this.$player.invalidate();
  }

  $destroyTree() {
    for (const c of [...this.$children]) c.$destroyTree();
    this.$children = [];
    this.$destroy();
  }

  $swapChildDepth(child: DisplayObject, target: any) {
    let depth: number;
    let other: DisplayObject | undefined;
    if (target && typeof target === "object" && target.$el) {
      if (target.$parent !== this.$self) return;
      other = target;
      depth = target.$depth;
    } else {
      depth = Number(target);
      if (!isFinite(depth)) return;
      other = this.$childAtDepth(depth);
    }
    if (other === child) return;
    const oldDepth = child.$depth;
    this.$children = this.$children.filter((c) => c !== child && c !== other);
    child.$tlKey = undefined;
    child.$depth = depth;
    this.$placeSorted(child);
    if (other) {
      other.$tlKey = undefined;
      other.$depth = oldDepth;
      this.$placeSorted(other);
    }
    this.$player.invalidate();
  }

  $placeSorted(child: DisplayObject) {
    let i = 0;
    while (i < this.$children.length && this.$children[i].$depth < child.$depth) i++;
    const before = this.$children[i];
    this.$children.splice(i, 0, child);
    this.$el.insertBefore(child.$el, before ? before.$el : null);
  }

  getNextHighestDepth() {
    let max = -1;
    for (const c of this.$children) if (c.$depth > max) max = c.$depth;
    return Math.max(max + 1, 0);
  }

  getInstanceAtDepth(depth: any) {
    return this.$childAtDepth(Number(depth));
  }

  $localBounds(): Rect | null {
    let r: Rect | null = null;
    for (const c of this.$children) r = unionRect(r, c.$parentBounds());
    r = unionRect(r, this.$drawBounds);
    r = unionRect(r, this.$imageBounds);
    return r;
  }

  // ------------------------------------------------------------- timeline

  play() {
    this.$playing = true;
  }
  stop() {
    this.$playing = false;
  }
  nextFrame() {
    this.$playing = false;
    if (this.$frame < this._totalframes) this.$gotoFrame(this.$frame + 1);
  }
  prevFrame() {
    this.$playing = false;
    if (this.$frame > 1) this.$gotoFrame(this.$frame - 1);
  }
  gotoAndStop(f: any) {
    this.$playing = false;
    const n = this.$resolveFrame(f);
    if (n !== undefined) this.$gotoFrame(n);
  }
  gotoAndPlay(f: any) {
    this.$playing = true;
    const n = this.$resolveFrame(f);
    if (n !== undefined) this.$gotoFrame(n);
  }

  $resolveFrame(f: any): number | undefined {
    if (typeof f === "string" && this.$def && this.$def.labels[f] !== undefined) return this.$def.labels[f];
    const n = Math.floor(Number(f));
    if (!isFinite(n)) return undefined;
    return Math.max(1, Math.min(n, this._totalframes));
  }

  /** Advances the playhead one frame (called by the ticker). */
  $advance() {
    if (!this.$playing || !this.$def || this.$def.n <= 1) return;
    this.$gotoFrame(this.$frame >= this.$def.n ? 1 : this.$frame + 1);
  }

  /**
   * Moves the playhead and rebuilds the timeline-owned part of the display list, then runs
   * the frame's actions followed by the first-frame actions of any newly created children.
   */
  $gotoFrame(n: number, force = false) {
    if (!this.$def) {
      this.$frame = 1;
      return;
    }
    if (n === this.$frame && !force) return;
    this.$frame = n;
    const created: DisplayObject[] = [];
    this.$buildFrame(n, created);
    this.$player.runFrameScript(this.$self, n);
    for (const c of created) this.$player.initCreated(c);
  }

  $buildFrame(n: number, created: DisplayObject[]) {
    const lib = this.$player.lib;
    const states = lib.timelineStates(this.$def!);
    const state = states[n - 1] ?? new Map<number, PlaceState>();
    // remove timeline objects no longer present (or replaced by a different instance)
    for (const c of [...this.$children]) {
      if (c.$tlKey === undefined) continue;
      const s = state.get(c.$tlDepth!);
      if (!s || s.key !== c.$tlKey) this.$removeChild(c);
    }
    for (const [d, s] of state) {
      const depth = d - 16384;
      const existing = this.$children.find((c) => c.$tlKey === s.key && c.$tlDepth === d);
      if (existing) {
        if (!existing.$scripted) {
          existing.$setMatrix(s.m);
          existing.$cx = s.cx ? [...s.cx] : [1, 1, 1, 1, 0, 0, 0, 0];
          existing.$filters = s.f;
          existing.$applyColor();
        }
        if (existing instanceof Graphic) existing.$setRatio(s.r);
        existing.$clipDepth = s.cd;
        continue;
      }
      // a scripted object occupying a timeline depth blocks the placement (as in Flash)
      if (this.$childAtDepth(depth)) continue;
      const obj = this.$player.instantiate(s.id, created);
      if (!obj) continue;
      obj.$tlKey = s.key;
      obj.$tlDepth = d;
      if (s.n) obj.$name = s.n;
      obj.$setMatrix(s.m);
      if (s.cx) obj.$cx = [...s.cx];
      obj.$filters = s.f;
      obj.$applyColor();
      if (obj instanceof Graphic) obj.$setRatio(s.r);
      this.$insertChild(obj, depth);
      obj.$clipDepth = s.cd;
      if (s.ca) this.$player.attachClipActions(this.$self, d, obj);
    }
    this.$applyClipLayers();
  }

  /** Timeline mask layers: a child with clipDepth masks siblings placed above it up to that depth. */
  $applyClipLayers() {
    for (const c of this.$children) {
      if (c.$clipLayer) this.$player.setMask(c, null, true);
    }
    for (const m of this.$children) {
      if (!m.$clipDepth || m.$tlDepth === undefined) continue;
      for (const c of this.$children) {
        if (c.$tlDepth !== undefined && c.$tlDepth > m.$tlDepth && c.$tlDepth <= m.$clipDepth) {
          this.$player.setMask(c, m, true);
        }
      }
    }
  }

  $collect(out: DisplayObject[]) {
    out.push(this.$self);
    for (const c of this.$children) c.$collect(out);
  }

  // ------------------------------------------------------------- dynamic creation

  attachMovie(linkage: any, name: any, depth: any, init?: any) {
    const id = this.$player.lib.exportId(String(linkage));
    if (id === undefined) return undefined;
    const created: DisplayObject[] = [];
    const obj = this.$player.instantiate(id, created) as MovieClip | undefined;
    if (!obj) return undefined;
    obj.$name = String(name);
    this.$insertChild(obj, Number(depth));
    if (init) for (const k of Object.keys(init)) (obj as any)[k] = init[k];
    this.$player.initCreated(obj);
    for (const c of created) if (c !== obj) this.$player.initCreated(c);
    return obj;
  }

  createEmptyMovieClip(name: any, depth: any) {
    const mc = new MovieClip(this.$player, 0, null);
    mc.$name = String(name);
    this.$insertChild(mc, Number(depth));
    return mc;
  }
  CreateEmptyMovieClip(name: any, depth: any) {
    return this.createEmptyMovieClip(name, depth);
  }

  duplicateMovieClip(name: any, depth: any, init?: any) {
    const p = this.$parent;
    if (!p) return undefined;
    const created: DisplayObject[] = [];
    const obj = this.$player.instantiate(this.$symbolId, created) as MovieClip | undefined;
    if (!obj) return undefined;
    obj.$name = String(name);
    obj.$setMatrix(this.$matrix());
    obj.$cx = [...this.$cx];
    obj.$applyColor();
    obj.$clipEvents = this.$clipEvents;
    p.$insertChild(obj, Number(depth));
    if (init) for (const k of Object.keys(init)) (obj as any)[k] = init[k];
    this.$player.initCreated(obj);
    for (const c of created) if (c !== obj) this.$player.initCreated(c);
    return obj;
  }

  createTextField(name: any, depth: any, x: any, y: any, w: any, h: any) {
    const tf = new TextField(this.$player, null, [0, 0, Number(w), Number(h)]);
    tf.$name = String(name);
    tf.$tx = Number(x);
    tf.$ty = Number(y);
    tf.$applyTransform();
    this.$insertChild(tf, Number(depth));
    return tf;
  }

  // ------------------------------------------------------------- loading

  loadMovie(url: any) {
    this.$loadImage(String(url), undefined);
  }

  unloadMovie() {
    for (const c of [...this.$children]) this.$removeChild(c);
    this.$image?.remove();
    this.$image = null;
    this.$imageBounds = null;
    this.$player.invalidate();
  }

  $loadImage(url: string, onLoad: ((mc: MovieClip) => void) | undefined) {
    this.unloadMovie();
    const img = document.createElement("img");
    img.className = "loaded";
    img.draggable = false;
    this.$image = img;
    const token = img;
    img.onload = () => {
      if (this.$image !== token) return;
      this.$imageBounds = { xMin: 0, yMin: 0, xMax: img.naturalWidth, yMax: img.naturalHeight };
      img.width = img.naturalWidth;
      img.height = img.naturalHeight;
      this.$player.invalidate();
      this.$player.fireClipEvent(this.$self, "data");
      onLoad?.(this.$self);
      this.$player.flush();
    };
    img.src = this.$player.resolveUrl(url);
    this.$el.insertBefore(img, this.$el.firstChild);
  }

  // ------------------------------------------------------------- drawing api

  clear() {
    this.$draw = [];
    this.$renderDrawing();
  }
  lineStyle(thickness?: any, rgb?: any, alpha?: any) {
    this.$draw.push({
      t: "S",
      w: thickness === undefined ? NaN : Number(thickness),
      c: Number(rgb ?? 0),
      a: alpha === undefined ? 100 : Number(alpha),
    });
  }
  beginFill(rgb: any, alpha?: any) {
    this.$draw.push({ t: "F", c: Number(rgb ?? 0), a: alpha === undefined ? 100 : Number(alpha) });
  }
  endFill() {
    this.$draw.push({ t: "E" });
    this.$renderDrawing();
  }
  moveTo(x: any, y: any) {
    this.$draw.push({ t: "M", x: Number(x), y: Number(y) });
  }
  lineTo(x: any, y: any) {
    this.$draw.push({ t: "L", x: Number(x), y: Number(y) });
    this.$renderDrawing();
  }

  $renderDrawing() {
    if (!this.$drawSvg) {
      this.$drawSvg = document.createElementNS(SVG_NS, "svg");
      this.$drawSvg.setAttribute("class", "drawing");
      this.$el.insertBefore(this.$drawSvg, this.$el.firstChild);
    }
    const svg = this.$drawSvg;
    svg.innerHTML = "";
    let stroke = "none", sw = 1, so = 1, fill = "none", fo = 1;
    let d = "";
    let bounds: Rect | null = null;
    let cx = 0, cy = 0;
    const flush = () => {
      if (!d) return;
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("stroke", stroke);
      p.setAttribute("stroke-width", String(sw));
      p.setAttribute("stroke-opacity", String(so));
      p.setAttribute("fill", fill);
      p.setAttribute("fill-opacity", String(fo));
      p.setAttribute("vector-effect", "non-scaling-stroke");
      svg.appendChild(p);
      d = "";
    };
    const grow = (x: number, y: number) => {
      bounds = unionRect(bounds, { xMin: x, yMin: y, xMax: x, yMax: y });
    };
    for (const c of this.$draw) {
      if (c.t === "S") {
        flush();
        stroke = isNaN(c.w!) ? "none" : "#" + (c.c! & 0xffffff).toString(16).padStart(6, "0");
        sw = isNaN(c.w!) ? 1 : Math.max(c.w!, 1);
        so = c.a! / 100;
        d = `M${cx} ${cy}`;
      } else if (c.t === "F") {
        flush();
        fill = "#" + (c.c! & 0xffffff).toString(16).padStart(6, "0");
        fo = c.a! / 100;
        d = `M${cx} ${cy}`;
      } else if (c.t === "E") {
        flush();
        fill = "none";
      } else if (c.t === "M") {
        cx = c.x!;
        cy = c.y!;
        d += `M${cx} ${cy}`;
        grow(cx, cy);
      } else if (c.t === "L") {
        if (!d) d = `M${cx} ${cy}`;
        cx = c.x!;
        cy = c.y!;
        d += `L${cx} ${cy}`;
        grow(cx, cy);
      }
    }
    flush();
    this.$drawBounds = bounds;
    this.$player.invalidate();
  }

  // ------------------------------------------------------------- misc AS2

  startDrag(lock?: any, l?: any, t?: any, r?: any, b?: any) {
    this.$player.startDrag(this.$self, !!lock, l, t, r, b);
  }
  stopDrag() {
    this.$player.stopDrag();
  }
  setMask(mask: any) {
    this.$player.setMask(this.$self, mask && mask.$el ? mask : null);
  }
  localToGlobal(pt: any) {
    const [x, y] = apply(this.$concatMatrix(), Number(pt.x), Number(pt.y));
    pt.x = x;
    pt.y = y;
  }
  globalToLocal(pt: any) {
    const [x, y] = apply(invert(this.$concatMatrix()), Number(pt.x), Number(pt.y));
    pt.x = x;
    pt.y = y;
  }
}

// ---------------------------------------------------------------------------- button

type BtnState = "up" | "over" | "down";

export class SimpleButton extends DisplayObject {
  $id: number;
  $layers: Record<string, HTMLDivElement> = {};
  $parts: DisplayObject[] = [];
  $state: BtnState = "up";
  $enabled = true;
  $def: ButtonDef;

  constructor(player: Player, id: number, def: ButtonDef, created: DisplayObject[]) {
    super(player);
    this.$id = id;
    this.$def = def;
    this.$el.classList.add("btn");
    for (const st of ["u", "o", "d", "h"]) {
      const layer = document.createElement("div");
      layer.className = "layer " + st;
      this.$layers[st] = layer;
      this.$el.appendChild(layer);
      for (const rec of def.recs) {
        if (!rec.s.includes(st)) continue;
        const obj = player.instantiate(rec.id, created);
        if (!obj) continue;
        obj.$parent = this.$self;
        (obj as any).$btnOwner = this.$self;
        obj.$setMatrix(rec.m);
        if (rec.cx) obj.$cx = [...rec.cx];
        obj.$filters = rec.f;
        obj.$applyColor();
        (obj as any).$btnState = st;
        layer.appendChild(obj.$el);
        this.$parts.push(obj);
      }
    }
    this.$showState("up");
  }

  $showState(s: BtnState) {
    this.$state = s;
    const key = s === "up" ? "u" : s === "over" ? "o" : "d";
    for (const st of ["u", "o", "d"]) this.$layers[st].style.display = st === key ? "" : "none";
  }

  get enabled() {
    return this.$enabled;
  }
  set enabled(v: any) {
    this.$enabled = !!v;
    if (!this.$enabled) this.$showState("up");
  }

  /** Flash measures a button by its displayed state; the hit area never counts. */
  $localBounds(): Rect | null {
    const key = this.$state === "up" ? "u" : this.$state === "over" ? "o" : "d";
    let r: Rect | null = null;
    for (const p of this.$parts) if ((p as any).$btnState === key) r = unionRect(r, p.$parentBounds());
    return r;
  }

  $destroy() {
    for (const p of this.$parts) p.$destroyTree();
    super.$destroy();
  }
}

// ---------------------------------------------------------------------------- text field

const FONT_FALLBACK: Record<string, string> = {
  _sans: "Arial, Helvetica, sans-serif",
  _serif: "'Times New Roman', Times, serif",
  _typewriter: "'Courier New', Courier, monospace",
};

function cssFont(name: string | null | undefined) {
  if (!name) return "Arial, sans-serif";
  if (FONT_FALLBACK[name]) return FONT_FALLBACK[name];
  return `'${name.replace(/'/g, "")}', 'Arial Unicode MS', Arial, sans-serif`;
}

function decodeEntities(s: string) {
  const ta = document.createElement("textarea");
  ta.innerHTML = s;
  return ta.value;
}

/** Converts Flash html text to plain text plus the paragraph alignment (if any). */
export function parseFlashHtml(html: string): { text: string; align?: string } {
  let align: string | undefined;
  const m = /<p[^>]*align\s*=\s*["']?(\w+)/i.exec(html);
  if (m) align = m[1].toLowerCase();
  let s = html.replace(/<br\s*\/?>/gi, "\r");
  s = s.replace(/<\/p>\s*<p[^>]*>/gi, "\r");
  s = s.replace(/<[^>]+>/g, "");
  return { text: decodeEntities(s), align };
}

export class TextField extends DisplayObject {
  $bounds: Rect;
  $box: HTMLDivElement;
  $input: HTMLTextAreaElement | null = null;
  $view: HTMLDivElement | null = null;
  $text = "";
  $fmt: TextFormat;
  $type: "dynamic" | "input" = "dynamic";
  $multiline = false;
  $wordWrap = false;
  $html = false;
  $selectable = true;
  $border = false;
  $borderColor = 0;
  $background = false;
  $backgroundColor = 0xffffff;
  $maxChars: number | null = null;
  $password = false;
  $variable = "";

  constructor(player: Player, def: EditDef | null, rect?: number[]) {
    super(player);
    this.$el.classList.add("tf");
    this.$bounds = rectFromArray(def?.b ?? rect)!;
    this.$box = document.createElement("div");
    this.$box.className = "tfbox";
    this.$el.appendChild(this.$box);
    this.$fmt = new TextFormat();
    this.$fmt.font = def?.font ?? "Times New Roman";
    this.$fmt.size = def?.size ?? 12;
    this.$fmt.color = def?.color ? parseInt(def.color.slice(1), 16) : 0;
    this.$fmt.bold = def?.bold ?? false;
    this.$fmt.italic = def?.italic ?? false;
    this.$fmt.underline = false;
    this.$fmt.align = def?.align ?? "left";
    this.$fmt.leftMargin = def?.leftMargin ?? 0;
    this.$fmt.rightMargin = def?.rightMargin ?? 0;
    this.$fmt.indent = def?.indent ?? 0;
    this.$fmt.leading = def?.leading ?? 0;
    if (def) {
      this.$type = def.readOnly ? "dynamic" : "input";
      this.$multiline = def.multiline;
      this.$wordWrap = def.wordWrap;
      this.$html = def.html;
      this.$selectable = !def.noSelect;
      this.$border = def.border;
      this.$password = def.password;
      this.$variable = def.var;
      this.$maxChars = def.maxLength ?? null;
      if (def.text !== undefined) {
        if (def.html) {
          const p = parseFlashHtml(def.text);
          this.$text = p.text;
          if (p.align) this.$fmt.align = p.align;
        } else {
          this.$text = def.text;
        }
      }
    }
    this.$rebuild();
  }

  $localBounds() {
    return this.$bounds;
  }

  $rebuild() {
    this.$box.innerHTML = "";
    this.$input = null;
    this.$view = null;
    const b = this.$bounds;
    Object.assign(this.$box.style, {
      left: b.xMin + "px",
      top: b.yMin + "px",
      width: Math.max(b.xMax - b.xMin, 0) + "px",
      height: Math.max(b.yMax - b.yMin, 0) + "px",
    });
    if (this.$type === "input") {
      const ta = document.createElement("textarea");
      ta.className = "tfinput";
      ta.spellcheck = false;
      ta.wrap = this.$wordWrap ? "soft" : "off";
      if (this.$maxChars) ta.maxLength = this.$maxChars;
      ta.addEventListener("input", () => {
        this.$text = ta.value.replace(/\r?\n/g, "\r");
        this.$player.textChanged(this.$self);
      });
      ta.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !this.$multiline) e.preventDefault();
      });
      ta.addEventListener("focus", () => this.$player.textFocus(this.$self, true));
      ta.addEventListener("blur", () => this.$player.textFocus(this.$self, false));
      this.$input = ta;
      this.$box.appendChild(ta);
    } else {
      const v = document.createElement("div");
      v.className = "tfview";
      this.$view = v;
      this.$box.appendChild(v);
    }
    this.$renderText();
    this.$renderStyle();
  }

  $renderText() {
    const shown = this.$text.replace(/\r\n?/g, "\n");
    if (this.$input) {
      if (this.$input.value !== shown) this.$input.value = shown;
    } else if (this.$view) {
      this.$view.textContent = this.$password ? "*".repeat(shown.length) : shown;
    }
  }

  $renderStyle() {
    const f = this.$fmt;
    const el = (this.$input ?? this.$view)!;
    const size = Number(f.size ?? 12);
    const color = Number(f.color ?? 0) & 0xffffff;
    Object.assign(el.style, {
      fontFamily: cssFont(f.font),
      fontSize: size + "px",
      lineHeight: Math.round(size * 1.15 + Number(f.leading ?? 0)) + "px",
      color: "#" + color.toString(16).padStart(6, "0"),
      fontWeight: f.bold ? "bold" : "normal",
      fontStyle: f.italic ? "italic" : "normal",
      textDecoration: f.underline ? "underline" : "none",
      textAlign: f.align === "justify" ? "justify" : (f.align ?? "left"),
      paddingLeft: 2 + Number(f.leftMargin ?? 0) + "px",
      paddingRight: 2 + Number(f.rightMargin ?? 0) + "px",
      textIndent: Number(f.indent ?? 0) + "px",
      whiteSpace: this.$wordWrap ? "pre-wrap" : "pre",
      userSelect: this.$selectable ? "text" : "none",
      pointerEvents: this.$selectable || this.$input ? "auto" : "none",
    });
    this.$box.style.border = this.$border ? `1px solid #${(this.$borderColor & 0xffffff).toString(16).padStart(6, "0")}` : "none";
    this.$box.style.background = this.$background
      ? "#" + (this.$backgroundColor & 0xffffff).toString(16).padStart(6, "0")
      : "transparent";
  }

  get text() {
    return this.$text;
  }
  set text(v: any) {
    this.$text = v === undefined ? "undefined" : v === null ? "null" : String(v);
    this.$renderText();
  }
  get htmlText() {
    if (!this.$html) return this.$text;
    const f = this.$fmt;
    const esc = this.$text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `<P ALIGN="${String(f.align ?? "left").toUpperCase()}"><FONT FACE="${f.font}" SIZE="${f.size}" COLOR="#${(Number(f.color ?? 0) & 0xffffff).toString(16).padStart(6, "0").toUpperCase()}">${esc}</FONT></P>`;
  }
  set htmlText(v: any) {
    const s = String(v);
    if (!this.$html) {
      this.text = s;
      return;
    }
    const p = parseFlashHtml(s);
    this.$text = p.text;
    if (p.align) this.$fmt.align = p.align;
    this.$renderText();
    this.$renderStyle();
  }
  get length() {
    return this.$text.length;
  }
  get type() {
    return this.$type;
  }
  set type(v: any) {
    const t = v === "input" ? "input" : "dynamic";
    if (t === this.$type) return;
    this.$type = t;
    this.$rebuild();
  }
  get multiline() {
    return this.$multiline;
  }
  set multiline(v: any) {
    this.$multiline = !!v;
  }
  get wordWrap() {
    return this.$wordWrap;
  }
  set wordWrap(v: any) {
    this.$wordWrap = !!v;
    if (this.$input) this.$input.wrap = this.$wordWrap ? "soft" : "off";
    this.$renderStyle();
  }
  get html() {
    return this.$html;
  }
  set html(v: any) {
    this.$html = !!v;
  }
  get selectable() {
    return this.$selectable;
  }
  set selectable(v: any) {
    this.$selectable = !!v;
    this.$renderStyle();
  }
  get border() {
    return this.$border;
  }
  set border(v: any) {
    this.$border = !!v;
    this.$renderStyle();
  }
  get borderColor() {
    return this.$borderColor;
  }
  set borderColor(v: any) {
    this.$borderColor = Number(v);
    this.$renderStyle();
  }
  get background() {
    return this.$background;
  }
  set background(v: any) {
    this.$background = !!v;
    this.$renderStyle();
  }
  get backgroundColor() {
    return this.$backgroundColor;
  }
  set backgroundColor(v: any) {
    this.$backgroundColor = Number(v);
    this.$renderStyle();
  }
  get textColor() {
    return Number(this.$fmt.color ?? 0);
  }
  set textColor(v: any) {
    this.$fmt.color = Number(v);
    this.$renderStyle();
  }
  get maxChars() {
    return this.$maxChars;
  }
  set maxChars(v: any) {
    this.$maxChars = v == null ? null : Number(v);
    if (this.$input) this.$input.maxLength = this.$maxChars ?? -1;
  }
  get variable() {
    return this.$variable;
  }
  set variable(v: any) {
    this.$variable = String(v ?? "");
  }
  get antiAliasType() {
    return "normal";
  }
  set antiAliasType(_v: any) {}
  get embedFonts() {
    return false;
  }
  set embedFonts(_v: any) {}
  get autoSize() {
    return "none";
  }
  set autoSize(_v: any) {}

  setTextFormat(a: any, b?: any, c?: any) {
    const fmt: TextFormat | undefined = c ?? (b instanceof TextFormat ? b : undefined) ?? (a instanceof TextFormat ? a : undefined);
    if (!fmt) return;
    this.$fmt.mergeFrom(fmt);
    this.$renderStyle();
  }
  setNewTextFormat(fmt: any) {
    this.setTextFormat(fmt);
  }
  getTextFormat() {
    return this.$fmt.clone();
  }
  getNewTextFormat() {
    return this.$fmt.clone();
  }
  removeTextField() {
    this.removeMovieClip();
  }

  $destroyTree() {
    this.$destroy();
  }
}
