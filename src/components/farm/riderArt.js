/* ====================================================================
   RIDER ART — everybody who rides along, from their boots to their hat
   --------------------------------------------------------------------
   Framework-free. The faces are the avatars (pixelFace.js); here they get a
   body in their colour, two legs in boots, and arms with gloves. On the
   platform all of it can be seen, in the hay only what sticks out of it:
   arms that wave, and legs as soon as the wagon flies.

   Everything is held at the middle of the face. Arms and legs are pictures
   of their own, one for every position, painted when they are needed for the
   first time.
   ==================================================================== */

import { FACE, HAT_AT, colorOf, faceOf } from "../pixelFace.js";
import { HATS, PAINTS, shade, wearsHat } from "../pixelSprites.js";
import { clamp } from "../scene/pixelTools.js";
import { byNight, easel, once } from "./easel.js";
import { figure } from "./games/figure.js";
import { mix } from "./stencil.js";

/** How far their soles are below the middle of the face. */
export const FOOT = 19;

const LINE = "#2b1a1c";
const BOOT = ["#9a6640", "#7a4b2c", "#54321e"];
const GLOVE = ["#fff3d8", "#ecd2a2", "#c79f66"];
const BRASS = "#f7cb55";

/** The sheet, and where on it the middle of the face is. */
const SHEET = { w: 40, h: 48, x: 20, y: 24 };
const at = ([x, y, ...r]) => [SHEET.x + x, SHEET.y + y, ...r];
/** At the station and on the wagon there are lanterns enough: nobody gets as dark as the land behind them. */
const lit = (tones, night) => (night ? tones.map((color) => mix(color, byNight(color), 0.6)) : tones);
const clothOf = (color, night) => lit([shade(color, 0.4), color, shade(color, -0.22), shade(color, -0.42)], night);

/* ---- legs ---- */

/** Where both soles are, and the belt, if it isn't where it is when somebody just stands there. */
// prettier-ignore
const LEGS = {
  stand: { feet: [[-3, 17.3], [3, 17.3]] },
  left: { feet: [[-4, 13.8], [3, 17.3]] },
  right: { feet: [[-3, 17.3], [4, 13.8]] },
  tiptoe: { hip: 11.4, feet: [[-2.7, 18.7], [2.7, 18.7]] },
  squat: { hip: 9.6, feet: [[-4.6, 14.8], [4.6, 14.8]] },
  // running to the right; in the second half of a step the other leg is in front
  run0: { feet: [[-6.4, 14.8], [5.6, 16.2]] },
  run1: { feet: [[-3, 13], [1, 17.3]] },
  run2: { feet: [[5.6, 16.2], [-6.4, 14.8]] },
  run3: { feet: [[1, 17.3], [-3, 13]] },
  // in the air
  tuck: { feet: [[-3.8, 13], [3.6, 13.6]] },
  kick0: { feet: [[-6, 15.6], [3.8, 14.2]] },
  kick1: { feet: [[-4.8, 17], [4.8, 16.8]] },
  kick2: { feet: [[-3.6, 14.4], [6.2, 15.4]] },
  kick3: { feet: [[-4.6, 16.2], [4.6, 17.2]] },
};
const BELT = 10.2;

/** Body and legs without a face. */
const lower = (color, name, night) =>
  once(`legs ${color} ${name} ${night}`, () => {
    const cloth = clothOf(color, night);
    const [boot, brass] = [lit(BOOT, night), lit([BRASS], night)[0]];
    const { feet, hip = BELT } = LEGS[name];
    const parts = feet.flatMap(([x, y], i) => {
      const side = i ? 1 : -1;
      const ahead = name.startsWith("run") ? 1 : side; // where the tip of a boot points to
      return [
        { limbs: [{ from: at([side * 2.2, hip + 0.8, 2]), to: at([x, y - 1.7, 1.8]), tones: cloth.slice(1) }] },
        {
          limbs: [{ from: at([x - ahead * 0.4, y, 1.7]), to: at([x + ahead * 1.4, y + 0.2, 1.5]), tones: boot }],
          edge: LINE,
        },
      ];
    });
    const [left, belt] = at([-5, hip]);
    parts.push({
      limbs: [{ from: at([0, 5.8, 4.7]), to: at([0, hip - 0.4, 4.4]), tones: cloth }],
      edge: LINE,
      dots: [
        [left, belt, 10, 1, boot[2]],
        [left + 4, belt, 2, 1, brass],
      ],
    });
    return figure(SHEET.w, SHEET.h, LINE, parts);
  });

/* ---- arms ---- */

