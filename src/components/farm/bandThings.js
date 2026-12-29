/* ====================================================================
   BAND THINGS — what the musicians play, and what they wear on their heads
   --------------------------------------------------------------------
   Framework-free. Everything here is painted once (`bandThings()`) and then
   pasted into the puppets that hold it. The hats exist at every angle, since
   they are thrown into the air when a song is solved.
   ==================================================================== */

import { BARN, LEAF, STRAW, TIN, WOOD } from "./palette.js";
import { createPuppet, material, turned } from "./bandPuppet.js";

export const TINWARE = material([...TIN, "#445863"], "#2c3b46");
export const PLANK = material(WOOD, "#3a2012");
export const STRAWY = material([...STRAW.slice(0, 4), "#8a5518"], "#6f4312");
export const RED = material([BARN[0], "#e24a38", "#b9312b", "#8b2222", "#661a1c"], "#481416");
export const PALE = material(["#fffaf0", "#fbf3e4", "#dfd1bb", "#b5a48e", "#8d7c69"], "#5c4e44");
/** Fingerboards, tails of fiddles. */
export const EBONY = material(["#7a5846", "#54392c", "#3d2820", "#30201a", "#2b1a14"], "#27150f");
const VARNISH = material(["#ffb766", "#e58a3c", "#bb5f24", "#8a3f18", "#642a10"], "#411a0a");
const FELT = material(["#8a6677", "#644857", "#493343", "#382533", "#30202b"], "#2b1822");
const ACORN = material(["#c79a63", "#a0713f", "#78502b", "#57381e", "#432a17"], "#2f1c0f");
const LEAFY = material(LEAF, "#17401f");
const PETAL = material(["#ffffff", "#fff6ea", "#e3d6cc", "#b9aaa6", "#8f8284"], "#54603a");
const YOLK = material(["#fff0a0", "#ffd94e", "#eeae2c", "#c17f1c", "#a0650f"], "#7a4a10");

/* ---- instruments ---- */

/** 72 pixels of double bass, held at the pin it stands on. */
function paintBass() {
  const p = createPuppet(33, 76, 16, 75);
  p.limb(TINWARE, 0, -6, 1, 0, -1, 0.7);
  p.line();
  // scroll, pegs and neck
  for (const v of [-66, -62]) for (const u of [-6, 4]) p.dot(EBONY + 1, u, v, 2, 2);
  p.line();
  p.limb(VARNISH, 0, -64, 2.3, 0, -40, 2.6);
  p.oval(VARNISH, 0, -69, 3.6, 3.4);
  p.line();
  p.dot(VARNISH + 4, -1, -70, 2, 2);
  p.dot(VARNISH, -1, -70);
  p.next();
  // the body: two bouts and a waist
  p.oval(VARNISH, 0, -34, 10.6, 8.6);
  p.limb(VARNISH, 0, -32, 7.6, 0, -22, 8);
  p.oval(VARNISH, 0, -16, 14.4, 11.6);
  p.line();
  // a fine line along the edge, the way they are inlaid
  for (const [v, half] of [[-40, 7], [-38, 8], [-8, 11], [-6, 9]]) { p.dot(VARNISH + 3, half - 2, v); } // prettier-ignore
  p.stroke(EBONY + 2, -7, -25, -8, -20);
  p.stroke(EBONY + 2, 6, -25, 7, -20);
  p.dot(EBONY + 2, -6, -26, 2, 1);
  p.dot(EBONY + 2, -9, -19, 2, 1);
  p.dot(EBONY + 2, 4, -26, 2, 1);
  p.dot(EBONY + 2, 7, -19, 2, 1);
  p.next();
  p.dot(PALE + 1, -4, -20, 8, 1);
  p.dot(PALE + 2, -5, -19, 3, 1);
  p.dot(PALE + 2, 2, -19, 3, 1);
  p.next();
  p.tube(EBONY, -2, -65, 4, 37);
  p.limb(EBONY, 0, -13, 2.7, 0, -7, 1.6);
  p.next();
  return p.cut();
}

