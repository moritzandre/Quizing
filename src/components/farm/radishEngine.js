/* ====================================================================
   RADISH — the phone's buzzer, growing
   --------------------------------------------------------------------
   Framework-free (the React side is RadishBuzzer.jsx, the drawing is done
   in radishArt.js). A press pushes the root into its heap of soil: it gets
   broad, crumbs fly, the foliage shoots up and follows late. Let go, and it
   pops out again a little too far. Everything hangs on springs that take
   up whatever they are doing, so any number of quick presses looks right.
   ==================================================================== */

import { playCanvas } from "../scene/playCanvas.js";
import { between, clamp, oneOf } from "../scene/pixelTools.js";
import { wantsStill } from "../scene/stage.js";
import { SOIL } from "./palette.js";
import { FOLIAGE, HEAP, LEAF_BOX, ROOT_BOX, paintHeap, paintLeaf, paintRoot, paintWorm } from "./radishArt.js";

/** Its measures in art pixels: W × H, the middle of the label, and the air above it that its foliage may shoot into. */
export const RADISH = { W: 92, H: 102, label: 61, air: 9 };

const CX = RADISH.W / 2;
const SOIL_AT = 86; // where the root disappears in the ground
const SHOULDER = 35; // its upper edge
const HEAP_AT = RADISH.H - HEAP.H;
const DEEP = 11; // how far a press pushes it in
const SHORTEST = 0.09; // seconds a press lasts at least, or a quick tap would hardly show
const STEP = 1 / 120; // seconds the springs are reckoned in
const FINE = 14; // how many pictures of a leaf there are between "as it grew" and "all the way down"

/** How broad and how high the root is when it is squashed by so much. */
const squashed = (flat) => [1 + flat * 0.03, 1 - flat * 0.032];

let album = { color: "", pictures: new Map() }; // what has been painted, kept from one question to the next

/**
 * Let a radish grow in a canvas.
 * @param {HTMLCanvasElement} canvas Its size on screen is up to the caller: RADISH.W × (RADISH.air + RADISH.H) art
 *   pixels.
 * @param {{color: string, sub: number, label?: HTMLElement}} options `sub` = canvas pixels per art pixel; `label` is
 *   written on the root in letters of eight art pixels, and moves with it.
 * @returns {{press: () => void, release: () => void, stop: () => void}}
 */
