/* ====================================================================
   TRACTOR ART — the old red tractor, close up
   --------------------------------------------------------------------
   Framework-free. It has been on the farm longer than anybody can remember:
   big hind wheels, headlamps like eyes (their hoods are its eyelids), a
   grille like a mouth with a daisy in its corner, rust, and a plaster where
   it once met a gatepost. Everything that moves by itself is a picture of
   its own (wheels, hoods, horn, the flap on the exhaust), so that
   wagonRig.js can put it together in motion.

   All places are seen from the ground below its rear axle: x to the front,
   y downwards, so what is above the ground is negative. Lengths are art
   pixels. A picture is made when it is needed for the first time.
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { TAU, clamp, makeCanvas, seeded } from "../scene/pixelTools.js";
import { IRON, SUN, easel, farSide, once, tone, turnOf } from "./easel.js";
import { LAMP, LEAF, STRAW, TIN, TRIM } from "./palette.js";

const RED = ["#f9ab85", "#ee8560", "#d8593d", "#bc452f", "#993124", "#74231b"];
const CREAM = ["#fffaf0", TRIM, "#ecd6ab", "#c9a878", "#947347"];
const RUBBER = ["#9a8c80", "#73665e", "#544944", "#3d3432", "#2b2322"];
const RUST = ["#e39a5b", "#bd6a33", "#8c4722"];
const DARK = "#3a1a14";
const FAR = { rubber: farSide(RUBBER), cream: farSide(CREAM), red: farSide(RED) };
const NEAR = { rubber: RUBBER, cream: CREAM, red: RED };

/* ---- wheels ---- */

/** The wheels: radius, lugs around the tyre and how high they are, holes in the rim, how much of it is rim, hub. */
export const TYRES = {
  rear: { r: 15, lugs: 12, deep: 2.1, holes: 6, rim: 0.58, hub: 2.9 },
  front: { r: 8.5, lugs: 10, deep: 0.9, holes: 5, rim: 0.58, hub: 1.7 },
};
/** So many pictures show a wheel turning from one hole in its rim to the next. */
export const TURNS = 8;

function paintTyre({ r, lugs, deep, holes, rim, hub }, turn, fast, { rubber, cream, red }) {
  const c = Math.ceil(r) + 1;
  const p = easel(c * 2, c * 2, c, c);
  const inner = r * rim;
  const ring = (hub + inner - 1) / 2;
  p.fill(-c, -c, c, c, (x, y) => {
    const [dx, dy] = [x + 0.5, y + 0.5];
    const d = Math.hypot(dx, dy);
    if (d > r) return null;
    const lit = d ? (dx * SUN[0] + dy * SUN[1]) / d : 0;
    const a = (((Math.atan2(dy, dx) / TAU - turn) % 1) + 1) % 1;
    if (d > inner) {
      const k = (d - inner) / (r - deep - inner);
      const lug = (a * lugs + (d - inner) * 0.05) % 1 < 0.56;
      // when it goes fast, the lugs are a blur
      if (d > r - deep) return fast ? tone(rubber, 0.6 - lit * 0.3, x, y) : lug ? tone(rubber, 0.42 - lit * 0.42, x, y) : null;
      return tone(rubber, 0.52 - lit * (k * 2 - 1) * 0.4 + (fast || k < 0.45 ? 0 : lug ? -0.12 : 0.12), x, y);
    }
    if (d > inner - 1) return tone(cream, 0.4 - lit * 0.42, x, y);
    if (d < hub) return tone(red, 0.36 - lit * (d / hub) * 0.36, x, y, 0.3);
    if (fast) {
      if (Math.abs(d - ring) < 1.2) return tone(cream, 0.72, x, y);
    } else {
      const beside = Math.abs(((a * holes) % 1) - 0.5) * (TAU / holes) * d;
      const wide = r > 10 ? 1.55 : 0.95;
      if (beside ** 2 + (d - ring) ** 2 < wide ** 2) return rubber[3];
    }
    return tone(cream, 0.42 + (lit * d * 0.34) / (inner - 1), x, y);
  }); // prettier-ignore
  p.outline();
  return p;
}

/**
 * A wheel of the tractor; its axle is in the middle of the picture.
 * @param {"rear"|"front"} kind
 * @param {number} way How far it has rolled.
 * @param {{night?: boolean, fast?: boolean, far?: boolean}} [look] `fast` = only a blur of its lugs is left; `far` =
 *   the one on the other side.
 */
