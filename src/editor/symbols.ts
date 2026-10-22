// Port of the editor's per-symbol ActionScript (scripts/DefineSprite_*, DefineButton2_*,
// and the clip actions on placed instances). Keys are the SWF character ids.

import { Color, LoadVars, Selection, Sound, clearAs2Interval, setAs2Interval } from "../runtime/as2";
import { currentPlayer, type ScriptRegistry } from "../runtime/player";
import { clsObj2, clsText } from "./classes";
import { G, env, root } from "./env";
import { mdm } from "./mdm";
import { frame1, frame2 } from "./root";

type FrameFn = (mc: any) => void;

const stop: FrameFn = (mc) => mc.stop();

/** Prompt sprites: fade in to frame 6, wait, play out to 11 and reset. */
function promptFrames(extra?: (mc: any, go: () => void) => void): Record<number, FrameFn> {
  return {
    1: stop,
    6: (mc) => {
      const go = () => mc.play();
      mc.go = go;
      mc.stop();
      if (mc.close_btn) mc.close_btn.onRelease = go;
      if (mc.cancel_btn) mc.cancel_btn.onRelease = go;
      if (mc.no_btn) mc.no_btn.onRelease = go;
      extra?.(mc, go);
    },
    11: (mc) => mc.gotoAndStop(1),
  };
}

const allStop = (n: number): Record<number, FrameFn> => {
  const r: Record<number, FrameFn> = {};
  for (let i = 1; i <= n; i++) r[i] = stop;
  return r;
};

/** Bubble sprites (bubble_rec / bubble_oval). */
const bubbleFrame1: FrameFn = (mc) => {
  mc.stop();
  mc.totalFrames = 8;
  if (mc.textData != undefined && mc.bubbleText_txt) mc.bubbleText_txt.text = mc.textData;
  mc.bubbleText_txt = mc.bubbleText_txt;
};

// ---------------------------------------------------------------------------- record panel (374)

