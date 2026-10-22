import { type Mat, apply, concat, invert } from "./geom";
import { DisplayObject, Graphic, MovieClip, SimpleButton, TextField } from "./display";
import type { ButtonDef, EditDef, Library, SpriteDef } from "./library";

const SVG_NS = "http://www.w3.org/2000/svg";

type Fn = (this: any, ...args: any[]) => any;

/** Hand-ported ActionScript, looked up by symbol id. Symbol 0 is the main timeline. */
export interface ScriptRegistry {
  frame?(symbolId: number, frame: number): ((mc: any) => void) | undefined;
  /** onClipEvent()/on() handlers attached to a placement: owner timeline symbol + placement depth. */
  clip?(ownerSymbolId: number, depth: number): Record<string, Fn> | undefined;
  /** on() handlers defined inside a button symbol; called with the enclosing timeline as scope. */
  button?(buttonId: number): Record<string, (btn: any, scope: any) => void> | undefined;
}

export interface PlayerOptions {
  resolveUrl?: (url: string) => string;
  onError?: (e: unknown) => void;
}

const MOUSE_EVENTS = ["onPress", "onRelease", "onReleaseOutside", "onRollOver", "onRollOut", "onDragOver", "onDragOut"];
const CLIP_MOUSE = ["press", "release", "releaseOutside", "rollOver", "rollOut", "dragOver", "dragOut"];

export let currentPlayer: Player;

export class Player {
  readonly lib: Library;
  readonly scripts: ScriptRegistry;
  readonly opts: PlayerOptions;
  readonly host: HTMLElement;
  readonly stageEl: HTMLDivElement;
  root!: MovieClip;
  scale = 1;
  mouseX = 0;
  mouseY = 0;

  private hovered: DisplayObject | null = null;
  private pressed: DisplayObject | null = null;
  private overPressed = false;
  private drag: { target: DisplayObject; lock: boolean; ox: number; oy: number; rect?: number[] } | null = null;
  private timer = 0;
  private dirty = false;
  private masked = new Set<DisplayObject>();
  private maskCache = new Map<DisplayObject, { key: string; id: string; el: SVGClipPathElement }>();
  private colorCache = new Map<string, string>();
  readonly keys = new Set<number>();
  lastKey = 0;
  lastAscii = 0;
  readonly keyListeners: any[] = [];
  readonly mouseListeners: any[] = [];
  focusTF: TextField | null = null;

  constructor(lib: Library, scripts: ScriptRegistry, host: HTMLElement, opts: PlayerOptions = {}) {
    this.lib = lib;
    this.scripts = scripts;
    this.opts = opts;
    this.host = host;
    currentPlayer = this;
    const d = lib.data;
    host.classList.add("swf-host");
    host.style.background = d.bg;
    this.stageEl = document.createElement("div");
    this.stageEl.className = "swf-stage";
    Object.assign(this.stageEl.style, { width: d.width + "px", height: d.height + "px", background: d.bg });
    host.appendChild(this.stageEl);
    new ResizeObserver(() => this.layout()).observe(host);
    this.layout();
    this.bindInput();
  }

  start() {
    this.root = new MovieClip(this, 0, this.lib.data.root);
    this.root.$name = "_level0";
    this.stageEl.appendChild(this.root.$el);
    this.root.$frame = 0;
    this.root.$gotoFrame(1);
    this.flush();
    const ms = 1000 / this.lib.data.fps;
    let next = performance.now() + ms;
    const loop = () => {
      const now = performance.now();
      if (now >= next) {
        this.tick();
        next += ms;
        if (now - next > ms * 4) next = now + ms;
      }
      this.timer = window.setTimeout(loop, Math.max(0, next - performance.now()));
    };
    this.timer = window.setTimeout(loop, ms);
  }

  stopTicker() {
    clearTimeout(this.timer);
  }

