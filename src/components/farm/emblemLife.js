/* ====================================================================
   EMBLEM LIFE — what happens on the card of a quiz
   --------------------------------------------------------------------
   Framework-free. A light wind plays with the leaves. When the pointer
   comes, the crop hops out of its pot and drops back into it, and somebody
   comes to see what is going on: a mouse looks over the edge, a butterfly
   sits down on a leaf. Now and then they come by themselves, because a phone
   has no pointer.
   ==================================================================== */

import { between, box, clamp, rasterise, smooth } from "../scene/pixelTools.js";
import { animal } from "./animals.js";
import { SIZE, emblemOf } from "./emblemArt.js";

/** How much room there is around an emblem, in its pixels, for whatever hops and flies. */
export const ROOM = 7;
/** … and so many pixels wide and high it is altogether. */
export const WIDE = SIZE + ROOM * 2;

const half = (v) => Math.round(v * 2) / 2;

/* ---- the crop ---- */

const DROPS = 0.45; // when it is back in its pot …
const RESTS = 0.73; // … and doesn't bounce any more
const arc = (s, from, to, high) => (4 * high * (s - from) * (to - s)) / (to - from) ** 2;
/** How high it is, so many seconds after the pointer has come. */
function hop(s) {
  if (s < 0 || s > RESTS) return 0;
  if (s < 0.08) return -1; // it bends its knees
  if (s < DROPS) return arc(s, 0.08, DROPS, 6);
  if (s < 0.53) return -1;
  return arc(s, 0.53, RESTS, 2);
}

const STRIP = 6;
/** Draw something so that its top leans over and its foot stays where it is. */
function leaning(ctx, { picture, foot }, y, lean) {
  for (let top = 0; top < foot; top += STRIP) {
    const h = Math.min(STRIP, SIZE - top);
    ctx.drawImage(picture, 0, top, SIZE, h, half(lean * (1 - top / foot)), y + top, SIZE, h);
  }
}

/* ---- the guests ---- */

// Everybody else lives in animals.js; this one is so small that it is only seen here.
// prettier-ignore
const LADYBIRD = [
  [
    "   ooo   ",
    "  oaRro  ",
    " oRkRRko ",
    " oRRRRRHH",
    " okRRkRHw",
    "  l l l  ",
  ],
  [
    "   ooo   ",
    "  oaRro  ",
    " oRkRRko ",
    " oRRRRRHH",
    " okRRkRHw",
    "   l l l ",
  ],
  [
    " ooW     ",
    "oaRoWWo  ",
    "oRkoWoRo ",
    " oookkoHH",
    "   kkkkHw",
    "         ",
  ],
  [
    "         ",
    " oo   oo ",
    "oaRooooRo",
    "oRkkkkkHH",
    " oWWkkkHw",
    "  WWW    ",
  ],
];
const SPOTS = { o: "#551119", a: "#ff9a7c", R: "#e8402f", r: "#c22c2a", k: "#3a1a1a", H: "#2f1a1c", w: "#ffffff", l: "#3a1a1a", W: "#dff0f6" }; // prettier-ignore
let ladybirds = null;
const ladybird = (i) => (ladybirds ??= LADYBIRD.map((rows) => rasterise(rows, SPOTS)))[i];

const FLUTTER = [0, 1, 2, 1];
const beat = (t, n) => Math.floor(t * n);
/**
 * Everybody who comes to have a look. Those with `up` climb out from behind the rim, so many pixels high in so many
 * seconds; the others come flying. `is` = what they look like `t` seconds after they have arrived (below 0: on their way).
 */
export const GUESTS = {
  mouse: { up: [9, 0.3], is: (t) => (t < 0.7 ? animal("mouse", "sit") : animal("mouse", "nibble", beat(t, 7))) },
  chick: { up: [7, 0.24], is: (t) => animal("chick", "hop", beat(t, 5) % 4 === 1 ? 1 : 0) },
  frog: { up: [9, 0.2], is: (t) => animal("frog", t % 1.6 > 0.9 && t % 1.6 < 1.3 ? "croak" : "sit") },
  mole: { up: [11, 0.5], is: (t) => animal("mole", t < 0 || t % 3 > 2.2 ? "look" : "grab", beat(t + 9, 2)) },
  worm: { up: [7, 0.45], is: () => animal("worm", "peek") },
  snail: { up: [8, 1.1], is: (t) => (t < -0.5 ? animal("snail", "hide") : animal("snail", "crawl", beat(t + 9, 3))) },
  bee: { is: (t) => animal("bee", "fly", t < 0 || t % 1.9 > 1.5 ? beat(t + 9, 22) : 0) },
  butterfly: {
    is: (t, coat) => {
      if (t < 0) return animal("butterfly", "fly", FLUTTER[beat(t + 9, 17) % 4], { coat });
      return t % 1.5 < 0.9 ? animal("butterfly", "sit", 0, { coat }) : animal("butterfly", "fly", 1 + (beat(t, 8) & 1), { coat }); // prettier-ignore
    },
  },
  ladybird: { is: (t) => ladybird(t < 0 ? 2 + (beat(t + 9, 24) & 1) : t % 1.8 < 0.8 ? beat(t, 9) & 1 : 0) },
};
const FLIGHT = 0.9; // seconds

