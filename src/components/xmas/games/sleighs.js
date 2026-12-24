/* ====================================================================
   SLEIGH RIDE — a race over the roofs of the village
   --------------------------------------------------------------------
   Reindeer pull every player's sleigh as far as their score, and for every
   point of this round a present falls out of it. The finish is made of candy
   canes.
   ==================================================================== */

import { FESTIVE } from "../../pixelSprites.js";
import { race } from "../../recap/arcade/race.js";
import { glyphsForDelta } from "../../recap/recapShared.js";
import { between, box, clamp, makeCanvas, oneOf, rasterise } from "../../scene/pixelTools.js";
import { REINDEER } from "../art.js";
import { drawStars } from "../../scene/sky.js";
import { createSnow, drawAurora, drawVillage, parcel } from "../sceneryLife.js";
import { paintNight, paintRoofs } from "../sceneryPainter.js";

/** A player's sleigh, flying to the right: T, t and L are their colour. */
const SLEIGH = [
  " YY                      ",
  " TTY                     ",
  " TLTY               YYY  ",
  " TLTT              YT  Y ",
  " TTLTT             TT  Y ",
  " TTLTTTTTTTTTTTTTTTTT YY ",
  "  TTLLLLLLLLLLLLLLTTT    ",
  "  tTTYTTTYTTTYTTTYTTT    ",
  "  tTTTTTTTTTTTTTTTTT     ",
  "   ttttttttttttttt       ",
  "Y    Y     Y     Y    YY ",
  "YYYYYYYYYYYYYYYYYYYYYYY  ",
];
const LEN = SLEIGH[0].length;
const DEER = REINDEER[0][0].length + 1; // and the gap to the next one
const PAPERS = ["#e23b3b", "#2fa35a", "#3b82f6", "#a855f7", "#f5f5f5"];

const team = ({ W, snap, fx, cast, sound }) => {
  const sleighs = cast.map((a) => a.paint(SLEIGH));
  const plainNose = { ...FESTIVE, R: FESTIVE.K };
  const [leader, deer] = [FESTIVE, plainNose].map((palette) => REINDEER.map((rows) => rasterise(rows, palette)));
  const pull = clamp(Math.floor((W - 90) / 45), 1, 3); // reindeer in front of every sleigh
  for (const a of cast) {
    a.gifts = glyphsForDelta(a.to - a.from, 9);
    a.sent = null;
  }
  return {
    w: LEN + pull * DEER,
    h: SLEIGH.length,
    above: 12, // the hat counts, too
    pace: 130,
    sway: 0.06,
    draw(ctx, a, x, y, { t, dt, moving }) {
      const bob = (i) => snap(y + Math.sin(t * (4 + moving * 5) - i * 0.9 + a.i) * (0.5 + moving * 0.4));
      const own = bob(0);
      for (let i = 0; i < pull; i++) {
        const dx = x + LEN + i * DEER;
        const dy = bob(i + 1) + 1;
        ctx.fillStyle = "#e9b949"; // the reins
        for (let k = -5; k < 6; k++)
          ctx.fillRect(dx + k, snap((i ? bob(i) : own) + 5 + ((dy - own) * (k + 5)) / 11), 1, 1);
        const frame = Math.floor(t * (6 + moving * 9) + i * 1.5 + a.i) % REINDEER.length;
        ctx.drawImage((i === pull - 1 ? leader : deer)[frame], dx, dy);
      }
      a.face(ctx, x + 11.5, own - 0.5, t);
      ctx.drawImage(sleighs[a.i], x, own);

      if (Math.random() < dt * (4 + moving * 34))
        fx.add({
          x: x + between(-2, 14),
          y: own + between(9, 13),
          vx: between(-60, -20) * (0.3 + moving),
          vy: between(-4, 8),
          life: between(0.4, 1.1),
          g: 8,
          size: 1 + Math.round(Math.random()),
          color: Math.random() < 0.6 ? "#ffe28a" : "#ffffff",
          twinkle: true,
        });
      const sent = Math.floor(a.way * a.gifts + 1e-6);
      if (a.sent != null && sent > a.sent && sent - a.sent < 3) {
        sound("jingle");
        fx.add({
          x: x + 1,
          y: own + 6,
          vx: -34,
          vy: -16,
          g: 74,
          drag: 0.3,
          life: 9,
          draw: parcel(oneOf(PAPERS)),
        });
      }
      a.sent = sent;
    },
  };
};

/** Two candy canes, side by side, as high as the picture. */
function paintCandy(H) {
  const canvas = makeCanvas(8, H);
  const ctx = canvas.getContext("2d");
  for (let y = 0; y < H; y++)
    for (let x = 0; x < 8; x++) {
      const red = Math.floor((x + y) / 4) % 2;
      box(ctx, x, y, 1, 1, x === 7 ? (red ? "#991b1b" : "#cfe3f7") : red ? "#e02f2f" : "#ffffff");
    }
  return canvas;
}

const BULBS = ["#ff5a5a", "#ffd34d", "#6cc8ff", "#4fe08a"];

const overTheRoofs = (stage) => {
  const { W, H, snap } = stage;
  const night = paintNight(W, H);
  const roofs = paintRoofs(Math.max(W + 20, 240), Math.round(clamp(H * 0.22, 22, 42)));
  const candy = paintCandy(H);
  const snow = createSnow(stage);
  const { width: S, height: h } = roofs.canvas;
  let road = 0;
  return {
    behind(ctx, { t, dt, pace }) {
      road = (road + pace * 0.5 * dt) % S;
      ctx.drawImage(night.canvas, 0, 0);
      drawStars(ctx, night.stars, t);
      drawAurora(ctx, night, t);
      ctx.save();
      ctx.translate(-snap(road), H - h);
      for (let k = 0; k * S - road < W; k++) {
        ctx.drawImage(roofs.canvas, 0, 0);
        drawVillage(ctx, roofs, { t, snap, lean: -pace * 0.12 });
        ctx.translate(S, 0);
      }
      ctx.restore();
      ctx.fillStyle = "rgb(5 10 28 / 0.35)"; // so that the lowest sleigh stands out
      ctx.fillRect(0, H - h, W, h);
      snow.far(ctx, t, dt, -pace);
    },
    finish(ctx, x, t) {
      ctx.drawImage(candy, x, 0);
      for (let y = 2, i = 0; y < H; y += 7, i++) {
        const lit = (i + Math.floor(t * 6)) % 3;
        ctx.fillStyle = BULBS[i % BULBS.length];
        ctx.globalAlpha = lit ? 1 : 0.35;
        ctx.fillRect(x - 3, y, 2, 3);
        ctx.fillRect(x + 9, y + 3, 2, 3);
      }
      ctx.globalAlpha = 1;
    },
    front: (ctx, { t, dt, pace }) => snow.near(ctx, t, dt, -pace),
  };
};

export const sleighs = race({ lane: 25, mount: team, course: overTheRoofs });
