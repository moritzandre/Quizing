/* ====================================================================
   LIFE AROUND THE CRATE — what moves outside of the farm's minigames
   --------------------------------------------------------------------
   Framework-free. The lanterns on both sides, the mouse whose wheel drives
   all of it, and the rooster behind the upper edge, who hardly dares to look
   and crows when somebody has won something. Each of them is a small picture
   of its own `{ W, H, draw(ctx, t, dt) }` (scene/playCanvas.js); Crate.jsx
   hangs them where they belong. Lengths are art pixels, times are seconds.
   ==================================================================== */

import { bayer } from "../../pixelArt.js";
import {
  TAU,
  ball,
  box,
  clamp,
  makeCanvas,
  pack,
  paintPixels,
  rasterise,
  smooth,
  withOutline,
} from "../../scene/pixelTools.js";
import { INK, LAMP, WOOD } from "../palette.js";
import { mix, moonlit } from "./days.js";

const LINE = INK.day;
const IRON = ["#8b9aa2", "#5a6a74", "#3a4851", "#222c33"];

/* ---- the lanterns ---- */

// prettier-ignore
const LANTERN = [
  "     nn     ",
  "    n  n    ",
  "    n  n    ",
  "    NNnn    ",
  "   NNnnnn   ",
  "  NNnnnnnd  ",
  " NNnnnnnndd ",
  "NNNnnnnnnndd",
  " NgGGggGGgd ",
  " NgG123Gggd ",
  " Ng11223ggd ",
  " Ng11223ggd ",
  " Ng11233ggd ",
  " NgG122Gggd ",
  " NggGccGggd ",
  " NggGccgggd ",
  "NNNnnnnnnndd",
  " NNnnnnnndd ",
  "  d      d  ",
];
/** The three shapes of its flame: which of its pixels burn, and how bright. */
const FLAMES = [
  { 1: "f", 2: "F", 3: "f" },
  { 1: "g", 2: "F", 3: "F" },
  { 1: "f", 2: "F", 3: "g" },
];
const BRASS = { N: "#ffd98a", n: "#d99a3f", d: "#8f5a22", c: "#fff3dc" };

/**
 * @param {boolean} night
 * @param {number} dir The side of the crate it hangs on, −1 or 1; 0 = right in front of it.
 * @param {number} room How far it may reach beyond the crate.
 */
export function lanternOf(night, dir, room) {
  const metal = Object.fromEntries(
    Object.entries(BRASS).map(([k, hex]) => [k, night ? mix(hex, "#b5651d", 0.2) : hex]),
  );
  const glass = night
    ? { g: LAMP[3], G: LAMP[2], f: LAMP[1], F: "#ffffff" }
    : { g: "#9cc7cb", G: "#cfe8e6", f: "#e6f4f0", F: "#ffffff" };
  const pictures = FLAMES.map((flame) =>
    withOutline(
      rasterise(
        LANTERN.map((row) => row.replace(/[123]/g, (n) => (night ? flame[n] : n === "1" ? "f" : "G"))),
        { ...metal, ...glass },
      ),
      LINE,
    ),
  );
  const reach = dir ? 17 : 0; // from the crate to the hook
  const R = dir ? Math.min(25, room - reach) : Math.min(15, room + 5); // of its light
  const W = R + (dir ? reach : R);
  const H = R + 24;
  const x0 = dir < 0 ? W : 0; // the side of the crate
  const hook = dir ? x0 + dir * reach : R;
  const top = R - 11;

  const still = makeCanvas(W, H);
  const ctx = still.getContext("2d");
  if (night)
    paintPixels(ctx, W, H, (x, y) => {
      const near = 1 - Math.hypot(x + 0.5 - hook, y + 0.5 - top - 12) / R;
      const step = Math.floor(clamp(near, 0, 1) * 4 + bayer(x, y) * 0.9);
      return step > 0 ? pack(255, 190, 92, step * 15) : 0;
    });
  if (dir) {
    // a wrought-iron arm
    const arm = makeCanvas(W, H);
    const ac = arm.getContext("2d");
    const at = (x) => (dir < 0 ? x0 - 1 - x : x);
    for (let y = -4; y < 13; y++) for (let x = 0; x < 3; x++) box(ac, at(x), top + y, 1, 1, IRON[x === 2 ? 2 : 1]);
    for (let x = 2; x <= reach + 1; x++) for (const j of [-2, -1]) box(ac, at(x), top + j, 1, 1, IRON[j < -1 ? 0 : 2]);
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * (Math.PI / 2);
      for (const j of [0, 1])
        box(ac, at(2 + Math.sin(a) * 11), top + 11 - (1 - Math.cos(a)) * 12 + j, 1, 1, IRON[1 + j]);
    }
    for (const [x, y] of [
      [reach + 2, -3],
      [reach + 2, -4],
      [reach + 1, -5],
    ])
      box(ac, at(x), top + y, 1, 1, IRON[0]);
    for (const y of [-2, 9]) box(ac, at(1), top + y, 1, 1, "#c9d4d8");
    ctx.drawImage(withOutline(arm, night ? INK.night : LINE), -1, -1);
  }

  return {
    W,
    H,
    /** Where it burns. */
    flame: [hook, top + 12],
    draw(g, t) {
      g.drawImage(still, 0, 0);
      const picture = pictures[(Math.floor(t * 7) + dir + 1) % 3]; // no two of them flicker alike
      g.save();
      g.translate(hook + (dir ? 0.5 : 0), top);
      g.rotate(Math.sin(t * 1.3 + dir) * 0.06);
      g.drawImage(picture, -picture.width / 2, -1);
      g.restore();
    },
  };
}