export function tyre(kind, way, { night = false, fast = false, far = false } = {}) {
  const { r, holes } = TYRES[kind];
  const i = turnOf((way / (TAU * r)) * holes * TURNS, TURNS);
  return once(`tyre ${kind} ${fast ? "fast" : i} ${far} ${night}`, () =>
    paintTyre(TYRES[kind], i / TURNS / holes, fast, far ? FAR : NEAR).canvas({ night }),
  );
}

/* ---- the tractor ---- */

/** Where everything on it is. */
export const TRACTOR = {
  /** From the rear axle to the front one. */
  base: 33,
  /** Where the farmer sits. */
  seat: [-3, -32],
  /** Where the smoke comes out. */
  exhaust: [30, -51],
  /** The upper left corners of its eyes, the far one first, … */
  lamps: [
    [41, -38],
    [32, -37],
  ],
  /** … and where their light begins. */
  light: [46, -31],
  /** Where it pulls. */
  hitch: [-22, -14],
  /** The warmest place on the bonnet: that is where the cat lies. */
  warm: [22, -34],
  horn: [-18, -42],
};
/** The sheet all big parts of it are painted on, and where on it the origin lies. */
export const SHEET = { w: 90, h: 74, x: 26, y: 68 };
const sheet = () => easel(SHEET.w, SHEET.h, SHEET.x, SHEET.y);

/** Rust that has eaten its way in around a place. */
function rust(p, cx, cy, rx, ry, seed) {
  const any = seeded(seed);
  p.fill(cx - rx, cy - ry, cx + rx, cy + ry, (x, y, before) => {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (any() - 0.5) * 0.7;
    return !before || d > 0.95 ? null : d < 0.45 ? RUST[2] : d < 0.75 ? RUST[1] : RUST[0];
  });
}

// prettier-ignore
const GRILLE = [
  "w        v",
  "wwwxxxxxvv",
  "wKxKxKxKvV",
  "wKxKxKxKvV",
  "wKxKxKxKvV",
  "xwxKxKxKvV",
  " xxKxKxvV ",
  "  xxxvvV  ",
];
// prettier-ignore
const PLASTER = [
  "    pPp ",
  "  pppWWp",
  " pppWWpp",
  "pPppWpp ",
  "pppPp   ",
];
// prettier-ignore
const TOOLBOX = [
  "   hhhh   ",
  "TTTTTTTTTs",
  "TtttttttsS",
  "SSSSGSSSSS",
  "tttttttttS",
  "tttttttssS",
  "SSSSSSSSSS",
];
// prettier-ignore
const DAISY = [
  " ww ",
  "wwww",
  "wyyw",
  "wyyW",
  " WW ",
];

