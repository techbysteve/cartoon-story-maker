// Port of the editor's main timeline: scripts/frame_1/DoAction.as and
// scripts/frame_2/DoAction.as + DoAction_2.as.
//
// Timeline variables and functions live on `R` (_root) because other symbols call them as
// `_root.xxx()`. Where Zinc (mdm) calls were synchronous, the port awaits them in the same place.
// Behaviour, including the original's bugs, is kept; comments call out the surprising bits.

import {
  Key,
  MovieClipLoader,
  Selection,
  Stage,
  XML,
  clearAs2Interval,
  int,
  nodesText,
  setAs2Interval,
  stopAllSounds,
  str,
} from "../runtime/as2";
import { currentPlayer } from "../runtime/player";
import { TextFormat } from "../runtime/textformat";
import { CsMaker, clsObj2, clsText } from "./classes";
import { G } from "./env";
import { mdm } from "./mdm";
import { PrintJob } from "./print";

const BUBBLE_LIBS = ["bubble_oval", "bubble_rec", "bubble_other"];
const isBubble = (n: any) => BUBBLE_LIBS.includes(n);
const startDrag = (t: any, lock?: any, l?: any, tp?: any, r?: any, b?: any) => t?.startDrag?.(lock, l, tp, r, b);
const stopDrag = () => currentPlayer.stopDrag();
const removeMovieClip = (t: any) => t?.removeMovieClip?.();

// ============================================================================ frame 1

export function frame1(R: any) {
  R.chkme = function (bool: any) {
    if (bool) {
      R.infoXML = R.myXml.firstChild.childNodes[0];
      R.info = R.infoXML.childNodes.map((n: any) => n.firstChild.nodeValue);
      R.mainXML = R.myXml.firstChild.childNodes[1];
      R.mainCharacter = R.mainXML.childNodes.map((n: any) => n.firstChild.nodeValue);
      R.supportXML = R.myXml.firstChild.childNodes[2];
      R.supportCharacter = R.supportXML.childNodes.map((n: any) => n.firstChild.nodeValue);
      R.minorXML = R.myXml.firstChild.childNodes[3];
      R.minorCharacter = R.minorXML.childNodes.map((n: any) => n.firstChild.nodeValue);
      R.bgXML = R.myXml.firstChild.childNodes[4];
      R.bgScene = R.bgXML.childNodes.map((n: any) => n.firstChild.nodeValue);
      R.bubbleXML = R.myXml.firstChild.childNodes[5];
      R.bubble = R.bubbleXML.childNodes.map((n: any) => n.firstChild.nodeValue);
    }
    R.play();
  };
  R.stop();
  G.exportXMLArray = null;
  R.objColl = null;
  G.xmlDataNode = new XML("<?xml version='1.0' ?><frames><frame></frame></frames>");
  G.xmlDataNode.ignoreWhite = true;
  G.xmlDataNode = G.xmlDataNode.childNodes[0];
  G._editCSMaker = true;
  G._sign = 1;
  R.csMakerClass = new CsMaker(R);
  R.csMakerClass.newCartoonStory();
  R.applicationTitle = "Cartoon Story Maker";
  R.libXML =
    '<?xml version="1.0"?><content><info><title>Object Library</title><author>DEET LanugauesOnline</author><ver>1.0</ver></info><main_character><obj>main1</obj><obj>main2</obj></main_character><support_character><obj>support1</obj><obj>support2</obj><obj>support3</obj><obj>support4</obj></support_character><minor_character><obj>minor0</obj><obj>minor1</obj><obj>minor2</obj><obj>minor3</obj><obj>minor99</obj></minor_character><background><obj>bgScene</obj></background><speechBubble><obj>bubble_oval</obj><obj>bubble_rec</obj><obj>bubble_other</obj><obj>input_voice</obj><obj>input_voice2</obj></speechBubble></content>';
  R.myXml = new XML();
  R.myXml.ignoreWhite = true;
  R.myXml.parseXML(R.libXML);
  R.chkme(true);
  R.soundCount = 0;
  // the personal-library loader (plib_xml) never exists in the shipped movie, so nothing else runs
}

// ============================================================================ frame 2

export function frame2(R: any) {
  printScript(R);
  mainScript(R);
}

/** scripts/frame_2/DoAction.as: "Print" lays out two frames per page and prints them. */
function printScript(R: any) {
  R.printHandlerEnterFrame = function () {
    let page: number, slot: number, stage: any, label: any, fmt: any;
    switch (R.printState) {
      case 0:
        delete R.pj;
        R.printContainer?.removeMovieClip?.();
        delete R.onEnterFrame;
        break;
      case 1:
        page = Math.floor(R.printingFrameNumber / 2);
        slot = R.printingFrameNumber % 2;
        if (R.printingFrameNumber % 2 == 0) {
          R.printContainer[page] = R.createEmptyMovieClip("print_container " + page, R.getNextHighestDepth());
          R.printContainer[page]._xscale = R.IMAGE_SCALE;
          R.printContainer[page]._yscale = R.IMAGE_SCALE;
          R.printContainer[page]._x = 5000;
        }
        stage = R.printContainer[page].attachMovie("Print Stage", "maskedArea" + slot, R.printContainer[page].getNextHighestDepth());
        stage._x = R.LEFTOFFSET;
        stage._y = 450 * slot + R.TOP_OFFSET;
        label = R.printContainer[page].createTextField("framelabel" + slot, R.printContainer[page].getNextHighestDepth(), R.LEFTOFFSET, 450 * slot + R.TOP_OFFSET + 382, 200, 50);
        fmt = new TextFormat();
        fmt.font = "Arial";
        label.text = "Frame " + (R.printingFrameNumber + 1) + " of " + str(R.objColl?._totalFrameNum);
        label.setTextFormat(fmt);
        R.showPrintFrame(stage, R.printingFrameNumber);
        R.printingFrameNumber++;
        R.printState = R.printingFrameNumber < R.objColl?._totalFrameNum ? 1 : 5;
        break;
      case 5: {
        R.pj = new PrintJob();
        const ok = R.pj.start();
        if (ok) {
          for (let k = 0; k < R.printContainer.length; k++) {
            R.pj.addPage(R.printContainer[k], { xMin: 0, xMax: R.LEFTOFFSET + R.STAGEWIDTH, yMin: 0, yMax: 932 }, { printAsBitmap: true });
          }
          R.pj.send();
        }
        delete R.pj;
        for (let k = 0; k < R.printContainer.length; k++) {
          R.printContainer[k]?.removeMovieClip();
          R.printContainer[k] = null;
        }
        R.printContainer = null;
        delete R.onEnterFrame;
        return;
      }
      default:
        return;
    }
  };

  R.showPrintFrame = function (printStage: any, frameNumber: any) {
    const data = R.objColl?.getSpecificFrameData(frameNumber);
    R.ownerCurrentFrameNumber = frameNumber;
    let obj: any;
    let d: any;
    R.i = 0;
    while (R.i < data?.length) {
      const rec = data[R.i];
      d = printStage.maskedMC.getNextHighestDepth();
      if (rec.libName?.indexOf(".") >= 0) {
        printStage.maskedMC.CreateEmptyMovieClip("stageMC" + d, d);
        if (rec.libName == undefined) R.newTmpData = rec;
        else {
          printStage.maskedMC["stageMC" + d].createEmptyMovieClip("container_mc", d + 1);
          printStage.maskedMC["stageMC" + d].container_mc.loadMovie(rec.libName);
        }
        obj = printStage["stageMC" + d];
        if (obj) {
          obj._x = rec.__x;
          obj._y = rec.__y;
          obj._rotation = rec.__rotation;
          obj._xscale = rec.__xScale;
          obj._yscale = rec.__yScale;
        }
      } else if (rec.libName?.indexOf("input_voice") >= 0) {
        d = Number(d) + Number(10);
        obj = printStage.maskedMC.attachMovie(rec.libName, "stageMC" + d, d, { _x: rec.__x, _y: rec.__y, SoundName: rec.SoundName });
        const parts = obj?.SoundName?.split("\\");
        if (obj?.txt) obj.txt.text = parts?.[parts.length - 1];
      } else {
        if (rec.libName == "bgScene" || rec.libName == "minor2") d = 1;
        else d = Number(d) + Number(10);
        if (rec.libName == "minor1" || rec.libName == "minor2") {
          obj = printStage.maskedMC.attachMovie(rec.libName, "stageMC" + d, d, { _x: rec.__x, _y: rec.__y, _rotation: rec.__rotation, _xscale: rec.__xScale, _yscale: rec.__yScale });
          obj?.imgLoader_mc?.loadMovie(rec.fileName);
        }
        if (rec.libName?.indexOf("bubble_") >= 0) {
          obj = printStage.attachMovie(rec.libName, "stageMC" + d, d, { _x: rec.__x, _y: rec.__y, _rotation: rec.__rotation, _xscale: rec.__xScale, _yscale: rec.__yScale });
          R.newText = new clsText();
          obj.libName = rec.libName;
          obj.gotoAndStop(rec.__frameNum);
          R.newText.getTextInfo(obj, obj.getDepth(), false, rec.__x, rec.__y, rec.__w, rec.__h, rec.__xScale, rec.__yScale, rec.txt, rec.bld, rec.itl, rec.uln, rec.fnt, rec.siz, rec.clr, rec.bn, rec.bArr, rec.i_n, rec.iArr, rec.un, rec.uArr, rec.cn, rec.cArr, rec.__frameNum);
          if (obj.btnPrev) obj.btnPrev._visible = false;
          if (obj.btnNext) obj.btnNext._visible = false;
          if (obj.drag_btn) obj.drag_btn._visible = false;
        }
        if (rec.libName != "minor1" && rec.libName != "minor2" && !(rec.libName?.indexOf("bubble_") >= 0)) {
          obj = printStage.maskedMC.attachMovie(rec.libName, "stageMC" + d, d, { _x: rec.__x, _y: rec.__y, _rotation: rec.__rotation, _xscale: rec.__xScale, _yscale: rec.__yScale });
        }
      }
      if (obj) {
        obj.idx = R.i;
        obj.libName = rec.libName;
        obj.fileName = rec.fileName;
        obj.filePath = rec.filePath;
        obj.gotoAndStop(rec.__frameNum);
        obj.od = d;
        obj.oWidth = obj._width;
        obj.oHeight = obj._height;
      }
      R.i++;
    }
  };

  R.printState = 0;
  R.LEFTOFFSET = 60;
  R.TOP_OFFSET = 50;
  R.MIDDLE_SPACING = 50;
  R.IMAGE_SCALE = 75;
  R.STAGEWIDTH = 690;
  R.STAGEHEIGHT = 384;
  R.btnPrintFrame.onRelease = function () {
    // `saveFrame()` is not defined on _root, so the current frame is not flushed before printing
    R.saveFrame?.();
    R.printContainer = [];
    R.printingFrameNumber = 0;
    R.printState = 1;
    R.onEnterFrame = R.printHandlerEnterFrame;
  };
}

/** Wires a placed bubble's drag handle and style arrows (shared by populateCS/addObj/showFrame/restore). */
function bubbleDragHandler(R: any) {
  return function (this: any) {
    G.focusObj = this._parent["bubbleText" + this._parent._currentframe + "_txt"];
    R.objColl.select(1, this._parent);
    R.bubbleW = this._parent._width;
    R.bubbleH = this._parent._height;
    R.extremeRight = 679;
    R.extremeLeft = -2;
    R.bubbleHorCenter = this._parent._width / 2;
    R.bubbleXR = R.extremeRight - R.bubbleHorCenter;
    R.bubbleXL = R.extremeLeft + R.bubbleHorCenter;
    R.extremeTop = 0;
    R.extremeBottom = 382;
    R.bubbleVerCenter = this._parent._height / 2;
    R.bubbleYT = R.extremeTop + R.bubbleVerCenter;
    R.bubbleYB = R.extremeBottom - R.bubbleVerCenter;
    startDrag(this._parent, 0, R.bubbleXL, R.bubbleYT, R.bubbleXR, R.bubbleYB);
  };
}

