"""Convert an FFDec export of a SWF into the asset library used by the TypeScript runtime.

Inputs (produced by tools/extract.sh):
  <work>/<name>.xml              ffdec-cli -swf2xml dump of the movie
  <work>/<name>/shapes/*.svg     ffdec-cli shape export (svg)
  <work>/<name>_tx/texts/*.svg   ffdec-cli static text export (svg)
  <work>/<name>_tx/morphshapes/  ffdec-cli morph shape export (svg)
  <work>/<name>/sounds/*         ffdec-cli sound export

Output:
  <out>/library.json   timelines, symbols, text fields, buttons, exports
  <out>/shapes.json    { "<id>": "<svg fragment in symbol-local px coordinates>" }
  <out>/sounds/<id>.mp3

Coordinates are converted from twips to pixels. Matrices are [a, b, c, d, tx, ty]
with x' = a*x + c*y + tx, y' = b*x + d*y + ty.
"""

import json
import os
import re
import shutil
import sys
import xml.etree.ElementTree as ET

TW = 20.0


def rect(el):
    if el is None:
        return None
    return [
        round(int(el.get("Xmin")) / TW, 2),
        round(int(el.get("Ymin")) / TW, 2),
        round(int(el.get("Xmax")) / TW, 2),
        round(int(el.get("Ymax")) / TW, 2),
    ]


def matrix(el):
    if el is None:
        return None
    a = float(el.get("scaleX", 1)) if el.get("hasScale") == "true" else 1.0
    d = float(el.get("scaleY", 1)) if el.get("hasScale") == "true" else 1.0
    b = float(el.get("rotateSkew0", 0)) if el.get("hasRotate") == "true" else 0.0
    c = float(el.get("rotateSkew1", 0)) if el.get("hasRotate") == "true" else 0.0
    tx = int(el.get("translateX", 0)) / TW
    ty = int(el.get("translateY", 0)) / TW
    return [round(a, 6), round(b, 6), round(c, 6), round(d, 6), round(tx, 3), round(ty, 3)]


def cxform(el):
    """Color transform as [rMult, gMult, bMult, aMult, rAdd, gAdd, bAdd, aAdd] (mult in 0..1+)."""
    if el is None:
        return None
    hm = el.get("hasMultTerms") == "true"
    ha = el.get("hasAddTerms") == "true"
    out = []
    for ch in ("red", "green", "blue", "alpha"):
        out.append(int(el.get(ch + "MultTerm", 256)) / 256.0 if hm else 1.0)
    for ch in ("red", "green", "blue", "alpha"):
        out.append(int(el.get(ch + "AddTerm", 0)) if ha else 0)
    if out == [1.0, 1.0, 1.0, 1.0, 0, 0, 0, 0]:
        return None
    return out


def rgb(el):
    if el is None:
        return None
    return "#%02x%02x%02x" % (int(el.get("red")), int(el.get("green")), int(el.get("blue")))


def tf(v):
    return v == "true"


def clean_name(s):
    return (s or "").replace("\\u0000", "").rstrip("\x00")