const recordPanel: Record<number, FrameFn> = {
  1: stop,
  2: (mc) => {
    mc.stop();
    root().disabledRecording_mc.gotoAndStop(1);
    if (mc.soundSaved == true || mc.soundSaved == undefined) mc.recordMsg_txt.text = "";
    else mc.recordMsg_txt.text = "No Sound Saved!";
  },
  3: (mc) => {
    mc.stop();
    root().disabledRecording_mc.gotoAndStop(1);
    mc.play_btn.onRelease = function (this: any) {
      this.myTestSound = new Sound(mc.soundLoader_mc);
      this.myTestSound.loadSound(mc.owner?.filePath);
      this.myTestSound.start(0, 1);
    };
    mc.edit_btn.onRelease = function () {
      mc.gotoAndStop(4);
    };
  },
  4: (mc) => {
    // attach an existing mp3 instead of recording
    mc.convertSound = async function (sPath: any) {
      if (sPath != "false") {
        const name = "frame" + mc.owner?.currFrame + "_" + "sound" + mc.owner?.od;
        await mdm.FileSystem.copyFile(sPath, mc.recordPath + name + ".mp3");
        if (mc.owner) mc.owner.filePath = mc.recordPath + name + ".mp3";
        new clsObj2().saveFrame();
        mc.gotoAndStop(3);
      }
    };
    mc.stop();
    root().disabledRecording_mc.gotoAndPlay(2);
    mc.lib = null;
    mc.dllPath = mdm.Application.path;
    mc.recordPath = mdm.Application.path + "data\\media\\";
    mc.btnBrowse.onRelease = async function () {
      const bf = mdm.Dialogs.BrowseFile;
      bf.title = "Attach Sound";
      bf.creatorCode = "application/x-mif|application/binhex40";
      bf.filterList = "MP3 Files|*.mp3";
      bf.buttonText = "Save Sound";
      bf.allowMultiple = false;
      let ok = false;
      let path: any = "";
      while (!ok) {
        path = await bf.show();
        if (path == "false") return;
        if (await mdm.FileSystem.fileExists(path)) ok = true;
        else await mdm.Dialogs.promptAdv("File not found.\nPlease select the file again.", "error");
      }
      await mc.convertSound(path);
    };
    mc.btnClose.onRelease = function (this: any) {
      if (this._parent.soundSaved != true) this._parent.soundSaved = false;
      if (mc.owner?.filePath == undefined) mc.gotoAndStop(2);
      else mc.gotoAndStop(3);
    };
    mc.newSound_btn.onRelease = function () {
      mc.gotoAndStop(5);
    };
  },
  5: (mc) => {
    const R = root();
    mc.doTest = function () {
      mc.btnSave.enabled = false;
      mc.btnPlay2.enabled = false;
      mc.btnSave._alpha = 50;
      mc.btnPlay2._alpha = 50;
      if (mc.lib == null) {
        mc.lib = new mdm.DLL(mdm.Application.path + "rspmp3dll.dll");
      } else {
        mc.lib.close();
        mc.lib.clear();
      }
      R.mySound = R.recordPath + "frame" + mc.owner?.currFrame + "_" + "sound" + mc.owner?.od;
      mc.btnSave.mySound = R.mySound;
      mc.btnPlay2.mySound = R.mySound;
      const recording = mdm.Audio.isRecording();
      if (!recording) {
        mdm.Audio.startRecording(R.mySound + ".wav", 44100, 2);
        mc.btnRecordStop.bg?.gotoAndPlay("record");
      } else {
        mc.hourGlass_mc.gotoAndPlay("play");
        mdm.Audio.stopRecording();
        mc.btnRecordStop.bg?.gotoAndStop(1);
        mc.play();
      }
    };
    mc.lib = null;
    mc.recordPath = mdm.Application.path + "\\data\\media\\";
    // The original strips the doubled backslash by cutting at the first "\d". That only works when
    // the install path has no "\d..." component, so the port removes the doubled separator directly.
    mc.finalPath = mc.recordPath.replace(/\\\\data\\media\\$/, "\\data\\media\\");
    R.recordPath = mc.finalPath;
    mc.btnRecordStop.enabled = true;
    mc.btnRecordStop._alpha = 100;
    mc.btnSave.enabled = false;
    mc.btnPlay2.enabled = false;
    mc.btnSave._alpha = 50;
    mc.btnPlay2._alpha = 50;
    mc.btnRecordStop.onRelease = function () {
      mc.gotoAndStop(5);
      mc.doTest();
      mc.soundRecorded = true;
    };
    mc.btnPlay2.onRelease = function (this: any) {
      this.myTestSound = new Sound(mc.soundLoader_mc);
      this.myTestSound.loadSound(this.mySound + ".mp3");
      this.myTestSound.start(0, 1);
      this.myTestSound.onSoundComplete = function () {};
    };
    mc.btnSave.onRelease = function (this: any) {
      mdm.FileSystem.deleteFile(this.mySound + ".wav");
      if (mc.owner) mc.owner.filePath = this.mySound + ".mp3";
      new clsObj2().saveFrame();
      mc.soundSaved = true;
      mc.gotoAndStop(3);
    };
    mc.btnClose.onRelease = async function (this: any) {
      if (this._parent.soundSaved != true) this._parent.soundSaved = false;
      let answer: any;
      if (this._parent.soundRecorded == true && this._parent.soundSaved != true) {
        answer = await mdm.Dialogs.promptModal("You haven't saved the sound you recorded! Do you want to save this recording?", "yesno", "alert");
      }
      const snd = this._parent.btnSave?.mySound;
      if (answer == true) {
        mdm.FileSystem.deleteFile(snd + ".wav");
        if (mc.owner) mc.owner.filePath = snd + ".mp3";
        new clsObj2().saveFrame();
        mc.soundSaved = true;
        mc.gotoAndStop(3);
      } else {
        mdm.FileSystem.deleteFile(snd + ".wav");
        mdm.FileSystem.deleteFile(snd + ".mp3");
        mc.gotoAndStop(2);
      }
      if (mc.owner?.filePath == undefined) mc.gotoAndStop(2);
      else mc.gotoAndStop(3);
    };
    mc.stop();
  },
  // frames 6..31 drive the mp3 encoder one parameter per keyframe while the hourglass spins
  8: (mc) => mc.lib?.addParameter("string", root().mySound + ".wav"),
  11: (mc) => {
    mc.mp3Val = mc.lib?.addParameter("string", root().mySound + ".mp3");
  },
  14: (mc) => mc.lib?.addParameter("integer", "128"),
  17: (mc) => mc.lib?.addParameter("string", "stereo"),
  20: (mc) => mc.lib?.addParameter("string", "normal"),
  23: (mc) => mc.lib?.addParameter("integer", "0"),
  26: (mc) => mc.lib?.addParameter("integer", "0"),
  29: (mc) => {
    mc.myresult = mc.lib?.call("integer", "mp3encode", mc);
  },
  31: (mc) => {
    mc.disappear = function () {
      // the panel may have moved on to a frame without the hourglass by now
      mc.hourGlass_mc?.gotoAndPlay("invis");
      clearAs2Interval(mc.disp);
    };
    mc.stop();
    mc.lib?.clear();
    mc.lib?.close();
    mc.lib = null;
    mc.btnSave.enabled = true;
    mc.btnPlay2.enabled = true;
    mc.btnSave._alpha = 100;
    mc.btnPlay2._alpha = 100;
    mc.disp = setAs2Interval(mc.disappear, 2000);
  },
};

