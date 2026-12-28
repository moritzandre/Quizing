/* ====================================================================
   PLOT PLAN — where everything goes in a plot of the board
   --------------------------------------------------------------------
   Framework-free and pure. A plot can be 40 or 280 pixels wide, on a phone,
   on the host's laptop or on the TV. This works out how large its pixels are,
   how large the number can be, and how many plants find room beside and
   behind the sign. Everything is in art pixels unless it says otherwise;
   plotPainter.js paints it.
   ==================================================================== */

import { clamp, seeded } from "../scene/pixelTools.js";

/** What grows in which column: as different as possible from its neighbours, in colour and in shape. */
export const COLUMNS = ["radish", "pumpkin", "lavender", "sunflower", "cabbage", "tomato", "corn", "blueberry"];

/** How far a plot has got: 0 seedlings, 1 half grown, 2 almost there, 3 ripe, and this one: a prize exemplar. */
export const PRIZE = 4;

/**
 * The first row is always seedlings, the last one always the prize.
 * @param {number} qi Row, 0-based.
 * @param {number} rows How many there are.
 */
export const growth = (qi, rows) => (rows < 2 ? PRIZE - 1 : clamp(Math.round((qi / (rows - 1)) * PRIZE), 0, PRIZE));

/**
 * How many pixels of the screen (not of CSS) one pixel of the picture gets, so that a plot is 37 to 73 of them high.
 * @param {number} height On the screen.
 */
export const plotScale = (height) => Math.max(1, Math.floor(height / 36.5));

/** How a bed is built: the boards at the back, at the sides and in front with its upper edge. */
export const EDGE = { back: 4, side: 4, top: 2, front: 8 };

/** What the sign has around its number, in art pixels, and what is left of it when there is hardly any room. */
const FRAME = 4;
const SLIM = 3;

/**
 * How large the number is, in CSS pixels. The pixel font is only sharp in multiples of eight real pixels.
 * @param {object} plot
 * @param {number} plot.w Width of the plot in CSS pixels.
 * @param {number} plot.h
 * @param {number} plot.zoom CSS pixels per art pixel.
 * @param {number} plot.dpr
 * @param {number} plot.least What can still be read: up to there the sign may take up the whole width …
 * @param {number} plot.most … and from there on only this part of it.
 * @param {number} digits
 */
export function numberSize({ w, h, zoom, dpr, least, most }, digits) {
  const wide = Math.max(3, digits);
  const step = 8 / dpr;
  const fits = (size) =>
    size - step < least
      ? size * wide + SLIM * 2 * zoom <= w && size + SLIM * 2 * zoom <= h * 0.62
      : size * wide + FRAME * 2 * zoom <= w * most && size + FRAME * 1.5 * zoom <= h * 0.46;
  let size = step;
  while (fits(size + step)) size += step;
  return size;
}

/**
 * How far a tall plant may reach over the edge of its plot, into the grass behind it, and how far a giant one may: if it
 * is too tall for that, it stands deeper in the soil.
 */
const OVER = 5;
export const TOWER = 9;
/** The ground in front, next to the sign. */
export const floorOf = (h) => h - EDGE.front - EDGE.top - 1;

/**
 * @param {object} plot
 * @param {number} plot.w Width in art pixels.
 * @param {number} plot.h
 * @param {number} plot.number Height of the number in art pixels (it is as wide per digit).
 * @param {number} plot.digits
 * @param {number} plot.level 0 … PRIZE.
 * @param {number} plot.seed
 * @param {{w: number, h: number}} plot.plant Size of this crop's picture at this stage …
 * @param {{w: number, h: number}|null} [plot.prize] … and that of the giant one.
 * @returns {{sign: object, lamp: object, rows: number[], front: object[], back: object[]}} Plants as {x, y} of their foot, those
 *   farthest away first; `rows` = where the ridges are that they stand on.
 */
