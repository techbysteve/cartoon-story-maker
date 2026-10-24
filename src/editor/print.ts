// AS2 PrintJob on top of the webview's print dialog. Pages are snapshots of the clips passed to
// addPage(), laid out one per sheet with the requested rectangle as the printable area.

import type { DisplayObject } from "../runtime/display";
import { cssMatrix } from "../runtime/geom";

let printSeq = 0;

interface Page {
  html: HTMLElement;
  w: number;
  h: number;
}

export class PrintJob {
  private pages: Page[] = [];
  paperWidth = 612;
  paperHeight = 792;
  pageWidth = 576;
  pageHeight = 756;
  orientation = "portrait";

  start() {
    return true;
  }

  addPage(target: any, rect?: any, _opts?: any) {
    const mc = target as DisplayObject;
    if (!mc || !mc.$el) return false;
    const x0 = Number(rect?.xMin ?? 0);
    const y0 = Number(rect?.yMin ?? 0);
    const w = Number(rect?.xMax ?? 550) - x0;
    const h = Number(rect?.yMax ?? 400) - y0;
    const clone = mc.$el.cloneNode(true) as HTMLElement;
    const m = mc.$matrix();
    // keep scale/rotation, drop the off-screen position used while composing the page
    clone.style.transform = cssMatrix([m[0], m[1], m[2], m[3], -x0, -y0]);
    clone.style.display = "";
    const page = document.createElement("div");
    page.className = "print-page";
    page.style.width = w + "px";
    page.style.height = h + "px";
    // the clips are removed right after send(), taking their mask clipPaths with them,
    // so give the snapshot private copies
    const defsSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    defsSvg.setAttribute("width", "0");
    defsSvg.setAttribute("height", "0");
    defsSvg.style.position = "absolute";
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
    defsSvg.appendChild(defs);
    const els = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>("*"))];
    for (const el of els) {
      const cp = el.style?.clipPath;
      const m2 = cp && /url\(["']?#([^"')]+)/.exec(cp);
      if (!m2) continue;
      const src = document.getElementById(m2[1]);
      if (!src) continue;
      const copy = src.cloneNode(true) as Element;
      copy.id = `print${++printSeq}`;
      defs.appendChild(copy);
      el.style.clipPath = `url(#${copy.id})`;
    }
    page.appendChild(defsSvg);
    page.appendChild(clone);
    this.pages.push({ html: page, w, h });
    return true;
  }

  send() {
    if (!this.pages.length) return;
    document.getElementById("print-root")?.remove();
    const holder = document.createElement("div");
    holder.id = "print-root";
    for (const p of this.pages) holder.appendChild(p.html);
    document.body.appendChild(holder);
    const cleanup = () => {
      holder.remove();
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    // give images inside the snapshot a moment to decode before the dialog captures the page
    setTimeout(() => {
      // window.print() returns once the dialog is closed, except on macOS, where Tauri replaces
      // it with a call that returns while the print panel is still reading the page; there the
      // (screen-hidden) pages stay until afterprint or the next print
      const r: unknown = window.print();
      if (r instanceof Promise) r.catch((e) => console.error("print failed", e));
      else setTimeout(cleanup, 1000);
    }, 100);
    this.pages = [];
  }
}
