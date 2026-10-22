// Port of data/player.swf's ActionScript: the viewer that ships inside every saved story.
// It walks data/export.xml one object property per frame (the movie runs at 99 fps).

import { MovieClipLoader, Sound, XML, int, nodesText } from "../runtime/as2";
import type { ScriptRegistry } from "../runtime/player";
import { TextFormat } from "../runtime/textformat";

type FrameFn = (mc: any) => void;
const stop: FrameFn = (mc) => mc.stop();

const G: any = {};

function convertToBoolean(b: any) {
  let r: any;
  if (b == "false") r = false;
  else if (b == "true") r = true;
  return r;
}

function rootFrame1(R: any) {
  R.chkme = function (this: any, bool: any) {
    if (bool) {
      G.cChildNodes = this.firstChild?.childNodes ?? [];
      G.xmlComplete = true;
      G.frameNumber = 0;
      G.depth = 1;
      if (R._debugTXT) R._debugTXT.text = "NO ERROR: The file has been loaded";
      R.startXML();
    } else if (R._debugTXT) {
      R._debugTXT.text = "ERROR: The file could not be loaded";
    }
  };
  R.startXML = function () {
    if (G.xmlComplete == true) {
      R.getFirstChildNodes();
      R.processFrame(G.frameNumber);
    }
  };
  R.getFirstChildNodes = function () {
    R.totalNodesLength = G.cChildNodes.length;
    return R.totalNodesLength;
  };
  R.processFrame = function (mainNode: any) {
    R.b = 0;
    R._mainNode = mainNode;
    const total = R.getFirstChildNodes();
    R.frameIndex_txt.text = mainNode + 1 + " / " + total;
    R.totalFrameObject = G.cChildNodes[mainNode]?.childNodes?.length;
    R.gotoAndStop("one");
    R.play();
  };
  R.convertToBoolean = convertToBoolean;
  R.applyFormat = function () {
    R.library?.["bubbleText" + R.fn + "_txt"]?.setTextFormat(R.txtFormat);
  };
  R.goNextStep = function () {
    R.gotoAndStop("one");
    R.play();
  };
  R.processMainNodes = function (b: any, mainNode: any) {
    R.i = 0;
    R.tType = undefined;
    const node = G.cChildNodes[mainNode].childNodes[b];
    R.tType = node.attributes.type;
    R.fnLength = node.childNodes.length;
    R.nmm = node.attributes.name;
    G.depth = G.depth + 1;
    R.library = R.stageLoader_mc.obj_mc.duplicateMovieClip("library" + G.depth, G.depth);
    if (R.tType == "bubble") {
      R.library = R.library?.attachMovie(R.nmm, "library", G.depth);
      if (R.library) {
        if (R.library.drag_btn) R.library.drag_btn._visible = false;
        if (R.library.btnPrev) R.library.btnPrev._visible = false;
        if (R.library.btnNext) R.library.btnNext._visible = false;
        R.library.txtFormat = new TextFormat();
        R.txtFormat = R.library.txtFormat;
      }
    } else if (R.tType == "background") {
      if (R.nmm == "minor2") {
        R.bg2_mc._visible = false;
        R.bg1_mc.gotoAndStop(1);
        R.library = R.bg1_mc.img1_mc;
      } else if (R.nmm == "bgScene") {
        R.library = R.bg1_mc.img1_mc?.attachMovie("bgScene", "library", 1);
        if (R.library) {
          R.library._x = -377.33;
          R.library._y = -265.7;
        }
        R.library = R.bg1_mc.img1_mc;
      }
    } else if (R.tType != "picture") {
      R.library = R.library?.attachMovie(R.nmm, "library", G.depth);
    }
    R.gotoAndStop(5);
  };
  R.onLoadInit = function (_mc: any) {
    R.gotoAndStop(7);
  };
  R.processChildNodes1a = function (b: any, mainNode: any, i: any, tType: any) {
    const prop = G.cChildNodes[mainNode].childNodes[b].childNodes[i];
    const raw = prop?.childNodes;
    const lib = R.library;
    R.typ = prop?.attributes?.type;
    if (R.typ == "filePath") {
      R.fn = raw;
      if (tType != "sound") {
        R.mcLoader.loadClip("data/" + nodesText(R.fn), lib);
        return;
      }
      if (lib) {
        lib.sndName = "data/" + nodesText(R.fn);
        lib.onRollOver = function (this: any) {
          if (this.isPlaying != true) this.gotoAndStop(2);
        };
        lib.onRollOut = function (this: any) {
          if (this.isPlaying != true) this.gotoAndStop(1);
        };
        lib.onPress = function (this: any) {
          this.gotoAndStop(2);
        };
        lib.onRelease = lib.onReleaseOutside = function (this: any) {
          if (this.isPlaying != true) {
            this.mySound = new Sound(R.soundObj_mc);
            this.mySound.iconMC = this;
            this.mySound.onSoundComplete = function (this: any) {
              this.iconMC.gotoAndStop(1);
              this.iconMC.isPlaying = false;
            };
            this.mySound.loadSound(this.sndName, true);
            this.mySound.start(0, 1);
            this.isPlaying = true;
            this.gotoAndStop(2);
          } else {
            this.mySound.stop();
            this.isPlaying = false;
            this.gotoAndStop(1);
          }
        };
      }
    } else if (R.typ == "framenumber") {
      R.fn = parseInt(nodesText(raw));
      if (tType == "background" && R.nmm == "bgScene") lib?.library?.gotoAndStop(R.fn);
      else lib?.gotoAndStop(R.fn);
    }
    if (R.typ == "xpos") {
      R.xp = parseInt(nodesText(raw));
      if (lib) lib._x = tType != "background" && tType != "picture" ? R.xp + 33 : R.xp;
    }
    if (R.typ == "ypos") {
      R.yp = parseInt(nodesText(raw));
      if (lib) lib._y = R.yp;
    }
    if (R.typ == "width") {
      R.wd = parseInt(nodesText(raw));
      if (!(tType == "background" && R.nmm == "minor2") && !(tType == "background" && R.nmm == "bgScene")) {
        if (tType == "picture") R.picWD = R.wd;
        else if (lib) lib._width = R.wd;
      }
    }
    if (R.typ == "height") {
      R.ht = parseInt(nodesText(raw));
      if (!(tType == "background" && R.nmm == "minor2")) {
        if (tType == "background" && R.nmm == "bgScene") {
          R.bgHeight2 = R.ht;
          R.chk = "empty";
        } else if (tType == "picture") {
          R.picHT = R.ht;
        } else if (lib) {
          lib._height = R.ht;
        }
      }
      if (tType == "text" && lib) lib._y -= 20;
    }
    if (R.typ == "xscale") {
      R.xs = parseInt(nodesText(raw));
      if (tType == "picture") {
        if (lib) lib._xscale = R.xs;
        R.picXS = R.xs;
      } else if (tType != "background" && tType != "text" && tType != "picture") {
        if (lib) lib._xscale = R.xs;
      }
      if (tType == "background" && (R.nmm == "minor2" || R.nmm == "bgScene") && lib) lib._xscale = R.xs;
    }
    if (R.typ == "yscale") {
      const ys = parseInt(nodesText(raw));
      if (tType == "picture") {
        if (lib) lib._yscale = ys;
        R.picYS = ys;
      } else if (tType != "background" && tType != "text") {
        if (lib) lib._yscale = ys;
      }
      if (tType == "background" && (R.nmm == "minor2" || R.nmm == "bgScene") && lib) lib._yscale = ys;
    }
    if (R.typ == "rotation") {
      if (lib) lib._rotation = parseInt(nodesText(raw));
    }
    if (R.typ == "text") {
      const tf = lib?.["bubbleText" + R.fn + "_txt"];
      if (tf) {
        tf.type = "dynamic";
        tf.htmlText = raw;
        tf.html = true;
        tf.htmlText = raw;
      }
    }
    if (R.typ == "color") {
      if (R.txtFormat) R.txtFormat.color = "0x" + nodesText(raw);
      R.applyFormat();
    }
    if (R.typ == "bold") {
      if (R.txtFormat) R.txtFormat.bold = convertToBoolean(nodesText(raw));
      R.applyFormat();
    }
    if (R.typ == "italic") {
      if (R.txtFormat) R.txtFormat.italic = convertToBoolean(nodesText(raw));
      R.applyFormat();
    }
    if (R.typ == "underline") {
      if (R.txtFormat) R.txtFormat.underline = convertToBoolean(nodesText(raw));
      R.applyFormat();
    }
    if (R.typ == "size") {
      if (R.txtFormat) R.txtFormat.size = parseInt(nodesText(raw));
      R.applyFormat();
    }
    R.gotoAndStop(7);
  };
  R.setSubChNodesLen = function (mainNode: any) {
    R.totalSubChildNodesLength = G.cChildNodes[mainNode].childNodes.length;
  };
  R.onoff = function (clicked: any) {
    if (clicked == true) {
      R.enbl = false;
      R.alp = 50;
    } else if (clicked == false) {
      R.enbl = true;
      R.alp = 100;
    }
    for (const [holder, btn] of [["next_mc", "next_btn"], ["back_mc", "back_btn"], ["first_mc", "first_btn"]]) {
      const b = R[holder]?.[btn];
      if (b) {
        b.enabled = R.enbl;
        b._alpha = R.alp;
      }
    }
  };
  R.removeAllMovieClips = function () {
    R.onoff(true);
    for (const c of [...R.stageLoader_mc.$children]) {
      if (!c.$name) continue;
      R.bg1_mc.img1_mc?.unloadMovie();
      R.bg1_mc.gotoAndPlay(3);
      R.bg2_mc.unloadMovie();
      R.chk = "";
      c.removeMovieClip();
    }
  };

  R.stop();
  R.doc = new XML();
  R.doc.ignoreWhite = true;
  R.doc.onLoad = R.chkme;
  R.doc.load("data/export.xml");
  R.mcLoader = new MovieClipLoader();
  R.mcLoader.addListener(R);
  R.next_mc.next_btn.onRelease = function () {
    if (G.frameNumber < int(R.getFirstChildNodes() - 1)) {
      R.removeAllMovieClips();
      G.frameNumber = G.frameNumber + 1;
      R.processFrame(G.frameNumber);
    }
  };
  R.back_mc.back_btn.onRelease = function () {
    if (G.frameNumber > 0) {
      R.removeAllMovieClips();
      G.frameNumber = G.frameNumber - 1;
      R.processFrame(G.frameNumber);
    }
  };
  R.first_mc.first_btn.onRelease = function () {
    if (G.frameNumber != 0) {
      R.removeAllMovieClips();
      G.frameNumber = 0;
      R.processFrame(G.frameNumber);
    }
  };
  // there is no last_mc on stage (only the off-stage "_last_mc"), so "last frame" is never wired
  if (R.last_mc?.last_btn) {
    R.last_mc.last_btn.onRelease = function () {
      if (G.frameNumber != int(R.getFirstChildNodes() - 1)) {
        R.removeAllMovieClips();
        G.frameNumber = int(R.getFirstChildNodes() - 1);
        R.processFrame(G.frameNumber);
      }
    };
  }
}

