/* ====================================================================
   FX STAGE — the engine for effects in front of the game
   --------------------------------------------------------------------
   Framework-free (the React side is FxCanvas.jsx). It listens to the game's
   cues (lib/cues.js) and to presses of buttons, and draws in the scenery's
   coarse pixels, on a canvas that covers the screen but never takes a tap.
   Sparks are built in;
   anything bigger is an "actor" an edition adds (snowballs, meteors, …).
   Nothing flies over what stands at the right edge with `data-no-fx`: for
   the effects, the screen ends there.
   The loop only runs while something is on screen, and never under reduced
   motion.
   ==================================================================== */

import { onCue } from "../../lib/cues.js";
import { isUnseen } from "../../lib/still.js";
import { TAU, between, clamp, oneOf } from "./pixelTools.js";
import { artPixel, wantsStill } from "./stage.js";

/**
 * @typedef {object} Fx What an edition's effects work with. Lengths are in art pixels.
 * @property {number} W Only right after `wake()` (which every other method calls, too).
 * @property {number} H
 * @property {() => void} wake Switches the canvas on and measures the screen.
 * @property {(x: number, y: number, angle: number, speed: number, colors: string[], more?: object) => void} spark
 * @property {(selector: string, count: number, colors: string[]) => void} burstFrom Sparks from
 *   all around an element, flying outwards.
 * @property {(from: {x:number,y:number} | (() => {x:number,y:number}), to: {x:number,y:number}, count: number, colors: string[], more?: object) => void} stream
 *   Sparks that fly over to another place on the screen. If `from` is a function, every one of them starts at a place of
 *   its own; with `more.look(ctx, spark)` they are something else than sparks.
 * @property {(selector: string) => ({x: number, y: number, w: number, h: number}|null)} find Where an
 *   element is right now (its centre and size), or null.
 * @property {(actor: (ctx: CanvasRenderingContext2D, dt: number) => boolean) => void} add Draws every
 *   frame until it returns false.
 * @property {(ms: number, fn: () => void) => void} later
 */

/** Where the answer is once it's out: its text, or the right one of the options. */
export const ANSWER = ".qn-answer, .qn-win";

/**
 * Play effects into a canvas that covers the screen.
 * @param {HTMLCanvasElement} canvas
 * @param {object} kit
 * @param {Record<string, Array>} kit.sources Sparks that come out of an element on screen:
 *   cue → [selector, sparks, colours, delay in ms]. The delay is there because a sound
 *   comes a moment before React has drawn what it belongs to.
 * @param {(kind: string, detail: any, fx: Fx) => void} kit.react
 * @param {string[] | ((x: number, y: number, fx: Fx) => void)} kit.tap What every press of a button makes: a few sparks in
 *   these colours, or something of its own.
 * @returns {() => void} stop
 */