// ---------------------------------------------------------------------------- accent panel (648)

const accentPanel: FrameFn = (mc) => {
  const thisPanel = mc;
  mc.CharsLoaded = function (data: any) {
    const max = 57;
    const n = Math.min(data?.length, max);
    let i = 0;
    for (; i < n; i++) {
      const s = thisPanel["S" + i];
      if (s.keyChar) s.keyChar.text = data.charAt(i);
      s.onRelease = thisPanel.insertSymbol;
    }
    for (let j = i; j < max; j++) {
      const s = thisPanel["S" + j];
      if (s) s._visible = false;
    }
  };
  mc.insertSymbol = function (this: any) {
    if (G.focusObj == undefined) return;
    const b = G.startIndex;
    const e = G.endIndex;
    const tf = G.focusObj;
    const ch = String(this.keyChar?.text ?? "").substring(0, 1);
    if (e == -1 || e == undefined) {
      tf.text += ch;
      G.endIndex = G.startIndex = 1;
    } else {
      tf.text = tf.text.substring(0, b) + ch + tf.text.substring(e, 999);
      G.endIndex = G.startIndex = b + 1;
    }
    // TextField has no updateTextChanges(); the original call does nothing
    G.focusObj.updateTextChanges?.();
    Selection.setFocus(G.focusObj);
    Selection.setSelection(G.endIndex, G.endIndex);
  };
  mc.stop();
  mc.thisPanel = thisPanel;
  const close = function (this: any) {
    this._parent._visible = false;
  };
  mc.btnClose.onRelease = close;
  if (mc.btnClose2) mc.btnClose2.onRelease = close;
  mc.keyChars = new LoadVars();
  mc.keyChars.onData = mc.CharsLoaded;
  mc.keyChars.load("accent_panel.txt");
  mc.TitleArea.onPress = function (this: any) {
    this._parent.startDrag(0, 8, 30, 605, 505);
  };
  mc.TitleArea.onRelease = mc.TitleArea.onReleaseOutside = function () {
    currentPlayer.stopDrag();
  };
};

// ---------------------------------------------------------------------------- colour palette (559)