/* ---- the mouse ---- */

// prettier-ignore
const MOUSE = {
  sit: [
    "    mPPP      ",
    "   mPPPPM     ",
    "  MMPPPPMMm   ",
    " MMMMPPMMMMm  ",
    "MMKMMMMMMMMm  ",
    "MMKMMMMMMMMMm ",
    "PLLLLMMMMMMMm ",
    " LLLLLMMMMMMd ",
    "  LppLLMMMMMd ",
    "   LppLLMMMdd ",
    "    ppp  ppp P",
    "          PPP ",
  ],
  run0: [
    "    mPPP         ",
    "   mPPPPM      P ",
    "  MMPPPPMMMm  P  ",
    " MMMMPPMMMMMm P  ",
    "MMKMMMMMMMMMMmP  ",
    "PMKMMMMMMMMMMd   ",
    " LLLLLMMMMMMdd   ",
    "  LLLLLLMMMdd    ",
    " pp  LL    dpp   ",
    "pp           pp  ",
  ],
  run1: [
    "    mPPP         ",
    "   mPPPPM        ",
    "  MMPPPPMMMm   PP",
    " MMMMPPMMMMMm P  ",
    "MMKMMMMMMMMMMmP  ",
    "PMKMMMMMMMMMMd   ",
    " LLLLLMMMMMMdd   ",
    "  LLLLLLMMMdd    ",
    "     ppLdpp      ",
    "    pp   pp      ",
  ],
};
const FUR = { M: "#b89b80", m: "#8f745d", d: "#7a614d", L: "#ead9c4", P: "#f2a79c", p: "#d98a80", K: "#2b180e" };

/**
 * A wheel on the right side of the crate, and the mouse in it.
 * @param {boolean} night
 * @param {() => number} clock How far the game is, 0…1.
 * @param {number} room How far it may reach beyond the crate.
 */