class Builder:
    def __init__(self):
        self.chars = {}
        self.exports = {}
        self.fonts = {}

    def place(self, item, op):
        d = {"o": "p", "d": int(item.get("depth"))}
        if item.get("placeFlagMove") == "true":
            d["mv"] = 1
        if item.get("placeFlagHasCharacter") == "true":
            d["id"] = int(item.get("characterId"))
        m = item.find("matrix")
        if item.get("placeFlagHasMatrix") == "true" and m is not None:
            d["m"] = matrix(m)
        if item.get("placeFlagHasColorTransform") == "true":
            cx = cxform(item.find("colorTransform"))
            d["cx"] = cx if cx else [1, 1, 1, 1, 0, 0, 0, 0]
        if item.get("placeFlagHasName") == "true":
            d["n"] = item.get("name")
        if item.get("placeFlagHasClipDepth") == "true":
            d["cd"] = int(item.get("clipDepth"))
        if item.get("placeFlagHasRatio") == "true":
            d["r"] = int(item.get("ratio"))
        if item.get("placeFlagHasClipActions") == "true":
            d["ca"] = 1
        fl = item.find("surfaceFilterList")
        if fl is not None:
            filters = []
            for f in fl:
                if f.get("type") == "BLURFILTER":
                    filters.append(["blur", float(f.get("blurX")), float(f.get("blurY"))])
            if filters:
                d["f"] = filters
        if item.get("placeFlagHasVisible") == "true":
            d["vis"] = int(item.get("visible", 1))
        return d

    def timeline(self, tags, frame_count):
        frames = [[]]
        labels = {}
        for item in tags:
            t = item.get("type")
            if t == "ShowFrameTag":
                frames.append([])
            elif t in ("PlaceObject2Tag", "PlaceObject3Tag", "PlaceObjectTag"):
                frames[-1].append(self.place(item, t))
            elif t in ("RemoveObject2Tag", "RemoveObjectTag"):
                frames[-1].append({"o": "r", "d": int(item.get("depth"))})
            elif t == "FrameLabelTag":
                labels[item.get("name")] = len(frames)  # 1-based frame number
            elif t == "DoActionTag":
                frames[-1].append({"o": "a"})
        # trailing empty list after the last ShowFrame
        if len(frames) > frame_count and not frames[-1]:
            frames.pop()
        while len(frames) < frame_count:
            frames.append([])
        return {"t": "sprite", "n": frame_count, "labels": labels, "frames": frames}

    def define(self, item):
        t = item.get("type")
        if t in ("DefineShapeTag", "DefineShape2Tag", "DefineShape3Tag", "DefineShape4Tag"):
            self.chars[int(item.get("shapeId"))] = {"t": "shape", "b": rect(item.find("shapeBounds"))}
        elif t == "DefineMorphShapeTag" or t == "DefineMorphShape2Tag":
            self.chars[int(item.get("characterId"))] = {
                "t": "morph",
                "b": rect(item.find("startBounds")),
                "b2": rect(item.find("endBounds")),
            }
        elif t == "DefineTextTag" or t == "DefineText2Tag":
            self.chars[int(item.get("characterID"))] = {"t": "text", "b": rect(item.find("textBounds"))}
        elif t == "DefineEditTextTag":
            cid = int(item.get("characterID"))
            align = {"0": "left", "1": "right", "2": "center", "3": "justify"}.get(item.get("align"), "left")
            d = {
                "t": "edit",
                "b": rect(item.find("bounds")),
                "align": align,
                "html": tf(item.get("html")),
                "multiline": tf(item.get("multiline")),
                "wordWrap": tf(item.get("wordWrap")),
                "readOnly": tf(item.get("readOnly")),
                "noSelect": tf(item.get("noSelect")),
                "border": tf(item.get("border")),
                "password": tf(item.get("password")),
                "autoSize": tf(item.get("autoSize")),
                "useOutlines": tf(item.get("useOutlines")),
                "var": item.get("variableName") or "",
            }
            if item.get("hasText") == "true":
                d["text"] = item.get("initialText")
            if item.get("hasFont") == "true":
                d["fontId"] = int(item.get("fontId"))
                d["size"] = int(item.get("fontHeight")) / TW
            if item.get("hasTextColor") == "true":
                c = item.find("textColor")
                d["color"] = rgb(c)
            if item.get("hasMaxLength") == "true":
                d["maxLength"] = int(item.get("maxLength"))
            if item.get("hasLayout") == "true":
                d["leftMargin"] = int(item.get("leftMargin")) / TW
                d["rightMargin"] = int(item.get("rightMargin")) / TW
                d["indent"] = int(item.get("indent")) / TW
                d["leading"] = int(item.get("leading")) / TW
            self.chars[cid] = d
        elif t in ("DefineFont2Tag", "DefineFont3Tag", "DefineFontTag"):
            fid = int(item.get("fontID") or item.get("fontId"))
            self.fonts[fid] = {
                "t": "font",
                "name": clean_name(item.get("fontName")),
                "bold": tf(item.get("fontFlagsBold")),
                "italic": tf(item.get("fontFlagsItalic")),
            }
            self.chars[fid] = self.fonts[fid]
        elif t == "DefineButton2Tag" or t == "DefineButtonTag":
            bid = int(item.get("buttonId"))
            recs = []
            for r in item.find("characters"):
                if r.get("type") != "BUTTONRECORD":
                    continue
                st = ""
                for flag, ch in (("Up", "u"), ("Over", "o"), ("Down", "d"), ("HitTest", "h")):
                    if r.get("buttonState" + flag) == "true":
                        st += ch
                rec = {"id": int(r.get("characterId")), "d": int(r.get("placeDepth")), "s": st,
                       "m": matrix(r.find("placeMatrix"))}
                cx = cxform(r.find("colorTransform"))
                if cx:
                    rec["cx"] = cx
                fl = r.find("filterList")
                if fl is not None:
                    filters = [["blur", float(f.get("blurX")), float(f.get("blurY"))]
                               for f in fl if f.get("type") == "BLURFILTER"]
                    if filters:
                        rec["f"] = filters
                recs.append(rec)
            recs.sort(key=lambda r: r["d"])
            self.chars[bid] = {"t": "button", "recs": recs, "menu": tf(item.get("trackAsMenu"))}
        elif t == "DefineButtonSoundTag":
            bid = int(item.get("buttonId"))
            snd = [int(item.get("buttonSoundChar%d" % i)) for i in range(4)]
            if bid in self.chars:
                self.chars[bid]["snd"] = snd
        elif t == "DefineSoundTag":
            self.chars[int(item.get("soundId"))] = {"t": "sound"}
        elif t == "DefineSpriteTag":
            sid = int(item.get("spriteId"))
            sub = item.find("subTags")
            self.chars[sid] = self.timeline(list(sub) if sub is not None else [], int(item.get("frameCount")))
        elif t == "ExportAssetsTag":
            ids = [int(x.text) for x in item.find("tags")]
            names = [x.text for x in item.find("names")]
            for i, n in zip(ids, names):
                self.exports[n] = i


