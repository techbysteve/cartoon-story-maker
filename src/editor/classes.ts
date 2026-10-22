// Port of the editor's AS2 classes (__Packages/CsMaker.as, clsObj2.as, clsText.as).
// Bugs and quirks of the original are kept on purpose; comments point out the non-obvious ones.

import { Selection, hex, nodesText, str } from "../runtime/as2";
import { TextFormat } from "../runtime/textformat";
import { G, root } from "./env";

// ============================================================================ CsMaker

/** Reads object properties out of the story XML (`_global.xmlDataNode`). */
export class CsMaker {
  _editCSMaker = false;
  saveFilePath = "";
  hex_chr = "0123456789abcdef";
  _objectsInFrameLength: any;
  _propLength: any;
  _objLibName: any;
  _objSort: any;
  _objType: any;
  _objFrameNumber: any;
  _objFilePath: any;
  _objXPos: any;
  _objYPos: any;
  _objWidth: any;
  _objHeight: any;
  _objRotation: any;
  _objXScale: any;
  _objYScale: any;
  _objText: any;
  _objFont: any;
  _objColor: any;
  _objBold: any;
  _objItalic: any;
  _objUnderline: any;
  _objSize: any;
  static scope: any;

  constructor(mov?: any, _bool?: any) {
    CsMaker.scope = mov;
  }

  initCS(_mov: any) {}

  newCartoonStory() {
    G._editCSMaker = false;
    root().play();
  }

  private node(f: any, o: any) {
    return G.xmlDataNode?.childNodes?.[f]?.childNodes?.[o];
  }
  private prop(f: any, o: any, i: number) {
    return this.node(f, o)?.childNodes?.[i]?.childNodes;
  }

  get totalFrameLength() {
    return G.xmlDataNode?.childNodes?.length;
  }
  set objectsInFrameLength(f: any) {
    this._objectsInFrameLength = G.xmlDataNode?.childNodes?.[f]?.childNodes?.length;
  }
  get objectsInFrameLength() {
    return this._objectsInFrameLength;
  }
  setPropLength(f: any, o: any) {
    this._propLength = this.node(f, o)?.childNodes?.length;
  }
  setObjLibName(f: any, o: any) {
    this._objLibName = this.node(f, o)?.attributes?.name;
  }
  setObjSort(f: any, o: any) {
    this._objSort = this.node(f, o)?.attributes?.sort;
  }
  setObjType(f: any, o: any) {
    this._objType = this.node(f, o)?.attributes?.type;
  }
  setObjFrameNumber(f: any, o: any) {
    this._objFrameNumber = parseInt(nodesText(this.prop(f, o, 0)));
  }
  setObjFilePath(f: any, o: any) {
    this._objFilePath = str(G.appPath) + nodesText(this.prop(f, o, 0));
  }
  setObjXPos(f: any, o: any) {
    this._objXPos = parseInt(nodesText(this.prop(f, o, 1)));
  }
  setObjYPos(f: any, o: any) {
    this._objYPos = parseInt(nodesText(this.prop(f, o, 2)));
  }
  setObjWidth(f: any, o: any) {
    this._objWidth = parseInt(nodesText(this.prop(f, o, 3)));
  }
  setObjHeight(f: any, o: any) {
    this._objHeight = parseInt(nodesText(this.prop(f, o, 4)));
  }
  setObjRotation(f: any, o: any) {
    this._objRotation = parseInt(nodesText(this.prop(f, o, 5)));
  }
  setObjXScale(f: any, o: any) {
    this._objXScale = parseInt(nodesText(this.prop(f, o, 6)));
  }
  setObjYScale(f: any, o: any) {
    this._objYScale = parseInt(nodesText(this.prop(f, o, 7)));
  }
  // text/font keep the raw childNodes array, exactly like the original (it is coerced later)
  setObjText(f: any, o: any) {
    this._objText = this.prop(f, o, 8);
  }
  setObjFont(f: any, o: any) {
    this._objFont = this.prop(f, o, 9);
  }
  setObjColor(f: any, o: any) {
    this._objColor = "0x" + nodesText(this.prop(f, o, 10));
  }
  setObjBold(f: any, o: any) {
    this._objBold = this.convertToBoolean(nodesText(this.prop(f, o, 11)));
  }
  setObjItalic(f: any, o: any) {
    this._objItalic = this.convertToBoolean(nodesText(this.prop(f, o, 12)));
  }
  setObjUnderline(f: any, o: any) {
    this._objUnderline = this.convertToBoolean(nodesText(this.prop(f, o, 13)));
  }
  setObjSize(f: any, o: any) {
    this._objSize = parseInt(nodesText(this.prop(f, o, 14)));
  }
  convertToBoolean(b: any) {
    let r: any;
    if (b == "false") r = false;
    else if (b == "true") r = true;
    return r;
  }
  get propLength() { return this._propLength; }
  get objLibName() { return this._objLibName; }
  get objSort() { return this._objSort; }
  get objType() { return this._objType; }
  get objFrameNumber() { return this._objFrameNumber; }
  get objFilePath() { return this._objFilePath; }
  get objXPos() { return this._objXPos; }
  get objYPos() { return this._objYPos; }
  get objWidth() { return this._objWidth; }
  get objHeight() { return this._objHeight; }
  get objRotation() { return this._objRotation; }
  get objXScale() { return this._objXScale; }
  get objYScale() { return this._objYScale; }
  get objText() { return this._objText; }
  get objFont() { return this._objFont; }
  get objColor() { return this._objColor; }
  get objBold() { return this._objBold; }
  get objItalic() { return this._objItalic; }
  get objUnderline() { return this._objUnderline; }
  get objSize() { return this._objSize; }