/** bg1_mc's image holder: fits whatever it holds to 700 px wide / 402 px high every frame. */
function fitImageEachFrame(this: any) {
  const R = this.$player.root;
  if (R.bgWidth1 >= 1 && R.bgHeight1 >= 1) {
    this._xscale = Number((R.bgWidth1 / this._width) * 100);
    this._yscale = Number((R.bgHeight1 / this._height) * 100);
    R.bgWidth1 = undefined;
    R.bgHeight1 = undefined;
  } else {
    let perc: any;
    if (this._width > this._height && this._width != 700) perc = 700 / this._width;
    else if (this._height > this._width && this._height != 402) perc = 402 / this._height;
    // perc stays undefined for an empty holder; NaN assignments are ignored like in Flash
    this._width = Math.round(this._width * perc);
    this._height = Math.round(this._height * perc);
    this._xscale = Number((R.bgWidth1 / R.bgWidth1) * 100);
    this._yscale = Number((R.bgHeight1 / R.bgHeight1) * 100);
  }
}

const frames: Record<number, Record<number, FrameFn>> = {
  0: {
    1: rootFrame1,
    3: (R) => {
      R.stop();
      if (R.b < R.totalFrameObject) R.processMainNodes(R.b, R._mainNode);
    },
    5: (R) => {
      R.stop();
      R.processChildNodes1a(R.b, R._mainNode, R.i, R.tType, R.typ);
    },
    7: (R) => {
      R.scalePicture = function () {
        return undefined;
      };
      R.stop();
      if (R.i < R.fnLength - 1) {
        R.i++;
        R.gotoAndStop(5);
      } else {
        if (R.library) {
          if (R.tType == "sound" && R.library.sndName == undefined) R.library._alpha = 0;
          else R.library._alpha = 100;
        }
        if (R.tType == "picture") R.scalePicture();
        R.onoff(false);
        R.b++;
        R.gotoAndStop("one");
        R.play();
      }
    },
  },
  62: {
    1: (mc) => {
      mc.stop();
      mc.totalFrames = 8;
      if (mc.textData != undefined && mc.bubbleText_txt) mc.bubbleText_txt.text = mc.textData;
      mc.bubbleText_txt = mc.bubbleText_txt;
    },
    10: (mc) => (mc.bubbleText_txt = mc.bubbleText1_txt),
    14: (mc) => (mc.bubbleText_txt = mc.bubbleText2_txt),
  },
  105: {
    1: (mc) => {
      mc.stop();
      mc.totalFrames = 8;
      if (mc.textData != undefined && mc.bubbleText_txt) mc.bubbleText_txt.text = mc.textData;
      mc.bubbleText_txt = mc.bubbleText_txt;
    },
    16: (mc) => (mc.bubbleText_txt = mc.bubbleText2_txt),
  },
  149: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, stop])),
  157: { 1: stop },
  165: { 1: stop },
  177: {
    1: (mc) => {
      mc.stop();
      mc.totalFrames = 15;
    },
  },
  183: { 1: stop, 2: stop },
  188: { 1: stop, 2: stop },
  198: { 1: stop },
  208: { 1: stop },
  217: {
    1: (mc) => {
      mc.stop();
      mc.stop();
      if (mc._txt) mc._txt.text = mc._x;
    },
  },
  226: { 1: stop },
  243: { 1: stop },
  262: { 1: stop },
  269: {
    1: (mc) => {
      mc.doFormat = function () {
        if (mc.bubbleText_txt) mc.bubbleText_txt.antiAliasType = "advanced";
      };
      mc.applyTextFormat = function () {
        mc.bubbleText_txt?.setTextFormat(mc.myTFormat);
      };
      mc.myPlusSize = new TextFormat();
      if (mc.fontPlus_btn) {
        mc.fontPlus_btn.onRelease = function () {
          const f = new TextFormat();
          f.bold = true;
          mc.bubbleText_txt?.setTextFormat(f);
        };
      }
      if (mc.fontMinus_btn) {
        mc.fontMinus_btn.onRelease = function () {
          mc.bubbleText_txt?.setTextFormat(mc.myNegSize);
        };
      }
    },
  },
  275: {
    1: stop,
    2: stop,
    3: (mc) => {
      mc.stop();
      if (mc.img2_mc) {
        mc.img2_mc.onEnterFrame = function (this: any) {
          const R = this.$player.root;
          if (R.chk == "empty" && R.bgWidth2 != undefined && R.bgHeight2 != undefined) {
            this._xscale = Number((R.bgWidth2 / this._width) * 100);
            this._yscale = Number((R.bgHeight2 / this._height) * 100);
            R.bgWidth2 = null;
            R.bgHeight2 = null;
            R.chk = "";
            this.onEnterFrame = null;
          }
        };
      }
    },
    4: stop,
    5: stop,
  },
  276: { 1: stop, 4: (mc) => mc.gotoAndStop(1) },
  287: { 1: stop, 2: stop },
  290: { 1: stop, 2: stop },
  318: { 11: (mc) => mc.gotoAndPlay(6) },
  321: {
    1: stop,
    2: (mc) => {
      if (mc.saver_mc) {
        mc.saver_mc.onRollOver = function (this: any) {
          this.useHandCursor = false;
        };
      }
    },
    7: stop,
  },
};