export function growRadish(canvas, { color, sub, label }) {
  const still = wantsStill();
  const snap = (v) => Math.round(v * sub) / sub;

  if (album.color !== color) album = { color, pictures: new Map() };
  const { pictures } = album;
  const once = (key, make) => {
    if (!pictures.has(key)) pictures.set(key, make());
    return pictures.get(key);
  };
  const heap = [true, false].map((back) => once(`heap ${back}`, () => paintHeap(back)));
  const worm = once("worm", paintWorm);
  const rootOf = (flat) => once(`root ${flat}`, () => paintRoot(color, ...squashed(flat)));
  const leafOf = (i, bent) => once(`leaf ${i} ${bent}`, () => paintLeaf(FOLIAGE[i], bent / FINE, color));

  let now = 0;
  let held = false;
  let pressed = -9; // when that began
  let down = false; // … and whether it is still being pushed
  const root = { y: 0, vy: 0, flat: 0, vflat: 0 };
  const leaves = FOLIAGE.map((shape, i) => ({ shape, i, out: 0, v: 0, stiff: 120 + i * 13, slow: 3 + i * 0.35 }));
  const crumbs = [];
  const guest = { up: still ? 9 : 0, goal: 0, until: 2.5, side: 1 };
  let fidget = 4; // when it gets impatient
  // whatever a press will need is painted beforehand, one picture with every frame, or a slow phone would stumble
  const ahead = Array.from({ length: 16 }, (_, i) => () => rootOf(4.5 - i / 2));
  for (let bent = 1; bent <= FINE; bent++)
    for (const i of FOLIAGE.keys()) ahead.push(...[-bent, bent].map((way) => () => leafOf(i, way)));

  const scatter = (n, power) => {
    for (let i = 0; i < n && crumbs.length < 60; i++) {
      const side = i % 2 ? 1 : -1;
      const wide = Math.random();
      crumbs.push({
        x: CX + side * (11 + wide * 11),
        y: SOIL_AT - 4 + wide * 2,
        vx: side * between(12, 62) * power,
        vy: -between(55, 135) * power,
        size: Math.random() < 0.35 ? 3 : Math.random() < 0.6 ? 2 : 1,
        tone: oneOf([0, 1, 1, 2]),
        lies: 0,
      });
    }
  };

  const push = () => {
    down = true;
    pressed = now;
    root.y = Math.max(root.y, 3); // it is seen in the very next frame
    root.vy = Math.max(root.vy, 0) + 170;
    root.vflat += 34;
    for (const leaf of leaves) leaf.v -= between(8, 11.5);
    scatter(14, 1);
    guest.goal = 0;
    guest.until = now + between(3.5, 7);
    fidget = now + 5;
  };
  const pop = () => {
    down = false;
    root.vflat -= 46;
    for (const leaf of leaves) leaf.v += between(9, 13);
    scatter(8, 0.8);
  };

  const step = (h) => {
    if (down && !held && now - pressed > SHORTEST) pop();
    const [stiff, slow] = down ? [1500, 62] : [430, 12.5];
    root.vy += ((down ? DEEP : 0) - root.y) * stiff * h - root.vy * slow * h;
    root.y = clamp(root.y + root.vy * h, -7, DEEP + 2);
    root.vflat += ((down ? 1.5 : 0) - root.flat) * 620 * h - root.vflat * 13 * h;
    root.flat = clamp(root.flat + root.vflat * h, -3, 4);
    for (const leaf of leaves) {
      const side = Math.sign(leaf.shape.at);
      const wind = side * (Math.sin(now * 1.15 - leaf.shape.at * 1.6) * 0.1 + Math.sin(now * 0.43) * 0.09);
      leaf.v += (wind - leaf.out) * leaf.stiff * h - leaf.v * leaf.slow * h;
      leaf.out = clamp(leaf.out + leaf.v * h, -1, 1.1);
    }
  };

  const moveCrumbs = (dt) => {
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const one = crumbs[i];
      if (one.lies) {
        if (now - one.lies > 0.7) crumbs.splice(i, 1);
        continue;
      }
      one.vy += 340 * dt;
      one.x += one.vx * dt;
      one.y += one.vy * dt;
      const ground = SOIL_AT - 1 + (Math.abs(one.x - CX) / 44) ** 2 * 13;
      if (one.vy > 0 && one.y > ground) {
        if (one.vy > 90) Object.assign(one, { vy: one.vy * -0.3, vx: one.vx * 0.5, y: ground });
        else Object.assign(one, { y: ground, lies: now });
      }
    }
  };

  const moveGuest = (dt) => {
    if (now > guest.until) {
      const looks = guest.goal > 0;
      guest.goal = looks ? 0 : between(8, 12);
      guest.side = Math.random() < 0.5 ? 1 : -1;
      guest.until = now + (looks ? between(6, 12) : between(2.4, 4));
    }
    const way = guest.goal - guest.up;
    guest.up += Math.sign(way) * Math.min(Math.abs(way), (way < 0 && now - pressed < 1 ? 130 : 20) * dt);
  };

  const drawLeaf = (ctx, { shape, i, out }, shoulder) => {
    const x = CX - LEAF_BOX.x + Math.round(Math.sin(shape.at) * 4);
    ctx.drawImage(leafOf(i, Math.round(out * FINE)), x, snap(shoulder + 3 - LEAF_BOX.y));
  };

  const draw = (ctx, t, dt) => {
    now = t;
    for (let left = dt; left > 1e-6; left -= STEP) step(Math.min(left, STEP));
    if (dt) {
      moveCrumbs(dt);
      moveGuest(dt);
      if (ahead.length) ahead.shift()();
      if (now > fidget) {
        fidget = now + between(4.5, 7);
        root.vflat += 20;
        for (const leaf of leaves) leaf.v += between(-2.5, 2.5);
      }
    }
    const flat = Math.round((root.flat + (still ? 0 : Math.sin(t * 2.1) * 0.3)) * 2) / 2;
    const [wide, high] = squashed(flat);
    const shoulder = SHOULDER + root.y + (1 - high) * (SOIL_AT - SHOULDER);

    ctx.save();
    ctx.translate(0, RADISH.air);
    ctx.drawImage(heap[0], CX - HEAP.W / 2, HEAP_AT);
    for (const leaf of leaves) if (leaf.i < 5) drawLeaf(ctx, leaf, shoulder);
    const top = snap(shoulder - ROOT_BOX.top);
    const seen = Math.min(ROOT_BOX.H, Math.ceil(SOIL_AT + 9 - top)); // its tip may be longer than the heap is deep
    ctx.drawImage(rootOf(flat), 0, 0, ROOT_BOX.W, seen, CX - ROOT_BOX.W / 2, top, ROOT_BOX.W, seen);
    for (const leaf of leaves) if (leaf.i > 4) drawLeaf(ctx, leaf, shoulder);
    if (guest.up > 0.5) {
      const out = Math.min(worm.height, Math.round(guest.up));
      const lean = Math.round(Math.sin(t * 1.7) * 0.8);
      ctx.save();
      ctx.translate(CX + 31 + lean, SOIL_AT + 1 - out);
      ctx.scale(guest.side, 1);
      ctx.drawImage(worm, 0, 0, worm.width, out, -worm.width / 2, 0, worm.width, out);
      ctx.restore();
    }
    // the heap gives way a little under a press
    ctx.drawImage(heap[1], CX - HEAP.W / 2, HEAP_AT + (down && now - pressed < 0.12 ? 1 : 0));
    for (const { x, y, size, tone, lies } of crumbs) {
      ctx.globalAlpha = lies ? clamp((0.7 - (now - lies)) / 0.3, 0, 1) : 1;
      ctx.fillStyle = SOIL[3];
      ctx.fillRect(snap(x), snap(y - size + 1), size, size);
      ctx.fillStyle = SOIL[tone];
      ctx.fillRect(snap(x), snap(y - size + 1), Math.max(1, size - 1), Math.max(1, size - 1));
    }
    ctx.restore();
    if (label) label.style.transform = `translateY(${(shoulder - SHOULDER) / 8}em) scale(${wide}, ${high})`;
  };

  const run = () => playCanvas(canvas, RADISH.W, RADISH.air + RADISH.H, draw, { sub, still: 0 });
  const stop = run();
  return {
    press() {
      held = true;
      if (!still) return push();
      root.y = DEEP * 0.6; // no springs, but whoever presses sees that it went in
      run();
    },
    release() {
      held = false;
      if (!still) return;
      root.y = 0;
      run();
    },
    stop,
  };
}