  // --- the original's hand-rolled MD5, used only to detect unsaved changes
  bitOR(a: number, b: number) {
    return (((a >>> 1) | (b >>> 1)) << 1) | ((a & 1) | (b & 1));
  }
  bitXOR(a: number, b: number) {
    return (((a >>> 1) ^ (b >>> 1)) << 1) | ((a & 1) ^ (b & 1));
  }
  bitAND(a: number, b: number) {
    return (((a >>> 1) & (b >>> 1)) << 1) | (a & 1 & (b & 1));
  }
  addme(x: number, y: number) {
    const l = (x & 0xffff) + (y & 0xffff);
    const m = (x >> 16) + (y >> 16) + (l >> 16);
    return (m << 16) | (l & 0xffff);
  }
  rhex(num: number) {
    let s = "";
    for (let j = 0; j <= 3; j++) {
      s += this.hex_chr.charAt((num >> (j * 8 + 4)) & 0x0f) + this.hex_chr.charAt((num >> (j * 8)) & 0x0f);
    }
    return s;
  }
  str2blks_MD5(s: string) {
    const nblk = ((s.length + 8) >> 6) + 1;
    const blks = new Array(nblk * 16).fill(0);
    let i = 0;
    for (; i < s.length; i++) blks[i >> 2] |= s.charCodeAt(i) << (((s.length * 8 + i) % 4) * 8);
    blks[i >> 2] |= 128 << (((s.length * 8 + i) % 4) * 8);
    const l = s.length * 8;
    blks[nblk * 16 - 2] = l & 0xff;
    blks[nblk * 16 - 2] |= ((l >>> 8) & 0xff) << 8;
    blks[nblk * 16 - 2] |= ((l >>> 16) & 0xff) << 16;
    blks[nblk * 16 - 2] |= ((l >>> 24) & 0xff) << 24;
    return blks;
  }
  rol(num: number, cnt: number) {
    return (num << cnt) | (num >>> (32 - cnt));
  }
  cmn(q: number, a: number, b: number, x: number, s: number, t: number) {
    return this.addme(this.rol(this.addme(this.addme(a, q), this.addme(x, t)), s), b);
  }
  ff(a: number, b: number, c: number, d: number, x: number, s: number, t: number) {
    return this.cmn(this.bitOR(this.bitAND(b, c), this.bitAND(~b, d)), a, b, x, s, t);
  }
  gg(a: number, b: number, c: number, d: number, x: number, s: number, t: number) {
    return this.cmn(this.bitOR(this.bitAND(b, d), this.bitAND(c, ~d)), a, b, x, s, t);
  }
  hh(a: number, b: number, c: number, d: number, x: number, s: number, t: number) {
    return this.cmn(this.bitXOR(this.bitXOR(b, c), d), a, b, x, s, t);
  }
  ii(a: number, b: number, c: number, d: number, x: number, s: number, t: number) {
    return this.cmn(this.bitXOR(c, this.bitOR(b, ~d)), a, b, x, s, t);
  }
  calcMD5(s: string) {
    const x = this.str2blks_MD5(s);
    let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (let i = 0; i < x.length; i += 16) {
      const oa = a, ob = b, oc = c, od = d;
      a = this.ff(a, b, c, d, x[i + 0], 7, -680876936);
      d = this.ff(d, a, b, c, x[i + 1], 12, -389564586);
      c = this.ff(c, d, a, b, x[i + 2], 17, 606105819);
      b = this.ff(b, c, d, a, x[i + 3], 22, -1044525330);
      a = this.ff(a, b, c, d, x[i + 4], 7, -176418897);
      d = this.ff(d, a, b, c, x[i + 5], 12, 1200080426);
      c = this.ff(c, d, a, b, x[i + 6], 17, -1473231341);
      b = this.ff(b, c, d, a, x[i + 7], 22, -45705983);
      a = this.ff(a, b, c, d, x[i + 8], 7, 1770035416);
      d = this.ff(d, a, b, c, x[i + 9], 12, -1958414417);
      c = this.ff(c, d, a, b, x[i + 10], 17, -42063);
      b = this.ff(b, c, d, a, x[i + 11], 22, -1990404162);
      a = this.ff(a, b, c, d, x[i + 12], 7, 1804603682);
      d = this.ff(d, a, b, c, x[i + 13], 12, -40341101);
      c = this.ff(c, d, a, b, x[i + 14], 17, -1502002290);
      b = this.ff(b, c, d, a, x[i + 15], 22, 1236535329);
      a = this.gg(a, b, c, d, x[i + 1], 5, -165796510);
      d = this.gg(d, a, b, c, x[i + 6], 9, -1069501632);
      c = this.gg(c, d, a, b, x[i + 11], 14, 643717713);
      b = this.gg(b, c, d, a, x[i + 0], 20, -373897302);
      a = this.gg(a, b, c, d, x[i + 5], 5, -701558691);
      d = this.gg(d, a, b, c, x[i + 10], 9, 38016083);
      c = this.gg(c, d, a, b, x[i + 15], 14, -660478335);
      b = this.gg(b, c, d, a, x[i + 4], 20, -405537848);
      a = this.gg(a, b, c, d, x[i + 9], 5, 568446438);
      d = this.gg(d, a, b, c, x[i + 14], 9, -1019803690);
      c = this.gg(c, d, a, b, x[i + 3], 14, -187363961);
      b = this.gg(b, c, d, a, x[i + 8], 20, 1163531501);
      a = this.gg(a, b, c, d, x[i + 13], 5, -1444681467);
      d = this.gg(d, a, b, c, x[i + 2], 9, -51403784);
      c = this.gg(c, d, a, b, x[i + 7], 14, 1735328473);
      b = this.gg(b, c, d, a, x[i + 12], 20, -1926607734);
      a = this.hh(a, b, c, d, x[i + 5], 4, -378558);
      d = this.hh(d, a, b, c, x[i + 8], 11, -2022574463);
      c = this.hh(c, d, a, b, x[i + 11], 16, 1839030562);
      b = this.hh(b, c, d, a, x[i + 14], 23, -35309556);
      a = this.hh(a, b, c, d, x[i + 1], 4, -1530992060);
      d = this.hh(d, a, b, c, x[i + 4], 11, 1272893353);
      c = this.hh(c, d, a, b, x[i + 7], 16, -155497632);
      b = this.hh(b, c, d, a, x[i + 10], 23, -1094730640);
      a = this.hh(a, b, c, d, x[i + 13], 4, 681279174);
      d = this.hh(d, a, b, c, x[i + 0], 11, -358537222);
      c = this.hh(c, d, a, b, x[i + 3], 16, -722521979);
      b = this.hh(b, c, d, a, x[i + 6], 23, 76029189);
      a = this.hh(a, b, c, d, x[i + 9], 4, -640364487);
      d = this.hh(d, a, b, c, x[i + 12], 11, -421815835);
      c = this.hh(c, d, a, b, x[i + 15], 16, 530742520);
      b = this.hh(b, c, d, a, x[i + 2], 23, -995338651);
      a = this.ii(a, b, c, d, x[i + 0], 6, -198630844);
      d = this.ii(d, a, b, c, x[i + 7], 10, 1126891415);
      c = this.ii(c, d, a, b, x[i + 14], 15, -1416354905);
      b = this.ii(b, c, d, a, x[i + 5], 21, -57434055);
      a = this.ii(a, b, c, d, x[i + 12], 6, 1700485571);
      d = this.ii(d, a, b, c, x[i + 3], 10, -1894986606);
      c = this.ii(c, d, a, b, x[i + 10], 15, -1051523);
      b = this.ii(b, c, d, a, x[i + 1], 21, -2054922799);
      a = this.ii(a, b, c, d, x[i + 8], 6, 1873313359);
      d = this.ii(d, a, b, c, x[i + 15], 10, -30611744);
      c = this.ii(c, d, a, b, x[i + 6], 15, -1560198380);
      b = this.ii(b, c, d, a, x[i + 13], 21, 1309151649);
      a = this.ii(a, b, c, d, x[i + 4], 6, -145523070);
      d = this.ii(d, a, b, c, x[i + 11], 10, -1120210379);
      c = this.ii(c, d, a, b, x[i + 2], 15, 718787259);
      b = this.ii(b, c, d, a, x[i + 9], 21, -343485551);
      a = this.addme(a, oa);
      b = this.addme(b, ob);
      c = this.addme(c, oc);
      d = this.addme(d, od);
    }
    return this.rhex(a) + this.rhex(b) + this.rhex(c) + this.rhex(d);
  }
}