const palette: Record<number, FrameFn> = {
  1: (mc) => {
    mc.stop();
    mc.clrClass = new clsText();
    for (mc.i = 0; mc.i <= 215; mc.i++) root().colorPallete_mc?.["colBox" + mc.i]?.removeMovieClip();
  },
  2: (mc) => {
    mc.xPos = 61;
    mc.yPos = 73;
    mc.depth = 0;
    mc.rColor = ["00", "33", "66", "99", "CC", "FF"];
    mc.gColor = ["00", "33", "66", "99", "CC", "FF"];
    mc.bColor = ["00", "33", "66", "99", "CC", "FF"];
    mc.n = 6;
    mc.colRgb = [];
  },
  3: (mc) => {
    mc.j = 2;
    mc.rs = 0;
    for (mc.i = 0; mc.i <= 1; mc.i++) {
      for (mc.b = 0; mc.b <= mc.n - 1; mc.b++) {
        mc.g = 0;
        for (mc.r = mc.rs; mc.r <= mc.j; mc.r++) {
          for (mc.g = 0; mc.g <= mc.n - 1; mc.g++) {
            const box = mc.colBox.duplicateMovieClip("colBox" + mc.depth, 16384 + mc.depth);
            box._x = mc.xPos;
            box._y = mc.yPos;
            mc.strColor = mc.rColor[mc.r] + mc.gColor[mc.g] + mc.bColor[mc.b];
            mc.colRgb[mc.depth] = "0x" + mc.strColor;
            mc.myColor = new Color(box);
            mc.myColor.setRGB(mc.colRgb[mc.depth]);
            box.colValue = mc.strColor;
            box.colCode = mc.strColor;
            mc.xPos = mc.xPos + box._width + 0.25;
            mc.depth++;
          }
        }
        mc.xPos = 61;
        mc.yPos += 10;
      }
      mc.rs = 3;
      mc.j = mc.n - 1;
    }
    mc.stop();
  },
};

// ---------------------------------------------------------------------------- registry

