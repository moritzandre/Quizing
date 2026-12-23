/* ====================================================================
   ARCADE MACHINE — what the minigames between the rounds run on
   --------------------------------------------------------------------
   A game shows every player's way from the score before the round to the
   score after it. Where everybody is depends on nothing but how far the
   recap is (`clock`), so the host and the TV show the same, and a screen
   that was asleep is right again at once. Only stars, snow, sparks and smoke
   have a life of their own.

   A game is `{ layout, needs(n), start(stage) }`:
     layout  "lanes" (one row per player) or "columns": where the names go
             (ArcadeRecap.jsx)
     needs   the art pixels it can't do without for n players; how big a
             pixel is on the screen follows from that
     start   builds everything for a size and returns `{ draw, step }`:
             `draw(ctx, {t, dt, p})` paints a frame, `step(player, k)` is
             told when the k-th of a player's `steps` has happened (an
             invader hit, a cow caught, …)
   Lengths are art pixels, times are seconds.

   Which games there are and how the machine looks is up to the edition: see
   space/games/index.js and xmas/games/index.js.
   ==================================================================== */

import { BARE_HEADED, EYES, FESTIVE, SANTA_HAT, SPRITES, XMAS_SPRITES, mirrorRow, shade } from "../../pixelSprites.js";
import { createParticles } from "../../scene/particles.js";
import { between, box, clamp, makeCanvas, rasterise, stamp } from "../../scene/pixelTools.js";
import { MIN_FRAME } from "../../scene/stage.js";
import { phaseFor } from "../recapShared.js";

/**
 * @typedef {object} Cabinet The machine as it stands in one edition.
 * @property {Record<string, object>} games By their names in RECAP_VARIANTS (lib/model.js).
 * @property {Record<string, string>} palette The colours its drawings are made of.
 * @property {string[]} sparks What the fireworks are made of.
 * @property {boolean} [hats] The players wear Santa hats.
 * @property {string} frame Classes for the machine itself, …
 * @property {string} hud … the colour of its edge …
 * @property {string} ink … and a class for the colour of its writing.
 */

/** An avatar's diameter. */
export const FACE = 15;

/** An avatar as a round badge: with its eyes open, and shut. */
function paintFace(color, emoji) {
  const rows = (SPRITES[emoji] || XMAS_SPRITES[emoji] || SPRITES.ghost).map(mirrorRow);
  const palette = { ...FESTIVE, D: shade(color, -0.42), L: shade(color, 0.4) };
  const eyes = EYES[emoji];
  const mid = (FACE - 1) / 2;
  return [false, true].map((shut) => {
    const canvas = makeCanvas(FACE, FACE);
    const ctx = canvas.getContext("2d");
    for (let y = 0; y < FACE; y++)
      for (let x = 0; x < FACE; x++) {
        const d = Math.hypot(x - mid, y - mid);
        if (d > mid + 0.6) continue;
        const side = d > mid - 0.9 ? x + y - mid * 2 : 0; // the rim is lit from the upper left
        box(ctx, x, y, 1, 1, shade(color, side < -2 ? 0.5 : side > 2 ? -0.35 : 0));
      }
    const own = shut && eyes ? rows.map((r, y) => (eyes.rows.includes(y) ? r.replaceAll("K", eyes.lid) : r)) : rows;
    stamp(ctx, own, 2, Math.round((FACE - rows.length) / 2), palette);
    return canvas;
  });
}

/** A player in the game: their colour, sprites in it, their face. */
function enlist(player, i, { palette: letters, hats }) {
  const color = /^#[0-9a-f]{6}$/i.test(player.color) ? player.color : "#6366f1";
  const faces = paintFace(color, player.emoji);
  const hat = hats && !BARE_HEADED.has(player.emoji) ? rasterise(SANTA_HAT) : null;
  return {
    ...player,
    i,
    color,
    score: Math.round(player.from),
    /** A drawing in this player's colours. */
    paint: (rows, palette = {}) =>
      rasterise(rows, { ...letters, T: color, t: shade(color, -0.35), L: shade(color, 0.45), ...palette }),
    /** Their face with its middle at x/y; it blinks now and then. */
    face: (ctx, x, y, t) => {
      const shut = (t * 0.7 + i * 0.63) % 3 < 0.09;
      ctx.drawImage(faces[shut ? 1 : 0], x - FACE / 2, y - FACE / 2);
      if (hat) ctx.drawImage(hat, x - 6, y - FACE / 2 - 5);
    },
  };
}

/** Something breaks into pieces. */
export function shatter(fx, x, y, color, n = 12, power = 42) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28;
    const v = power * between(0.35, 1);
    fx.add({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      g: 50,
      drag: 1.6,
      life: between(0.35, 0.8),
      size: 2,
      color: i % 4 ? color : "#ffffff",
      twinkle: true,
    });
  }
}