// ============================================================================ clsObj2

const BUBBLES = ["bubble_oval", "bubble_rec", "bubble_other"];

/** Lower-level collection of the objects on stage; all real state is static. */
export class clsObj2 {
  static hasData: any;
  static allFrames: any[] = [];
  static mcObj: any[] = [];
  static currObj: any = undefined;
  static currFrame = 0;
  static tempXMLArray: any[] = [];
  static exportXMLArray: any[] = [];
  iDepthManager: any[] = [];

  constructor(mc?: any) {
    if (mc != undefined) {
      clsObj2.mcObj.push(mc);
      clsObj2.mcObj.sort(clsObj2.orderDepth);
      this.iDepthManager = clsObj2.mcObj;
      mc.idx = clsObj2.mcObj.length;
    }
  }

  static orderDepth(a: any, b: any) {
    const x = Number(a?.od);
    const y = Number(b?.od);
    if (x < y) return -1;
    if (x > y) return 1;
    return 0;
  }

  static ClearAll() {
    clsObj2.allFrames = [];
    clsObj2.mcObj = [];
    clsObj2.currObj = undefined;
    clsObj2.currFrame = 0;
    clsObj2.hasData = 0;
    clsObj2.tempXMLArray = [];
    clsObj2.exportXMLArray = [];
  }