  /** Flash "showAll": scale the stage to fit, keep the aspect ratio, center it. */
  layout() {
    const d = this.lib.data;
    const w = this.host.clientWidth || d.width;
    const h = this.host.clientHeight || d.height;
    this.scale = Math.min(w / d.width, h / d.height);
    const ox = (w - d.width * this.scale) / 2;
    const oy = (h - d.height * this.scale) / 2;
    this.stageEl.style.transform = `translate(${ox}px, ${oy}px) scale(${this.scale})`;
  }

  // ------------------------------------------------------------------ objects

  instantiate(id: number, created: DisplayObject[]): DisplayObject | undefined {
    const def = this.lib.char(id);
    if (!def) return undefined;
    switch (def.t) {
      case "sprite": {
        const mc = new MovieClip(this, id, def as SpriteDef);
        created.push(mc);
        mc.$frame = 1;
        mc.$buildFrame(1, created);
        return mc;
      }
      case "shape":
      case "text":
      case "morph":
        return new Graphic(this, id);
      case "edit":
        return new TextField(this, def as EditDef);
      case "button":
        return new SimpleButton(this, id, def as ButtonDef, created);
      default:
        return undefined;
    }
  }

  runFrameScript(mc: MovieClip, frame: number) {
    const fn = this.scripts.frame?.(mc.$symbolId, frame);
    if (fn) this.safe(() => fn.call(mc, mc));
  }

  initCreated(obj: DisplayObject) {
    if (!(obj instanceof MovieClip)) return;
    this.runFrameScript(obj, 1);
    this.fireClipEvent(obj, "load");
  }

  attachClipActions(owner: MovieClip, depth: number, obj: DisplayObject) {
    const ev = this.scripts.clip?.(owner.$symbolId, depth);
    if (ev) obj.$clipEvents = ev;
  }

  fireClipEvent(obj: DisplayObject, name: string) {
    const fn = obj.$clipEvents?.[name];
    if (fn) this.safe(() => fn.call(obj));
  }

  forget(obj: DisplayObject) {
    if (this.hovered === obj) this.hovered = null;
    if (this.pressed === obj) this.pressed = null;
    if (this.drag?.target === obj) this.drag = null;
    if (this.focusTF === obj) this.focusTF = null;
    this.masked.delete(obj);
    const c = this.maskCache.get(obj);
    if (c) {
      c.el.remove();
      this.maskCache.delete(obj);
    }
  }

  resolveUrl(url: string) {
    return this.opts.resolveUrl ? this.opts.resolveUrl(url) : url;
  }

  safe(fn: () => void) {
    try {
      fn();
    } catch (e) {
      // ActionScript 2 never throws on missing members; keep going like the Flash player did.
      console.error(e);
      this.opts.onError?.(e);
    }
  }

  // ------------------------------------------------------------------ ticker