function paintBody(night) {
  const p = sheet();
  // the dark below the mudguard
  p.fill(-17, -32, 17, -15, (x, y) => (Math.hypot(x + 0.5, y + 15.5) < 16.5 ? RUBBER[4] : null));
  // the frame, the hitch, and the engine under the bonnet
  p.fill(-21, -15, 38, -12, (x, y) => tone(IRON, (y + 15) * 0.2 + 0.25, x, y));
  p.bar(-22, -17, 2, 6, IRON[1]);
  p.bar(-21, -17, 1, 6, IRON[3]);
  p.fill(12, -20, 37, -14, (x, y) => tone(IRON, 0.62 + (y + 20) * 0.05, x, y));
  for (let x = 24; x < 34; x += 3) {
    p.bar(x, -19, 1, 5, IRON[1]);
    p.bar(x + 1, -19, 1, 5, IRON[4]);
  }
  p.stroke(24, -17, 33, -17, STRAW[2]);

  // the bonnet: light on top, dark towards the engine
  const top = (x) => -34 + (x > 29 ? ((x - 29) / 8) ** 2 * 3 : 0);
  p.fill(9, -35, 37, -20, (x, y) => {
    const f = (y - top(x)) / (-20 - top(x));
    if (f < -0.02) return null;
    return f < 0.05 ? RED[x < 24 ? 0 : 1] : tone(RED, 0.14 + f * 0.62 + (x - 11) * 0.003, x, y, 0.5);
  });
  // a cream stripe that ends in the corner of its mouth, rivets below, slits for the hot air above
  for (let x = 10; x <= 37; x++) {
    p.dot(x, -26, CREAM[1]);
    p.dot(x, -25, CREAM[3]);
    if (x % 5 === 0) p.dot(x, -22, RED[1]);
  }
  for (let i = 0; i < 5; i++) {
    p.stroke(17 + i * 3, -31, 16 + i * 3, -28, RED[5]);
    p.stroke(18 + i * 3, -31, 17 + i * 3, -28, RED[1]);
  }
  rust(p, 15, -21, 5, 2, 5);
  p.rows(PLASTER, 27, -25, { p: "#f2c79b", P: "#c98f50", W: "#fff3dc" });

  // its face
  const brow = (x) => -31 - Math.sin(((x - 37) / 9) * Math.PI * 0.8) * 2.6;
  p.fill(37, -35, 46, -19, (x, y) => {
    if (y < brow(x)) return null;
    return tone(RED, 0.36 + ((y - brow(x)) / 14) * 0.34 + (x - 37) * 0.02, x, y, 0.5);
  });
  p.bar(37, -30, 1, 11, RED[1]);
  p.rows(GRILLE, 37, -27, { w: CREAM[1], x: CREAM[2], v: CREAM[3], V: CREAM[4], K: DARK });
  p.rows([" G ", "GGg", " g "], 41, -37, { G: STRAW[1], g: STRAW[3] }); // the cap of the radiator

  // the exhaust: a rusty muffler, a brass ring, a pipe
  p.fill(27, -37, 33, -35, (x, y) => tone(IRON, (x - 27) / 7 + (y + 37) * 0.1, x, y));
  p.fill(28, -44, 32, -38, (x, y) => tone(TIN, (x - 28) / 5.2 + 0.06, x, y));
  rust(p, 29, -39, 2, 2, 3);
  p.fill(28, -45, 32, -45, (x) => STRAW[Math.min(3, x - 27)]);
  p.fill(29, -50, 31, -46, (x, y) => tone(TIN, (x - 29) / 3.2 + 0.2, x, y));

  // where the driver sits: the dashboard, the column of the steering wheel, a seat of tin
  p.fill(8, -37, 12, -20, (x, y) => tone(RED, 0.3 + (y + 36) * 0.03, x, y));
  p.bar(8, -37, 5, 1, RED[0]);
  p.bar(7, -35, 1, 3, TIN[1]);
  p.stroke(12, -38, 9, -42, IRON[2]);
  p.stroke(13, -38, 10, -42, IRON[3]);
  p.fill(-10, -35, 3, -33, (x, y) => tone(TIN, 0.3 + (y + 35) * 0.25, x, y));
  p.bar(-11, -40, 2, 6, TIN[1]);
  p.rows(TOOLBOX, 23, -21, { h: IRON[1], T: TIN[0], t: TIN[2], s: TIN[3], S: "#435862", G: STRAW[1] });
  p.outline();

  // somebody has given it a flower
  p.stroke(45, -23, 49, -25, LEAF[3]);
  p.rows(DAISY, 49, -28, { w: "#ffffff", W: "#d9e3ea", y: STRAW[1] });
  return p.canvas({ night });
}
/** The tractor without its wheels, eyes and near mudguard; drawn at -SHEET.x, -SHEET.y. */
export const body = (night) => once(`body ${night}`, () => paintBody(night));

function paintGuard(night, braking) {
  const p = sheet();
  const arc = (ox, oy, r0, r1, from, to, colorAt) =>
    p.fill(-24, -40, 28, 0, (x, y) => {
      const [dx, dy] = [x + 0.5 - ox, y + 15.5 - oy];
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(-dy, dx) / TAU;
      if (d < r0 || d > r1 || a < from || a > to) return null;
      return colorAt(x, y, (dx * SUN[0] + dy * SUN[1]) / d, d);
    });
  // we see a little of its upper side, too
  arc(3.4, -1.2, 15, 19.2, 0.02, 0.44, (x, y, lit) => tone(RED, 0.3 - lit * 0.3, x, y, 0.5));
  arc(0, 0, 15, 18.6, 0.035, 0.49, (x, y, lit, d) =>
    d > 17.6 ? tone(CREAM, 0.42 - lit * 0.42, x, y, 0.3) : tone(RED, 0.52 - lit * 0.34, x, y, 0.5),
  );
  for (let i = 1; i < 9; i++) {
    const a = (0.05 + i * 0.05) * TAU;
    p.dot(Math.cos(a) * 16.2 - 0.5, -15.5 - Math.sin(a) * 16.2, i < 3 ? RED[2] : RED[0]);
  }
  p.bar(-21, -20, 3, 4, braking ? "#ff4a32" : "#b0281f");
  p.bar(-21, -20, 2, 2, braking ? "#ffd0b0" : "#ee7a5c");
  p.outline();
  return p.canvas({ night, shining: braking ? BRAKE_LIGHT : undefined });
}
const BRAKE_LIGHT = new Set(["#ff4a32", "#ffd0b0"]);
/** The near mudguard with the tail light: in front of the wheel and of the farmer. Drawn like the body. */
export const mudguard = (night, braking = false) => once(`guard ${night} ${braking}`, () => paintGuard(night, braking));