NUM = re.compile(r"-?\d+\.\d+")


def short_num(m):
    v = round(float(m.group(0)), 2)
    s = ("%.2f" % v).rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def svg_fragment(path, cid):
    """Return the inner markup of an FFDec svg, namespaced, in symbol-local coordinates."""
    src = open(path, encoding="utf-8").read()
    body = src[src.index(">", src.index("<svg")) + 1: src.rindex("</svg>")]
    # namespace ids so many symbols can share one <defs>
    body = re.sub(r'id="([^"]+)"', lambda m: 'id="c%d_%s"' % (cid, m.group(1)), body)
    body = re.sub(r'url\(#([^)]+)\)', lambda m: "url(#c%d_%s)" % (cid, m.group(1)), body)
    body = re.sub(r'xlink:href="#([^"]+)"', lambda m: 'href="#c%d_%s"' % (cid, m.group(1)), body)
    body = re.sub(r'\bhref="#([^"]+)"', lambda m: m.group(0) if m.group(1).startswith("c%d_" % cid)
                  else 'href="#c%d_%s"' % (cid, m.group(1)), body)
    body = re.sub(r"\s*ffdec:[a-zA-Z]+=\"[^\"]*\"", "", body)
    body = re.sub(r">\s+<", "><", body).strip()
    # FFDec wraps the symbol in a translate that moves its bounds to the origin;
    # drop it so the fragment is in symbol-local coordinates.
    body = re.sub(r'^<g transform="matrix\(1\.0, 0\.0, 0\.0, 1\.0, -?[\d.]+, -?[\d.]+\)">', "<g>", body)
    # path coordinates are twip-aligned, so 2 decimals is lossless; transforms keep full precision
    body = re.sub(r'\bd="([^"]*)"', lambda m: 'd="%s"' % NUM.sub(short_num, m.group(1)), body)
    return body


