/* ====================================================================
   STRAWMAN — the scarecrow from close by
   --------------------------------------------------------------------
   Framework-free. Out in the field he is a thing among others (things.js).
   Here he comes right in front of the picture, because he has been asked
   as well, and he doesn't know it either: he shrugs, and tilts his head.
   ==================================================================== */

import { as, egg, leaf, sausage } from "./carve.js";
import { fill, inks, lined, pens, print, remember, sheet, toCanvas } from "./stencil.js";

const STRAWMAN = { w: 82, h: 66 };

const BURLAP = pens(["#fbecc6", "#ecd2a0", "#d0ab71", "#a67f4b", "#785634"], "#3a2810");
const SHIRT = pens(["#b5dbf5", "#7bb0e4", "#5088c9", "#38649f", "#284677"], "#152a4e");
const STRAW = pens(["#fff4bd", "#ffdc68", "#edb23b", "#c08427", "#875617"], "#4a2b0a");
const RED = pens(["#ffab8f", "#ee6348", "#cb4030", "#9b2c2b", "#6d1d22"], "#410f17");
const PATCH = pens(["#fff0a8", "#ffd34f", "#efab2c", "#bd7519"], "#5e3208");
const FACE = inks("K", pens(["#2b180e"], "#2b180e"), "W", pens(["#ffffff"]), "p", pens(["#f59b86"]), "o", pens(["#f08a3a", "#c4591d"]), "O", pens(["#c4591d"]), "e", pens(["#ffd437", "#e0931c"]), "b", BURLAP.slice(3)); // prettier-ignore

const POSES = {
  // how far his head is tilted, how high his shoulders are, where his hands are, his eyes
  hangs: { tilt: 0, up: 0, arms: [[-24, 50, -32, 49], [24, 50, 32, 49]], eyes: "open" }, // prettier-ignore
  left: { tilt: -0.24, up: 3, arms: [[-22, 54, -31, 42], [22, 53, 32, 39]], eyes: "asks" }, // prettier-ignore
  right: { tilt: 0.24, up: 3, arms: [[-22, 53, -32, 39], [22, 54, 31, 42]], eyes: "asks" }, // prettier-ignore
  winks: { tilt: 0.08, up: 0, arms: [[-24, 50, -32, 49], [24, 50, 32, 49]], eyes: "winks" }, // prettier-ignore
};
const BUTTON = ["KKK", "KWK", "KKK", " K "];
const WINK = ["    ", "K  K", " KK ", "    "];
const DAISY = [" WWW ", "WWeWW", "WeeeW", "WWeWW", " WWW "];

const NECK = [41, 40];
/** The straw that sticks out of his head: how far to the right, how high above the neck, and where to. */
// prettier-ignore
const TUFTS = [[-11, 15, 2.6], [-12, 12, 2.95], [-11, 9, 3.3], [11, 15, 0.5], [12, 12, 0.2], [11, 9, -0.15]];