/* ---- its small parts ---- */

// prettier-ignore
const HORN = {
  quiet: [
    " GG           ",
    " GDGG         ",
    " GDDGG        ",
    "  gDDGGG      ",
    "   ggGGGG kk  ",
    "     ggGGkKkk ",
    "       ggkkkk ",
    "          kk  ",
  ],
  blown: [
    "GGG           ",
    "GDDGG         ",
    "GDDDGGG       ",
    "GDDDDGGGG     ",
    " ggDDGGGGGkk  ",
    "   gggGGGGKk  ",
    "      gggGkk  ",
    "          kk  ",
  ],
};
/** The horn with its rubber ball; `blown` = somebody squeezes it. It points backwards, at the hen on the rack. */
export const horn = (blown, night) =>
  once(`horn ${blown} ${night}`, () => {
    const p = easel(16, 10, 1, 1);
    p.rows(HORN[blown ? "blown" : "quiet"], 0, 0, {
      k: "#3d2f2e",
      K: "#8a7a74",
      G: STRAW[1],
      g: STRAW[2],
      D: STRAW[4],
    });
    p.outline();
    return p.canvas({ night });
  });

/** The flap on the exhaust, from 0 (shut) to 3 (wide open); its hinge is at 6/7 of the picture. */
export const flap = (open, night) =>
  once(`flap ${open} ${night}`, () => {
    const p = easel(12, 10, 6, 7);
    const a = [0.02, 0.5, 1.05, 1.6][open];
    p.stroke(-2, 0, -2 + Math.cos(a) * 5, -Math.sin(a) * 5, [TIN[1], TIN[0], TIN[2]]);
    p.outline();
    return p.canvas({ night });
  });

// prettier-ignore
const EYE = [
  "   sTTs   ",
  "  sWWWWt  ",
  " TWWWWWWt ",
  "sWWWWWWWwt",
  "TWWWWWWWwt",
  "sWWWWWWWgS",
  "tWWWWWwwgS",
  " tWwwwwgS ",
  "  twgggS  ",
  "   tSSS   ",
];
const GLASS = { W: "#fffdf2", w: LAMP[0], g: LAMP[1] };
const SHINING = new Set(Object.values(GLASS));
/** How many rows of the glass the hood covers: wide open, at ease, sleepy, shut. */
const HOODS = [0, 3, 5, 9];
const LOOKS = { ahead: [6, 4], back: [2, 4], down: [6, 5], up: [6, 2] };
/**
 * One of its headlamps, which are its eyes. They always shine a little by night.
 * @param {0|1|2|3} hood How far its hood has come down: wide open, at ease, sleepy, shut.
 * @param {"ahead"|"back"|"down"|"up"} look
 * @param {boolean} night
 */
export const eye = (hood, look, night) =>
  once(`eye ${hood} ${look} ${night}`, () => {
    const p = easel(12, 12, 1, 1);
    p.rows(EYE, 0, 0, { s: TIN[1], T: TIN[0], t: TIN[2], S: TIN[3], ...GLASS });
    p.bar(...LOOKS[look], 2, 3, "#4a2c1c");
    p.dot(...LOOKS[look], "#ffffff");
    p.fill(1, 1, 8, 8, (x, y) => {
      if (!GLASS[EYE[y][x]] || y >= HOODS[hood]) return null;
      return y === HOODS[hood] - 1 ? RED[5] : tone(RED, 0.16 + y * 0.07 + x * 0.03, x, y);
    });
    p.outline();
    return p.canvas({ night, shining: SHINING });
  });

/** The light of the headlamps on the way ahead: its picture, and where on it the lamps are. */
export const BEAM = { w: 118, h: 58, x: 0, y: 18 };
export const beam = () =>
  once("beam", () => {
    const canvas = makeCanvas(BEAM.w, BEAM.h);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = LAMP[2];
    for (let y = 0; y < BEAM.h; y++)
      for (let x = 0; x < BEAM.w; x++) {
        const off = Math.abs(y - BEAM.y - x * 0.17) / (3 + x * 0.18);
        const level = Math.floor((1 - x / BEAM.w) * clamp((1 - off) * 2, 0, 1) * 4 + bayer(x, y));
        ctx.globalAlpha = level * 0.085;
        if (level > 0) ctx.fillRect(x, y, 1, 1);
      }
    return canvas;
  });