  select(boo: any, xObj?: any) {
    const R = root();
    if (boo == 1) {
      if (clsObj2.currObj) delete clsObj2.currObj.onEnterFrame;
      clsObj2.currObj = xObj;
      if (clsObj2.currObj) {
        clsObj2.currObj.onEnterFrame = function (this: any) {
          const box = R.mc_stage.createEmptyMovieClip("boundBox", 99999);
          box.lineStyle(1, 255, 100);
          const x1 = this.getBounds(R.mc_stage).xMin;
          const y1 = this.getBounds(R.mc_stage).yMin;
          const x2 = x1 + this._width;
          const y2 = y1;
          const x3 = x2;
          const y3 = y2 + this._height;
          const x4 = x3 - this._width;
          const y4 = y3;
          box.moveTo(x1, y1);
          box.lineTo(x2, y2);
          box.lineTo(x3, y3);
          box.lineTo(x4, y4);
          box.lineTo(x1, y1);
        };
      }
    } else {
      if (clsObj2.currObj) delete clsObj2.currObj.onEnterFrame;
      R.mc_stage.boundBox?.clear();
      clsObj2.currObj = undefined;
    }
  }

  deleteObj(xObj: any) {
    const R = root();
    if (xObj) delete xObj.onEnterFrame;
    for (const k in clsObj2.mcObj) {
      if (clsObj2.mcObj[k] == xObj) {
        xObj?.removeMovieClip?.();
        clsObj2.mcObj.splice(Number(k), 1);
        if (clsObj2.mcObj.length == 0) {
          this._currFrameData = [];
          clsObj2.mcObj = [];
        }
        break;
      }
    }
    clsObj2.currObj = undefined;
    R.mc_stage.boundBox?.clear();
    this.saveFrame();
  }

  clearAll() {
    clsObj2.mcObj = [];
  }
  getAllObj() {
    return clsObj2.mcObj;
  }
  populateCollection(arrObj: any[]) {
    clsObj2.mcObj = arrObj;
    this.iDepthManager = arrObj;
    this._depthManager = arrObj;
    this.saveFrame();
  }

