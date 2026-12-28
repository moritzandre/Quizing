/* ====================================================================
   FRAME ENGINE — the picture on the barn wall
   --------------------------------------------------------------------
   Framework-free; scene/PictureCanvas.jsx plays it, scene/pictures.js says
   which piece leaves when. A bean winds its way around the frame while the
   picture gets clearer: it is the clock of this stage. At the end its pod
   hangs beside the sign with the points, and when the answer is out,
   everything is in bloom. Where nothing gets clearer, morning glories grow
   on both sides and keep their blossoms closed until the answer comes.
   ==================================================================== */

import { onCue } from "../../lib/cues.js";
import { createParticles } from "../scene/particles.js";
import { between, clamp, makeCanvas, oneOf, smooth } from "../scene/pixelTools.js";
import { paintLantern, paintSign, paintStill, ropesAt } from "./frameArt.js";
import { createCover } from "./frameCovers.js";
import { createCat, createSnail, createVisitors } from "./frameGuests.js";
import { BEAN, GLORY, POD, createPlant, pod } from "./framePlants.js";
import { DOWN, OUT, UP, hang, lanternsAt, lightAt, stamp, tint } from "./frameTools.js";

/**
 * What the page leaves room for. Only the tips of a few leaves and the lower end of the sign reach beyond it: where the
 * page scrolls (at the host's, and on the remote), that may be cut off.
 */
const EDGE = { x: 18, top: 21, bottom: 15 };
const SIGN = 12; // the middle of the signs, so far below the picture
/**
 * While a picture is enlarged, a second sign says how much. So that the two don't get in each other's way, this one
 * hangs so many pixels further to the right than PictureCanvas has it …
 */
const ASIDE = 14;
/** … and below a narrow picture the one with the points moves to the left, which is good for the pod beside it, too. */
const signAt = (W) => W / 2 - clamp(37 - W / 2, 0, 20);

let buzzed = -Infinity;
onCue((cue) => {
  if (cue === "buzz") buzzed = performance.now();
});

/** The bean: up on the left, along the top, down on the right, and back below the picture to the sign. */
function plantBean(W, H, keepOff) {
  const [left, up, right, low] = [-5.5, -5.5, W + 4.5, H + 5];
  const end = Math.round(signAt(W)) + 23;
  return createPlant(BEAN, {
    W,
    H,
    hand: 1,
    corners: [
      [left, H - 26],
      [left, up],
      [right, up],
      [right, low],
      [end + 6, low],
    ],
    keepOff: [...keepOff, [W + 14, H - 3, 9]], // (that is the watering can)
    end: [end, H + 2],
  });
}

/** Morning glories, a large one on the left and a small one on the right. */
function plantGlories(W, H, keepOff) {
  const [left, up, right] = [-5.5, -5.5, W + 4.5];
  const large = [
    [left, H - 26],
    [left, up],
    [Math.min(W * 0.42, W - 44), up],
  ];
  const small = [
    [right, H - 26],
    [right, 26],
  ];
  return [
    createPlant(GLORY, { W, H, keepOff, hand: 1, seed: 4, corners: large }),
    createPlant(GLORY, { W, H, keepOff, hand: -1, seed: 8, corners: small }),
  ];
}

const PETALS = {
  bean: ["#ffffff", "#ffe6f3", "#f9b9da", "#cf6fae"],
  glory: ["#ffffff", "#a9bbff", "#7487f0", "#ffd84e"],
};
/** A petal sails down, from side to side, and turns over and over. */
function petal(x, y, colors, light) {
  const [front, back] = [oneOf(colors), oneOf(colors)].map((color) => tint(color, light));
  const phase = Math.random() * 6;
  return {
    x,
    y,
    vx: between(-18, 18),
    vy: between(-34, -10),
    g: 34,
    drag: 1.6,
    life: between(1.8, 3.4),
    age: -between(0, 0.25),
    draw(ctx, px, py) {
      const turn = Math.sin(this.age * 6 + phase);
      const far = this.life - this.age < 0.4;
      ctx.fillStyle = turn > 0 ? front : back;
      ctx.fillRect(
        px + Math.round(Math.sin(this.age * 3 + phase) * 3),
        py,
        far || Math.abs(turn) < 0.4 ? 1 : 2,
        far ? 1 : 2,
      );
    },
  };
}