export function treadmillOf(night, clock, room) {
  const R = 14;
  const W = Math.min(40, room);
  const H = 36;
  const [cx, cy] = [W - R - 2, R + 2];
  const tint = (hex) => (night ? moonlit(hex, 0.72) : hex);
  const wood = WOOD.map(tint);
  const mouse = Object.fromEntries(
    Object.entries(MOUSE).map(([pose, rows]) => [
      pose,
      withOutline(rasterise(rows, Object.fromEntries(Object.entries(FUR).map(([k, hex]) => [k, tint(hex)]))), LINE),
    ]),
  );
  // the arm it turns on
  const back = makeCanvas(W, H);
  const bc = back.getContext("2d");
  for (let x = 0; x < cx; x++)
    for (let j = 0; j < 3; j++) box(bc, x, cy - 1 + j, 1, 1, wood[j + (x % 5 === 1 ? 1 : 0)]);
  for (let i = 0; i < 11; i++) if (i < cx - R) box(bc, i, cy + 12 - i, 3, 2, wood[2]);
  box(bc, 0, cy - 5, 3, 20, wood[1]);
  box(bc, 2, cy - 5, 1, 20, wood[3]);
  const arm = withOutline(back, LINE);
  // the rim, seen a little from the side
  const ring = makeCanvas(W, H);
  const rc = ring.getContext("2d");
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy];
      const d = Math.hypot(dx, dy);
      if (d > R + 1 || d < R - 2.4) continue;
      const line = d > R || d < R - 1.6;
      box(rc, x, y, 1, 1, line ? LINE : wood[dx + dy < -6 ? 0 : dx + dy > 10 ? 2 : 1]);
    }

  let angle = 0;
  let speed = 0;
  let over = 0; // seconds since the game has ended
  return {
    W,
    H,
    draw(g, t, dt) {
      const p = clock();
      const running = p > 0 && p < 1;
      over = p >= 1 ? over + dt : 0;
      speed += ((running ? 9.5 : 0) - speed) * Math.min(1, dt * (running ? 5 : 1.6));
      angle += speed * dt;
      g.drawImage(arm, -1, -1);
      // rungs, and the spokes they are held by
      g.fillStyle = wood[3];
      for (let i = 0; i < 6; i++) {
        const a = angle + (i / 6) * TAU;
        for (let r = 3; r < R - 2; r += 0.8)
          g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
      }
      g.drawImage(ring, 0, 0);
      for (let i = 0; i < 12; i++) {
        const a = angle + (i / 12) * TAU;
        g.fillStyle = wood[i % 2 ? 4 : 0];
        g.fillRect(Math.round(cx + Math.cos(a) * (R - 0.8) - 1), Math.round(cy + Math.sin(a) * (R - 0.8) - 1), 2, 2);
      }
      box(g, cx - 2, cy - 2, 4, 4, IRON[2]);
      box(g, cx - 1, cy - 1, 2, 2, IRON[0]);
      // when it's over the mouse stops, but the wheel doesn't: it takes the mouse around once
      const ride = smooth(0.12, 0.95, over);
      const steps = Math.floor(angle * 1.9) % 2;
      const picture = running || (over > 0 && ride < 1) ? mouse[steps && running ? "run1" : "run0"] : mouse.sit;
      g.save();
      g.translate(cx, cy);
      if (over > 0) g.rotate(ride * TAU);
      const hop = running ? Math.abs(Math.sin(angle * 1.9 * Math.PI)) * 0.8 : 0;
      g.drawImage(picture, -(picture.width >> 1), R - 1.5 - picture.height - hop);
      g.restore();
      if (ride >= 1)
        for (let i = 0; i < 3; i++) {
          // … and then the mouse sees stars
          const a = t * 6 + (i / 3) * TAU;
          const [x, y] = [cx - 4 + Math.cos(a) * 7, cy + 1 + Math.sin(a) * 2.5];
          box(g, x - 1, y, 3, 1, "#ffd34a");
          box(g, x, y - 1, 1, 3, "#ffd34a");
          box(g, x, y, 1, 1, "#fff6d0");
        }
    },
  };
}

/* ---- the rooster ---- */

// prettier-ignore
const BIRD = [
  "    R R R              ",
  "   RRRRRRr             ",
  "   RRRRRRr             ",
  "   HHHHHr         TTT  ",
  "  HHKWHHh        TsssT ",
  " YHHKKHHh  s    TsTTTTt",
  "YYYHHHHhh TsT  TsTTttTt",
  " yyRHHHhh TsTT TTTt  tT",
  "  RRRHHhhnTTsTTTTt sTTt",
  "  RrRHHhhnnTTTTTt sTttt",
  "   rHHHhhhnbTTTttTTt t ",
  "   HHHHhhhnbbbttTTt  t ",
  "  HHhHHhhhnbbbbbtt     ",
  "  HhHHhHhnnbbbbbbb     ",
  "  hHhHhHnnbbbbbbbB     ",
  "  hhHhHnnbbbbbbbBB     ",
  "   hnhnnbbbbbbbBB      ",
  "   nbnbbbbbbbBBB       ",
  "       y   y           ",
  "       Y   Y           ",
  "       Y   Y           ",
  "     YYyYYYy           ",
];
// prettier-ignore
const CROWING = [
  "Y                 ",
  "YY    RRR         ",
  " YYY RRRRRr       ",
  "  dYYHHRRRRr      ",
  " YYYHHKHHRRr      ",
  "YYyRHHHHHhr       ",
  "  RRRHHHhhr       ",
  "  RrRHHHhh        ",
  "   rHHHHhhh       ",
  "    HHHHHhhn      ",
  "   HHHHHHhhn      ",
  "   HHHHHhhhn      ",
];
// prettier-ignore
const WINGS = [
  // folded …
  [
    "  wwwww  ",
    " wWWwwww ",
    "wWwWWwwww",
    "wwWwwWwwv",
    " wwwwwvv ",
    "  vvvv   ",
  ],
  // … and flapping
  [
    "       ww",
    "     wwWw",
    "    wwWww",
    "   wWwWwv",
    "  wwWwwv ",
    " wWwwwv  ",
    " wwwwvv  ",
    "  wwvv   ",
  ],
];
const PLUMAGE = {
  R: "#e8482f",
  r: "#a82c20",
  H: "#ffd36b",
  h: "#ee9f35",
  n: "#c0662a",
  b: "#9a4a2a",
  B: "#6e2f1f",
  w: "#7c3a24",
  W: "#c9793f",
  v: "#57281b",
  T: "#2f8f83",
  t: "#1b5560",
  s: "#5fd0a8",
  Y: "#ffd34a",
  y: "#d1902a",
  d: "#7c261d",
  K: "#2b180e",
};