  saveFrame() {
    const R = root();
    if (G.deleting == 1) return undefined;
    const mcObj = clsObj2.mcObj;
    const currFrame = clsObj2.currFrame;
    // these are declared once per call in the original, so values leak between loop iterations
    let type: any;
    let lastSlash: any;
    let propName: any;
    let propVal: any;
    if (mcObj.length > 0) {
      clsObj2.tempXMLArray = [];
      const records: any[] = [];
      for (let i = 0; i < mcObj.length; i++) {
        const o = mcObj[i];
        if (o != undefined && o.libName != undefined) {
          if (o.libName == "minor1" || o.libName == "minor2") {
            records.push({ filePath: o.filePath, fileName: o.fileName, libName: o.libName, __x: o._x, __y: o._y, __xScale: o._xscale, __yScale: o._yscale, __rotation: o._rotation, __depth: o.getDepth() });
          } else {
            const tf = o["bubbleText" + o._currentframe + "_txt"];
            records.push({ filePath: o.filePath, libName: o.libName, __x: o._x, __y: o._y, __xScale: o._xscale, __yScale: o._yscale, __rotation: o._rotation, __depth: o.getDepth(), __frameNum: o._currentframe, txt: tf?.text, bld: o.format?.bold, itl: o.format?.italic, uln: o.format?.underline, fnt: o.format?.font, siz: o.format?.size, clr: o.format?.color });
          }
          switch (o.libName) {
            case "bgScene": type = "background"; break;
            case "main0": case "main1": case "main2":
            case "support1": case "support2": case "support3": case "support4":
            case "minor0": case "minor99":
              type = "character"; break;
            case "minor1": type = "picture"; break;
            case "minor2": type = "background"; break;
            case "bubble_oval": case "bubble_rec": case "bubble_other": type = "bubble"; break;
            case "input_voice": case "input_voice2": type = "sound"; break;
          }
          if (type == "sound") o.fileName = o.filePath;
          o.currFrame = currFrame;
          if (o.fileName == undefined) {
            propName = "framenumber";
            propVal = o._currentframe;
          } else {
            propName = "filePath";
            for (const k in o) {
              if (k == "filePath") {
                const p = o[k];
                const len = p == undefined ? undefined : String(p).length;
                for (let j = 0; j <= (len as any) - 1; j++) if (String(p).charAt(j) == "\\") lastSlash = j;
                const tail = p == undefined ? undefined : String(p).substr(lastSlash + 1, len);
                const at = tail == undefined ? undefined : tail.indexOf("media/", 0);
                if (at == 0) {
                  propVal = tail;
                } else {
                  switch (type) {
                    case "background": propVal = "media/background/" + str(tail); break;
                    case "picture": propVal = "media/foreground/" + str(tail); break;
                    default: propVal = "media/" + str(tail);
                  }
                }
              }
            }
          }
          const head =
            "\t\t<object type='" + str(type) + "' name='" + str(o.libName) + "' sort='lib'>\r\n" +
            "\t\t\t<property type='" + str(propName) + "'>" + str(propVal) + "</property>\r\n" +
            "\t\t\t<property type='xpos'>" + str(o._x) + "</property>\r\n" +
            "\t\t\t<property type='ypos'>" + str(o._y) + "</property>\r\n" +
            "\t\t\t<property type='width'>" + str(o._width) + "</property>\r\n" +
            "\t\t\t<property type='height'>" + str(o._height) + "</property>\r\n" +
            "\t\t\t<property type='rotation'>" + str(o._rotation) + "</property>\r\n" +
            "\t\t\t<property type='xscale'>" + str(o._xscale) + "</property>\r\n" +
            "\t\t\t<property type='yscale'>" + str(o._yscale) + "</property>\r\n";
          if (BUBBLES.includes(o.libName)) {
            const color = hex(o.format?.color) == "ff" ? "0000ff" : hex(o.format?.color);
            clsObj2.tempXMLArray.push([[currFrame], head +
              "\t\t\t<property type='text'><![CDATA[" + str(o["bubbleText" + propVal + "_txt"]?.text) + "]]></property>\r\n" +
              "\t\t\t<property type='font'>" + str(o.format?.font) + "</property>\r\n" +
              "\t\t\t<property type='color'>" + str(color) + "</property>\r\n" +
              "\t\t\t<property type='bold'>" + str(o.format?.bold) + "</property>\r\n" +
              "\t\t\t<property type='italic'>" + str(o.format?.italic) + "</property>\r\n" +
              "\t\t\t<property type='underline'>" + str(o.format?.underline) + "</property>\r\n" +
              "\t\t\t<property type='size'>" + str(o.format?.size) + "</property>\r\n" +
              "\t\t</object>\r\n"]);
          } else if (!(type == "sound" && propName != "filePath")) {
            clsObj2.tempXMLArray.push([[currFrame], head + "\t\t</object>\r\n"]);
          }
          G.xmlString = "";
          for (let j = 0; j <= clsObj2.tempXMLArray.length - 1; j++) {
            const f = parseInt(String(clsObj2.tempXMLArray[j][0]));
            if (Number(currFrame) == Number(f)) G.xmlString += clsObj2.tempXMLArray[j][1];
          }
          G.exportXMLArray[currFrame] = "\t<frame>\r\n" + G.xmlString + "\t</frame>\r\n";
        } else {
          records.push({ filePath: o?.filePath, __x: o?._x, __y: o?._y, __w: o?._width, __h: o?._height, __xScale: o?._xscale, __yScale: o?._yscale, __rotation: o?._rotation, __depth: o?.getDepth?.(), __frameNum: o?._currentframe, txt: o?.bubbleText_txt?.text, bld: o?.format?.bold, itl: o?.format?.italic, uln: o?.format?.underline, fnt: o?.format?.font, siz: o?.format?.size, clr: o?.format?.color, bn: o?.boldNumber, bArr: o?.boldArray, i_n: o?.italicNumber, iArr: o?.italicArray, un: o?.uLineNumber, uArr: o?.uLineArray, cn: o?.cNumber, cArr: o?.cArray });
        }
      }
      clsObj2.allFrames[currFrame] = records;
    } else if (R.panel_export) {
      R.panel_export.xmlString = "<?xml version='1.0' ?><frames>" + String(G.exportXMLArray) + "</frames>,";
    }
  }