export const BARN_WALL = {
  margin: EDGE,
  over: { x: OUT - EDGE.x, top: UP - EDGE.top, bottom: DOWN - EDGE.bottom },
  sign: {
    y: SIGN + 0.5,
    // An em is 8 pixels, and half of the stage W / 2 + EDGE.x of them: so this is signAt, and for the second number (only
    // that one is `aria-hidden`) it is ASIDE.
    className:
      "text-[#fff3dc] [text-shadow:0_0.125em_0_#2b180e] translate-x-[clamp(-2.5em,50cqw-6.875em,0px)] aria-hidden:translate-x-[1.75em]",
  },
  build({ W, H, effect }) {
    const lamps = lanternsAt(W);
    const keepOff = [...lamps.map(([x, y]) => [x, y - 1, 10]), ...ropesAt(W).map((x) => [x, -14, 8])];
    const plants = effect ? [plantBean(W, H, keepOff)] : plantGlories(W, H, keepOff);
    const [main] = plants;
    const signX = signAt(W);
    const cover = createCover(effect, W, H);

    // the cat keeps clear of the rope if there is room, and the snail of the cat
    const catX = W > 110 ? W - 33 : W - 20;
    const cat = W > 40 ? createCat(W, catX) : null;
    const snail = catX > 48 ? createSnail(W, 14, catX - 30) : null;
    const visitors = createVisitors(W, H, main);

    /* wall, frame and stems: they lie on one canvas, of which only the edges are drawn */
    const wall = makeCanvas(W + OUT * 2, H + UP + DOWN);
    const wc = wall.getContext("2d");
    wc.translate(OUT, UP);
    const SHADE = 3; // so far the frame's shadow falls on the picture
    const edges = [
      [-OUT, -UP, W + OUT * 2, UP + SHADE],
      [-OUT, SHADE, OUT + SHADE, H - SHADE],
      [W, SHADE, OUT, H - SHADE],
      [-OUT, H, W + OUT * 2, DOWN],
    ];
    let still = null;
    let look = ""; // the time of the day and of the year for which it is painted

    const flying = createParticles([]);
    let thrown = 0; // how many petals have been thrown
    let ripe = 0; // how long the pod is by now
    let fallen = Infinity; // for how long the sign in the corner has been falling

    return (ctx, t, dt, s) => {
      const root = document.documentElement;
      const night = root.classList.contains("dark");
      const season = root.dataset.season ?? "";
      const buzz = (performance.now() - buzzed) / 1000;
      const done = s.revealed || (effect != null && s.progress >= 1);

      cover?.(ctx, t, dt, night, s);

      /* wall and frame, and what grows on it */
      const quiet = s.value == null ? 0.72 : 0.4 + 0.6 * (1 - clamp(s.left, 0, 1));
      const grown = done ? 1 : effect ? s.progress : quiet;
      let anew = false;
      for (const plant of plants) if (plant.step(dt, grown, s.since >= 0, s.since * 340)) anew = true;
      if (look !== `${night} ${season}`) {
        look = `${night} ${season}`;
        still = paintStill(W, H, { night, season, pots: plants.length });
        anew = true;
      }
      if (anew) {
        wc.clearRect(-OUT, -UP, wall.width, wall.height);
        stamp(wc, still, 0, 0);
        for (const plant of plants) plant.dress(night, season);
      }
      for (const plant of plants) plant.paint(wc);
      for (const [x, y, w, h] of edges) ctx.drawImage(wall, x + OUT, y + UP, w, h, x, y, w, h);
      if (s.value != null) {
        const wide = Math.max(20, String(s.value).length * 8 + 10);
        stamp(ctx, paintSign(wide, lightAt(W, signX, H + SIGN, night)), signX, H + SIGN);
      }
      for (const plant of plants) plant.draw(ctx, t);
      if (effect === "zoom") {
        // nobody needs it any more once the whole picture is there: then it falls down
        fallen = !done && s.progress < 0.999 ? 0 : dt === 0 ? Infinity : fallen + dt;
        const y = SIGN + 215 * fallen * fallen;
        if (y < DOWN + 12) stamp(ctx, paintSign(36, lightAt(W, W, H + SIGN, night)), W - 17 + ASIDE, H + y);
      }
      if (effect) {
        const long = main.grown < main.length - 3 ? 0 : done ? POD : 3 + 7 * smooth(0.93, 1, s.progress);
        ripe = dt === 0 ? long : ripe + (long - ripe) * Math.min(1, dt * 7);
        if (ripe > 2) {
          const { x, y } = main.pointAt(main.length);
          hang(ctx, pod(Math.round(ripe), lightAt(W, x, y, night)), x, y, Math.sin(t * 1.7) * 1.2);
        }
      }
      lamps.forEach(([x, y], i) => {
        hang(ctx, paintLantern(night, Math.floor(t * 7 + i * 1.6) % 3), x, y, Math.sin(t * 1.3 + i * 2) * 0.8);
      });

      /* who is there */
      snail?.(ctx, t, dt, night, buzz, season === "winter");
      cat?.(ctx, t, night, s.since, buzz);
      visitors(ctx, t, dt, night);

      /* and petals for whoever has got it, from all along the way */
      if (s.since < 0) thrown = 0;
      while (s.since < 4 && s.since >= 0.35 + thrown * 0.03 && thrown < 74) {
        const plant = plants[thrown % 3 ? 0 : plants.length - 1];
        const [x, y] = plant.beside(plant.pointAt(((thrown * 0.618) % 1) * plant.grown), between(3, 9));
        flying.add(petal(x, y, effect ? PETALS.bean : PETALS.glory, lightAt(W, x, y, night)));
        thrown += 1;
      }
      flying.step(dt, { H: H + DOWN, u: 1 });
      flying.draw(ctx, Math.round);
    };
  },
};