/** From an arm that hangs down to one that is stretched up: elbow and hand, for the one on the right. */
// prettier-ignore
const RAISED = [
  [[7.2, 9.8], [7.6, 12.8]],
  [[8, 9.8], [10.4, 12.2]],
  [[8.8, 9.2], [12.6, 10]],
  [[9.6, 8.2], [14, 6.8]],
  [[9.8, 7], [14, 2.8]],
  [[9.8, 5.8], [13.2, -0.8]],
  [[9.6, 4.6], [11.9, -4]],
  [[9.3, 3.6], [10.7, -6.6]],
  [[9, 2.6], [9.4, -8.8]],
];
/** What else hands can do. */
// prettier-ignore
const HELD = {
  hat: [[11, 3.4], [7.4, -4.6]], // at the brim
  shade: [[10.6, 5], [5, -2.4]], // above the eyes
  hug: [[8.2, 10.4], [2.2, 10.8]],
  rub: [[8.4, 9.4], [2.6, 8.8]],
  hip: [[9.8, 9], [5.4, 11.4]],
  clap: [[7.4, 10.8], [1.2, 8.8]],
  open: [[8.6, 10.2], [6.6, 8]],
  push: [[9.6, 8], [14.8, 6.8]], // straight ahead, to the right
  across: [[-0.4, 10.2], [-6.8, 8.6]], // the same with the arm on the left
};

/** One arm. @param {number} side −1 = the one on the left @param {string|number} pose A name, or a row of RAISED. */
const arm = (color, side, pose, night) =>
  once(`arm ${color} ${side} ${pose} ${night}`, () => {
    const cloth = clothOf(color, night);
    const [elbow, hand] = (HELD[pose] || RAISED[pose]).map(([x, y]) => [x * side, y]);
    return figure(SHEET.w, SHEET.h, LINE, [
      {
        limbs: [
          { from: at([5 * side, 7.6, 1.8]), to: at([...elbow, 1.6]), tones: cloth },
          { from: at([...elbow, 1.6]), to: at([...hand, 1.4]), tones: cloth },
        ],
        edge: LINE,
      },
      { limbs: [{ from: at([...hand, 2]), tones: lit(GLOVE, night) }], edge: LINE },
    ]);
  });

/* ---- to draw them ---- */

/**
 * Somebody who rides along: how to draw their face, as `faceOf` in pixelFace.js says it, their colour, and whether they
 * wear a straw hat.
 * @param {?string} color
 * @param {?string} emoji
 * @param {number} i
 */
export const riderOf = (color, emoji, i) =>
  Object.assign(faceOf(colorOf(color), emoji, { hats: "farm", i }), {
    color: colorOf(color),
    hat: wearsHat("farm", emoji),
  });

/** A head as a picture that nobody sees: it only says where snow can lie. The middle of the face is at HEAD.x/HEAD.y. */
export const HEAD = { w: 25, h: 30, x: 12, y: 19 };
export const headOf = ({ hat }) =>
  once(`head ${!!hat}`, () => {
    const p = easel(HEAD.w, HEAD.h, HEAD.x, HEAD.y);
    const r = (FACE - 1) / 2;
    p.fill(-r, -r, r, r, (x, y) => (Math.hypot(x, y) < r + 0.6 ? "#ffffff" : undefined));
    if (hat) p.rows(HATS.farm, HAT_AT.farm.x - r, HAT_AT.farm.y - r, PAINTS);
    return p.canvas();
  });

const put = (ctx, picture, x, y, flip) => {
  if (!flip) return ctx.drawImage(picture, x - SHEET.x, y - SHEET.y);
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(picture, -SHEET.x, y - SHEET.y);
  ctx.restore();
};

/**
 * Body and legs, to be drawn before the face.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof riderOf>} who
 * @param {number} x The middle of the face.
 * @param {number} y
 * @param {string} legs One of LEGS.
 * @param {boolean} night
 * @param {boolean} [flip] They run to the left.
 */
export const drawLegs = (ctx, who, x, y, legs, night, flip) => put(ctx, lower(who.color, legs, night), x, y, flip);

/**
 * Both arms. Where people sit or stand side by side they are drawn twice: all of them before the faces, and then what is
 * in front of their own one (`reach`), so that nobody's hand lies on the face of a neighbour.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof riderOf>} who
 * @param {number} x The middle of the face.
 * @param {number} y
 * @param {Array<number|string|null>} arms The one on the left and the one on the right: 0 (hangs down) … 1 (up in the
 *   air), or one of HELD; null = not to be seen.
 * @param {boolean} night
 * @param {number} [reach] Only what is at most so far to either side, see `elbowRoom`.
 */
export function drawArms(ctx, who, x, y, arms, night, reach = SHEET.x) {
  const [from, wide] = [SHEET.x - reach, Math.min(reach * 2 + 1, SHEET.w)];
  for (const [i, pose] of arms.entries()) {
    if (pose === null) continue;
    const named = typeof pose === "string" ? pose : Math.round(clamp(pose, 0, 1) * (RAISED.length - 1));
    const picture = arm(who.color, i ? 1 : -1, named, night);
    ctx.drawImage(picture, from, 0, wide, SHEET.h, x - reach, y - SHEET.y, wide, SHEET.h);
  }
}

/** How far that is, if the next one is so far away (0 = there is nobody): their own face is 8 wide to either side. */
export const elbowRoom = (gap) => (gap ? clamp(Math.floor(gap - FACE / 2), 8, SHEET.x) : SHEET.x);

/** Everything that can ever be needed of somebody, as a list of functions that paint one picture each. */
export const riderPictures = ({ color }, night) => [
  ...Object.keys(LEGS).map((name) => () => lower(color, name, night)),
  ...[-1, 1].flatMap((side) =>
    [...RAISED.keys(), ...Object.keys(HELD)].map((pose) => () => arm(color, side, pose, night)),
  ),
];