  getImageURL(p: string) {
    let last: any;
    for (let i = 0; i <= p.length - 1; i++) if (p.charAt(i) == "\\") last = i;
    return p.substr(last + 1, p.length);
  }

  addFrame() {
    this.saveFrame();
    this.clearAll();
    if (clsObj2.currFrame < clsObj2.allFrames.length - 1) clsObj2.allFrames.splice(clsObj2.currFrame + 1, 0, undefined);
    clsObj2.currFrame++;
  }
  allFramesLen() {
    return clsObj2.allFrames.length;
  }
  allObjectsInFrame() {
    return clsObj2.mcObj;
  }
  deleteFrame() {
    clsObj2.allFrames.splice(clsObj2.currFrame, 1);
    G.exportXMLArray.splice(clsObj2.currFrame, 1);
    if (clsObj2.currFrame < clsObj2.allFrames.length) clsObj2.currFrame--;
    this.clearAll();
  }
  goPrevFrame() {
    if (G.deleting == 0) this.saveFrame();
    if (clsObj2.currFrame > 0) {
      clsObj2.currObj = undefined;
      clsObj2.currFrame--;
      return true;
    }
    return undefined;
  }
  goNextFrame() {
    if (G.deleting == 0) this.saveFrame();
    if (clsObj2.currFrame < clsObj2.allFrames.length - 1) {
      clsObj2.currObj = undefined;
      clsObj2.currFrame++;
      return true;
    }
    return undefined;
  }
  checkData() {
    clsObj2.hasData = clsObj2.mcObj.length;
    return clsObj2.hasData;
  }
  get _currObj() {
    return clsObj2.currObj;
  }
  set _currObj(v: any) {
    clsObj2.currObj = v;
  }
  get __x() { return clsObj2.currObj?._x; }
  get __y() { return clsObj2.currObj?._y; }
  get __width() { return clsObj2.currObj?._width; }
  get __height() { return clsObj2.currObj?._height; }
  get __XScale() { return clsObj2.currObj?._xscale; }
  get __YScale() { return clsObj2.currObj?._yscale; }
  get __rotation() { return clsObj2.currObj?._rotation; }
  get __depth() { return clsObj2.currObj?.getDepth?.(); }
  get _currFrameNum() {
    return clsObj2.currFrame;
  }
  set _currFrameNum(v: any) {
    if (v <= clsObj2.allFrames.length - 1) clsObj2.currFrame = v;
    else clsObj2.currFrame = 0;
  }
  set _currFrameData(v: any) {
    clsObj2.allFrames[clsObj2.currFrame] = v;
  }
  get _currFrameData() {
    return clsObj2.allFrames[clsObj2.currFrame];
  }
  getSpecificFrameData(n: any) {
    return clsObj2.allFrames[n];
  }
  get _totalFrameNum() {
    return clsObj2.allFrames.length;
  }
  get _allFrames() {
    return clsObj2.allFrames;
  }
  get _depthManager() {
    return this.iDepthManager;
  }
  set _depthManager(v: any) {
    this.iDepthManager = v;
  }
  showDetail(_xObj: any) {}
}