/** How much room he needs. */
export const ROOSTER_WIDTH = 34;

/**
 * Behind the upper edge of the crate. The lower edge of his picture lies on it.
 * @param {boolean} night
 * @param {() => number} clock How far the game is, 0…1.
 * @param {boolean} won Somebody has scored in this round: something to crow about.
 * @param {number} head How far up he may come.
 * @param {((kind: string) => void) | null} [sound] On a screen that makes sounds, he is to be heard as well.
 */
export function roosterOf(night, clock, won, head, sound) {
  const W = ROOSTER_WIDTH;
  const H = 34;
  const colors = night
    ? Object.fromEntries(Object.entries(PLUMAGE).map(([k, hex]) => [k, moonlit(hex, 0.55)]))
    : PLUMAGE;
  const paint = (rows) => rasterise(rows, colors);
  const wings = WINGS.map((rows) => withOutline(paint(rows), LINE));
  const [calm, loud] = [false, true].map((crowing) => {
    const picture = makeCanvas(24, BIRD.length + 3);
    const ctx = picture.getContext("2d");
    ctx.drawImage(paint(BIRD), 0, 3);
    if (crowing) {
      ctx.clearRect(0, 0, 10, 14);
      ctx.drawImage(paint(CROWING), 0, 2);
    }
    return withOutline(picture, LINE);
  });
  let up = 0; // how much of him is to be seen
  let v = 0;
  let over = 0;
  let crowed = false;
  return {
    W,
    H,
    draw(g, t, dt) {
      const p = clock();
      over = p >= 1 ? over + dt : 0;
      const party = won && over > 0.05;
      // he has a look, ducks, and has another look
      const brave = [9, 9, 4, 11, 9, 0, 8, 10][Math.floor(t * 0.9) % 8];
      const goal = Math.min(head, party ? 24 + Math.abs(Math.sin(over * 9)) * 3 : t < 0.5 ? 0 : brave);
      v += ((goal - up) * (party ? 260 : 120) - v * (party ? 17 : 15)) * dt;
      up += v * dt;
      if (up < 1) return;
      const crow = party && head > 20 && over > 0.22 && over < 1.15; // (he has to stretch his neck for that)
      if (crow && !crowed) sound?.("cockcrow"); // (it lasts as long as that)
      crowed = crow;
      const picture = crow ? loud : calm;
      const x = 5 + (crow ? Math.sin(t * 40) * 0.4 : 0);
      const y = H - up - 3;
      const flap = party ? Math.floor(over * 13) % 2 : 0;
      g.drawImage(picture, x, y);
      const wing = wings[flap];
      g.drawImage(wing, x + 9, y + (flap ? 6 : 12));
      if (crow)
        for (let i = 0; i < 3; i++) {
          // that can be heard far away
          const a = -2.75 + i * 0.42;
          const d = 5 + ((over * 14) % 5);
          box(g, x + 1 + Math.cos(a) * d, y + 4 + Math.sin(a) * d, 2, 1, night ? "#ffe9ad" : "#fffaf0");
        }
      if (!party && up > 7 && Math.floor(t * 1.3) % 5 === 0) ball(g, x + 5, y + 8, 1, [colors.H, colors.h], -1); // blinks
    },
  };
}
