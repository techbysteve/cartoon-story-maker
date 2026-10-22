// AS2 TextFormat. Properties are accessors that coerce like the Flash player does:
// unset values read back as null, colors accept "0xRRGGBB" strings, NaN colors become 0.

type Fmt = {
  font: string | null;
  size: number | null;
  color: number | null;
  bold: boolean | null;
  italic: boolean | null;
  underline: boolean | null;
  align: string | null;
  leftMargin: number | null;
  rightMargin: number | null;
  indent: number | null;
  leading: number | null;
  kerning: boolean | null;
  url: string | null;
  target: string | null;
};

const KEYS: (keyof Fmt)[] = [
  "font", "size", "color", "bold", "italic", "underline", "align",
  "leftMargin", "rightMargin", "indent", "leading", "kerning", "url", "target",
];

function num(v: any): number | null {
  if (v === undefined || v === null) return null;
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}

function bool(v: any): boolean | null {
  if (v === undefined || v === null) return null;
  if (typeof v === "string") return v !== "" && v !== "false" && v !== "0";
  return !!v;
}

function str(v: any): string | null {
  if (v === undefined || v === null) return null;
  return String(v);
}

export class TextFormat {
  private v: Fmt = {
    font: null, size: null, color: null, bold: null, italic: null, underline: null, align: null,
    leftMargin: null, rightMargin: null, indent: null, leading: null, kerning: null, url: null, target: null,
  };

  constructor(font?: any, size?: any, color?: any, bold?: any, italic?: any, underline?: any) {
    this.font = font;
    this.size = size;
    this.color = color;
    this.bold = bold;
    this.italic = italic;
    this.underline = underline;
  }

  get font() { return this.v.font; }
  set font(x: any) { this.v.font = str(x); }
  get size() { return this.v.size; }
  set size(x: any) { this.v.size = num(x); }
  get color() { return this.v.color; }
  set color(x: any) { this.v.color = num(x); }
  get bold() { return this.v.bold; }
  set bold(x: any) { this.v.bold = bool(x); }
  get italic() { return this.v.italic; }
  set italic(x: any) { this.v.italic = bool(x); }
  get underline() { return this.v.underline; }
  set underline(x: any) { this.v.underline = bool(x); }
  get align() { return this.v.align; }
  set align(x: any) { this.v.align = str(x)?.toLowerCase() ?? null; }
  get leftMargin() { return this.v.leftMargin; }
  set leftMargin(x: any) { this.v.leftMargin = num(x); }
  get rightMargin() { return this.v.rightMargin; }
  set rightMargin(x: any) { this.v.rightMargin = num(x); }
  get indent() { return this.v.indent; }
  set indent(x: any) { this.v.indent = num(x); }
  get leading() { return this.v.leading; }
  set leading(x: any) { this.v.leading = num(x); }
  get kerning() { return this.v.kerning; }
  set kerning(x: any) { this.v.kerning = bool(x); }
  get url() { return this.v.url; }
  set url(x: any) { this.v.url = str(x); }
  get target() { return this.v.target; }
  set target(x: any) { this.v.target = str(x); }

  /** Applies every property that is set on `other` (setTextFormat semantics). */
  mergeFrom(other: TextFormat) {
    for (const k of KEYS) {
      const val = other.v[k];
      if (val !== null) (this.v as any)[k] = val;
    }
  }

  clone(): TextFormat {
    const t = new TextFormat();
    t.v = { ...this.v };
    return t;
  }
}