const frames: Record<number, Record<number, FrameFn>> = {
  0: {
    1: (mc) => {
      env.R = mc;
      frame1(mc);
    },
    2: frame2,
  },
  62: {
    1: bubbleFrame1,
    10: (mc) => (mc.bubbleText_txt = mc.bubbleText1_txt),
    14: (mc) => (mc.bubbleText_txt = mc.bubbleText2_txt),
  },
  105: { 1: bubbleFrame1, 16: (mc) => (mc.bubbleText_txt = mc.bubbleText2_txt) },
  122: {
    1: (mc) => {
      mc.stop();
      mc.totalFrames = 15;
    },
  },
  127: { 1: stop },
  130: { 1: stop },
  173: allStop(19),
  192: { 1: stop },
  209: { 1: stop },
  218: { 1: stop },
  227: {
    1: (mc) => {
      mc.stop();
      mc.stop();
      if (mc._txt) mc._txt.text = mc._x;
    },
  },
  237: { 1: stop },
  247: { 1: stop },
  255: { 1: stop },
  263: { 1: stop },
  271: { 1: stop },
  278: { 1: stop },
  296: { 1: stop },
  299: { 1: stop },
  317: promptFrames((mc, go) => {
    if (mc.yes_btn) {
      mc.yes_btn.onRelease = function () {
        root().addFrame();
        go();
      };
    }
  }),
  320: {
    1: stop,
    6: (mc) => {
      mc.stop();
      if (mc.close_btn) mc.close_btn.onRelease = () => mc.play();
    },
    11: (mc) => mc.gotoAndStop(1),
  },
  366: { 1: stop, 10: (mc) => (mc.gotoAndStop("record"), mc.play()) },
  367: { 1: stop },
  373: { 1: stop, 36: (mc) => (mc.gotoAndStop("repeat"), mc.play()), 41: stop },
  374: recordPanel,
  397: { 1: stop },
  491: { 1: stop, 2: stop },
  494: {
    1: (mc) => {
      mc.stop();
      mc.thisText = new clsText();
    },
    12: stop,
  },
  508: {
    1: stop,
    2: (mc) => (mc.useHandCursor = false),
    12: stop,
  },
  511: {
    1: (mc) => {
      mc.stop();
      mc.thisText = new clsText();
    },
    12: stop,
  },
  516: { 1: stop, 12: stop },
  556: { 1: stop },
  558: { 1: stop, 2: stop },
  559: palette,
  600: promptFrames(),
  603: promptFrames(),
  610: promptFrames((mc, go) => {
    if (mc.yes_btn) {
      mc.yes_btn.onRelease = function () {
        root().deleteFrame();
        go();
      };
    }
  }),
  614: promptFrames((mc, go) => {
    if (mc.yes_btn) {
      mc.yes_btn.onRelease = function () {
        root().yesPasteFrame();
        go();
      };
    }
  }),
  617: promptFrames(),
  632: { 24: (mc) => mc.gotoAndPlay(1) },
  635: {
    1: stop,
    2: (mc) => {
      mc.buttonClick1 = function () {};
      mc.buttonClick2 = function () {
        mc.gotoAndStop(1);
      };
      if (mc.close_btn) mc.close_btn.onRelease = mc.buttonClick2;
      mc.stop();
    },
  },
  648: { 1: accentPanel },
  653: { 11: (mc) => mc.gotoAndPlay(6) },
  656: {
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
  659: {
    1: stop,
    2: (mc) => {
      if (mc.disbaled_mc) {
        mc.disbaled_mc.onRollOver = function (this: any) {
          this.useHandCursor = false;
        };
      }
    },
    7: stop,
  },
};

/** onClipEvent(data) on the image loaders inside minor1/minor2. */
function imageLoaderData(kind: "minor1" | "minor2") {
  return function (this: any) {
    const R = root();
    if (this._parent.item == "loadImage") {
      this._width = this._parent.Width;
      this._height = this._parent.Height;
    } else {
      if (kind === "minor1") {
        this.wWidth = this._width;
        this.hHeight = this._height;
      }
      const n = String(this._parent._name);
      if (n.indexOf(kind) == 0 || n.indexOf("mc_temp") == 0) R.setPicSize(this, kind === "minor1" ? 0 : 1);
      else R.setPicSize(this, kind === "minor1" ? 4 : 3);
    }
  };
}

const fontItem = (font: string) => ({
  release(this: any) {
    this._parent.thisText?.applyFont(font);
  },
  rollOver(this: any) {
    this.gotoAndStop(2);
  },
  rollOut(this: any) {
    this.gotoAndStop(1);
  },
});

const sizeItem = (size: number) => ({
  // clsText has no applySize(), so picking a size never did anything
  release(this: any) {
    this._parent.thisText?.applySize?.(size);
  },
  rollOver(this: any) {
    this.gotoAndStop(2);
  },
  rollOut(this: any) {
    this.gotoAndStop(1);
  },
});

const clipActions: Record<string, Record<string, (this: any) => void>> = {
  "296:3": { data: imageLoaderData("minor2") },
  "299:3": { data: imageLoaderData("minor1") },
  "0:26": {
    release() {
      mdm.System.exec(mdm.Application.path + "CSM_help\\default.htm");
    },
  },
  "494:3": fontItem("Tahoma"),
  "494:5": fontItem("Arial"),
  "494:7": fontItem("Arial Black"),
  "494:9": fontItem("Verdana"),
  "494:11": fontItem("Times New Roman"),
  "494:13": fontItem("Garamond"),
  "494:15": fontItem("Courier New"),
  "511:4": sizeItem(14),
  "511:6": sizeItem(16),
  "511:8": sizeItem(18),
  "511:10": sizeItem(20),
  "511:12": sizeItem(22),
  "511:14": sizeItem(24),
  "511:16": sizeItem(26),
};

const buttonActions: Record<number, Record<string, (btn: any, scope: any) => void>> = {
  // "add sound" in the record panel
  328: { release: (_b, scope) => scope.gotoAndStop(4) },
  // font style drop-down opener
  515: {
    release: (_b, scope) => {
      const dd = scope._parent?.fStyleDD_mc;
      if (dd?._currentframe == 1) dd.gotoAndPlay(2);
    },
  },
  // colour palette opener
  555: { release: (_b, scope) => scope._parent?.play() },
  // one colour swatch
  557: {
    release: (_b, scope) => {
      scope.boxColor = new Color(scope._parent?.showBox?.box_mc);
      scope.boxColor.setRGB("0x" + scope.colValue);
      scope._parent?.clrClass?.applyColor("0x" + scope.colValue);
      scope._parent?.gotoAndStop(1);
      if (scope._parent) scope._parent.hexColor = "#" + scope.colValue;
    },
    rollOver: (_b, scope) => {
      if (scope._parent) scope._parent.hexColor = "#" + scope.colValue;
    },
  },
};

export const editorScripts: ScriptRegistry = {
  frame: (id, f) => frames[id]?.[f],
  clip: (owner, depth) => clipActions[`${owner}:${depth}`],
  button: (id) => buttonActions[id],
};