export function startFx(canvas, { sources, react, tap }) {
  const ctx = canvas.getContext("2d");
  const timers = new Set();
  let px = 3; // screen pixels per art pixel
  let sub = 1; // canvas pixels per art pixel
  let raf = 0;
  let last = 0;
  let sparks = [];
  let actors = [];

  const wake = () => {
    if (raf) return;
    px = artPixel(window.innerWidth, window.innerHeight);
    sub = px >= 4 ? 2 : 1; // half pixels on big screens, so things glide
    const edge = document.querySelector("[data-no-fx]")?.getBoundingClientRect();
    fx.W = edge?.width ? Math.floor(edge.left / px) : Math.ceil(window.innerWidth / px);
    fx.H = Math.ceil(window.innerHeight / px);
    canvas.width = fx.W * sub;
    canvas.height = fx.H * sub;
    canvas.style.width = `${fx.W * px}px`;
    canvas.style.height = `${fx.H * px}px`;
    canvas.style.display = "block";
    cleanBrush();
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const cleanBrush = () => {
    ctx.setTransform(sub, 0, 0, sub, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.imageSmoothingEnabled = false;
  };
  /** One frame of something. If it fails, it is gone, and nothing else: the last picture would stay up for good. */
  const attempt = (frame) => {
    try {
      return frame();
    } catch (problem) {
      console.error(problem);
      cleanBrush();
      return false;
    }
  };

  const fx = {
    W: 0,
    H: 0,
    wake,
    find(selector) {
      const rect = document.querySelector(selector)?.getBoundingClientRect();
      if (!rect?.width) return null;
      wake(); // the numbers below depend on the current size of an art pixel
      return {
        x: (rect.left + rect.width / 2) / px,
        y: (rect.top + rect.height / 2) / px,
        w: rect.width / px,
        h: rect.height / px,
      };
    },
    spark(x, y, angle, speed, colors, more) {
      wake();
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        life: between(0.5, 1.2),
        g: 90,
        drag: 1.6,
        color: oneOf(colors),
        star: Math.random() < 0.55,
        ...more,
      });
    },
    burstFrom(selector, count, colors) {
      const at = fx.find(selector);
      if (!at) return;
      // text can be a full-width line: don't let the sparks start far away from it
      const rx = Math.min(at.w / 2, fx.W * 0.22);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + between(-0.1, 0.1);
        const x = at.x + Math.cos(a) * rx * between(0.6, 1);
        const y = at.y + Math.sin(a) * (at.h / 2) * between(0.6, 1);
        fx.spark(x, y, a, between(25, 110), colors);
      }
    },
    stream(from, to, count, colors, more) {
      for (let i = 0; i < count; i++) {
        // a curve that swings out to one side, a little different for every spark
        const side = (i % 2 ? 1 : -1) * between(0.1, 0.45);
        const start = typeof from === "function" ? from() : from;
        const { x, y } = start;
        fx.spark(x, y, 0, 0, colors, {
          age: -i * 0.035,
          life: between(0.55, 0.75),
          star: i % 3 === 0,
          path: {
            from: start,
            to,
            bend: { x: (x + to.x) / 2 - (to.y - y) * side, y: (y + to.y) / 2 + (to.x - x) * side },
          },
          ...more,
        });
      }
    },
    add(actor) {
      wake();
      actors.push(actor);
    },
    later(ms, fn) {
      const id = setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    },
  };

  const move = (s, dt) => {
    if (s.path) return Object.assign(s, along(s, s.age));
    const damp = Math.exp(-s.drag * dt);
    s.vx *= damp;
    s.vy = s.vy * damp + s.g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
  };

  const drawSpark = (s) => {
    const left = s.path ? 1 : 1 - s.age / s.life;
    if (left < 0.4 && Math.random() > left * 2.4) return; // twinkle out
    const x = Math.round(s.x * 2) / 2;
    const y = Math.round(s.y * 2) / 2;
    ctx.fillStyle = s.color;
    if (s.star && left > 0.35) {
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    } else ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, 1, 1);
  };

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, fx.W, fx.H);
    const going = actors;
    actors = []; // an actor may bring in another one (a snowball its splat): that one's turn comes with the next picture
    const staying = going.filter((actor) => {
      const goesOn = attempt(() => actor(ctx, dt));
      ctx.globalAlpha = 1;
      return goesOn;
    });
    actors = staying.concat(actors);
    sparks = sparks.filter((s) => {
      s.age += dt;
      if (s.age < 0) return true;
      if (s.age > s.life) return false;
      move(s, dt);
      if (s.look) return attempt(() => (s.look(ctx, s), true));
      drawSpark(s);
      return true;
    });
    if (sparks.length || actors.length) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      canvas.style.display = "none";
    }
  };

  const off = onCue((kind, detail) => {
    if (wantsStill() || isUnseen()) return;
    react(kind, detail, fx);
    const source = sources[kind];
    if (!source) return;
    const [selector, count, colors, delay = 90] = source;
    fx.later(delay, () => fx.burstFrom(selector, count, colors));
  });

  const onPress = (e) => {
    if (wantsStill() || !e.target.closest?.("button:enabled, a[href], [role=button], label")) return;
    wake();
    const x = e.clientX / px;
    const y = e.clientY / px;
    if (x > fx.W) return;
    if (typeof tap === "function") return tap(x, y, fx);
    for (let i = 0; i < 9; i++)
      fx.spark(x, y, (i / 9) * TAU + between(-0.2, 0.2), between(28, 62), tap, {
        life: between(0.25, 0.5),
        g: 60,
      });
  };
  window.addEventListener("pointerdown", onPress, { passive: true });

  return () => {
    off();
    window.removeEventListener("pointerdown", onPress);
    timers.forEach(clearTimeout);
    cancelAnimationFrame(raf);
  };
}

/** Where a spark of a stream is `age` seconds after it left. */
export function along({ path: { from, to, bend }, life }, age) {
  const f = clamp(age / life, 0, 1) ** 1.7; // slow to leave, fast to arrive
  const k = 1 - f;
  return {
    x: k * k * from.x + 2 * k * f * bend.x + f * f * to.x,
    y: k * k * from.y + 2 * k * f * bend.y + f * f * to.y,
  };
}

/** Where a player's score is. */
export const scoreOf = (id) => `[data-entity="${CSS.escape(id)}"]`;

/**
 * The points a player just won, as sparks from the answer to their score.
 * @param {{id: string, delta: number}} points
 * @param {Fx} fx
 * @param {string[]} colors
 * @param {object} [own] For an edition where something else flies, with the same times.
 * @param {(tile: object) => {x: number, y: number}} [own.aim] Where to exactly.
 * @param {(answer: object, to: object) => {x: number, y: number}} [own.leave] Where from: asked again for every one of them.
 * @param {(n: number) => number} [own.count] How many, if not the usual `n`.
 * @param {(ctx: CanvasRenderingContext2D, spark: object) => void} [own.look] What it is.
 * @param {(to: {x: number, y: number}) => void} [own.land] What happens when the first ones arrive.
 */
export function flyPoints(
  { id, delta },
  fx,
  colors,
  { aim = (tile) => tile, leave = (answer) => answer, count = (n) => n, look, land } = {},
) {
  // the score's own tile has to be there; it is drawn a moment after the cue
  fx.later(60, () => {
    const tile = fx.find(scoreOf(id));
    if (!tile) return;
    const to = aim(tile);
    const answer = fx.find(ANSWER) || { x: fx.W / 2, y: fx.H * 0.45, w: 0, h: 0 };
    const n = count(Math.min(26, 9 + Math.abs(delta)));
    fx.stream(() => leave(answer, to), to, n, colors, { look });
    fx.later(620, () => {
      if (land) return land(to);
      for (let i = 0; i < 14; i++) fx.spark(to.x, to.y, (i / 14) * TAU, between(30, 75), colors, { life: 0.5 });
    });
  });
}