/**
 * Bubble style next/prev. `getObj` returns the function-scoped `obj` of the enclosing function,
 * which by the time the arrow is clicked is the *last* object that function created.
 */
function bubbleStepHandler(R: any, dir: "next" | "prev", getObj: () => any, reinit: boolean) {
  return function (this: any) {
    const obj = getObj();
    R.thisText = this._parent["bubbleText" + this._parent._currentframe + "_txt"]?.text;
    if (dir === "next") this._parent.nextFrame();
    else this._parent.prevFrame();
    const tf = this._parent["bubbleText" + this._parent._currentframe + "_txt"];
    if (tf) tf.text = R.thisText;
    G.focusObj = tf;
    G.thisFormat = obj?.format;
    if (obj?.format) {
      obj.clr = obj.clr;
      obj.format.bold = obj.format.bold;
      obj.format.italic = obj.format.italic;
      obj.format.font = obj.format.font;
      obj.format.underline = obj.format.underline;
      obj.format.color = obj.format.color;
      obj.format.size = obj.format.size;
    }
    G.focusObj?.setTextFormat(G.thisFormat);
    if (reinit) {
      R.newText = new clsText();
      // `flase` in the original: an undefined variable, so isFirstTime is undefined
      R.newText.getTextInfo(obj, obj?.getDepth(), undefined, 0, 0, 0, 0, 0, 0, R.thisText, obj?.format?.bold, obj?.format?.italic, obj?.format?.underline, obj?.format?.font, obj?.format?.size, obj?.format?.color, null, null, null, null, null, null, null, null, null);
    }
    R.objColl.saveFrame();
  };
}