/** Dust flies up on both sides of something that has landed, `half` = half its width. */
export function dust(fx, x, y, half, color, n = 10) {
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    fx.add({
      x: x + side * half,
      y,
      vx: side * between(8, 34),
      vy: between(-10, 2),
      drag: 3,
      life: between(0.25, 0.6),
      size: 2,
      grow: 3,
      alpha: 0.7,
      color,
    });
  }
}

/**
 * Play a game in this canvas, which is fitted to its parent element.
 * @param {HTMLCanvasElement} canvas
 * @param {object} game See the top of this file.
 * @param {Array<{id: string, color?: string, emoji?: string, from: number, to: number}>} players
 *   In the order of their final scores.
 * @param {object} show
 * @param {Cabinet} show.cabinet
 * @param {() => number} show.clock How far the game is, 0…1.
 * @param {number} show.round The number of the round that is over (0 = unknown).
 * @param {(i: number, score: number) => void} show.onScore A player's score has changed.
 * @param {(kind: string) => void} show.onSound
 * @returns {() => void} stop
 */
export function playGame(canvas, game, players, { cabinet, clock, round, onScore, onSound }) {
  const holder = canvas.parentElement;
  const ctx = canvas.getContext("2d", { alpha: false });
  const cast = players.map((player, i) => enlist(player, i, cabinet));
  const n = cast.length;
  const max = Math.max(1, ...cast.map((a) => a.to));
  const cheer = cast.some((a) => a.to > a.from);
  let stage = null;
  let scene = null;

  const fit = () => {
    const cw = holder.clientWidth;
    const ch = holder.clientHeight;
    if (!cw || !ch) return;
    const need = game.needs(n);
    const half = devicePixelRatio >= 2 ? 2 : 1; // a phone shows half pixels just as sharply
    const px = clamp(Math.floor(Math.min(cw / need.w, ch / need.h) * half) / half, 1, 8);
    const sub = px % 1 ? px * 2 : Math.min(px, 4); // the canvas is finer than the art, so that things glide
    const W = Math.ceil(cw / px);
    const H = Math.ceil(ch / px);
    if (stage?.px === px && stage.W === W && stage.H === H) return;
    canvas.width = W * sub;
    canvas.height = H * sub;
    canvas.style.width = `${W * px}px`;
    canvas.style.height = `${H * px}px`;
    const snap = (v) => Math.round(v * sub) / sub;
    stage = { W, H, px, sub, snap, fx: createParticles(cabinet.sparks), cast, max, round, sound: onSound };
    for (const a of cast) Object.assign(a, { steps: 0, done: null });
    scene = game.start(stage);
  };

  /** Where everybody is at this point; the leader gets there last. */
  const follow = (p) => {
    for (const a of cast) {
      const own = phaseFor(p, n - 1 - a.i, n, 0.4);
      const way = 1 - (1 - own) ** 1.5;
      const done = own >= 1 ? a.steps : Math.floor(a.steps * way);
      // (many at once: the screen was asleep)
      if (a.done != null && done - a.done < 3) for (let k = a.done; k < done; k++) scene.step?.(a, k);
      const value = a.from + (a.to - a.from) * (a.steps ? done / a.steps : way);
      Object.assign(a, {
        done,
        next: own >= 1 ? 0 : a.steps * way - done, // how far the next step is, 0…1
        way: a.to === a.from ? 0 : way, // how much of this round's points they have got
        busy: own > 0 && own < 1 && a.to !== a.from,
        finished: own >= 1,
        share: clamp(value / max, 0, 1),
      });
      const score = Math.round(value);
      if (score !== a.score) onScore(a.i, (a.score = score));
    }
  };

  let t = 0;
  let over = false;
  let last = performance.now();
  let raf = 0;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const ms = now - last;
    if (ms < MIN_FRAME || !stage) return;
    last = now;
    const dt = Math.min(0.1, ms / 1000);
    t += dt;
    const p = clock();
    follow(p);
    const { W, H, sub, fx, snap } = stage;
    ctx.setTransform(sub, 0, 0, sub, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    scene.draw(ctx, { t, dt, p });
    const u = Math.min(W, H);
    if (p >= 1 && cheer) {
      fx.celebrate(t, stage);
      if (!over) for (const x of [0.2, 0.5, 0.8]) fx.burst(W * x, H * between(0.2, 0.45), u);
      over = true;
    }
    fx.step(dt, { H, u });
    fx.draw(ctx, snap);
  };

  const resize = new ResizeObserver(fit);
  resize.observe(holder);
  fit();
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    resize.disconnect();
  };
}
