/* ====================================================================
   LAWN ART — who spends the day on the grass between the lanes
   --------------------------------------------------------------------
   Framework-free. With few pigs in the race the lanes are far apart, and
   there is room for more of the fair: a picnic, a duck in its tub, the prize
   pumpkin. Everybody in two pictures: at ease, and beside themselves.
   ==================================================================== */

import { shade } from "../../pixelSprites.js";
import { TAU, box, clamp, makeCanvas, rasterise, withOutline } from "../../scene/pixelTools.js";
import { STRAW } from "../palette.js";
import { FANS, PAINT, tinted } from "./fairArt.js";
import { snowOn } from "./year.js";

// prettier-ignore
const THINGS = {
  basket: ["   BBBBB   ", "  B     B  ", " B       B ", "bBBBBBBBBBb", "YBYBYBYBYBY", "BYBYBYBYBYB", "bBYBYBYBYBb", " bbbbbbbbb "],
  melon: ["RRRRRRRRR", "WRRKRRKRW", "eWRRRRRWe", " eWWRWWe ", "  eeeee  "],
  tub: ["   bbbbbbbbbbbbbbbbb   ", " bbCCCCCCCCCCCCCCCCCbb ", "bbCCWCCCCCcCCCCCCWCCCbb", "BBbbbbbbbbbbbbbbbbbbbBB", "BBBBbBBBBbBBBBbBBBBbBBB", "GGGGGGGGGGGGGGGGGGGGGGg", "bBBBbBBBBbBBBBbBBBBbBBb", " BBBbBBBBbBBBBbBBBBbBb ", " GGGGGGGGGGGGGGGGGGGGg ", " bBBbBBBBbBBBBbBBBBbBb ", "  bbbbbbbbbbbbbbbbbbb  "],
  gnome: ["    R    ", "   RR    ", "   RRR   ", "  RRRr   ", "  RRRRr  ", " RRRRRr  ", " PPPPPp  ", " PKPKPp  ", " WPPPWw  ", " WWWWWw  ", "CWWWWWCc ", "CCWWWCCPP", "CCCWCCcPp", " BBYBBb  ", " CCcCCc  ", " KK KKK  "],
  fish: ["  OOO  O", " OWOOOOO", "OKOOOOoO", " oOOoo o", "   oo   "],
  rosette: [" CCCCC ", "CCWWWCC", "CWYYYWC", "CWYYYWC", "CWYYYWC", "CCWWWCC", " CCCCC ", " Cc Cc ", " Cc Cc ", " C   C "],
};

/**
 * The guests of the fair, each of them as [calm, wild]. They stand on the lower edge of their pictures, which are no
 * more than 44 × 32.
 * @param {object} P The light of the fair (see fairArt.js).
 */