export function planPlot({ w, h, number, digits, level, seed, plant, prize }) {
  const random = seeded(seed);
  const wide = Math.ceil(number * Math.max(2.5, digits));
  const sign = { w: Math.min(w, wide + (wide + FRAME * 2 > w * 0.8 ? SLIM : FRAME) * 2), h: Math.ceil(number) + 6 };
  sign.x = Math.min(2, w - sign.w);
  sign.y = h - 5 - sign.h;
  const beside = sign.x + sign.w;
  const [left, right] = [EDGE.side, w - EDGE.side];
  const floor = floorOf(h);

  // where a row can stand: in front, next to the sign, and behind it, as far back as the plants aren't cut off
  // (young plants still have the soil around them to themselves, grown ones stand close together)
  const young = level < 2;
  const rows = [floor];
  const pitch = Math.max(8, Math.round(plant.h * (young ? 0.95 : 0.8)));
  const highest = Math.max(EDGE.back + 6, plant.h - OVER);
  for (let y = Math.max(sign.y + 1, highest); y >= highest && rows.length < 5; y -= pitch) rows.push(y);

  /** Whether enough of a plant is to be seen beside or above the sign. */
  const seen = (x, y) =>
    ((beside - x + plant.w / 2) / plant.w) * clamp((y - sign.y) / plant.h, 0, 1) < 0.42 || sign.y - y + plant.h > 9;
  // a row reaches from one side to the other, and the next one stands in its gaps
  const [first, last] = [right - plant.w / 2, left + plant.w / 2];
  const many = Math.max(1, 1 + Math.round((first - last) / (young || plant.w < 12 ? plant.w + 3 : plant.w * 0.8)));
  const step = (first - last) / Math.max(1, many - 1);
  const back = [];
  const front = [];
  rows.forEach((y, k) => {
    const gaps = k % 2 && many > 1;
    for (let i = 0; i < many - (gaps ? 1 : 0); i++) {
      const x = first - (i + (gaps ? 0.5 : 0)) * step;
      if (seen(x, y))
        (k ? back : front).push({ x: Math.round(x + random() * 2 - 1), y: y + Math.round(random() * 2 - 1) });
    }
  });
  // there is always room for one of them, and be it that only its top looks over the sign
  if (!front.length && !back.length) back.push({ x: Math.round(w / 2), y: Math.min(floor, sign.y + 3) });
  if (prize) {
    // the giant one stands beside the sign; where that would hide it, right behind it
    const aside = right - Math.floor(prize.w / 2) + 2;
    const behind = beside - (aside - prize.w / 2) > prize.w * 0.22;
    const y = behind ? Math.min(sign.y + 3, floor) : floor;
    // there it moves over a little for a small one, which shows how large it is; if there is no room for that, it is
    // all by itself in the middle
    const near = Math.round(clamp(beside - prize.w / 2, left + prize.w / 2 - 2, w / 2));
    const small = behind && plant.h < prize.h * 0.6 && near + prize.w / 2 - (first - plant.w / 2) < prize.w * 0.3;
    const x = small ? near : behind ? Math.round(w / 2) : aside;
    // whoever would be behind it steps aside
    const [from, to] = [x - prize.w / 2, x + prize.w / 2];
    const others = back.filter((other) => other.x + plant.w * 0.3 < from || other.x - plant.w * 0.3 > to);
    back.splice(0, back.length, ...others, { x, y, prize: true });
    front.splice(small ? 1 : 0);
  }
  const byDepth = (a, b) => a.y - b.y;
  // the lantern stands on the board in front, where its light reaches the number and the plants; if the sign takes up
  // all the room there is, it stands on the corner post behind them
  const giant = back.find((plant) => plant.prize && plant.y === floor);
  const free = giant ? giant.x - prize.w / 2 - 5 : w;
  const lamp =
    beside + 11 > w ? { x: w - 4, y: 0 } : { x: Math.round(Math.max(beside + 5, Math.min(w * 0.6, free))), y: h - 13 };
  return { sign, lamp, rows, front: front.sort(byDepth), back: back.sort(byDepth) };
}