/** scripts/frame_2/DoAction_2.as: the editor itself. */
function mainScript(R: any) {
  // ------------------------------------------------------------------ setup helpers

  R.resetVariables = async function () {
    R.userPicList = [];
    R.bgPicList = [];
    R.userPicNum = 0;
    R.bgPicNum = 0;
    G.currFrameNum = 1;
    G.totalFrameNum = 1;
    G.exportXMLArray = [];
    R.tempXMLArray = [];
    R.tStep = 5;
    R.showFrameNum = 1;
    R.isPlayBack = false;
    if (R.txtFrameIndex) R.txtFrameIndex.text = "Frame: 1 of 1";
    R.txtFrameIndex1.text = G.currFrameNum + " / " + G.totalFrameNum;
    if (R.userPicture_mc) R.userPicture_mc._visible = false;
    R.lib_minor2.counter_txt.text = int(R.userPicNum) + "/" + R.userPicList.length;
    R.lib_minor2.mc_obj.minor2?.imgLoader_mc?.unloadMovie();
    R.lib_minor1.counter_txt.text = int(R.userPicNum) + "/" + R.userPicList.length;
    R.lib_minor1.mc_obj.minor1?.imgLoader_mc?.unloadMovie();
    G.deleting = 0;
    R.bgSet = false;
    await R.clearMasterMediaFolder();
  };

  R.initBubbles = function () {
    R.i = 0;
    while (R.i < R.bubble.length) {
      const name = R.bubble[R.i];
      const mc = R.panel_bubble["tg" + R.i].attachMovie(name, name, R.getNextHighestDepth());
      if (mc.btnNext) mc.btnNext._visible = false;
      if (mc.btnPrev) mc.btnPrev._visible = false;
      if (name.indexOf("input_voice") == -1) mc._yscale = 50;
      mc._xscale = mc._yscale;
      const txt = R.panel_bubble["txt" + R.i];
      if (txt) txt.text = mc._currentframe + "/" + mc._totalframes;
      const step = (dir: "next" | "prev") =>
        function (this: any) {
          // the slot number is the last character of the button's path ("..btnNext0")
          let s = String(this);
          s = s.substr(s.length - 1, s.length);
          this.iValue = s;
          const holder = this._parent["tg" + this.iValue];
          let last: any;
          for (const c of holder?.$children ?? []) if (c.$name) last = c;
          if (dir === "next") last?.nextFrame();
          else last?.prevFrame();
          const t = this._parent["txt" + s];
          if (t) t.text = last?._currentframe + "/" + last?._totalframes;
        };
      const bn = R.panel_bubble["btnNext" + R.i];
      if (bn) bn.onRelease = step("next");
      const bp = R.panel_bubble["btnPrev" + R.i];
      if (bp) bp.onRelease = step("prev");
      mc.libName = name;
      R.initLibObj(mc);
      R.i++;
    }
  };

  R.loadPersonalLibrary = function () {
    if (R.plib_list?.length > 0) {
      // never reached: plib_list is never loaded in the shipped movie
    } else {
      R.tab_plib._visible = 0;
    }
  };

  R.displayPopup = function () {
    mdm.Dialogs.prompt(R.msg);
  };

  /** Library thumbnails: press spawns a ghost under the mouse, release over the stage adds it. */
  R.initLibObj = function (obj: any) {
    obj.onPress = function (this: any) {
      const xObj = R.attachMovie(this.libName, "mc_temp", R.getNextHighestDepth(), { _x: R._xmouse, _y: R._ymouse });
      if (!xObj) return;
      if (this == R.lib_minor1.mc_obj.minor1) xObj.imgLoader_mc.loadMovie(this.fileName);
      if (this == R.lib_minor2.mc_obj.minor2) xObj.imgLoader_mc.loadMovie(this.fileName);
      xObj.libName = this.libName;
      if (xObj.libName == "bgScene") {
        if (xObj._width > 80) {
          if (xObj._width > xObj._height) {
            xObj._width = 80;
            xObj._yscale = xObj._xscale;
          } else if (xObj._width < xObj._height) {
            xObj._height = 80;
            xObj._xscale = xObj._yscale;
          }
        } else if (xObj._height > 80) {
          if (xObj._height > xObj._width) {
            xObj._height = 80;
            xObj._xscale = xObj._yscale;
          } else if (xObj._height < xObj._width) {
            xObj._width = 80;
            xObj._yscale = xObj._xscale;
          }
        }
      }
      xObj.gotoAndStop(this._currentframe);
      xObj.onEnterFrame = function () {
        xObj._x = R._xmouse;
        xObj._y = R._ymouse;
      };
    };
    obj.onRelease = obj.onReleaseOutside = function (this: any) {
      if (this.libName == "bubble_other" || this.libName == "bubble_rec" || this.libName == "bubble_oval") {
        R.bubbleX = obj._width;
        R.bubbleY = obj._height;
        R.LeftX = 225;
        R.RightX = 906;
        R.TopY = 17;
        R.BottomY = 401;
        R.limitLeft = R.LeftX + R.bubbleX;
        R.limitRight = R.RightX - R.bubbleX;
        R.limitTop = R.TopY + R.bubbleY;
        R.limitBottom = R.BottomY - R.bubbleY;
        if (R._xmouse > R.limitLeft && R._xmouse < R.limitRight && R._ymouse > R.limitTop && R._ymouse < R.limitBottom) {
          R.addObj(this);
        }
      } else if (R.mc_stage.hitTest(R._xmouse, R._ymouse, 1) == true) {
        R.addObj(this);
      }
      if (R.mc_temp) delete R.mc_temp.onEnterFrame;
      removeMovieClip(R.mc_temp);
    };
  };

  R.clearWait = function (obj: any) {
    clearAs2Interval(R.intWait);
    obj.waitStatus = false;
    stopAllSounds();
    obj.sound?.start?.();
  };

  R.restoreDeletedMovieClip = function (this: any, del: any) {
    R.od = del[1];
    R.objFilePath = del[3];
    R.objFrameNumber = del[4];
    R.objLibName = del[5];
    R.objXPos = del[6];
    R.objYPos = del[7];
    R.objXScale = del[8];
    R.objYScale = del[9];
    R.objWidth = del[10];
    R.objHeight = del[11];
    R.objRotation = del[12];
    R.objText = del[13];
    R.objBold = del[14];
    R.objItalic = del[15];
    R.objUnderline = del[16];
    R.objFont = del[17];
    R.objSize = del[18];
    R.objColor = del[19];
    if (R.objLibName == "bgScene" || R.objLibName == "minor2") R.od = 1;
    const obj = R.mc_stage.attachMovie(R.objLibName, "stageMC" + R.od, R.od);
    if (!obj) return;
    obj.od = R.od;
    obj.libName = R.objLibName;
    obj.ox = R.objXPos;
    obj.oy = R.objYPos;
    obj.oWidth = R.objWidth;
    obj.oHeight = R.objHeight;
    obj.frame = R.objFrameNumber;
    obj._x = obj.ox;
    obj._y = obj.oy;
    if (obj.libName == "minor1" || obj.libName == "minor2") {
      obj.Width = obj.oWidth;
      obj.Height = obj.oHeight;
    } else {
      obj._width = obj.oWidth;
      obj._height = obj.oHeight;
    }
    obj._xscale = R.objXScale;
    obj._yscale = R.objYScale;
    obj._rotation = R.objRotation;
    obj.txt = R.objText;
    obj.bld = R.objBold;
    obj.itl = R.objItalic;
    obj.uln = R.objUnderline;
    // original: `obl.fnt = objFont` (typo) so the font is never restored
    obj.siz = R.objSize;
    obj.clr = R.objColor;
    if (obj.libName.indexOf("input_voice") >= 0) {
      obj.fileName = R.objFilePath;
      obj.filePath = R.objFilePath;
      const panel = R.mc_stage.attachMovie("mc_recordPanel", "mc_recordPanel" + R.od, R.mc_stage.getNextHighestDepth() + R.od);
      panel._x = obj._x;
      panel._y = obj._y;
      obj.od = R.od;
      panel.gotoAndStop(obj.filePath != undefined ? 3 : 2);
      panel.swapDepths(R.mc_stage.getNextHighestDepth());
      panel.owner = obj;
    }
    if (obj.libName == "minor1" || obj.libName == "minor2") {
      obj.fileName = R.objFilePath;
      obj.filePath = R.objFilePath;
      obj.item = "loadImage";
      obj.imgLoader_mc.loadMovie(obj.fileName);
    } else {
      obj.item = null;
    }
    if (obj.libName.indexOf("bubble_") >= 0) {
      R.newText = new clsText();
      obj.gotoAndStop(obj.frame);
      const t = R.tmpData?.[R.i];
      R.newText.getTextInfo(obj, obj.getDepth(), false, obj._x, obj._y, obj._width, obj._height, obj._xscale, obj._yscale, obj.txt, obj.bld, obj.itl, obj.uln, obj.fnt, obj.siz, obj.clr, t?.bn, t?.bArr, t?.i_n, t?.iArr, t?.un, t?.uArr, t?.cn, t?.cArr, t?.__frameNum);
    }
    obj.gotoAndStop(obj.frame);
    R.objColl = new clsObj2(obj);
    R.objColl.saveFrame();
    if (isBubble(obj.libName)) {
      obj.drag_btn.onPress = bubbleDragHandler(R);
      obj.btnNext.onPress = bubbleStepHandler(R, "next", () => obj, false);
      obj.btnPrev.onPress = bubbleStepHandler(R, "prev", () => obj, false);
    } else {
      obj.onPress = function (this: any) {
        startDrag(this, 0);
        R.objColl.select(1, this);
        this.swapDepths(R.mc_stage.getNextHighestDepth());
        R.showProperties();
      };
    }
    if (isBubble(obj.libName)) {
      obj.drag_btn.onRelease = obj.drag_btn.onReleaseOutside = function () {
        stopDrag();
      };
    } else if (!isBubble(this?.libName)) {
      obj.onRelease = obj.onReleaseOutside = function (this: any) {
        stopDrag();
        this.swapDepths(this.od);
        R.showProperties();
        R.objColl.saveFrame();
      };
    }
    R.restoreObject = undefined;
    R.objDeleted = false;
  };

  /** Builds the stage from the story XML (`_global.xmlDataNode`), frame by frame. */
  R.populateCS = function (this: any, sign: any) {
    let od: any = 0;
    let panel: any;
    let obj: any; // function-scoped like AS2's `var obj`: closures below see the last object
    clsObj2.ClearAll();
    if (sign == 0) R.csMakerClass = new CsMaker();
    const cs = R.csMakerClass;
    if (G._editCSMaker == true) {
      G.totalFrameNum = cs.totalFrameLength;
      for (let f = 0; f <= G.totalFrameNum - 1; f++) {
        cs.objectsInFrameLength = f;
        const count = cs.objectsInFrameLength;
        for (let o = 0; o <= count - 1; o++) {
          cs.setPropLength(f, o);
          const propLen = cs.propLength;
          cs.setObjLibName(f, o);
          const lib = cs.objLibName;
          if (lib == "bgScene" || lib == "minor2") od = 1;
          else od = int(od) + 10;
          obj = R.mc_stage.attachMovie(lib, "stageMC" + od, od);
          R.mc_stage.setMask(R.mc_stageMask);
          if (String(lib).indexOf("input_voice") >= 0 && obj) {
            cs.setObjFilePath(f, o);
            obj.fileName = cs.objFilePath;
            obj.filePath = cs.objFilePath;
            panel = R.mc_stage.attachMovie("mc_recordPanel", "mc_recordPanel" + od, R.mc_stage.getNextHighestDepth() + od);
            panel._visible = true;
            panel._x = obj._x;
            panel._y = obj._y;
            R.ownerCurrentFrameNumber = R.objColl?._currFrameNum;
            obj._currFrameNum = R.ownerCurrentFrameNumber;
            obj.od = od;
            panel.gotoAndStop(obj.filePath != undefined ? 3 : 2);
            panel.swapDepths(R.mc_stage.getNextHighestDepth());
            panel.owner = obj;
          }
          if (!obj) continue;
          // the original re-reads every property once per property node
          for (let p = 0; p <= propLen - 1; p++) {
            if (obj.libName == "minor1" || obj.libName == "minor2") {
              cs.setObjFilePath(f, o);
              obj.fileName = cs.objFilePath;
              obj.filePath = cs.objFilePath;
              obj.item = "loadImage";
              obj.imgLoader_mc.loadMovie(obj.fileName);
            } else {
              obj.item = null;
              cs.setObjFrameNumber(f, o);
              R.objFrameNumber = cs.objFrameNumber;
            }
            cs.setObjXPos(f, o);
            const x = cs.objXPos;
            cs.setObjYPos(f, o);
            const y = cs.objYPos;
            if (String(lib).indexOf("input_voice") >= 0) {
              panel._x = x;
              panel._y = y;
            }
            cs.setObjWidth(f, o);
            const w = cs.objWidth;
            cs.setObjHeight(f, o);
            const h = cs.objHeight;
            cs.setObjRotation(f, o);
            const rot = cs.objRotation;
            cs.setObjXScale(f, o);
            const xs = cs.objXScale;
            cs.setObjYScale(f, o);
            const ys = cs.objYScale;
            cs.setObjText(f, o);
            const txt = cs.objText;
            cs.setObjFont(f, o);
            cs.setObjColor(f, o);
            const color = cs.objColor;
            cs.setObjBold(f, o);
            const bold = cs.objBold;
            cs.setObjItalic(f, o);
            const italic = cs.objItalic;
            cs.setObjUnderline(f, o);
            const underline = cs.objUnderline;
            cs.setObjSize(f, o);
            const size = cs.objSize;
            obj.libName = lib;
            obj.ox = x;
            obj.oy = y;
            obj.oWidth = w;
            obj.oHeight = h;
            obj.frame = R.objFrameNumber;
            obj.od = od;
            obj._x = obj.ox;
            obj._y = obj.oy;
            if (obj.libName == "minor1" || obj.libName == "minor2") {
              obj.Width = obj.oWidth;
              obj.Height = obj.oHeight;
            } else {
              obj._width = obj.oWidth;
              obj._height = obj.oHeight;
            }
            obj._xscale = xs;
            obj._yscale = ys;
            obj._rotation = rot;
            obj.txt = txt;
            obj.bld = bold;
            obj.itl = italic;
            obj.uln = underline;
            // original: `obl.fnt = ...` (typo) so bubbles reopen without their font
            obj.siz = size;
            obj.clr = color;
            if (obj.libName.indexOf("bubble_") >= 0) {
              R.newText = new clsText();
              obj.gotoAndStop(obj.frame);
              const t = R.tmpData?.[R.i];
              R.newText.getTextInfo(obj, obj.getDepth(), false, obj._x, obj._y, obj._width, obj._height, obj._xscale, obj._yscale, obj.txt, obj.bld, obj.itl, obj.uln, obj.fnt, obj.siz, obj.clr, t?.bn, t?.bArr, t?.i_n, t?.iArr, t?.un, t?.uArr, t?.cn, t?.cArr, t?.__frameNum);
            }
            obj.gotoAndStop(obj.frame);
          }
          R.objColl = new clsObj2(obj);
          R.objColl.saveFrame();
          if (isBubble(obj.libName)) {
            obj.drag_btn.onPress = bubbleDragHandler(R);
            obj.btnNext.onPress = bubbleStepHandler(R, "next", () => obj, false);
            obj.btnPrev.onPress = bubbleStepHandler(R, "prev", () => obj, false);
          } else {
            obj.onPress = function (this: any) {
              startDrag(this, 0);
              R.objColl.select(1, this);
              this.swapDepths(R.mc_stage.getNextHighestDepth());
              R.showProperties();
            };
          }
          if (isBubble(obj.libName)) {
            obj.drag_btn.onRelease = obj.drag_btn.onReleaseOutside = function () {
              stopDrag();
            };
          } else if (!isBubble(this?.libName)) {
            obj.onRelease = obj.onReleaseOutside = function (this: any) {
              stopDrag();
              R.objColl.select(0, this);
              this.swapDepths(this.od);
              R.showProperties();
              R.objColl.saveFrame();
            };
          }
        }
        if (f < G.totalFrameNum - 1) {
          if (G.session == undefined || G.session == null) R.objColl?.addFrame();
          R.clearProperties();
          R.objColl?.clearAll();
          R.clearStage();
          R.updateFrameLabel("add");
        }
      }
      if (R.objColl) R.objColl._currFrameNum = 0;
      R.showFrame();
      R.updateFrameLabel();
    }
    R.txtFrameIndex1.text = G.currFrameNum + " / " + G.totalFrameNum;
    G.StoryDataCheckSum = R.csMakerClass.calcMD5(String(G.exportXMLArray));
  };

  /** Drops a library object onto the stage. */
  R.addObj = function (this: any, sObj: any) {
    let depth: any;
    let od: any;
    let obj: any;
    let mc_recordPanel: any; // function-scoped `var` in the original; undefined unless this is a voice bubble
    if (sObj.libName == "bgScene" || sObj.libName == "minor2") {
      od = 1;
      depth = od;
      if (R.mc_stage.stageMC1 != undefined) {
        R.objColl?.select(false);
        R.objColl?.deleteObj(R.mc_stage.stageMC1);
      }
      obj = R.mc_stage.attachMovie(sObj.libName, "stageMC" + depth, depth, { _x: R.mc_stage._xmouse, _y: R.mc_stage._ymouse });
      obj.od = depth;
      if (sObj.libName == "minor2") R.minor2Loader.loadClip(sObj.fileName, obj.imgLoader_mc);
    } else {
      od = 10 + R.mc_stage.getNextHighestDepth();
      obj = R.mc_stage.attachMovie(sObj.libName, "stageMC" + od, od, { _x: R.mc_stage._xmouse, _y: R.mc_stage._ymouse });
      if (sObj.libName == "minor1") R.minor1Loader.loadClip(sObj.fileName, obj.imgLoader_mc);
    }
    obj.ox = obj._x;
    obj.oy = obj._y;
    obj.libName = sObj.libName;
    obj.fileName = sObj.fileName;
    obj.filePath = sObj.filePath;
    obj.gotoAndStop(sObj.frame);
    obj.gotoAndStop(sObj._currentframe);
    if (obj.libName.indexOf("bubble") >= 0 || obj.libName.indexOf("voice") >= 0 || obj.libName.indexOf("text") >= 0) {
      obj.txSize = 10;
      if (obj.libName.indexOf("input_voice") >= 0) {
        mc_recordPanel = R.mc_stage.attachMovie("mc_recordPanel", "mc_recordPanel" + od, R.mc_stage.getNextHighestDepth());
        mc_recordPanel._x = R._xmouse - R.mc_stage._x;
        mc_recordPanel._y = R._ymouse - R.mc_stage._y;
        mc_recordPanel.gotoAndStop(2);
        mc_recordPanel.swapDepths(R.mc_stage.getNextHighestDepth());
        mc_recordPanel._visible = true;
        mc_recordPanel.owner = obj;
      }
      R.bbTextObj = new clsText();
      R.bbTextObj.getTextInfo(obj, od, true);
    } else {
      switch (obj.libName) {
        case "bgScene":
        case "minor1":
        case "minor2":
          break;
        default:
          obj._xscale = 400;
          obj._yscale = 400;
      }
    }
    obj.od = od;
    obj.oWidth = obj._width;
    obj.oHeight = obj._height;
    R.objColl = new clsObj2(obj);
    if (isBubble(obj.libName)) {
      obj.btnNext._visible = true;
      obj.btnPrev._visible = true;
      obj.drag_btn.onPress = bubbleDragHandler(R);
      obj.btnNext.onPress = bubbleStepHandler(R, "next", () => obj, true);
      obj.btnPrev.onPress = bubbleStepHandler(R, "prev", () => obj, true);
    } else if (!isBubble(this?.libName)) {
      if (obj.libName != "bubble_oval") {
        obj.onPress = function (this: any) {
          if (this.libName.indexOf("text") >= 0) {
            R.txFormat.size = this.txSize;
            R.txFormat.font = "Courier";
            this.cText?.setTextFormat(R.txFormat);
          }
          if (this.libName.indexOf("input_voice") >= 0) {
            if (this.waitStatus == true && mc_recordPanel) {
              mc_recordPanel._x = R._xmouse - R.mc_stage._x - 3;
              mc_recordPanel._y = R._ymouse - R.mc_stage._y - 5;
              mc_recordPanel.swapDepths(R.mc_stage.getNextHighestDepth());
              mc_recordPanel._visible = true;
              mc_recordPanel.owner = this;
            }
            this.waitStatus = true;
            clearAs2Interval(R.intWait);
            R.intWait = setAs2Interval(R.clearWait, 500, this);
          }
          if (isBubble(obj.libName)) {
            // unreachable: bubbles never get this handler
          } else {
            startDrag(this, 0);
          }
          R.objColl.select(1, this);
          R.showProperties();
        };
      }
    }
    if (isBubble(obj.libName)) {
      obj.drag_btn.onRelease = obj.drag_btn.onReleaseOutside = function () {
        stopDrag();
      };
    } else if (!isBubble(this?.libName)) {
      obj.onRelease = obj.onReleaseOutside = function (this: any) {
        // released off the stage: the drag is not stopped, so the object keeps following the mouse
        if (R.mc_stage.hitTest(R._xmouse, R._ymouse, true)) stopDrag();
        if (this.libName.indexOf("input_voice") >= 0 && mc_recordPanel) {
          mc_recordPanel._x = R._xmouse - R.mc_stage._x - 3;
          mc_recordPanel._y = R._ymouse - R.mc_stage._y - 5;
          mc_recordPanel.swapDepths(R.mc_stage.getNextHighestDepth());
          mc_recordPanel._visible = true;
          mc_recordPanel.owner = this;
        }
        if (this.libName.indexOf("text") >= 0) {
          R.txFormat.size = this.txSize;
          R.txFormat.font = "Courier";
          this.cText?.setTextFormat(R.txFormat);
        }
        R.objColl.saveFrame();
        this.swapDepths(this.od);
        R.showProperties();
      };
    }
    R.objColl.select(1, obj);
    R.mc_stage.setMask(R.mc_stageMask);
    R.objColl.saveFrame();
  };

  R.attachMainCharacters = function () {
    const wire = (slot: any) => {
      slot.btnNext.onPress = function (this: any) {
        const mc = this._parent.mc;
        if (mc._currentframe == mc._totalframes) mc.gotoAndStop(1);
        else mc.nextFrame();
        this._parent.txt.text = mc._currentframe + "/" + mc._totalframes;
        mc.frame = mc._currentframe;
      };
      slot.btnPrev.onPress = function (this: any) {
        const mc = this._parent.mc;
        if (mc._currentframe == 1) mc.gotoAndStop(mc._totalframes + 1);
        else mc.prevFrame();
        this._parent.txt.text = mc._currentframe + "/" + mc._totalframes;
        mc.frame = mc._currentframe;
      };
    };
    for (R.i = 0; R.i < R.mainCharacter.length; R.i++) {
      const slot = R["lib_main" + R.i];
      const mc = slot.mc_obj.attachMovie(R.mainCharacter[R.i], R.mainCharacter[R.i], R.getNextHighestDepth());
      slot.mc = mc;
      mc.libName = R.mainCharacter[R.i];
      R.initLibObj(mc);
      slot.mc_obj.setMask(slot.objMask);
      wire(slot);
      slot.txt.text = slot.mc._currentframe + "/" + slot.mc._totalframes;
    }
    for (R.i = 0; R.i < R.supportCharacter.length; R.i++) {
      const slot = R["lib_support" + R.i];
      const mc = slot.mc_obj.attachMovie(R.supportCharacter[R.i], R.supportCharacter[R.i], R.getNextHighestDepth());
      slot.mc = mc;
      mc.libName = R.supportCharacter[R.i];
      R.initLibObj(mc);
      slot.mc_obj.setMask(slot.objMask);
      wire(slot);
      slot.txt.text = slot.mc._currentframe + "/" + slot.mc._totalframes;
    }
    for (R.i = 0; R.i < R.minorCharacter.length; R.i++) {
      // minorCharacter[3] ("minor3") has no lib_minor3 slot, so that iteration does nothing
      const slot = R["lib_minor" + R.i];
      if (!slot) continue;
      const mc = slot.mc_obj.attachMovie(R.minorCharacter[R.i], R.minorCharacter[R.i], R.getNextHighestDepth());
      if (slot == R.lib_minor1 || slot == R.lib_minor2) {
        mc.fileName = "";
        mc.filePath = "";
      }
      slot.mc = mc;
      mc.libName = R.minorCharacter[R.i];
      R.initLibObj(mc);
      slot.mc_obj.setMask(slot.objMask);
      wire(slot);
      if (slot.txt) slot.txt.text = slot.mc._currentframe + "/" + slot.mc._totalframes;
    }
  };

  R.initBG = function () {
    const mc = R.lib_bg.mc_obj.attachMovie(R.bgScene[0], R.bgScene[0], R.getNextHighestDepth());
    R.lib_bg.mc = mc;
    mc.libName = R.bgScene[0];
    mc._width = 111;
    mc._height = 80;
    R.initLibObj(mc);
    R.lib_bg.mc_obj.setMask(R.lib_bg.objMask);
    R.lib_bg.btnNext.onPress = function (this: any) {
      this._parent.mc.nextFrame();
      this._parent.txt.text = this._parent.mc._currentframe + "/" + this._parent.mc._totalframes;
      this._parent.mc.frame = this._parent.mc._currentframe;
    };
    R.lib_bg.btnPrev.onPress = function (this: any) {
      this._parent.mc.prevFrame();
      this._parent.txt.text = this._parent.mc._currentframe + "/" + this._parent.mc._totalframes;
      this._parent.mc.frame = this._parent.mc._currentframe;
    };
    R.lib_bg.txt.text = R.lib_bg.mc._currentframe + "/" + R.lib_bg.mc._totalframes;
  };

  // ------------------------------------------------------------------ object tools

  R.shrinkObject = function () {
    const o = R.objColl?._currObj;
    if (o != undefined) {
      if (isBubble(o.libName)) {
        if (o._xscale > 60) o._xscale -= R.tStep;
        else o._xscale = 60;
        if (o._yscale > 60) o._yscale -= R.tStep;
        else o._yscale = 60;
      } else {
        let dx = R.tStep;
        let dy = R.tStep;
        if (o._xscale < 0) dx = -1 * R.tStep;
        if (o._yscale < 0) dy = -1 * R.tStep;
        o._xscale -= dx;
        o._yscale -= dy;
        if (o._width < 20 || o._height < 20) {
          o._xscale += dx;
          o._yscale += dy;
        }
      }
      R.objColl.select(1, o);
      R.showProperties();
      R.updateTextfield();
    }
  };

  R.allowChange = function (obj: any) {
    const n = obj?.libName;
    return !!n && n.indexOf("bubble") < 0 && n.indexOf("input_voice") < 0 && n.indexOf("text") < 0;
  };

  R.updateTextfield = function () {};

  // ------------------------------------------------------------------ frames

  R.addFrame = function () {
    R.objColl?.addFrame();
    R.clearProperties();
    R.objColl?.clearAll();
    R.clearStage();
    R.updateFrameLabel("add");
  };

  R.deleteFrame = function () {
    G.deleting = 1;
    const oc = R.objColl;
    if (oc?._currFrameNum == 0 && oc?._totalFrameNum == 1) {
      R.promt1_mc.gotoAndPlay(2);
    } else if (oc?._currFrameNum >= 0 && oc?._totalFrameNum > 1) {
      R.clearProperties();
      oc.deleteFrame();
      if (oc.goPrevFrame() == true) {
        oc.clearAll();
        R.clearStage();
        R.showFrame();
        R.updateFrameLabel("delete");
      }
      R.clearProperties();
      if (oc.goNextFrame() == true) {
        oc.clearAll();
        R.clearStage();
        R.showFrame();
        R.updateFrameLabel();
      }
      R.clearProperties();
      if (oc.goPrevFrame() == true) {
        oc.clearAll();
        R.clearStage();
        R.showFrame();
        R.updateFrameLabel("prev");
      }
    }
    G.deleting = 0;
  };

  R.removeBubble = function () {
    removeMovieClip(R.bubble_prompt);
  };

  R.copyFrame = function () {
    R.objColl?.saveFrame();
    R.copyBuffer = R.objColl?._currFrameData;
  };

  R.pasteFrame = function () {
    if (R.objColl?._currFrameData == undefined) {
      if (R.objColl) R.objColl._currFrameData = R.copyBuffer;
      R.showFrame();
    } else {
      R.promt6_mc.gotoAndPlay(2);
    }
  };

  R.yesPasteFrame = function () {
    if (R.objColl) R.objColl._currFrameData = R.copyBuffer;
    R.showFrame();
  };

  R.goPrevFrame = function () {
    R.clearProperties();
    if (R.objColl?.goPrevFrame() == true) {
      R.objColl.clearAll();
      R.clearStage();
      R.showFrame();
      R.updateFrameLabel("prev");
    }
  };

  R.goNextFrame = function () {
    R.clearProperties();
    if (R.objColl?.goNextFrame() == true) {
      R.objColl.clearAll();
      R.clearStage();
      R.showFrame();
      R.updateFrameLabel();
    }
  };

  R.isExFile = function (s: any) {
    let r = false;
    for (R.i = 0; R.i < R.symbol.length; R.i++) if (String(s).indexOf(R.symbol[R.i]) >= 0) r = true;
    return r;
  };

  /** Rebuilds the stage from the saved records of the current frame. */
  R.showFrame = function (this: any) {
    R.clearStage();
    const data = R.objColl?._currFrameData;
    R.ownerCurrentFrameNumber = R.objColl?._currFrameNum;
    const placed: any[] = [];
    let od: any;
    let obj: any; // function-scoped, so the style arrows below act on the last object shown
    R.i = 0;
    while (R.i < data?.length) {
      const rec = data[R.i];
      od = R.mc_stage.getNextHighestDepth();
      if (rec?.libName?.indexOf(".") >= 0) {
        R.mc_stage.createEmptyMovieClip("stageMC" + od, od);
        R.mc_stage["stageMC" + od].createEmptyMovieClip("container_mc", od + 1);
        R.mc_stage["stageMC" + od].container_mc.loadMovie(rec.libName);
        obj = R.mc_stage["stageMC" + od];
        obj._x = rec.__x;
        obj._y = rec.__y;
        obj._rotation = rec.__rotation;
        obj._xscale = rec.__xScale;
        obj._yscale = rec.__yScale;
      } else if (rec?.libName?.indexOf("input_voice") >= 0) {
        od = Number(od) + Number(10);
        obj = R.mc_stage.attachMovie(rec.libName, "stageMC" + od, od, { _x: rec.__x, _y: rec.__y, SoundName: rec.SoundName });
        const parts = obj.SoundName?.split("\\");
        if (obj.txt) obj.txt.text = parts?.[parts.length - 1];
        const panel = R.mc_stage.attachMovie("mc_recordPanel", "mc_recordPanel" + od, R.mc_stage.getNextHighestDepth() + od);
        panel._x = obj._x;
        panel._y = obj._y;
        obj.currFrame = R.ownerCurrentFrameNumber;
        obj.od = od;
        obj.fileName = rec.fileName;
        obj.filePath = rec.filePath;
        panel.gotoAndStop(obj.filePath != undefined ? 3 : 2);
        panel.swapDepths(R.mc_stage.getNextHighestDepth());
        panel.owner = obj;
      } else {
        if (rec?.libName == "bgScene" || rec?.libName == "minor2") od = 1;
        else od = Number(od) + Number(10);
        obj = R.mc_stage.attachMovie(rec?.libName, "stageMC" + od, od, { _x: rec?.__x, _y: rec?.__y, _rotation: rec?.__rotation, _xscale: rec?.__xScale, _yscale: rec?.__yScale });
        if (rec?.libName == "minor1" || rec?.libName == "minor2") obj?.imgLoader_mc?.loadMovie(rec.fileName);
        if (rec?.libName?.indexOf("bubble_") >= 0 && obj) {
          R.newText = new clsText();
          obj.libName = rec.libName;
          obj.gotoAndStop(rec.__frameNum);
          R.newText.getTextInfo(obj, obj.getDepth(), false, rec.__x, rec.__y, rec.__w, rec.__h, rec.__xScale, rec.__yScale, rec.txt, rec.bld, rec.itl, rec.uln, rec.fnt, rec.siz, rec.clr, rec.bn, rec.bArr, rec.i_n, rec.iArr, rec.un, rec.uArr, rec.cn, rec.cArr, rec.__frameNum);
        }
      }
      if (obj) {
        obj.idx = R.i;
        placed.push(obj);
        obj.libName = rec?.libName;
        obj.fileName = rec?.fileName;
        obj.filePath = rec?.filePath;
        obj.gotoAndStop(rec?.__frameNum);
        obj.od = od;
        obj.oWidth = obj._width;
        obj.oHeight = obj._height;
        if (isBubble(obj.libName)) {
          obj.drag_btn.onPress = bubbleDragHandler(R);
          obj.btnNext.onPress = bubbleStepHandler(R, "next", () => obj, false);
          obj.btnPrev.onPress = bubbleStepHandler(R, "prev", () => obj, false);
        } else if (!isBubble(this?.libName)) {
          obj.onPress = function (this: any) {
            if (this.libName?.indexOf("input_voice") >= 0) {
              stopAllSounds();
              clearAs2Interval(R.intWait);
              if (this.waitStatus == true) {
                const n = this._name.substr(7);
                const p = R.mc_stage["mc_recordPanel" + n];
                if (p) {
                  p._x = R._xmouse - R.mc_stage._x - 3;
                  p._y = R._ymouse - R.mc_stage._y - 5;
                  p.swapDepths(R.mc_stage.getNextHighestDepth());
                  p._visible = true;
                  p.owner = this;
                }
                this.waitStatus = false;
              } else {
                this.waitStatus = true;
                clearAs2Interval(R.intWait);
                R.intWait = setAs2Interval(R.clearWait, 500, this);
              }
            }
            startDrag(this, 0);
            R.objColl.select(1, this);
            this.swapDepths(R.mc_stage.getNextHighestDepth());
            R.showProperties();
          };
        }
        if (isBubble(obj.libName)) {
          obj.drag_btn.onRelease = obj.drag_btn.onReleaseOutside = function () {
            stopDrag();
          };
        } else if (!isBubble(this?.libName)) {
          obj.onRelease = obj.onReleaseOutside = function (this: any) {
            if (this.libName?.indexOf("bubble_") >= 0) {
              const tf = this["bubbleText" + this._currentframe + "_txt"];
              Selection.setFocus(tf);
              const mid = tf?.length / 2;
              Selection.setSelection(mid, mid);
            }
            if (this.libName?.indexOf("input_voice") >= 0) {
              const n = this._name.substr(7);
              const p = R.mc_stage["mc_recordPanel" + n];
              if (p) {
                p._x = R._xmouse - R.mc_stage._x - 3;
                p._y = R._ymouse - R.mc_stage._y - 5;
                p.swapDepths(R.mc_stage.getNextHighestDepth());
                p._visible = true;
                p.owner = this;
              }
            }
            stopDrag();
            this.swapDepths(this.od);
            R.showProperties();
          };
        }
      }
      R.objColl?.populateCollection(placed);
      R.mc_stage.setMask(R.mc_stageMask);
      R.i++;
    }
  };

  R.clearStage = function () {
    for (const c of [...R.mc_stage.$children]) {
      removeMovieClip(c);
      if (c.getDepth() == -1) c._visible = false;
    }
  };

  R.playFrame = function () {
    if (R.objColl) R.objColl._currFrameNum = R.showFrameNum - 1;
    R.showFrame();
    R.checkPlayFrame();
    R.updateFrameNum();
    R.updateFrameLabel();
  };

  R.checkPlayFrame = function () {
    if (R.objColl?._currFrameNum >= Number(R.mc_playback?.txtEnd?.text - 1)) {
      R.showFrameNum = Number(R.mc_playback?.txtStart?.text) - 1;
    }
  };

  R.updateFrameNum = function () {
    if (R.showFrameNum <= R.objColl?._totalFrameNum) R.showFrameNum++;
    else R.showFrameNum = 1;
  };

  R.showProperties = function () {
    R.updateFrameLabel();
    R.objColl?.saveFrame();
  };

  // only reachable from mc_property, which does not exist in the shipped movie
  R.resetProperties = function () {
    const o = R.objColl?._currObj;
    if (o) o._rotation = 0;
    if (R.objColl) R.objColl._yscale = 100;
    if (o) {
      o._xscale = 100;
      o._width = o.oWidth;
      o._height = o.oHeight;
      o.swapDepths(o.od);
    }
  };

  R.clearProperties = function () {
    if (R.objColl) R.objColl._currObj = undefined;
  };

  R.textCleanUp = function (t: any) {
    if (t?.text == "undefined") return "";
    return undefined;
  };

  R.updateFrameLabel = function (action?: any) {
    const oc = R.objColl;
    if (R.txtFrameIndex) R.txtFrameIndex.text = "Frame: " + (oc?._currFrameNum + 1) + " of " + (oc?._totalFrameNum + 1);
    const total = action == "add" ? oc?._currFrameNum + 1 : oc?._totalFrameNum;
    R.txtFrameIndex1.text = oc?._currFrameNum + 1 + " / " + str(total);
  };

  // ------------------------------------------------------------------ imported pictures

  R.processImageURL = function (p: string) {
    for (let i = 0; i <= p.length - 1; i++) if (p.charAt(i) == "\\") R.intChar = i;
    return p.substr(R.intChar + 1);
  };

  R.setPath = function (pic: any) {
    R.pth = "data/data/media/" + pic;
  };
  R.getPath = function () {
    return R.pth;
  };
  R.addImageFile = function () {
    R.setPath(R.filePicArray[R.myPicNumber]);
    R.picFilePath = R.getPath();
    R.myPicFile = R.filePicArray[R.myPicNumber];
    R.myPicNumber++;
  };

  R.loadMinor1Image = async function (imageFile: string) {
    mdm.Input.Mouse.setCursor("HourGlass");
    const name = imageFile.substring(imageFile.lastIndexOf("\\") + 1, imageFile.lastIndexOf("."));
    const ext = imageFile.substr(imageFile.lastIndexOf(".") + 1);
    const dir = mdm.Application.path + "data\\media\\foreground\\";
    await mdm.FileSystem.copyFile(imageFile, dir + name + "." + ext);
    R.userPicList.push(dir + name + "." + ext);
    const escaped = mdm.String.replace(dir + name + "." + ext, "\\", "\\\\");
    R.processAndLoadImage1(dir + name + "." + ext, escaped);
    R.userPicNum = R.userPicList.length;
    R.lib_minor1.counter_txt.text = int(R.userPicNum) + "/" + R.userPicList.length;
    mdm.Input.Mouse.setCursor("Default");
  };

  R.processAndLoadImage1 = function (fileName: any, filePath?: any) {
    const mc = R.lib_minor1.mc_obj.minor1;
    if (fileName == undefined && filePath == undefined) {
      mc?.imgLoader_mc?.unloadMovie();
    } else if (mc) {
      mc.fileName = fileName;
      mc.filePath = filePath;
      mc.imgLoader_mc.loadMovie(fileName);
    }
  };

  R.processAndLoadImage2 = function (fileName: any, filePath?: any) {
    const mc = R.lib_minor2.mc_obj.minor2;
    if (fileName == undefined && filePath == undefined) {
      mc?.imgLoader_mc?.unloadMovie();
    } else if (mc) {
      mc.fileName = fileName;
      mc.filePath = filePath;
      mc.imgLoader_mc.loadMovie(fileName);
    }
  };

  /** Called from the image loaders' onClipEvent(data). */
  R.setPicSize = function (scope: any, isBg: any) {
    let target: number, ratio: any;
    switch (isBg) {
      case 0:
        scope._width = 86.8;
        scope._yscale = scope._xscale;
        scope._x = -40;
        scope._y = -40;
        break;
      case 1:
        scope._width = 110.8;
        scope._yscale = scope._xscale;
        scope._x = -55;
        scope._y = -36;
        break;
      case 2:
        scope._x = 226;
        scope._y = 231;
        break;
      case 3:
        if (scope._width > scope._height && scope._width != 700) {
          target = 700;
          ratio = target / scope._width;
        } else if (scope._height > scope._width && scope._height != 402) {
          target = 402;
          ratio = target / scope._height;
        }
        // a square image (or one already 700/402) leaves ratio undefined -> NaN, which Flash ignores
        scope._width = Math.round(scope._width * ratio);
        scope._height = Math.round(scope._height * ratio);
        break;
    }
    if (isBg == 3) {
      scope._parent.oWidth = scope._width;
      scope._parent.oHeight = scope._height;
    }
  };

  R.loadDummyImage = function () {
    R.bgFilePath = "data\\media\\background\\Sunset.jpg";
    R.bgPicList.push(R.bgFilePath);
    R.processAndLoadImage2(R.bgFilePath, R.bgFilePath);
    R.lib_minor2.counter_txt.text = int(R.bgPicNum + 1) + "/" + R.bgPicList.length;
    R.bgPicNum = R.bgPicNum + 1;
  };

  R.loadminor2Background = async function (imageFile: string) {
    mdm.Input.Mouse.setCursor("HourGlass");
    const name = imageFile.substring(imageFile.lastIndexOf("\\") + 1, imageFile.lastIndexOf("."));
    const ext = imageFile.substr(imageFile.lastIndexOf(".") + 1);
    const dir = mdm.Application.path + "data\\media\\background\\";
    if (ext.toLowerCase() == "jpg") {
      const size = await mdm.Image.getJpgSize(imageFile);
      let ratio = 1;
      if (size[0] > size[1] && size[0] != 700) ratio = 700 / size[0];
      else if (size[1] > size[0] && size[1] != 402) ratio = 402 / size[1];
      if (ratio != 1) {
        await mdm.Image.setJpgSize(imageFile, Math.round(size[0] * ratio), Math.round(size[1] * ratio), dir + name + ".bmp", 2);
        await mdm.Image.bmpToJpg(dir + name + ".bmp");
        await mdm.FileSystem.deleteFile(dir + name + ".bmp");
      } else {
        await mdm.FileSystem.copyFile(imageFile, dir + name + "." + ext);
      }
    } else {
      await mdm.FileSystem.copyFile(imageFile, dir + name + "." + ext);
    }
    R.bgPicList.push(dir + name + "." + ext);
    const escaped = mdm.String.replace(dir + name + "." + ext, "\\", "\\\\");
    R.processImageURL(escaped);
    R.processAndLoadImage2(dir + name + "." + ext, escaped);
    const mc = R.lib_minor2.mc_obj.minor2;
    if (mc) {
      mc.imageWidth = 0;
      mc.imageHeight = 0;
    }
    mdm.Input.Mouse.setCursor("Default");
    R.bgPicNum = R.bgPicList.length;
    R.lib_minor2.counter_txt.text = int(R.bgPicNum) + "/" + R.bgPicList.length;
  };

  R.positionRecordPanel = function () {
    R.mc_recordPanel._x = -324.6;
    R.mc_recordPanel._y = 508.4;
  };

  R.hide_FileBrowser = function () {
    mdm.FileExplorer.TreeView.hide();
    if (R.mcBrowser) {
      delete R.mcBrowser.onEnterFrame;
      R.mcBrowser._visible = 0;
    }
  };

  R.moveToClickSpot = function (obj: any) {
    obj._ox = obj._x;
    obj._oy = obj._y;
    obj._tx = R._xmouse;
    obj._ty = R._ymouse;
    obj.step = 5;
  };

  R.doNotExport = function () {
    if (R.objColl?.checkData() == 0 || R.objColl?.checkData() == undefined) {
      R.promt7_mc.gotoAndPlay(2);
      R.export = false;
    } else {
      R.export = true;
    }
  };

  R.isSceneEmpty = function () {
    return R.objColl?.checkData() == 0 || R.objColl?.checkData() == undefined;
  };

  R.finishRecording = function (_obj: any) {
    const p = R.mc_recordPanel;
    if (p.fileName) p.fileName.text = "";
    if (p.btnRecordStop) p.btnRecordStop._visible = 0;
    if (p.btnPlay) p.btnPlay.enabled = 0;
    if (p.btnSave) p.btnSave._visible = 0;
    p._visible = 0;
    R.hide_FileBrowser();
  };

  R.minor2Loaded = function (mc: any) {
    mc._parent._x = mc._parent._parent._parent._x;
    mc._parent._y = mc._parent._parent._parent._y;
    R.objColl?.saveFrame();
  };

  R.minor1Loaded = function (_mc: any) {
    R.objColl?.saveFrame();
  };

  R.clearMasterMediaFolder = async function () {
    for (const sub of ["data\\media\\background\\", "data\\media\\foreground\\", "data\\media\\"]) {
      const dir = mdm.Application.path + sub;
      const files = await mdm.FileSystem.getFileList(dir, "*.*");
      for (const f of files) await mdm.FileSystem.deleteFile(dir + f);
    }
  };

  // ------------------------------------------------------------------ save / open

  R.doExport = async function (saveAction: any) {
    R.saveAction = String(saveAction);
    R.doNotExport();
    if (R.export == true) await R.removeCommas();
  };

  R.removeCommas = async function () {
    let xml = "<?xml version='1.0' ?>\r\n<frames>\r\n";
    // holes (frames that never had objects) become the text "undefined", as in Flash
    for (let i = 0; i < G.exportXMLArray.length; i++) xml += str(G.exportXMLArray[i]);
    xml += "</frames>";
    while ((await R.processPlayer(xml)) == "RE-DO") {
      /* ask again */
    }
  };

  R.processPlayer = async function (newString: string) {
    G._newString = newString;
    let target: any;
    const fs = mdm.FileSystem;
    const bf = mdm.Dialogs.BrowseFile;
    if (R.csMakerClass.saveFilePath == "") bf.defaultDirectory = mdm.System.Paths.personal;
    if (R.saveAction == "SaveAs" || R.csMakerClass.saveFilePath == "") {
      bf.creatorCode = "application/x-mif|application/binhex40";
      bf.filterList = "*.html";
      bf.buttonText = "Save ";
      bf.title = "Save Your Cartoon Story";
      bf.defaultFilename = "untitled.html";
      bf.allowMultiple = false;
      bf.mode = "save";
      target = await bf.show();
      if (target == "false") return "CANCELLED";
    } else {
      target = R.csMakerClass.saveFilePath;
    }
    if ((await fs.folderExists(target)) == false) {
      const dataDir = target.substr(0, target.lastIndexOf("\\") + 1) + "data";
      if (await fs.folderExists(dataDir)) {
        await R.prompt("The folder you selected already contains another Cartoon Story.\nPlease choose another folder");
        return "RE-DO";
      }
      const dir = target.substr(0, target.lastIndexOf("\\") + 1);
      let name = target.substr(target.lastIndexOf("\\") + 1, target.length);
      const dot = name.indexOf(".");
      if (dot > -1) name = name.substr(0, dot);
      if (name == undefined || name.length < 1 || name == "") {
        await mdm.Dialogs.prompt("Please enter a folder name.");
      } else {
        G.newFolder = dir + "" + name;
        if (dir != "false") {
          if ((await fs.folderExists(G.newFolder)) != false) {
            await mdm.Dialogs.prompt("A folder with this name already exists.\nPlease try another name.");
            return "RE-DO";
          }
          R.csMakerClass.saveFilePath = G.newFolder;
          mdm.Forms.MainForm.title = R.csMakerClass.saveFilePath.substring(R.csMakerClass.saveFilePath.lastIndexOf("\\") + 1, 999) + " - " + R.applicationTitle;
          await R.doSave(G._newString);
        }
      }
    } else {
      // "Save" over an existing story wipes its folder and writes it again from scratch
      await fs.deleteFolder(target, "noask");
      G.newFolder = target;
      await R.doSave(G._newString);
    }
    return "OK";
  };

  R.doSave = async function (theXMLString: string) {
    await R.findUsedMediaFiles(theXMLString);
    R.saver_mc.play();
    mdm.Input.Mouse.setCursor("HourGlass");
    G.StoryDataCheckSum = R.csMakerClass.calcMD5(String(G.exportXMLArray));
    R.onEnterFrame = R.transferBetweenData;
  };

  R.findUsedMediaFiles = async function (s: string) {
    G.usedImg1 = [];
    G.usedImg2 = [];
    G.usedSnd = [];
    G.filesImg1 = [];
    G.filesImg2 = [];
    G.filesSnd = [];
    let doc: any = new XML();
    doc.ignoreWhite = true;
    doc.parseXML(s);
    R.xmlDNode = doc.childNodes[0];
    const ap = mdm.Application.path;
    for (const f of await mdm.FileSystem.getFileList(ap + "data\\media\\background\\", "*.*")) G.filesImg2.push(f);
    for (const f of await mdm.FileSystem.getFileList(ap + "data\\media\\foreground\\", "*.*")) G.filesImg1.push(f);
    for (const f of await mdm.FileSystem.getFileList(ap + "data\\media\\", "*.mp3")) G.filesSnd.push(f);
    const frames = R.xmlDNode?.childNodes ?? [];
    const tail = (v: string) => v.substring(v.lastIndexOf("/") + 1, v.length);
    for (let f = 0; f <= frames.length - 1; f++) {
      const objs = frames[f].childNodes;
      for (let o = 0; o <= objs.length - 1; o++) {
        const node = objs[o];
        let v: string;
        switch (node.attributes.name) {
          case "minor1":
            v = tail(nodesText(node.childNodes[0]?.childNodes));
            if (!G.usedImg1.includes(v)) G.usedImg1.push(v);
            break;
          case "minor2":
            v = tail(nodesText(node.childNodes[0]?.childNodes));
            if (!G.usedImg2.includes(v)) G.usedImg2.push(v);
            break;
          case "input_voice":
          case "input_voice2":
            for (const p of node.childNodes) {
              if (p.attributes.type == "filePath") {
                v = tail(nodesText(p.childNodes));
                if (!G.usedSnd.includes(v)) G.usedSnd.push(v);
              }
            }
        }
      }
    }
    doc = null;
  };

  /** Runs one frame after Save: writes the story folder. */
  R.transferBetweenData = async function () {
    delete R.onEnterFrame;
    const fs = mdm.FileSystem;
    const ap = mdm.Application.path;
    const nf = G.newFolder;
    if (!(await fs.folderExists(nf))) R.mkNewFolder = await fs.makeFolder(nf);
    await fs.copyFile(ap + "player.html", nf + "\\" + nf.substring(nf.lastIndexOf("\\") + 1, 999) + ".html");
    await fs.makeFolder(nf + "\\data");
    await fs.makeFolder(nf + "\\data\\media");
    await fs.makeFolder(nf + "\\data\\media\\foreground");
    await fs.makeFolder(nf + "\\data\\media\\background");
    await fs.copyFile(ap + "data\\player.swf", nf + "\\data\\player.swf");
    // the Flash player can no longer run, so stories also get the HTML5 port of player.swf
    await fs.copyFolder(ap + "data\\player", nf + "\\data\\player");
    for (const s of G.usedSnd) await fs.copyFile(ap + "data\\media\\" + s, nf + "\\data\\media\\" + s);
    for (const s of G.usedImg1) await fs.copyFile(ap + "data\\media\\foreground\\" + s, nf + "\\data\\media\\foreground\\" + s);
    for (const s of G.usedImg2) await fs.copyFile(ap + "data\\media\\background\\" + s, nf + "\\data\\media\\background\\" + s);
    await fs.saveFileUnicode(nf + "\\data\\export.xml", G._newString);
    // browsers block reading export.xml from file://, so the HTML5 player can also read this copy
    await fs.saveFileUtf8(nf + "\\data\\export.js", "window.CSM_EXPORT_XML = " + JSON.stringify(G._newString) + ";\n");
    R.saver_mc.gotoAndStop(1);
    mdm.Input.Mouse.setCursor("Default");
    if (R.saveAction == "New") await R.ResetStoryData();
    if (R.saveAction == "Quit") await R.quitStoryMaker();
    if (R.saveAction == "Open") await R.openExistingStory();
    if (R.saveAction == "Preview") R.doPreview();
  };

  R.ResetStoryData = async function () {
    R.csMakerClass = new CsMaker(R);
    R.csMakerClass.saveFilePath = "";
    mdm.Forms.MainForm.title = R.applicationTitle;
    G.xmlDataNode = new XML("<?xml version='1.0' ?><frames><frame></frame></frames>");
    G.xmlDataNode.ignoreWhite = true;
    G.xmlDataNode = G.xmlDataNode.childNodes[0];
    G._editCSMaker = true;
    G._sign = 1;
    await R.resetVariables();
    R.populateCS(G._sign);
  };

  R.openExistingStory = async function () {
    if ((await R.LoadStoryFromFile()) == true) {
      mdm.Input.Mouse.setCursor("HourGlass");
      R.loader_mc?.play();
      R.csMakerClass = new CsMaker(R);
      R.csMakerClass.saveFilePath = R.loadFilePath;
      const p = R.csMakerClass.saveFilePath;
      if (p.charAt(p.length - 1) == "\\") R.csMakerClass.saveFilePath = p.substring(0, p.length - 1);
      const sp = R.csMakerClass.saveFilePath;
      mdm.Forms.MainForm.title = sp.substring(sp.lastIndexOf("\\") + 1, 999) + " - " + R.applicationTitle;
      G.xmlDataNode = new XML();
      G.xmlDataNode.ignoreWhite = true;
      G.xmlDataNode.parseXML(G.xmlData);
      G.xmlDataNode = G.xmlDataNode.childNodes[0];
      G._editCSMaker = true;
      G._sign = 1;
      await R.resetVariables();
      await R.clearMasterMediaFolder();
      R.populateCS(G._sign);
      await R.findUsedMediaFiles(G.xmlData);
      await R.loadImageAndSoundLibraries(R.csMakerClass.saveFilePath);
      R.loader_mc?.gotoAndStop(1);
      mdm.Input.Mouse.setCursor("Default");
    }
  };

  R.loadImageAndSoundLibraries = async function (from: string) {
    const ap = mdm.Application.path;
    const fs = mdm.FileSystem;
    for (const s of G.usedSnd) await fs.copyFile(from + "\\data\\media\\" + s, ap + "data\\media\\" + s);
    for (const s of G.usedImg1) {
      await fs.copyFile(from + "\\data\\media\\foreground\\" + s, ap + "data\\media\\foreground\\" + s);
      R.userPicList.push(ap + "data\\media\\foreground\\" + s);
    }
    if (R.userPicList.length > 0) {
      R.processAndLoadImage1(R.userPicList[0], mdm.String.replace(R.userPicList[0], "\\", "\\\\"));
      R.userPicNum = 1;
    }
    R.lib_minor1.counter_txt.text = int(R.userPicNum) + "/" + R.userPicList.length;
    for (const s of G.usedImg2) {
      await fs.copyFile(from + "\\data\\media\\background\\" + s, ap + "data\\media\\background\\" + s);
      R.bgPicList.push(ap + "data\\media\\background\\" + s);
    }
    if (R.bgPicList.length > 0) {
      R.processAndLoadImage2(R.bgPicList[0], mdm.String.replace(R.bgPicList[0], "\\", "\\\\"));
      R.bgPicNum = 1;
    }
    R.lib_minor2.counter_txt.text = int(R.bgPicNum) + "/" + R.bgPicList.length;
  };

  R.doPreview = function () {
    const p = R.csMakerClass.saveFilePath;
    mdm.System.exec(p + "\\" + p.substring(p.lastIndexOf("\\") + 1, 999) + ".html");
  };

  R.quitStoryMaker = async function () {
    await R.clearMasterMediaFolder();
    mdm.Application.exit();
  };

  R.preQuitStoryMaker = async function () {
    if (String(G.StoryDataCheckSum) == R.csMakerClass.calcMD5(String(G.exportXMLArray))) {
      if (await mdm.Application.promptModal("ask", "Are you sure you want to Exit\nCartoon Story Maker?", "yesno", "confirm")) {
        await R.quitStoryMaker();
      }
    } else {
      const r = await mdm.Dialogs.promptModal("The current story has not been saved. Would you like to save it now? ", "yesno", "confirm");
      if (r == true) await R.doExport("Quit");
      else await R.quitStoryMaker();
    }
  };

  R.LoadStoryFromFile = async function () {
    const bf = mdm.Dialogs.BrowseFolder;
    bf.defaultDirectory = R.lastLoadFilepath == "" ? mdm.System.Paths.personal : R.lastLoadFilepath;
    bf.title = "Browse for Cartoon Story Folder";
    const picked = await bf.show();
    if (picked == "false") return false;
    R.lastLoadFilepath = picked.substr(0, picked.length - 1);
    R.lastLoadFilepath = R.lastLoadFilepath.substr(0, R.lastLoadFilepath.lastIndexOf("\\") + 1);
    const dir = picked.substr(0, picked.lastIndexOf("\\") + 1);
    R.loadFilePath = dir;
    G.appPath = dir + "\\data\\";
    const files = await mdm.FileSystem.getFileList(G.appPath, "*.xml");
    if (files.length == 0) {
      await mdm.Dialogs.prompt("The folder you selected does not contain a Cartoon Story");
      return false;
    }
    // only the first .xml file is examined
    if (files[0] == "export.xml") {
      G.xmlData = await mdm.FileSystem.loadFileUnicode(G.appPath + files[0]);
      return true;
    }
    await mdm.Dialogs.prompt("The folder you selected does not contain a Cartoon Story");
    return false;
  };

  R.prompt = function (s: any) {
    return mdm.Dialogs.prompt(s);
  };

  // ------------------------------------------------------------------ frame code

  R.stop();
  Stage.showMenu = false;
  R.txFormat = new TextFormat();
  R.ml = {};
  R.minFontSize = 10;
  R.userPicList = [];
  R.bgPicList = [];
  R.userPicNum = 0;
  R.bgPicNum = 0;
  G.currFrameNum = 1;
  G.totalFrameNum = 1;
  G.exportXMLArray = [];
  R.tempXMLArray = [];
  R.tStep = 5;
  R.showFrameNum = 1;
  R.isPlayBack = false;
  R.lastLoadFilepath = "";
  R.lastImageLoadFilepath = "";
  R.lastSoundLoadFilepath = "";
  R.saveAction = "";
  R.AccentPanel._visible = false;
  R.symbol = [".", "/", "\\"];
  R.resetVariables();
  R.initBG();
  R.initBubbles();
  R.loadPersonalLibrary();
  R.attachMainCharacters();
  R.populateCS(G._sign);
  // the stage background is named "mc_stage_bg_" in the movie, so this handler is never attached
  if (R.mc_stage.mc_stage_bg) {
    R.mc_stage.mc_stage_bg.onPress = function (this: any) {
      R.objColl?.select(0, R.objColl._currObj);
    };
  }

  const tooltip = (btn: any, text: string) => {
    btn.onRollOver = function () {
      R.txtBtn.text = text;
    };
    btn.onRollOut = function () {
      R.txtBtn.text = "";
    };
  };
  const holdRepeat = (btn: any, each: () => void) => {
    btn.onPress = function () {
      R.onEnterFrame = each;
    };
    btn.onRelease = btn.onReleaseOutside = function () {
      delete R.onEnterFrame;
    };
  };

  holdRepeat(R.btnEnlarge, function () {
    const o = R.objColl?._currObj;
    if (o != undefined) {
      if (o._xscale >= 0) o._xscale += R.tStep;
      else o._xscale -= R.tStep;
      if (o._yscale >= 0) o._yscale += R.tStep;
      else o._yscale -= R.tStep;
      R.objColl.select(1, o);
      R.showProperties();
      R.updateTextfield();
    }
  });
  tooltip(R.btnEnlarge, "Enlarge Object");

  R.btnShrink.onPress = function () {
    R.onEnterFrame = R.shrinkObject;
    R.shrinkObject();
  };
  R.btnShrink.onRelease = R.btnShrink.onReleaseOutside = function () {
    delete R.onEnterFrame;
  };
  tooltip(R.btnShrink, "Shrink Object");

  holdRepeat(R.btnRotate_L, function () {
    const o = R.objColl?._currObj;
    if (o != undefined && R.allowChange(o)) {
      o._rotation -= R.tStep;
      R.objColl.select(1, o);
      R.showProperties();
    }
  });
  tooltip(R.btnRotate_L, "Rotate Left");

  holdRepeat(R.btnRotate_R, function () {
    const o = R.objColl?._currObj;
    if (o != undefined && R.allowChange(o)) {
      o._rotation += R.tStep;
      R.objColl.select(1, o);
      R.showProperties();
    }
  });
  tooltip(R.btnRotate_R, "Rotate Right");

  R.btnFlip_H.onPress = function () {
    const o = R.objColl?._currObj;
    if (!o) return;
    if (o.savedXPos == undefined) o.savedXPos = o._x;
    if (R.allowChange(o)) {
      o._xscale *= -1;
      o._rotation *= -1;
      R.showProperties();
    }
    if (o.libName == "minor1" || o.libName == "minor2") {
      if (o._xscale < 0) o._x += o._width;
      else if (o._xscale >= 0 && o._x != o.savedXPos) o._x = o.savedXPos;
      R.objColl.saveFrame();
    }
  };
  tooltip(R.btnFlip_H, "Flip Horizontal");

  R.btnFlip_V.onPress = function () {
    const o = R.objColl?._currObj;
    if (!o) return;
    if (o.savedYPos == undefined) o.savedYPos = o._y;
    if (R.allowChange(o)) {
      o._yscale *= -1;
      o._rotation *= -1;
      R.showProperties();
    }
    if (o.libName == "minor1" || o.libName == "minor2") {
      if (o._yscale < 0) o._y += o._height;
      else if (o._yscale >= 0 && o._y != o.savedYPos) o._y = o.savedYPos;
      R.objColl.saveFrame();
    }
  };
  tooltip(R.btnFlip_V, "Flip Vertical");

  const rememberDeleted = (o: any) => {
    R.DeletedFrame = R.objColl?._currFrameNum;
    R.restoreObject = [];
    R.restoreObject[0] = String(o);
    R.restoreObject[1] = o?.getDepth();
    R.restoreObject[2] = o?.fileName;
    R.restoreObject[3] = o?.filePath;
    R.restoreObject[4] = o?._currentframe;
    R.restoreObject[5] = o?.libName;
    R.restoreObject[6] = o?._x;
    R.restoreObject[7] = o?._y;
    R.restoreObject[8] = o?._xscale;
    R.restoreObject[9] = o?._yscale;
    R.restoreObject[10] = o?.oWidth;
    R.restoreObject[11] = o?.oHeight;
    R.restoreObject[12] = o?._rotation;
    R.restoreObject[13] = o?.["bubbleText" + o?._currentframe + "_txt"]?.text;
    R.restoreObject[14] = o?.format?.bold;
    R.restoreObject[15] = o?.format?.italic;
    R.restoreObject[16] = o?.format?.underline;
    R.restoreObject[17] = o?.format?.font;
    R.restoreObject[18] = o?.format?.size;
    R.restoreObject[19] = str(o?.format?.color);
  };

  R.myDeleteListener = {
    onKeyDown() {
      const o = R.objColl?._currObj;
      if (o != undefined && Key.isDown(46) && R.disabledRecording_mc._currentframe == 1) {
        rememberDeleted(o);
        R.objDeleted = true;
        if (o.od != undefined) {
          removeMovieClip(R.mc_stage["mc_recordPanel" + o.od]);
          removeMovieClip(R.mc_stage["bubbleTextMc" + o.od]);
          removeMovieClip(o);
          R.objColl.deleteObj(o);
          R.objColl.deleteObj(R.mc_stage["bubbleTextMc" + o.od]);
        } else {
          removeMovieClip(o);
          R.objColl.deleteObj(o);
        }
      }
    },
  };
  Key.addListener(R.myDeleteListener);

  R.btnDeleteObj.onPress = function () {
    const o = R.objColl?._currObj;
    rememberDeleted(o);
    if (o?.od != undefined) removeMovieClip(R.mc_stage["mc_recordPanel" + o.od]);
    R.objColl?.deleteObj(o);
    R.objDeleted = true;
  };
  tooltip(R.btnDeleteObj, "Delete Object");

  R.btnUndoDeleteObj.onPress = function () {
    if (R.DeletedFrame == R.objColl?._currFrameNum && R.objDeleted == true) {
      R.restoreDeletedMovieClip(R.restoreObject);
    }
  };
  tooltip(R.btnUndoDeleteObj, "Undo Delete");

  tooltip(R.btnDepth_Down, "Send behind");
  R.btnDepth_Down.onPress = function () {
    const o = R.objColl?._currObj;
    if (o?.libName != "bgScene" && o?.libName != "minor2") {
      const dm = R.objColl?._depthManager ?? [];
      for (R.i = 1; R.i < dm.length; R.i++) {
        if (o == dm[R.i]) {
          if (dm[R.i - 1]?.getDepth() != 1) {
            o.swapDepths(dm[R.i - 1]);
            dm[R.i - 1].od = dm[R.i - 1].getDepth();
            dm[R.i].od = dm[R.i].getDepth();
            dm[R.i] = dm[R.i - 1];
            dm[R.i - 1] = o;
            R.objColl._depthManager = dm;
          }
          break;
        }
      }
      R.showProperties();
    }
  };

  tooltip(R.btnDepth_up, "Bring forward");
  R.btnDepth_up.onPress = function () {
    const o = R.objColl?._currObj;
    if (o?.libName != "bgScene" && o?.libName != "minor2") {
      const dm = R.objColl?._depthManager ?? [];
      for (R.i = 0; R.i < dm.length; R.i++) {
        if (o == dm[R.i]) {
          if (dm[R.i + 1]?.getDepth() != 1) {
            o.swapDepths(dm[R.i + 1]);
            if (dm[R.i + 1]) dm[R.i + 1].od = dm[R.i + 1].getDepth();
            dm[R.i].od = dm[R.i].getDepth();
            dm[R.i] = dm[R.i + 1];
            if (R.i == dm.length - 1) dm[R.i] = o;
            else dm[R.i + 1] = o;
            R.objColl._depthManager = dm;
            break;
          }
        }
      }
    }
    R.showProperties();
  };

  R.btnAddFrame.onPress = function () {
    if (R.objColl?.checkData() == undefined) {
      R.promt3_mc.gotoAndPlay(2);
    } else {
      R.addFrame();
      G.xmlString21 = "";
    }
  };
  R.btnCopyFrame.onPress = function () {
    R.copyFrame();
  };
  R.btnPasteFrame.onPress = function () {
    R.pasteFrame();
  };
  R.btnDeleteFrame.onPress = function () {
    R.promt5_mc.gotoAndPlay(2);
  };
  R.btnPrevFrame.onPress = function () {
    R.promt2_mc.gotoAndStop(1);
    R.goPrevFrame();
  };
  R.btnNextFrame.onPress = function () {
    const oc = R.objColl;
    if (oc?._currFrameNum == oc?._totalFrameNum - 1) R.promt2_mc.gotoAndPlay(2);
    else if (oc?._currFrameNum == undefined) R.promt4_mc.gotoAndPlay(2);
    else R.goNextFrame();
  };

  // there is no panel_export instance in the shipped movie, so these lines did nothing
  if (R.panel_export) {
    R.panel_export.od = R.panel_export.getDepth();
    if (R.panel_export.btn) {
      R.panel_export.btn.onPress = function (this: any) {
        if (this._parent.getDepth() == this._parent.od) {
          R.objColl?.saveFrame();
          this._parent.swapDepths(R.getNextHighestDepth());
        }
      };
    }
  }
  R.panel_frame.btn.onPress = function () {
    if (R.panel_export && R.panel_export.getDepth() != R.panel_export.od) R.panel_export.swapDepths(R.panel_export.od);
  };

  // arrow keys: the original tests `_currObj._libName` (a typo for libName), which is always
  // undefined, so this listener never moves anything
  R.myListener = {
    onKeyDown() {
      const o = R.objColl?._currObj;
      if (o != undefined && o._libName?.indexOf("text") < 0) {
        if (!Key.isDown(46)) {
          if (Key.isDown(37)) o._x -= 1;
          else if (Key.isDown(39)) o._x += 1;
          else if (Key.isDown(38)) o._y -= 1;
          else if (Key.isDown(40)) o._y += 1;
          R.showProperties();
        }
        R.objColl.select(1, o);
      }
    },
    onKeyUp() {},
  };
  Key.addListener(R.myListener);
  // the original builds a mouse-wheel listener but never registers it with Mouse.addListener

  R.filePicArray = ["DSC00033.JPG", "DSC00031.JPG", "DSC00027.JPG", "DSC00022.JPG", "DSC00020.JPG", "DSC00018.JPG", "DSC00016.JPG", "DSC00010.JPG", "DSC00008.JPG", "DSC00002.JPG"];
  R.myPicNumber = 0;

  /** Shared by the foreground/background "Browse" buttons. */
  const pickImages = async (title: string) => {
    const bf = mdm.Dialogs.BrowseFile;
    bf.title = title;
    bf.filterList = ".jpg, .gif, .png|*.jpg;*.png;*.gif";
    bf.defaultFilename = "";
    bf.buttonText = "Open";
    bf.dialogText = "Select one or more images to import";
    bf.allowMultiple = true;
    let ok = false;
    let files: any;
    while (!ok) {
      files = await bf.show();
      if (files == "false") return undefined;
      ok = true;
      for (const f of files) {
        if (!(await mdm.FileSystem.fileExists(f))) {
          ok = false;
          await mdm.Dialogs.promptAdv("File not found.\nPlease select the file again.", "error");
          break;
        }
      }
    }
    return files as string[];
  };
  const fileName = (p: any) => (p == undefined ? undefined : String(p).substring(String(p).lastIndexOf("\\") + 1, 999));

  R.lib_minor1.browse_btn.onRelease = async function () {
    const files = await pickImages("Import foreground image");
    if (!files) return;
    for (const f of files) {
      R.bgFound = false;
      // the duplicate check walks bgPicList's length but compares against userPicList
      for (R.bgInc = 0; R.bgInc < R.bgPicList.length; R.bgInc++) {
        if (fileName(R.userPicList[R.bgInc]) == fileName(f)) {
          await R.prompt("The image '" + fileName(f) + "' cannot be loaded, because there is already an image with the same name in your library.");
          R.bgFound = true;
          break;
        }
      }
      if (R.bgFound == false) await R.loadMinor1Image(f);
    }
  };

  R.lib_minor1.deletePic_btn.onRelease = function () {
    if (R.userPicList.length >= 1) {
      R.userPicList.splice(Number(R.userPicNum - 1), 1);
      R.userPicNum = R.userPicNum - 1;
      if (R.userPicNum >= 1) {
        R.processAndLoadImage1(R.userPicList[R.userPicNum - 1], R.userPicList[R.userPicNum - 1]);
      } else if (R.userPicNum == 0 && R.userPicList.length == 1) {
        R.userPicNum = R.userPicNum + 1;
        R.processAndLoadImage1(R.userPicList[R.userPicNum - 1], R.userPicList[R.userPicNum - 1]);
      } else if (R.userPicNum == 0 && R.userPicList.length > 1) {
        R.processAndLoadImage1(R.userPicList[R.userPicNum], R.userPicList[R.userPicNum]);
        R.userPicNum = R.userPicNum + 1;
      } else if (R.userPicNum == 0 && R.userPicList.length == 0) {
        R.processAndLoadImage1(undefined, undefined);
      }
      R.lib_minor1.counter_txt.text = int(R.userPicNum) + "/" + R.userPicList.length;
    }
  };
  R.lib_minor1.btnPrev.onRelease = function () {
    if (R.userPicNum >= 2) {
      R.userPicNum = R.userPicNum - 1;
      R.processAndLoadImage1(R.userPicList[R.userPicNum - 1], R.userPicList[R.userPicNum - 1]);
      R.lib_minor1.counter_txt.text = int(R.userPicNum) + "/" + R.userPicList.length;
    }
  };
  R.lib_minor1.btnNext.onRelease = function () {
    if (R.userPicNum < R.userPicList.length) {
      R.userPicNum = R.userPicNum + 1;
      R.processAndLoadImage1(R.userPicList[R.userPicNum - 1], R.userPicList[R.userPicNum - 1]);
      R.lib_minor1.counter_txt.text = int(R.userPicNum) + "/" + R.userPicList.length;
    }
  };

  R.lib_minor2.btnBrowse.onRelease = async function () {
    const files = await pickImages("Import background image");
    if (!files) return;
    for (const f of files) {
      R.bgFound = false;
      for (R.bgInc = 0; R.bgInc < R.bgPicList.length; R.bgInc++) {
        if (fileName(R.bgPicList[R.bgInc]) == fileName(f)) {
          await R.prompt("The image '" + fileName(f) + "' cannot be loaded, because there is already an image with the same name in your library.");
          R.bgFound = true;
          break;
        }
      }
      if (R.bgFound == false) await R.loadminor2Background(f);
    }
  };

  R.lib_minor2.deleteBg_btn.onRelease = function () {
    if (R.bgPicList.length >= 1) {
      R.bgPicList.splice(Number(R.bgPicNum - 1), 1);
      R.bgPicNum = R.bgPicNum - 1;
      if (R.bgPicNum >= 1) {
        R.processAndLoadImage2(R.bgPicList[R.bgPicNum - 1], R.bgPicList[R.bgPicNum - 1]);
      } else if (R.bgPicNum == 0 && R.bgPicList.length == 1) {
        R.bgPicNum = R.bgPicNum + 1;
        R.processAndLoadImage2(R.bgPicList[R.bgPicNum - 1], R.bgPicList[R.bgPicNum - 1]);
      } else if (R.bgPicNum == 0 && R.bgPicList.length > 1) {
        R.processAndLoadImage2(R.bgPicList[R.bgPicNum], R.bgPicList[R.bgPicNum]);
        R.bgPicNum = R.bgPicNum + 1;
      } else if (R.bgPicNum == 0 && R.bgPicList.length == 0) {
        R.processAndLoadImage2(undefined, undefined);
      }
      R.lib_minor2.counter_txt.text = int(R.bgPicNum) + "/" + R.bgPicList.length;
    }
  };
  R.lib_minor2.btnPrev.onRelease = function () {
    if (R.bgPicNum >= 2) {
      R.bgPicNum = R.bgPicNum - 1;
      R.processAndLoadImage2(R.bgPicList[R.bgPicNum - 1], R.bgPicList[R.bgPicNum - 1]);
      R.lib_minor2.counter_txt.text = int(R.bgPicNum) + "/" + R.bgPicList.length;
    }
  };
  R.lib_minor2.btnNext.onRelease = function () {
    if (R.bgPicNum < R.bgPicList.length) {
      R.bgPicNum = R.bgPicNum + 1;
      R.processAndLoadImage2(R.bgPicList[R.bgPicNum - 1], R.bgPicList[R.bgPicNum - 1]);
      R.lib_minor2.counter_txt.text = int(R.bgPicNum) + "/" + R.bgPicList.length;
    }
  };

  R.btnAccentPanel.onRelease = function () {
    R.AccentPanel._visible = true;
  };

  R.minor2CallbacksObj = { onLoadInit: R.minor2Loaded };
  R.minor2Loader = new MovieClipLoader();
  R.minor2Loader.addListener(R.minor2CallbacksObj);
  R.minor1CallbacksObj = { onLoadInit: R.minor1Loaded };
  R.minor1Loader = new MovieClipLoader();
  R.minor1Loader.addListener(R.minor1CallbacksObj);

  const unchanged = () => String(G.StoryDataCheckSum) == R.csMakerClass.calcMD5(String(G.exportXMLArray));

  R.NewBtn.onRelease = async function () {
    if (R.objColl?.checkData() == 0 || R.objColl?.checkData() == undefined) return;
    if (!unchanged()) {
      if (!(await mdm.Dialogs.promptModal("This will close the current story.  Proceed?", "yesno", "confirm"))) return;
    }
    if (unchanged()) await R.ResetStoryData();
    else if ((await mdm.Dialogs.promptModal("Do you want to save the current changes?", "yesno", "confirm")) == true) await R.doExport("New");
    else await R.ResetStoryData();
  };

  R.openBtn.onRelease = async function () {
    if (unchanged()) {
      await R.openExistingStory();
    } else {
      if (!(await mdm.Dialogs.promptModal("This will close the current story.  Proceed?", "yesno", "confirm"))) return;
      const r = await mdm.Dialogs.promptModal("The current story has not been saved. Would you like to save it now? ", "yesno", "confirm");
      if (r == true) await R.doExport("Open");
      else await R.openExistingStory();
    }
  };

  R.SaveBtn.onRelease = function () {
    R.doExport("Save");
  };
  R.SaveAsBtn.onRelease = function () {
    R.doExport("SaveAs");
  };
  R.PreviewBtn.onRelease = async function () {
    if (unchanged()) {
      R.doPreview();
    } else if ((await mdm.Dialogs.promptModal("You must save the Cartoon Story before it can be previewed\nDo you want to save and preview your story now?", "yesno", "confirm")) == true) {
      await R.doExport("Preview");
    }
  };

  mdm.Application.onAppExit = R.preQuitStoryMaker;
  mdm.Application.enableExitHandler();
  R.QuitBtn.onRelease = R.preQuitStoryMaker;
  R.loadFilePath = "";
  R.HelpBtn.onRelease = function () {
    // the original says "CSM_Help"; the folder is CSM_help, which matters on case-sensitive disks
    mdm.System.exec(mdm.Application.path + "CSM_help\\default.htm");
  };
}