/** An old microphone on its stand, held at the foot. */
function paintMicrophone() {
  const p = createPuppet(17, 58, 8, 56);
  p.oval(TINWARE, 0, -0.5, 7, 2.4, 0, 1);
  p.line();
  p.limb(TINWARE, 0, -2, 1.1, 0, -38, 1.1);
  p.line();
  p.limb(TINWARE, 0, -40, 1.8, 0, -38, 2);
  p.line();
  p.limb(TINWARE, 0, -49, 5, 0, -45, 4.6);
  p.line();
  // ribs, and the bar that holds them
  for (let v = -53; v <= -42; v += 2) {
    p.dot(TINWARE + 4, -3, v, 2, 1);
    p.dot(TINWARE + 4, 2, v, 2, 1);
  }
  p.dot(TINWARE + 4, -4, -47, 8, 2);
  p.dot(RED + 1, -1, -47, 2, 2);
  p.next();
  return p.cut();
}

/** The big drum is a washtub that lies on its side: we see its bottom. */
function paintTub() {
  const p = createPuppet(32, 32, 16, 30);
  p.oval(TINWARE, 0, -14, 14.4, 14.4, 0, 1);
  p.line();
  p.oval(TINWARE, 0, -14, 12, 12, 0, 0);
  p.line();
  p.oval(TINWARE, 0, -14, 9, 9, 0, -0.4);
  p.next();
  // somebody has painted a flower on it
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    p.oval(RED, Math.cos(a) * 4.6, -14 + Math.sin(a) * 4.6, 2.1, 2.1);
  }
  p.next();
  p.oval(YOLK, 0, -14, 2.8, 2.8);
  p.next();
  return p.cut();
}

/** A tin can as a drum, `wide` × `high`, held in the middle of its foot. */
function paintCan(wide, high, label) {
  const p = createPuppet(wide + 2, high + 4, Math.floor(wide / 2) + 1, high + 3);
  const u = -Math.floor(wide / 2);
  p.tube(TINWARE, u, -high, wide, high);
  p.tube(label, u, -high + 3, wide, high - 5);
  p.oval(TINWARE, u + wide / 2, -high, wide / 2, 2, 0, -2);
  p.line();
  p.oval(TINWARE, u + wide / 2, -high, wide / 2 - 1.2, 1.1, 0, 2);
  p.next();
  return p.cut();
}

/** The lid of a pot is the cymbal. */
function paintLid() {
  const p = createPuppet(25, 10, 12, 5);
  p.oval(TINWARE, 0, 0, 11.5, 2.6);
  p.line();
  p.oval(EBONY, 0, -2.6, 1.8, 1.4);
  p.line();
  return p.cut();
}

function paintWashboard() {
  const p = createPuppet(19, 30, 9, 28);
  p.tube(PLANK, -8, -27, 3, 27);
  p.tube(PLANK, 5, -27, 3, 27, 1);
  p.tube(PLANK, -8, -27, 16, 4);
  p.tube(PLANK, -8, -6, 16, 3, 1);
  p.line();
  for (let v = -23; v < -6; v++) p.tube(TINWARE, -5, v, 10, 1, (v + 23) % 3 === 0 ? -1 : (v + 23) % 3 === 1 ? 0.6 : 2);
  p.next();
  return p.cut();
}

/** A wooden spoon, held at the end of its handle. */
function paintSpoon() {
  const p = createPuppet(21, 7, 2, 3);
  p.limb(PLANK, 0, 0.5, 0.9, 12, 0.5, 0.9);
  p.oval(PLANK, 14.5, 0.5, 3.2, 2.4);
  p.line();
  return p.cut();
}

function paintTriangle() {
  const p = createPuppet(15, 15, 7, 1);
  p.limb(TINWARE, 0, 2, 0.9, -5, 11, 0.9);
  p.limb(TINWARE, -5, 11, 0.9, 4, 11, 0.9);
  p.limb(TINWARE, 5, 10, 0.9, 1, 3, 0.9);
  p.line();
  return p.cut();
}

/* ---- on their heads ---- */

/** An old top hat with a red ribbon; hats are held where they sit on the head. */
function paintTopHat() {
  const p = createPuppet(29, 24, 14, 20);
  p.tube(FELT, -7, -14, 14, 13);
  p.tube(FELT, -8, -16, 16, 4);
  p.tube(RED, -7, -5, 14, 3);
  p.oval(FELT, 0, -16, 8, 1.8, 0, -2);
  p.line();
  p.limb(FELT, -11.5, -1.6, 1.6, 0, 0.4, 1.8);
  p.limb(FELT, 0, 0.4, 1.8, 11.5, -1.6, 1.6);
  p.line();
  // a patch, and a feather that somebody lost
  p.dot(LEAFY + 1, 2, -12, 4, 4);
  p.dot(LEAFY + 3, 5, -12, 1, 4);
  p.next();
  return p.cut();
}