  tick() {
    const list: DisplayObject[] = [];
    this.root.$collect(list);
    // Timelines advance children before parents (and higher depths first). The story player
    // relies on this: bg1_mc rebuilds its image holder before the main timeline reads it.
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (o instanceof MovieClip && this.attached(o)) this.safe(() => o.$advance());
    }
    const list2: DisplayObject[] = [];
    this.root.$collect(list2);
    for (const o of list2) {
      if (!this.attached(o)) continue;
      const h = (o as any).onEnterFrame;
      if (typeof h === "function") this.safe(() => h.call(o));
      if (o.$clipEvents?.enterFrame) this.fireClipEvent(o, "enterFrame");
    }
    this.updateDrag();
    this.flush();
  }

  attached(o: DisplayObject): boolean {
    let p: any = o;
    while (p) {
      if (p === this.root) return true;
      p = p.$parent;
    }
    return false;
  }

  invalidate() {
    this.dirty = true;
  }

  /** Render pass for things derived from transforms (masks). */
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    for (const m of this.masked) this.renderMask(m);
  }

  // ------------------------------------------------------------------ masks & color

  setMask(target: DisplayObject, mask: DisplayObject | null, clipLayer = false) {
    const old = target.$maskClip as DisplayObject | null;
    if (old) {
      old.$maskFor = old.$maskFor.filter((o: DisplayObject) => o !== target);
      old.$applyVisibility();
    }
    target.$maskClip = null;
    target.$clipLayer = clipLayer && !!mask;
    if (!mask) {
      this.masked.delete(target);
      target.$el.style.clipPath = "";
      const c = this.maskCache.get(target);
      if (c) {
        c.el.remove();
        this.maskCache.delete(target);
      }
      return;
    }
    target.$maskClip = mask;
    mask.$maskFor.push(target);
    mask.$applyVisibility();
    this.masked.add(target);
    this.invalidate();
  }

  private renderMask(target: DisplayObject) {
    const mask = target.$maskClip as DisplayObject | null;
    if (!mask) return;
    const inv = invert(target.$concatMatrix());
    const leaves: { m: Mat; g: Graphic }[] = [];
    const walk = (o: DisplayObject) => {
      if (o instanceof Graphic) leaves.push({ m: concat(inv, o.$concatMatrix()), g: o });
      if (o instanceof MovieClip) for (const c of o.$children) walk(c);
    };
    walk(mask);
    const parts: string[] = [];
    for (const { m, g } of leaves) {
      const t = `matrix(${m.join(",")})`;
      for (const p of g.$clipGeometry()) {
        parts.push(p.includes(" transform=") ? p.replace(' transform="', ` transform="${t} `) : p.replace("<path ", `<path transform="${t}" `));
      }
    }
    const key = parts.join("");
    let c = this.maskCache.get(target);
    if (c && c.key === key) return;
    if (!c) {
      const el = document.createElementNS(SVG_NS, "clipPath") as SVGClipPathElement;
      el.setAttribute("clipPathUnits", "userSpaceOnUse");
      const id = this.lib.addDef(el, "clip");
      c = { key: "", id, el };
      this.maskCache.set(target, c);
    }
    c.key = key;
    c.el.innerHTML = key || `<rect width="0" height="0"/>`;
    target.$el.style.clipPath = `url(#${c.id})`;
  }

  colorFilter(rm: number, gm: number, bm: number, ra: number, ga: number, ba: number): string {
    const key = [rm, gm, bm, ra, ga, ba].join(",");
    let id = this.colorCache.get(key);
    if (id) return id;
    const f = document.createElementNS(SVG_NS, "filter");
    f.setAttribute("color-interpolation-filters", "sRGB");
    f.setAttribute("x", "-10%");
    f.setAttribute("y", "-10%");
    f.setAttribute("width", "120%");
    f.setAttribute("height", "120%");
    f.innerHTML = `<feColorMatrix type="matrix" values="${rm} 0 0 0 ${ra / 255} 0 ${gm} 0 0 ${ga / 255} 0 0 ${bm} 0 ${ba / 255} 0 0 0 1 0"/>`;
    id = this.lib.addDef(f, "cx");
    this.colorCache.set(key, id);
    return id;
  }

  // ------------------------------------------------------------------ hit testing

  clientToStage(cx: number, cy: number): [number, number] {
    const r = this.stageEl.getBoundingClientRect();
    return [(cx - r.left) / this.scale, (cy - r.top) / this.scale];
  }

  stageToClient(x: number, y: number): [number, number] {
    const r = this.stageEl.getBoundingClientRect();
    return [r.left + x * this.scale, r.top + y * this.scale];
  }

  private ownerOf(node: Node | null): DisplayObject | null {
    let n: any = node;
    while (n && n !== this.stageEl) {
      if (n.$do) return n.$do;
      n = n.parentNode;
    }
    return null;
  }

  shapeHit(obj: DisplayObject, x: number, y: number): boolean {
    const [cx, cy] = this.stageToClient(x, y);
    for (const el of document.elementsFromPoint(cx, cy)) {
      if (obj.$el.contains(el) && el !== obj.$el) return true;
    }
    return false;
  }

  private mouseActive(o: DisplayObject): boolean {
    if (o instanceof SimpleButton) return o.$enabled;
    if (o instanceof MovieClip) {
      if (!o.$enabled) return false;
      for (const k of MOUSE_EVENTS) if (typeof (o as any)[k] === "function") return true;
      if (o.$clipEvents) for (const k of CLIP_MOUSE) if (o.$clipEvents[k]) return true;
    }
    return false;
  }

  /** Topmost interactive object under the pointer; a parent with handlers captures its children. */
  pick(cx: number, cy: number): DisplayObject | null {
    for (const el of document.elementsFromPoint(cx, cy)) {
      if (!this.stageEl.contains(el)) continue;
      let o = this.ownerOf(el);
      if (!o) continue;
      if (o instanceof SimpleButton === false && (o as any).$btnState && (o as any).$btnState !== "h") continue;
      let found: DisplayObject | null = null;
      while (o) {
        if (this.mouseActive(o)) found = o;
        o = o.$parent;
      }
      if (found) return found;
      if ((el as HTMLElement).classList?.contains("tfinput")) return null;
    }
    return null;
  }

  // ------------------------------------------------------------------ input

  private bindInput() {
    const host = this.host;
    host.addEventListener("pointerdown", (e) => this.onDown(e));
    window.addEventListener("pointermove", (e) => this.onMove(e));
    window.addEventListener("pointerup", (e) => this.onUp(e));
    host.addEventListener("wheel", (e) => {
      const delta = e.deltaY < 0 ? 3 : -3;
      for (const l of [...this.mouseListeners]) if (typeof l.onMouseWheel === "function") this.safe(() => l.onMouseWheel(delta));
      this.flush();
    });
    host.addEventListener("contextmenu", (e) => e.preventDefault());
    host.addEventListener("dragstart", (e) => e.preventDefault());
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.keyCode);
      this.lastKey = e.keyCode;
      this.lastAscii = e.key.length === 1 ? e.key.charCodeAt(0) : 0;
      for (const l of [...this.keyListeners]) if (typeof l.onKeyDown === "function") this.safe(() => l.onKeyDown());
      this.flush();
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.keyCode);
      this.lastKey = e.keyCode;
      for (const l of [...this.keyListeners]) if (typeof l.onKeyUp === "function") this.safe(() => l.onKeyUp());
      this.flush();
    });
    window.addEventListener("blur", () => this.keys.clear());
  }

  private updateMouse(e: PointerEvent) {
    [this.mouseX, this.mouseY] = this.clientToStage(e.clientX, e.clientY);
  }

  private dispatch(o: DisplayObject, ev: string) {
    const prop = "on" + ev[0].toUpperCase() + ev.slice(1);
    const h = (o as any)[prop];
    if (typeof h === "function") this.safe(() => h.call(o));
    if (o instanceof SimpleButton) {
      const acts = this.scripts.button?.(o.$id);
      const fn = acts?.[ev];
      if (fn) this.safe(() => fn(o, o.$parent));
      const snd = o.$def.snd;
      const idx = { rollOut: 0, rollOver: 1, press: 2, release: 3 }[ev as "press"];
      if (snd && idx !== undefined && snd[idx]) this.playSound(this.lib.soundUrl(snd[idx]));
    } else {
      this.fireClipEvent(o, ev);
    }
  }

  playSound(url: string) {
    const a = new Audio(url);
    a.play().catch(() => {});
  }

  private setBtnState(o: DisplayObject | null, s: "up" | "over" | "down") {
    if (o instanceof SimpleButton && o.$enabled) o.$showState(s);
  }

  private onDown(e: PointerEvent) {
    if (e.button !== 0) return;
    this.updateMouse(e);
    for (const l of [...this.mouseListeners]) if (typeof l.onMouseDown === "function") this.safe(() => l.onMouseDown());
    const t = this.pick(e.clientX, e.clientY);
    if (t) {
      e.preventDefault();
      this.pressed = t;
      this.overPressed = true;
      this.hovered = t;
      this.setBtnState(t, "down");
      this.dispatch(t, "press");
    }
    this.flush();
  }

  private onMove(e: PointerEvent) {
    this.updateMouse(e);
    this.updateDrag();
    for (const l of [...this.mouseListeners]) if (typeof l.onMouseMove === "function") this.safe(() => l.onMouseMove());
    const t = this.pick(e.clientX, e.clientY);
    if (this.pressed) {
      const over = t === this.pressed;
      if (over && !this.overPressed) {
        this.overPressed = true;
        this.setBtnState(this.pressed, "down");
        this.dispatch(this.pressed, "dragOver");
      } else if (!over && this.overPressed) {
        this.overPressed = false;
        this.setBtnState(this.pressed, "over");
        this.dispatch(this.pressed, "dragOut");
      }
    } else if (t !== this.hovered) {
      const old = this.hovered;
      this.hovered = t;
      if (old) {
        this.setBtnState(old, "up");
        this.dispatch(old, "rollOut");
      }
      if (t) {
        this.setBtnState(t, "over");
        this.dispatch(t, "rollOver");
      }
    }
    const hand = this.pressed ?? t;
    this.host.style.cursor = hand && (hand as any).useHandCursor !== false ? "pointer" : this.busyCursor;
    this.flush();
  }

  busyCursor = "";

  private onUp(e: PointerEvent) {
    if (e.button !== 0) return;
    this.updateMouse(e);
    for (const l of [...this.mouseListeners]) if (typeof l.onMouseUp === "function") this.safe(() => l.onMouseUp());
    const p = this.pressed;
    if (p) {
      this.pressed = null;
      const t = this.pick(e.clientX, e.clientY);
      if (t === p) {
        this.setBtnState(p, "over");
        this.dispatch(p, "release");
      } else {
        this.setBtnState(p, "up");
        this.dispatch(p, "releaseOutside");
        this.hovered = null;
      }
      const now = this.pick(e.clientX, e.clientY);
      if (now !== this.hovered) {
        if (this.hovered) this.setBtnState(this.hovered, "up");
        this.hovered = now;
        if (now) {
          this.setBtnState(now, "over");
          this.dispatch(now, "rollOver");
        }
      }
    }
    this.flush();
  }

  // ------------------------------------------------------------------ drag

  startDrag(target: DisplayObject, lock: boolean, l?: any, t?: any, r?: any, b?: any) {
    const p = target.$parent as DisplayObject | null;
    const [mx, my] = p ? apply(invert(p.$concatMatrix()), this.mouseX, this.mouseY) : [this.mouseX, this.mouseY];
    const rect = l !== undefined ? [Number(l), Number(t), Number(r), Number(b)] : undefined;
    this.drag = { target, lock, ox: lock ? 0 : target._x - mx, oy: lock ? 0 : target._y - my, rect };
    this.updateDrag();
  }

  stopDrag() {
    this.drag = null;
  }

  private updateDrag() {
    const d = this.drag;
    if (!d || !this.attached(d.target)) return;
    const p = d.target.$parent as DisplayObject | null;
    const [mx, my] = p ? apply(invert(p.$concatMatrix()), this.mouseX, this.mouseY) : [this.mouseX, this.mouseY];
    let x = mx + d.ox;
    let y = my + d.oy;
    if (d.rect) {
      const [l, t, r, b] = d.rect;
      x = Math.min(Math.max(x, Math.min(l, r)), Math.max(l, r));
      y = Math.min(Math.max(y, Math.min(t, b)), Math.max(t, b));
    }
    if (d.target._x !== x) d.target._x = x;
    if (d.target._y !== y) d.target._y = y;
  }

  // ------------------------------------------------------------------ text focus

  textFocus(tf: TextField, focused: boolean) {
    if (focused) {
      const old = this.focusTF;
      this.focusTF = tf;
      const h = (tf as any).onSetFocus;
      if (typeof h === "function") this.safe(() => h.call(tf, old ?? null));
    } else {
      if (this.focusTF === tf) this.focusTF = null;
      const h = (tf as any).onKillFocus;
      if (typeof h === "function") this.safe(() => h.call(tf, null));
    }
    this.flush();
  }

  textChanged(tf: TextField) {
    const h = (tf as any).onChanged;
    if (typeof h === "function") this.safe(() => h.call(tf, tf));
    this.flush();
  }
}
