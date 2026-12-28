/* ====================================================================
   FARM SCENE — the valley behind every screen of the Farm Edition
   --------------------------------------------------------------------
   Framework-free (the React side is SceneCanvas.jsx). Every round is another
   season: `here {n}` and `warp {n}` say which one. The next season is
   painted while the current one is still to be seen, a few milliseconds per
   frame, so that it is ready when the quiz moves on. farmPainter.js paints,
   farmLife.js moves, this file only knows when.

   While the valley is there, <html data-season> tells stylesheets and small
   pieces what time of the year it is.
   ==================================================================== */

import { createStage } from "../scene/stage.js";
import { drawAir, drawLand } from "./farmLife.js";
import { startValley } from "./farmPainter.js";
import { createResidents } from "./residents.js";
import { seasonAt } from "./seasons.js";

/** How long the painting may hold up a frame (ms): while nobody waits for it, and when it is needed now. */
const ASIDE = 3;
const URGENT = 8;

let round = 0; // whose season it is
let valley = null; // what is to be seen
let next = null; // the valley that is being painted: {round, valley, work, ready}
let waiting = false; // the quiz has moved on already, `next` is only not finished yet

/** Everything that moves goes by this (see drawLand). It starts somewhere in the middle, so that the air isn't empty. */
const now = { t: 60, snap: Math.round, cam: { x: 0, y: 0 }, wind: 0, turned: 0, still: false };

/** Who lives here (see drawLand for where they are drawn). */
const residents = createResidents();
now.pasture = () => residents.drawBack(now.ctx, now, valley);
now.yard = () => residents.drawYard(now.ctx, now, valley);
now.front = () => residents.drawAir(now.ctx, now, valley);

const wear = () => (document.documentElement.dataset.season = seasonAt(round).time);

/** Begin with the valley of a round, unless it is under way already. */
function prepare(n) {
  const { W, H, night } = valley;
  if (next?.round === n && next.valley.W === W && next.valley.H === H && next.valley.night === night) return;
  next = { round: n, ready: false, ...startValley(W, H, seasonAt(n), night) };
}

/** The new season is there. */
function change() {
  stage.dissolve(0.9);
  valley = next.valley;
  next = null;
  waiting = false;
  residents.settle(valley);
  wear();
}

/** The quiz has got to another round. @returns {boolean} whether that means another picture */
function travel(n) {
  const to = Math.max(0, n ?? 0); // before the first round it is spring already
  if (to === round) return false;
  round = to;
  return true;
}

const stage = createStage({
  paint(W, H, night) {
    const job = startValley(W, H, seasonAt(round), night);
    job.work();
    valley = job.valley;
    next = null;
    waiting = false;
    residents.settle(valley);
    wear();
    return { W, H, night };
  },
  step(_, dt) {
    now.t += dt;
    // a slow look around: what is near moves more than what is far away
    now.cam.x = Math.sin(now.t * 0.11) * 0.55;
    now.cam.y = Math.sin(now.t * 0.07) * 0.12 - 0.12;
    residents.step(dt);
    now.wind = residents.wind();
    if (!next) prepare(round + 1);
    if (!next.ready) next.ready = next.work(performance.now() + (waiting ? URGENT : ASIDE));
    if (waiting && next.ready) change();
  },
  draw(ctx, _, { snap, veil }) {
    now.snap = snap;
    now.ctx = ctx;
    drawLand(ctx, valley, now);
    veil();
    drawAir(ctx, valley, now);
  },
  react(kind, detail) {
    residents.react(kind, detail);
    if ((kind !== "here" && kind !== "warp") || !travel(detail?.n)) return;
    waiting = true;
    prepare(round);
    if (next.ready) change();
  },
  settle: (kind, detail) => (kind === "here" || kind === "warp") && travel(detail?.n),
  pose() {
    now.still = true;
    const undo = residents.pose();
    return () => {
      now.still = false;
      undo();
    };
  },
});

let attached = 0;
/** Paints the valley into a canvas for as long as it is attached; see stage.js. */
export function attachFarm(canvas) {
  attached++;
  const detach = stage.attach(canvas);
  wear();
  return () => {
    detach();
    if (--attached === 0) delete document.documentElement.dataset.season;
  };
}