/** The pig's hat of straw has seen a few summers. */
function paintStrawHat() {
  const p = createPuppet(37, 22, 18, 15);
  p.oval(STRAWY, 0, -5, 9.4, 8);
  p.stripe(RED, -12, -4, 1.6, 12, -4, 1.6);
  p.line();
  p.oval(STRAWY, 0, 0.5, 16.4, 3.4);
  for (const [u, v] of [[-17, 1], [-15, 3], [15, -1], [16, 2], [11, 4]]) p.dot(STRAWY + 1, u, v, 2, 1); // prettier-ignore
  p.line();
  for (const [u, v] of [[-10, 0], [-5, 1], [1, 2], [7, 1], [11, 0], [-7, 2], [4, 0]]) p.dot(STRAWY + 2, u, v, 2, 1); // prettier-ignore
  for (const [u, v] of [[-5, -9], [0, -7], [4, -9], [-2, -11], [-6, -6], [5, -6]]) p.dot(STRAWY + 2, u, v, 2, 1); // prettier-ignore
  p.next();
  return p.cut();
}

const DAISY = [".WWW.", "WWWWW", "WWYYW", "WWYyW", ".WWW."];
const DAISY_KEY = { W: PETAL, Y: YOLK + 1, y: YOLK + 2 };

/** A wreath of daisies, for the cow. */
function paintWreath() {
  const p = createPuppet(35, 17, 17, 10);
  for (const [u, v, a] of [[-13, -1, -0.5], [-8, -4, 0.4], [-2, -5, -0.3], [4, -5, 0.4], [9, -3, -0.4], [13, 0, 0.6]]) { p.oval(LEAFY, u, v, 4, 1.8, a); } // prettier-ignore
  p.limb(LEAFY, -12, 0, 1.6, 0, -3, 1.6);
  p.limb(LEAFY, 0, -3, 1.6, 12, 0, 1.6);
  p.line();
  for (const [u, v] of [[-15, -2], [-9, -4], [-3, -6], [4, -5], [10, -2]]) { p.stamp(DAISY, u, v, DAISY_KEY); p.line(); } // prettier-ignore
  return p.cut();
}

/** The cap of an acorn fits a mouse. */
function paintAcorn() {
  const p = createPuppet(21, 14, 10, 10);
  p.limb(ACORN, 1, -7, 1, 2, -9, 0.9);
  p.line();
  p.oval(ACORN, 0, -2.5, 8.4, 4.6);
  p.line();
  for (let v = -6; v < 1; v += 2) for (let u = -7 + ((v / 2) & 1) * 2; u < 7; u += 4) p.dot(ACORN + 3, u, v);
  p.next();
  return p.cut();
}

/** The same thing standing on its head. */
const upsideDown = (cut) => ({ ...cut, x: cut.w - 1 - cut.x, y: cut.h - 2, ink: cut.ink.slice().reverse() });

const ANGLES = 40;
let things = null;
/** @returns All of it: cutouts, and what `turned` makes of those that can be turned. */
export function bandThings() {
  if (things) return things;
  const bass = paintBass();
  const microphone = paintMicrophone();
  things = {
    bass,
    bassFlipped: upsideDown(bass),
    microphone,
    microphoneFlipped: upsideDown(microphone),
    tub: paintTub(),
    can: paintCan(13, 13, LEAFY),
    smallCan: paintCan(10, 10, RED),
    lid: turned(paintLid(), ANGLES),
    washboard: paintWashboard(),
    spoon: turned(paintSpoon(), ANGLES),
    triangle: turned(paintTriangle(), ANGLES),
    topHat: turned(paintTopHat(), ANGLES),
    strawHat: turned(paintStrawHat(), ANGLES),
    wreath: turned(paintWreath(), ANGLES),
    acorn: turned(paintAcorn(), ANGLES),
  };
  return things;
}

/** The daisy the cow is chewing on. */
export function chewDaisy(p, u, v, a) {
  const x = u + Math.cos(a) * 9;
  const y = v + Math.sin(a) * 9;
  p.stroke(LEAFY + 1, u, v, x, y);
  p.line();
  p.stamp(DAISY, x - 1, y - 3, DAISY_KEY);
  p.line();
}