def morph_fragment(path):
    """Morph shapes become a list of paths with start/end geometry for ratio interpolation."""
    src = open(path, encoding="utf-8").read()
    root = ET.fromstring(src)
    ns = "{http://www.w3.org/2000/svg}"
    out = []
    for p in root.iter(ns + "path"):
        item = {"fill": p.get("fill"), "stroke": p.get("stroke"),
                "sw": p.get("stroke-width"), "so": p.get("stroke-opacity")}
        d0 = d1 = p.get("d")
        for a in p.findall(ns + "animate"):
            vals = a.get("values").split(";")
            if a.get("attributeName") == "d":
                d0, d1 = vals[0], vals[1]
            elif a.get("attributeName") == "fill":
                item["fill"], item["fill1"] = vals[0], vals[1]
        item["d0"], item["d1"] = d0, d1
        out.append({k: v for k, v in item.items() if v is not None})
    return out


def main():
    work, name, out = sys.argv[1], sys.argv[2], sys.argv[3]
    tree = ET.parse(os.path.join(work, name + ".xml"))
    swf = tree.getroot()
    rect_el = swf.find("displayRect")
    b = Builder()
    top = list(swf.find("tags"))
    for item in top:
        b.define(item)
    root = b.timeline([t for t in top if t.get("type") in (
        "ShowFrameTag", "PlaceObject2Tag", "PlaceObject3Tag", "PlaceObjectTag", "RemoveObject2Tag",
        "RemoveObjectTag", "FrameLabelTag", "DoActionTag")], int(swf.get("frameCount")))
    bg = None
    for item in top:
        if item.get("type") == "SetBackgroundColorTag":
            bg = rgb(item.find("backgroundColor"))

    # resolve edit-text fonts to names
    for c in b.chars.values():
        if c.get("t") == "edit" and "fontId" in c:
            f = b.fonts.get(c["fontId"])
            if f:
                c["font"] = f["name"]
                c["bold"] = f["bold"]
                c["italic"] = f["italic"]

    lib = {
        "width": int(rect_el.get("Xmax")) / TW,
        "height": int(rect_el.get("Ymax")) / TW,
        "fps": float(swf.get("frameRate")),
        "bg": bg or "#ffffff",
        "exports": b.exports,
        "root": root,
        "chars": {str(k): v for k, v in sorted(b.chars.items())},
    }
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "library.json"), "w", encoding="utf-8") as fh:
        json.dump(lib, fh, separators=(",", ":"))

    frags = {}
    for sub, kinds in ((os.path.join(work, name, "shapes"), ("shape",)),
                       (os.path.join(work, name + "_tx", "texts"), ("text",))):
        if not os.path.isdir(sub):
            continue
        for fn in os.listdir(sub):
            if not fn.endswith(".svg"):
                continue
            cid = int(fn[:-4])
            if b.chars.get(cid, {}).get("t") in kinds:
                frags[str(cid)] = svg_fragment(os.path.join(sub, fn), cid)
    morph_dir = os.path.join(work, name + "_tx", "morphshapes")
    if os.path.isdir(morph_dir):
        for fn in os.listdir(morph_dir):
            cid = int(fn[:-4])
            if b.chars.get(cid, {}).get("t") == "morph":
                b.chars[cid]["paths"] = morph_fragment(os.path.join(morph_dir, fn))
        lib["chars"] = {str(k): v for k, v in sorted(b.chars.items())}
        with open(os.path.join(out, "library.json"), "w", encoding="utf-8") as fh:
            json.dump(lib, fh, separators=(",", ":"))
    with open(os.path.join(out, "shapes.json"), "w", encoding="utf-8") as fh:
        json.dump(frags, fh, separators=(",", ":"))

    snd_dir = os.path.join(work, name, "sounds")
    if os.path.isdir(snd_dir):
        os.makedirs(os.path.join(out, "sounds"), exist_ok=True)
        for fn in os.listdir(snd_dir):
            stem = fn.rsplit(".", 1)[0]
            if stem.isdigit() and b.chars.get(int(stem), {}).get("t") == "sound":
                shutil.copy(os.path.join(snd_dir, fn), os.path.join(out, "sounds", fn))

    print("%s: %d chars, %d exports, %d svg fragments" % (name, len(b.chars), len(b.exports), len(frags)))


if __name__ == "__main__":
    main()