export function paintLawn(P) {
  const colors = tinted({ ...PAINT, C: "#3f9fd0", c: "#2b739f" }, P);
  const tone = P.dim;
  const line = tone("#5a3018");
  const shadow = shade(P.grass[4], -0.45);
  const straw = STRAW.map(tone);
  const drawn = (rows) => withOutline(rasterise(rows, colors), line);
  const thing = Object.fromEntries(Object.entries(THINGS).map(([name, rows]) => [name, drawn(rows)]));
  const fan = (kind, wild) => withOutline(rasterise(FANS[kind][wild], colors), line);
  /** Two pictures of somebody, on the shadow they throw to the lower right. */
  const guest = (w, h, [from, to], paint) =>
    [0, 1].map((wild) => {
      const canvas = makeCanvas(w, h);
      const ctx = canvas.getContext("2d");
      ctx.globalAlpha = 0.3;
      box(ctx, from + 2, h - 4, to - from, 4, shadow);
      box(ctx, from, h - 3, to - from + 4, 2, shadow);
      ctx.globalAlpha = 1;
      paint(ctx, wild);
      return P.snowy ? snowOn(canvas, P) : canvas;
    });

  return [
    // a sheep under a parasol
    guest(44, 32, [2, 38], (ctx, wild) => {
      for (let j = 0; j < 9; j++) {
        const left = Math.round(6 - j * 0.7);
        const long = 42 - left * 2;
        for (let i = 0; i < long; i++) {
          const red = (Math.floor((i / long) * 8) + Math.floor(j / 2.4)) % 2;
          box(ctx, left + i, 21 + j, 1, 1, colors[red ? "R" : "W"]);
        }
      }
      box(ctx, 1, 30, 40, 1, colors.r);
      const roof = makeCanvas(31, 11);
      for (let d = -15; d <= 15; d++) {
        const high = Math.round(Math.sqrt(1 - (d / 15.6) ** 2) * 9);
        const red = Math.floor((Math.asin(d / 15.6) / Math.PI + 0.5) * 7) % 2;
        const base = colors[red ? "R" : "W"];
        box(
          roof.getContext("2d"),
          d + 15,
          9 - high,
          1,
          high + ((d + 15) % 6 ? 1 : 0),
          shade(base, d > 7 ? -0.2 : -0.04),
        );
        box(roof.getContext("2d"), d + 15, 9 - high, 1, 2, shade(base, d > 7 ? -0.08 : 0.2));
      }
      box(ctx, 24, 9, 2, 16, line);
      box(ctx, 24, 9, 1, 15, colors.w);
      ctx.drawImage(fan("sheep", wild), 8, 12);
      ctx.drawImage(withOutline(roof, line), 8, 0);
      ctx.drawImage(thing.basket, 26, 18);
      ctx.drawImage(thing.melon, 1, 24);
    }),

    // a duck takes a bath
    guest(29, 26, [3, 25], (ctx, wild) => {
      ctx.drawImage(thing.tub, 2, 13);
      const duck = fan("duck", wild);
      ctx.drawImage(duck, 0, 0, 13, 12, 8, wild ? 4 : 5, 13, 12);
      ctx.drawImage(thing.tub, 0, 4, 25, 9, 2, 17, 25, 9);
      if (wild)
        for (const [x, y] of [[3, 9], [6, 5], [5, 12], [22, 6], [25, 10], [23, 12], [1, 13], [27, 6]]) // prettier-ignore
          box(ctx, x, y, y % 3 ? 1 : 2, 1, tone("#c9f3f2"));
    }),

    // a cat on a bale of hay
    guest(31, 33, [3, 24], (ctx, wild) => {
      const bale = makeCanvas(27, 19);
      const bc = bale.getContext("2d");
      for (let y = 0; y < 19; y++)
        for (let x = 0; x < 27; x++) {
          const [dx, dy] = [x - 9, y - 9];
          const r = Math.hypot(dx, dy);
          const light = (dx * -0.5 - dy * 0.8) / 9;
          if (r < 9.6) {
            // its end, rolled up like a snail
            const turn = (((r / 2.6 - Math.atan2(dy, dx) / TAU) % 1) + 1) % 1;
            box(bc, x, y, 1, 1, straw[clamp((turn < 0.3 ? 3 : 1) + (light < -0.45 ? 1 : light > 0.5 ? -1 : 0), 0, 3)]);
          } else if (Math.hypot(Math.max(0, x - 17), dy) < 9.6 && x > 9) {
            // and its side, held together by twine
            const twine = x === 14 || x === 19 || x === 23;
            box(bc, x, y, 1, 1, twine ? colors.b : straw[clamp(Math.floor(1.6 - (dy / 9) * -1.6 + ((x * 7 + y * 5) % 4 ? 0 : 0.7)), 1, 4)]); // prettier-ignore
          }
        }
      ctx.drawImage(withOutline(bale, straw[4]), 1, 12);
      ctx.drawImage(fan("cat", wild), 8, wild ? 0 : 1);
    }),

    // the biggest pumpkin of the year, and somebody who would like to eat it
    guest(34, 27, [5, 29], (ctx, wild) => {
      ctx.drawImage(fan("piglet", wild), 1, wild ? 1 : 5);
      const skin = ["#ffc674", "#f59d45", "#d9772b", "#a9511f"].map(tone);
      const pumpkin = makeCanvas(27, 20);
      const pc = pumpkin.getContext("2d");
      const rib = (cx, rx, ry) => {
        for (let y = 0; y < 20; y++)
          for (let x = 0; x < 27; x++) {
            const [dx, dy] = [(x + 0.5 - cx) / rx, (y + 0.5 - 11.5) / ry];
            const r = Math.hypot(dx, dy);
            if (r > 1) continue;
            const light = dx * 0.35 + dy * 0.5 + (cx - 13.5) * 0.035;
            box(pc, x, y, 1, 1, r > 0.86 && dy > -0.75 ? skin[3] : skin[light < -0.3 ? 0 : light < 0.24 ? 1 : 2]);
          }
      };
      rib(5.4, 5, 6.6);
      rib(21.6, 5, 6.6);
      rib(8.8, 5, 7.6);
      rib(18.2, 5, 7.6);
      rib(13.5, 4.6, 7.8);
      box(pc, 13, 1, 3, 4, tone("#5d7a34"));
      box(pc, 13, 1, 1, 4, tone("#8fae4e"));
      box(pc, 15, 0, 3, 2, tone("#5d7a34"));
      ctx.drawImage(withOutline(pumpkin, line), 5, 4);
      ctx.drawImage(thing.rosette, 23, 13);
    }),

    // a garden gnome at its pond: it never moves, but the fish do
    guest(39, 21, [1, 35], (ctx, wild) => {
      const water = P.water;
      for (let y = -4; y <= 4; y++)
        for (let x = -11; x <= 11; x++) {
          const r = (x / 11.5) ** 2 + (y / 4.4) ** 2;
          if (r > 1) continue;
          const shore = r > 0.72;
          const pebble = colors[(x * 5 + y * 3 + 60) % 4 < 2 ? "G" : "g"];
          box(ctx, 26 + x, 16 + y, 1, 1, shore ? pebble : water[y < -1 ? 3 : (x + y * 4 + 60) % 9 < 3 ? 1 : 2]);
        }
      ctx.drawImage(thing.gnome, 0, 3);
      const bent = wild ? 3 : 0;
      for (let k = 0; k <= 13; k++)
        box(ctx, 9 + k, 14 - k * 0.95 + (k / 13) ** 3 * bent * 2, 1, 2, colors[k < 7 ? "B" : "b"]);
      box(ctx, 23, 2 + bent * 2, 1, 13 - bent * 2, P.chalk);
      if (wild) {
        ctx.drawImage(thing.fish, 27, 5);
        for (const [x, y] of [[25, 14], [28, 13], [34, 13], [36, 11], [31, 14]]) box(ctx, x, y, 1, 1, tone("#e4fbff")); // prettier-ignore
      } else {
        box(ctx, 22, 14, 3, 1, colors.R);
        box(ctx, 22, 15, 3, 1, colors.W);
      }
    }),

    // a hen has taken her children along
    guest(33, 17, [2, 28], (ctx, wild) => {
      for (let k = 0; k < 22; k++) box(ctx, 1 + ((k * 13) % 29), 13 + (k % 3), 3, 1, straw[k % 4]);
      ctx.drawImage(fan("hen", wild), 1, 0);
      ctx.drawImage(fan("chicks", wild), 16, wild ? 1 : 3);
    }),
  ];
}