// ============================================================================ clsText

/**
 * Text bubble formatting. Instances are never real text fields: methods are handed out as
 * event handlers, so most state is static or lives on _root/_global.
 */
export class clsText {
  static _bArr: any; static _bld: any; static _bn: any; static _cArr: any; static _clr: any;
  static _cn: any; static _fnt: any; static _hH: any; static _iArr: any; static _in: any;
  static _itl: any; static _scope: any; static _siz: any; static _txt: any; static _uArr: any;
  static _uln: any; static _un: any; static _wW: any; static containerMC: any; static depth: any;
  static fn: any; static isFirstTime: any; static sz: any;
  static fontSizeNumber = 0;
  static textSizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];

  getTextInfo(containerMC: any, depth: any, isFirstTime: any, xX?: any, yY?: any, wW?: any, hH?: any, xXScale?: any, yYScale?: any, txt?: any, bld?: any, itl?: any, uln?: any, fnt?: any, siz?: any, clr?: any, bn?: any, bArr?: any, i_n?: any, iArr?: any, un?: any, uArr?: any, cn?: any, cArr?: any, fNumber?: any) {
    const R = root();
    const C = clsText;
    C.containerMC = containerMC;
    C.fn = fNumber == undefined ? containerMC?._currentframe : fNumber;
    C.depth = depth;
    C.isFirstTime = isFirstTime;
    C._txt = txt;
    C._wW = wW;
    C._hH = hH;
    C._bld = bld;
    C._itl = itl;
    C._uln = uln;
    C._fnt = fnt;
    C._siz = siz;
    C._clr = clr;
    C._bn = bn;
    C._bArr = bArr;
    C._in = i_n;
    C._iArr = iArr;
    C._un = un;
    C._uArr = uArr;
    C._cn = cn;
    C._cArr = cArr;
    this.createText(C.containerMC, C.depth, C.isFirstTime, xX, yY, wW, hH, xXScale, yYScale, bn, bArr, i_n, iArr, un, uArr, cn, cArr);
    R.btnBold.onRelease = this.applyBold;
    R.btnItalic.onRelease = this.applyItalic;
    R.btnUnderline.onRelease = this.applyUnderline;
    if (R.fSize_mc) R.fSize_mc.onRelease = this.fSizeDropDown;
    if (R.fStyle_mc) R.fStyle_mc.onRelease = this.fStyleDropDown;
    R.btnSizeUp.onRelease = this.applySizeUp;
    R.btnSizeDwn.onRelease = this.applySizeDown;
  }

  fSizeDropDown() {
    root().fSizeDD_mc.play();
  }
  fStyleDropDown() {
    root().fStyleDD_mc.play();
  }

  createText(containerMC: any, _depth: any, isFirstTime: any, ..._rest: any[]) {
    const C = clsText;
    if (isFirstTime == true) C._txt = "Write Here";
    const tf = containerMC?.["bubbleText" + C.fn + "_txt"];
    if (tf) {
      tf.htmlText = C._txt;
      tf.background = false;
      tf.backgroundColor = 16763904;
      tf.border = false;
      tf.borderColor = 16711680;
      tf.type = "input";
      tf.multiline = true;
      tf.wordWrap = true;
      tf.onChanged = this.onChange;
      tf.onSetFocus = this.onsetFocus;
      tf.onKillFocus = this.onkillFocus;
    }
    this.createTextFormat(containerMC, C.sz);
  }

  createTextFormat(scope: any, _sz: any) {
    const C = clsText;
    C._scope = scope;
    if (!scope) return;
    scope.boldNumber = 0;
    scope.bBold = "";
    scope.boldArray = [];
    scope.italicNumber = 0;
    scope.iItalic = "";
    scope.italicArray = [];
    scope.uLineNumber = 0;
    scope.uLine = "";
    scope.uLineArray = [];
    scope.cNumber = 0;
    scope.clr = C._clr;
    scope.cArray = [];
    scope.sizeNumber = 0;
    scope.format = new TextFormat();
    scope.format.align = "center";
    scope.format.kerning = true;
    scope.format.leftMargin = 10;
    scope.format.rightMargin = 10;
    G.focusObj = scope["bubbleText" + C.fn + "_txt"];
    G.thisFormat = scope.format;
    if (C.isFirstTime == true) {
      C._bld = false;
      C._itl = false;
      C._uln = false;
      C._siz = 14;
      C._fnt = "Arial Unicode MS";
      scope.format.bold = C._bld;
      scope.format.italic = C._itl;
      scope.format.underline = C._uln;
      scope.format.font = C._fnt;
      scope.format.size = C._siz;
      scope.format.color = 0;
      scope.format.color = C._clr;
      scope.clr = C._clr;
      clsText.applyTextFormat();
    } else {
      scope.clr = C._clr;
      scope.format.bold = C._bld;
      scope.format.italic = C._itl;
      // the original passes the raw XML node list here; TextFormat coerces it to a string
      scope.format.font = C._fnt == undefined ? C._fnt : String(C._fnt);
      scope.format.underline = C._uln;
      scope.format.color = C._clr;
      scope.format.size = C._siz;
      scope.format.align = "center";
      scope.format.kerning = true;
      scope.format.leftMargin = 10;
      scope.format.rightMargin = 10;
      G.focusObj = scope["bubbleText" + C.fn + "_txt"];
      G.thisFormat = scope.format;
      G.focusObj?.setTextFormat(G.thisFormat);
    }
  }

  applyFont(fVal: any) {
    if (G.thisFormat) G.thisFormat.font = fVal;
    root().fStyleDD_mc.gotoAndStop(1);
    clsText.applyTextFormat();
  }

  applyBold() {
    const R = root();
    if (G.focusObj != undefined) {
      R.bVal = G.thisFormat?.bold ? false : true;
      if (G.thisFormat) G.thisFormat.bold = R.bVal;
      clsText.applyTextFormat();
    }
  }

  applyItalic() {
    const R = root();
    if (G.focusObj != undefined) {
      R.iVal = G.thisFormat?.italic ? false : true;
      if (G.thisFormat) G.thisFormat.italic = R.iVal;
      clsText.applyTextFormat();
    }
  }

  applyUnderline() {
    const R = root();
    if (G.focusObj != undefined) {
      R.uVal = G.thisFormat?.underline ? false : true;
      if (G.thisFormat) G.thisFormat.underline = R.uVal;
      clsText.applyTextFormat();
    }
  }

  applyColor(clr: any) {
    const R = root();
    if (G.focusObj != undefined) {
      if (G.thisFormat?.color) R.cVal = clr;
      if (G.thisFormat) G.thisFormat.color = clr;
      clsText.applyTextFormat();
    }
  }

  applySizeUp() {
    if (G.focusObj != undefined) {
      const sizes = clsText.textSizes;
      for (let i = 0; i < sizes.length - 1; i++) {
        if (sizes[i] == G.thisFormat?.size) {
          clsText.fontSizeNumber = i + 1;
          G.thisFormat.size = sizes[i + 1];
          break;
        }
      }
      clsText.applyTextFormat();
    }
  }

  applySizeDown() {
    if (G.focusObj != undefined) {
      const sizes = clsText.textSizes;
      for (let i = sizes.length - 1; i >= 1; i--) {
        if (sizes[i] == G.thisFormat?.size) {
          clsText.fontSizeNumber = i - 1;
          G.thisFormat.size = sizes[i - 1];
          break;
        }
      }
      clsText.applyTextFormat();
    }
  }

  static setSelect() {
    Selection.setFocus(G.focusObj);
    Selection.setSelection(G.startIndex, G.endIndex);
  }

  sttDrag(this: any) {
    this.startDrag(false);
  }
  stpDrag(this: any) {
    this.stopDrag();
  }

  /** onChanged handler; `this` is the text field. */
  onChange(this: any) {
    G.focusObj = this;
    clsText.applyTextFormat();
  }

  /** onSetFocus handler; `this` is the text field. */
  onsetFocus(this: any, _oldFocus: any) {
    const R = root();
    // `objColl = new clsObj2(undefined)` replaces _root.objColl, emptying its depth manager
    R.objColl = new clsObj2(undefined);
    R.objColl.select(0, this._parent);
    G.focusObj = this;
    G.thisFormat = this._parent?.format;
    R.objColl.saveFrame();
    // unqualified `onEnterFrame` resolves to _root, so this replaces _root.onEnterFrame
    R.onEnterFrame = function (this: any) {
      Selection.setFocus(this);
      G.startIndex = Selection.getBeginIndex();
      G.endIndex = Selection.getEndIndex();
    };
  }

  onkillFocus(_newFocus: any) {
    delete root().onEnterFrame;
  }

  updateTextChanges() {
    root().objColl?.saveFrame();
  }

  static applyTextFormat() {
    G.focusObj?.setTextFormat?.(G.thisFormat);
    root().objColl?.saveFrame();
  }

  convertToString(t: any) {
    return new String(t).toString().substr(27);
  }
}