const clipActions: Record<string, Record<string, (this: any) => void>> = {
  "275:3": {
    data(this: any) {
      const R = this.$player.root;
      this._xscale = Number((R.bgWidth1 / this._width) * 100);
      this._yscale = Number((R.bgHeight1 / this._height) * 100);
    },
    enterFrame(this: any) {
      const R = this.$player.root;
      if (R.chk == "dffdg") {
        if (R.bgWidth1 != undefined && R.bgHeight1 != undefined) {
          this._xscale = Number((R.bgWidth1 / this._width) * 100);
          this._yscale = Number((R.bgHeight1 / this._height) * 100);
          R.chk = "";
        }
      }
    },
  },
  "276:1": { enterFrame: fitImageEachFrame },
};

const buttonActions: Record<number, Record<string, (btn: any, scope: any) => void>> = {
  268: { release: (_b, scope) => scope.doFormat?.() },
  284: {
    press: (_b, scope) => {
      scope.$player.root.mySound?.start?.(0, 1);
      scope.nextFrame();
    },
    rollOver: (_b, scope) => scope.nextFrame(),
  },
  286: {
    press: (_b, scope) => {
      scope.$player.root.mySound?.start?.(0, 1);
      scope.nextFrame();
    },
    rollOut: (_b, scope) => scope.prevFrame(),
  },
};

export const playerScripts: ScriptRegistry = {
  frame: (id, f) => frames[id]?.[f],
  clip: (owner, depth) => clipActions[`${owner}:${depth}`],
  button: (id) => buttonActions[id],
};