/** Puts the guest where it is: `way` = how much of its way it has come, 0 … 1. */
function drawGuest(ctx, [who, x, y, dir, coat], way, t, leaves) {
  const { up, is } = GUESTS[who];
  const picture = is(t, coat);
  let [px, py, faces] = [x, y, dir];
  let below = 0; // so much of it is still behind the rim
  if (up) {
    below = up[0] * (1 - way) ** 2;
    if (who === "worm") {
      below += 0.7 + Math.sin(t * 6) * 0.7;
      px += Math.sin(t * 3.1) * 1.4;
    }
    if (who === "snail" && t > 0) px += dir * Math.min(4, t * 1.1);
  } else {
    const far = 1 - smooth(0, 1, way);
    px -= dir * far * 27 + Math.sin(way * 11) * 2.4 * far;
    py -= far * 21 + Math.sin(way * 16) * 3 * far;
    if (who === "ladybird" && t > 0) px += dir * Math.min(3, Math.floor(t / 1.8) + Math.min(0.8, t % 1.8));
    if (leaves) faces = -dir;
  }
  const { width, height } = picture;
  const seen = height - half(below);
  ctx.save();
  ctx.translate(half(px), half(py));
  ctx.scale(faces, 1);
  if (seen > 0) ctx.drawImage(picture, 0, 0, width, seen, -width / 2, -seen, width, seen);
  ctx.restore();
}

/* ---- all of it ---- */

/**
 * The emblem of a quiz, alive.
 * @param {number} n Which quiz in the list it is.
 * @returns {{watch: (on: boolean) => void, draw: (ctx: CanvasRenderingContext2D, t: number, dt: number) => void}}
 *   `watch` = the pointer has come, or has gone. `draw` paints a picture of WIDE x WIDE pixels.
 */
export function createEmblem(n) {
  const { layers, spills, guest } = emblemOf(n);
  const front = layers.findLastIndex(({ hops }) => !hops);
  const { up } = GUESTS[guest[0]];
  const takes = up ? up[1] : FLIGHT;
  const crumbs = [];
  let watched = false;
  let since = 99; // seconds since the pointer has come …
  let way = 0; // … how far the guest has got …
  let there = 0; // … how long it has been there …
  let visit = between(4, 22); // … and when it comes the next time without having been called
  let stays = 0;

  function spill() {
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      crumbs.push({
        x: SIZE / 2 + side * between(7, 13),
        y: 27,
        vx: side * between(6, 30),
        vy: -between(24, 62),
        color: spills[i % spills.length],
        age: 0,
      });
    }
  }

  return {
    watch(on) {
      watched = on;
      if (on && since > RESTS) since = 0;
    },
    draw(ctx, t, dt) {
      const before = since;
      since += dt;
      if (before < DROPS && since >= DROPS) spill();
      if (!watched && (visit -= dt) < 0) [visit, stays] = [between(16, 40), between(2.6, 4)];
      stays -= dt;
      const wanted = watched ? since > 0.4 : stays > 0;
      const arrived = way >= 1;
      way = clamp(way + (wanted ? dt : -dt * 1.3) / takes, 0, 1);
      there = way < 1 ? (way - 1) * takes : arrived ? there + dt : 0;

      ctx.translate(ROOM, ROOM);
      const wind = Math.sin(t * 0.9 + n) * 0.55 + Math.sin(t * 2.3 + n * 2) * 0.4;
      const lean = wind + 2.4 * Math.sin(since * 17) * Math.exp(-3 * since);
      layers.forEach((layer, i) => {
        if (i === front && up && way > 0) drawGuest(ctx, guest, way, there, !wanted);
        // leaves are light: they are a little late, and get a little higher
        const y = layer.hops ? -half(layer.sways ? hop(since - 0.035) * 1.12 : hop(since)) : 0;
        if (layer.sways) leaning(ctx, layer, y, lean);
        else ctx.drawImage(layer.picture, 0, y);
      });
      if (!up && way > 0) drawGuest(ctx, guest, way, there, !wanted);
      for (let i = crumbs.length; i--; ) {
        const o = crumbs[i];
        o.age += dt;
        o.vy += 230 * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        if (o.age > 0.7) crumbs.splice(i, 1);
        else box(ctx, half(o.x), half(o.y), o.age < 0.45 ? 1.5 : 1, o.age < 0.45 ? 1.5 : 1, o.color);
      }
    },
  };
}