/** Paints him in one of his poses; also says where the top of his hat is. */
function paint({ tilt, up, arms, eyes }) {
  const s = sheet(STRAWMAN.w, STRAWMAN.h);
  const [x0] = NECK;
  const [c, q] = [Math.cos(tilt), Math.sin(tilt)];
  /** A place on his head, wherever that is right now: from the neck, to the right and up. */
  const on = (right, high) => [x0 + tilt * 9 + right * c + high * q, NECK[1] + right * q - high * c];

  // the shirt, with arms that are only two sleeves full of straw
  const plaid = (dark, along, across) => dark + (Math.floor(along * 17) % 4 === 3 || Math.floor(across * 9 + 9) % 5 === 2 ? 0.13 : 0); // prettier-ignore
  sausage(s, SHIRT, [x0, 54, 14], [x0, 76, 16], { skin: plaid });
  for (const [i, [ex, ey, hx, hy]] of arms.entries()) {
    const side = i ? 1 : -1;
    const [elbow, hand] = [[x0 + ex, ey], [x0 + hx, hy]]; // prettier-ignore
    const way = Math.atan2(hy - ey, hx - ex);
    for (const [k, turn] of [-0.75, 0.7, -0.28, 0.25].entries()) {
      const long = k < 2 ? 7 : 8.5;
      sausage(s, STRAW, [...hand, 1.3], [hand[0] + Math.cos(way + turn) * long, hand[1] + Math.sin(way + turn) * long, 0.7]); // prettier-ignore
    }
    sausage(s, SHIRT, [...elbow, 5.4], [...hand, 4.4], { skin: plaid });
    sausage(s, SHIRT, [x0 + side * 11, 51 - up, 6.5], [...elbow, 5.4], { skin: plaid });
    // a cuff, tied with a string
    const [tx, ty] = [hand[0] - Math.cos(way) * 1.5, hand[1] - Math.sin(way) * 1.5];
    sausage(s, PATCH, [tx - Math.sin(way) * 3.6, ty + Math.cos(way) * 3.6, 1.1], [tx + Math.sin(way) * 3.6, ty - Math.cos(way) * 3.6, 1.1], { seam: null }); // prettier-ignore
  }
  // a patch where the shirt was torn, with its stitches
  const patch = [x0 + 6, 55];
  fill(s, patch[0], patch[1], 7, 7, PATCH[1]);
  fill(s, patch[0], patch[1], 7, 1, PATCH[0]);
  fill(s, patch[0] + 6, patch[1], 1, 7, PATCH[2]);
  for (const [dx, dy] of [[-1, 1], [-1, 5], [7, 1], [7, 5], [1, 7], [5, 7], [1, -1], [5, -1]]) fill(s, patch[0] + dx, patch[1] + dy, 1, 1, SHIRT[4]); // prettier-ignore

  // the scarf
  leaf(s, RED, [x0 - 1, 42 - up], [x0 - 4, 50], [x0 - 7, 57], 5, { belly: 0.6, vein: 0, dark: 0.4 });
  leaf(s, RED, [x0 + 1, 42 - up], [x0 + 3, 49], [x0 + 2, 55], 4.5, { belly: 0.6, vein: 0, dark: 0.55 });
  egg(s, RED, x0, 42.5 - up, 12.5, 4.6);

  // the head: a sack full of straw
  const [hx, hy] = on(0, 12);
  const weave = (dark, u, v) => dark * 0.92 + ((Math.floor(u * 12) + Math.floor(v * 11)) & 1 ? 0.05 : -0.03);
  for (const [right, high, turn] of TUFTS) {
    const [ax, ay] = on(right, high);
    sausage(s, STRAW, [ax, ay, 1.2], [ax + Math.cos(turn + tilt) * 5.5, ay + Math.sin(turn + tilt) * 5.5, 0.6]);
  }
  egg(s, BURLAP, hx, hy, 13, 11.5, { turn: tilt, skin: weave });

  // his face; the eyes are buttons, the mouth is sewn
  const put = (rows, right, high) => {
    const [ax, ay] = on(right, high);
    print(s, rows, Math.round(ax - rows[0].length / 2), Math.round(ay - rows.length / 2), FACE);
  };
  put(["ppp", "ppp"], -8.5, 8.5);
  put(["ppp", "ppp"], 8.5, 8.5);
  put(eyes === "winks" ? WINK : BUTTON, -4.6, 13);
  put(BUTTON, 4.6, 13);
  if (eyes === "asks") {
    put(["KKK"], -5, 17.2);
    put(["KKK"], 5, 17.2);
  }
  put([" oo ", "oooO", "OOOO"], 0, 9.6);
  if (eyes === "asks") put([" KKK ", "K   K"], 0, 5.6);
  else put(["K     K", " KbKbK ", "  K K  "], 0, 6);

  // the hat: a crown, its ribbon and a wide brim in front of both
  const [cx, cy] = on(0, 27);
  const straws = (dark, v) => dark + (Math.floor(v * 7) & 1 ? 0.06 : -0.04);
  const [bx, by] = on(-7, 30);
  sausage(s, STRAW, [bx, by + 3, 1.1], [bx - 5 + tilt * 8, by - 5, 0.6]); // it has come loose
  egg(s, STRAW, cx, cy, 11.5, 9.5, {
    turn: tilt,
    skin: (dark, u, v) => (v > -0.12 ? as(RED, dark * 0.9) : straws(dark, v)),
  });
  const [rx, ry] = on(0, 21);
  egg(s, STRAW, rx, ry, 21, 4.8, {
    turn: tilt,
    skin: (dark, u, v) => straws(dark * 0.86 + 0.02, v * 0.6 + u * u * 0.2),
  });
  put(DAISY, 8, 26);

  const [tx, ty] = on(0, 35.5);
  return { picture: toCanvas(lined(s, false)), hat: { x: tx + 1, y: ty + 2 } };
}

const once = remember();
/**
 * @param {"hangs"|"left"|"right"|"winks"} pose
 * @returns {{picture: HTMLCanvasElement, hat: {x: number, y: number}}} He ends at the lower edge of the picture; `hat` =
 *   where somebody could sit.
 */
export const strawman = (pose) => once(pose, () => paint(POSES[pose]));
