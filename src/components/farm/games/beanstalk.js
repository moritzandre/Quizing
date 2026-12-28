/* ====================================================================
   UP THE BEANSTALK — from the farmyard into the clouds
   --------------------------------------------------------------------
   Everybody has got a magic bean in a pot, and sits on the topmost leaf of
   what comes out of it. The stalks grow and grow, the camera with them; who
   sits how high shows the scores, and every point of the round is a shoot
   that throws them up. On the way they lose sight of each other in the
   clouds. Up there a giant is asleep, and whoever leads rings the bell that
   wakes him. Those who have lost points have a goat at their stalk.
   A game for the arcade machine (recap/arcade/machine.js).
   ==================================================================== */

import { shatter } from "../../recap/arcade/machine.js";
import { glyphsForDelta } from "../../recap/recapShared.js";
import { dice, lazily } from "../../scene/journey.js";
import { between, clamp, oneOf, smooth, withOutline } from "../../scene/pixelTools.js";
import { ALAS, sprite } from "./art.js";
import { moodOf } from "./days.js";
import { createHeights } from "./heights.js";
import { dress, sleeve } from "./people.js";
import {
  BLOSSOM,
  BUD,
  CLAY,
  CURL,
  LEAN,
  PERIOD,
  POD,
  POT,
  REACH,
  SPREAD,
  STRIP,
  curlOf,
  leafOf,
  prepare,
  shootOf,
  tendrilOf,
  vineOf,
} from "./stalk.js";

const SHOOTS = 5; // nobody grows in more fits than that, however many points it were

const GAP = 11; // from one leaf to the next
const HOP = 26; // about as far does a goat jump
const TALL = 20; // somebody who sits, from the leaf up to the top of the head
const TOP = 47; // the row in which whoever leads sits in the end: above them there has to be room for the bell

// what happens on the way to the last shoot of whoever leads, 0…1
const LOAD = 0.25; // the leaf bends down …
const LEAP = 0.62; // … and throws them up …
const DING = 0.755; // … against the bell

/** The way of the camera, 0…1: it sets off gently, and comes to rest before the last shoot. */
const ride = (f) => (f < 0.12 ? (f * f) / 0.24 : f < 0.76 ? f - 0.06 : 0.82 - ((1 - f) * (1 - f)) / 0.48) / 0.82;

export const beanstalk = {
  layout: "columns",
  needs: (n, wide = 2) => (wide < 0.9 ? { w: Math.max(116, n * 17), h: 150 } : { w: Math.max(116, n * 27), h: 104 }),
  start(stage) {
    const { W, H, snap, fx, cast, round, sound } = stage;
    const n = cast.length;
    const flat = cast.every((a) => a.to === a.from);
    const ground = H - 5;
    const rise = flat ? 0 : Math.round(H * 3.6);
    // the ground is far away, so what counts is how far they are apart
    const best = Math.max(1, ...cast.map((a) => a.to));
    const low = Math.max(0, Math.min(...cast.map((a) => Math.min(a.from, a.to))) * 0.72);
    const levelOf = (score) => clamp((score - low) / Math.max(1, best - low), 0, 1);
    const hop = rise / Math.max(1, Math.round(rise / HOP)); // the last leaf a goat gets to is one that can be seen
    const total = cast.reduce((sum, a) => sum + a.to, 0);
    const luck = dice(total, round + 0.3); // this evening's

    for (const a of cast) {
      const col = W / n;
      const gain = a.to - a.from;
      a.steps = gain < 0 ? Math.min(3, -gain) : glyphsForDelta(gain, SHOOTS);
      Object.assign(dress(a), {
        x: Math.round((a.i + 0.5) * col),
        gain,
        // how far the stalk winds to both sides: a little below its end, and farther down as far as the neighbours'
        wide: clamp(col * 0.17, 2, 7),
        far: gain < 0 ? 0 : clamp(col * 0.46, 0, 24),
        phase: a.i * Math.PI + dice(a.i, 4) * 0.7,
        tone: (a.i * 2 + 1) % 3,
        thick: col < 24 ? 1 : col < 32 ? 2 : 3,
        leads: a.to === best && !flat,
        at: null, // how high they are, 0…1 …
        v: 0, // … and how fast that changes
        y: H,
        joy: 0,
        woe: 0,
        rung: -1, // seconds since they have hit the bell; less than 0: they haven't
        seen: -1, // how far things were in the last frame
        blossom: withOutline(a.paint(BLOSSOM, CLAY), "#2b180e"),
        bud: withOutline(a.paint(BUD, CLAY), "#1c4a2b"),
        pod: withOutline(a.paint(POD, CLAY), "#1c4a2b"),
        pot: withOutline(a.paint(POT, CLAY), "#2b180e"),
      });
    }
    const leaves = lazily(Object.fromEntries(cast.map(({ tone }) => [tone, () => prepare(tone)])));
    const alas = withOutline(cast[0].paint(ALAS, { R: "#e8482f" }), "#fff8ea");

    let look = null;
    const paintAll = (night) => {
      const mood = moodOf(round, night);
      look = { night, mood, sky: createHeights({ W, H, ground, rise, snap, fx, n, luck }, mood) };
    };

    let after = 0; // seconds since the end
    let climb = 0; // how high the camera is
    let chore = 0; // what is to be painted in advance: now a leaf, now the sky

    const rowOf = (h) => ground + climb - h;
    /** Where the lowest one sits: above the pot, and later on just above the clouds. */
    const lowest = () => H - 24 + 13 * smooth(0, 60, climb);

    /** The bell: it swings, and it sparkles. */
    const ring = (a) => {
      a.rung = 0;
      sound("sparkle");
      for (let i = 0; i < 14; i++)
        fx.add({
          x: a.x + between(-4, 4),
          y: 15,
          vx: between(-46, 46),
          vy: between(-34, 26),
          g: 70,
          drag: 1.2,
          life: between(0.4, 0.9),
          size: 2,
          color: oneOf(["#fff3b8", "#ffd34a", "#ffffff"]),
          twinkle: true,
        });
    };

    /** Everything about a player that follows from the clock, and how the stalk swings back after a shoot. */
    const grow = (a, t, dt) => {
      const f = a.next;
      const last = a.leads && a.gain > 0 && a.done === a.steps - 1 && f > 0;
      const score = a.from + (a.gain * (last && f > LEAP ? a.steps : a.done)) / Math.max(1, a.steps);
      const goal = levelOf(a.gain ? score : a.to);
      if (a.at == null || Math.abs(goal - a.at) > 0.7) Object.assign(a, { at: goal, v: 0 });
      for (let i = 0; i < 4; i++) {
        a.v += ((goal - a.at) * 150 - a.v * 11) * (dt / 4);
        a.at += (a.v * dt) / 4;
      }
      a.joy = Math.max(0, a.joy - dt * 1.7);
      a.woe = Math.max(0, a.woe - dt * 1.2);

      // before a shoot it bends down and trembles
      let wound = 0;
      if (last) wound = f < LEAP ? smooth(LOAD, LEAP - 0.06, f) * 1.8 : 0;
      else if (a.busy && a.gain > 0) wound = smooth(0.62, 0.96, f);
      const shiver = Math.min(1, wound) * Math.sin(t * 46 + a.i) * 0.7;
      a.press = wound * 3;

      // whoever leads flies up to the bell: with the last shoot, or if they had points enough before, when it is over
      const flight = last ? (f - LEAP) / (1 - LEAP) : a.leads && a.gain <= 0 ? (after - 0.1) / 0.5 : 0;
      a.leap = flight > 0 && flight < 1 ? 4 * flight * (1 - flight) * Math.max(8, a.y - TALL - a.hat - 13) : 0;
      const now = a.done + f;
      if (a.rung >= 0) a.rung += dt;
      else if (a.leads && (flight >= (DING - LEAP) / (1 - LEAP) || (a.finished && a.gain > 0))) {
        // (if this screen has been asleep, it was long ago)
        if (a.seen >= 0 && now - a.seen < 0.5) ring(a);
        else a.rung = 9;
      }
      a.seen = now;

      const y0 = lowest();
      a.y = y0 - a.at * (y0 - TOP) + a.press;
      a.sx = a.x + Math.sin(t * 1.1 + a.i * 1.7) * 1.3 + shiver + a.woe * Math.sin(t * 19) * 1.4;
      a.top = ground + climb - a.y; // that is how high it is, seen from the ground
    };

    const turnOf = (a, h) => h * Math.min(0.052, 1 / (a.wide + a.far)) + a.phase;
    /** In which column a stalk is at a height. */
    const path = (a, h, t) => {
      const d = a.top - h; // that far below its end
      const turn = Math.sin(turnOf(a, h));
      const wide = a.wide * Math.min(1, d / 34) + a.far * smooth(18, 70, d);
      const room = turn < 0 ? a.x - 5 : W - 5 - a.x; // (it stays in the picture)
      const sway =
        (a.sx - a.x) * Math.max(0, 1 - d / 40) + Math.sin(t * 0.9 + a.i * 1.7 - d * 0.035) * 0.9 * Math.min(1, d / 30);
      return a.x + Math.round(turn * Math.min(wide, room) * Math.min(1, h / 60)) + snap(sway);
    };
    /** Where two of them meet, now the one is in front, now the other. */
    const isNear = (a, h) => ((Math.floor(turnOf(a, h) / Math.PI) >> 1) + a.i) % 2 === 1;

    /** Those parts of a stalk that are `near`, or those that are behind the others. */
    const stalk = (ctx, a, t, near) => {
      const { sky } = look;
      const lowestRow = Math.min(H, sky.covered(climb)) + 4;
      const from = Math.floor(Math.max(ground + climb - lowestRow, 9) / STRIP) * STRIP;
      let foot = null; // where a piece begins; strips that lie straight above each other are one piece
      let vine = null;
      let x = 0;
      for (let h = from; ; h += STRIP) {
        const d = a.top - h;
        let next = null;
        let nx = 0;
        if (d > 0 && isNear(a, h) === near) {
          next = vineOf(a.tone, Math.min(a.thick, d < 16 ? 0 : d < 40 ? 1 : d < 80 ? 2 : 3));
          nx = path(a, h, t) - (next.width >> 1);
        }
        if (foot != null && (next !== vine || nx !== x || h % PERIOD === 0)) {
          const row = (PERIOD - (h % PERIOD)) % PERIOD;
          ctx.drawImage(vine, 0, row, vine.width, h - foot, x, snap(rowOf(h)), vine.width, h - foot);
          foot = null;
        }
        if (d <= 0) break;
        if (next) foot ??= h;
        vine = next;
        x = nx;
      }
      // leaves to both sides, the younger the higher they are
      for (let j = Math.floor((from - 12) / GAP); j * GAP < a.top; j++) {
        const h = j * GAP + ((j * 7 + a.i * 5) % 5);
        const d = a.top - h;
        if (d < 5 || h < 14 || isNear(a, h) !== near) continue;
        const side = (j + a.i) % 2 ? 1 : -1;
        const x = path(a, h, t);
        const y = snap(rowOf(h));
        // where the stalk disappears in the clouds, its leaves do, too: nothing green lies about on them
        const above = sky.shoreline(x, t, climb) - y;
        if (above < 2) continue;
        const kind = (j * 3 + a.i * 2) % 7;
        if (d > 14 && (kind === 2 || kind === 5)) {
          // a tendril unrolls and feels its way
          const far = Math.min(1, (d - 14) / 22) * (REACH - 0.8) + Math.sin(t * 1.2 + j * 1.9 + a.i) * 1.2;
          const tendril = tendrilOf(a.tone, clamp(Math.round(far), 0, REACH), -side);
          ctx.drawImage(tendril, x - (tendril.width >> 1), y - (tendril.height >> 1));
        }
        const open = (d - 5) / 15;
        const grown = open < 0.3 ? 0 : open < 0.65 || (j * 5 + a.i) % 4 === 0 ? 1 : 2;
        const size = Math.min(grown, above < 5 ? 0 : above < 9 ? 1 : 2);
        const still = 4 + ((j * 3 + a.i) % 2);
        const pose =
          open < 1
            ? open * (SPREAD + 0.4)
            : still + (SPREAD - still) * Math.max(0, 1 - (open - 1) * 2.4) + Math.sin(t * 1.5 + j * 2.1 + a.i) * 0.8;
        const leaf = leafOf(a.tone, size, clamp(Math.round(pose), 0, SPREAD), side);
        ctx.drawImage(leaf, x + side * (d < 40 ? 1 : 3) - (leaf.width >> 1), y - (leaf.height >> 1));
        if (kind === 1 && d > 26) {
          const picture = d > 38 || a.rung > 0 ? a.blossom : a.bud;
          ctx.drawImage(picture, x - side * 5 - (picture.width >> 1), y - (picture.height >> 1) - 2);
        } else if (kind === 4 && d > 34) {
          ctx.drawImage(a.pod, x - side * 5 - 3, y - 1 + Math.round(Math.sin(t * 1.7 + j) * 0.6));
        }
      }
    };

    /** A goat has climbed up after somebody, from leaf to leaf, and helps itself. */
    const goat = (ctx, a, t) => {
      const side = a.x < 28 ? 1 : -1; // of the stalk: there has to be room for it
      const at = Math.floor(climb / hop);
      const jump = smooth(0.62, 1, climb / hop - at);
      const shelf = (k) => (k ? k * hop + H - ground + 3 : 1);
      const h = shelf(at) + (shelf(at + 1) - shelf(at)) * jump;
      for (const k of [at, at + 1]) {
        // the leaves it stands on
        if (!k || shelf(k) > a.top - 6) continue;
        const leaf = leafOf(a.tone, 3, SPREAD - 2, side);
        const x = path(a, shelf(k), t) - (leaf.width >> 1);
        const y = snap(rowOf(shelf(k))) - (leaf.height >> 1);
        for (const dx of [2, 9]) ctx.drawImage(leaf, x + side * dx, y);
      }
      const picture = sprite("goat", a.busy && !jump && Math.sin(t * 21) > 0 ? 1 : 0);
      ctx.save();
      ctx.translate(path(a, h, t) + side * 12, snap(rowOf(h) - Math.sin(jump * Math.PI) * 8 - picture.height + 2));
      ctx.scale(-side, 1);
      ctx.drawImage(picture, -(picture.width >> 1), 0);
      ctx.restore();
    };

    const person = (ctx, a, t) => {
      const seat = a.y - a.leap;
      const x = snap(a.sx);
      const leaf = snap(a.y);
      const open = a.joy > 0.4 || a.leap > 2 ? 3 : a.press > 1 ? 6 : 4;
      const cheering = after > 0 && a.gain > 0;
      for (const side of [-1, 1]) {
        const picture = leafOf(a.tone, 3, open, side);
        ctx.drawImage(picture, x + side - (picture.width >> 1), leaf + 1 - (picture.height >> 1));
      }
      const lean = Math.round((Math.sin(t * 1.3 + a.i) * 0.5 + 0.5) * LEAN);
      ctx.drawImage(curlOf(a.tone, lean), x + CURL.x, leaf + CURL.y);
      const up = Math.min(1, Math.max(a.joy, cheering ? 0.8 : 0, a.leap > 1 ? 1 : 0));
      for (const side of [0, 1]) {
        const s = Math.sin(t * (1.6 + (a.i % 3) * 0.3) + side * 2.4 + a.i * 1.7);
        const kick = up * Math.sin(t * 14 + side * Math.PI) * 1.6;
        ctx.drawImage(a.legs[side], snap(x - 4 + side * 5), snap(seat + 1 - Math.max(0, s) * 1.6 - kick));
      }
      ctx.drawImage(a.body, snap(x - 6.5), snap(seat - 6));
      a.face(ctx, x, snap(seat - 12 + Math.sin(t * 2 + a.i) * 0.4), t);
      // one hand on the shoot, the other one waves
      const { mood } = look;
      const mind = Math.sin(t * 0.7 + a.i * 2);
      const wave = Math.sin(t * (up ? 15 : 5) + a.i) * (up ? 2 : Math.max(0, mind) * 2);
      const lifted = Math.max(up, smooth(0.2, 0.7, mind), a.woe > 0.1 ? 1 : 0);
      sleeve(ctx, a, x - 6, seat - 3, x - 9 - lifted, seat + 2 - lifted * 9 + wave, mood.night);
      sleeve(ctx, a, x + 5, seat - 3, x + 8, up > 0.5 ? seat - 9 - wave : seat - 6, mood.night);
      if (a.woe > 0.1)
        ctx.drawImage(alas, Math.round(x - 2), Math.round(seat - TALL - a.hat - 9 - Math.abs(Math.sin(a.woe * 9)) * 2));
    };

    /** The hens in the yard can't believe it. */
    const hens = (ctx, t) => {
      for (const i of [0, 1, 2]) {
        const amazed = climb > 1;
        const pose = amazed ? 2 : dice(Math.floor(t * 2.2 + i * 1.7), i + 3) < 0.5 ? 1 : 0;
        const picture = sprite(i === 1 ? "brownhen" : "hen", pose);
        // between two pots
        const gap = 1 + Math.floor(((n - 1) * i) / 3);
        const x = (gap * W) / n + (n < 4 ? (i - 1) * 17 : 0) + Math.sin(t * 0.3 + i * 2) * 3;
        const flutter = amazed ? Math.abs(Math.sin(t * 9 + i)) * 2 : 0;
        ctx.drawImage(picture, Math.round(x - picture.width / 2), snap(rowOf(0) - picture.height + 2 - flutter));
      }
    };

    paintAll(document.documentElement.classList.contains("dark"));
    return {
      step(a, k) {
        if (a.gain < 0) {
          a.woe = 1;
          shatter(fx, a.x, H - 14, shootOf(a.tone)[1], 7, 30);
          return sound("thud");
        }
        a.joy = 1;
        if (!a.leads || k < a.steps - 1) sound("zap");
        const [, light, green] = shootOf(a.tone);
        shatter(fx, a.sx, a.y + 2, oneOf([light, green]), 9, 46);
        for (let i = 0; i < 4; i++)
          fx.add({
            x: a.sx + between(-8, 8),
            y: a.y,
            vx: between(-30, 30),
            vy: between(-40, -10),
            g: 60,
            drag: 1.4,
            life: between(0.6, 1.2),
            size: 2,
            color: a.color,
          });
      },
      draw(ctx, { t, dt, p }) {
        const night = document.documentElement.classList.contains("dark");
        if (night !== look.night) paintAll(night);
        after = p >= 1 ? after + dt : 0;
        climb = rise * ride(clamp((p - 0.03) / 0.89, 0, 1));
        for (const a of cast) grow(a, t, dt);
        const { sky } = look;
        // before the blind goes up there is time to paint what they will only get to later on
        if (!climb) (chore++ % 2 ? sky : leaves).work();
        const since = Math.max(...cast.map((a) => a.rung));
        const at = { t, dt, p, climb, after, since };
        sky.back(ctx, at);
        for (const near of [false, true]) for (const a of cast) stalk(ctx, a, t, near);
        if (climb < 40) {
          for (const a of cast) ctx.drawImage(a.pot, a.x - 10, snap(rowOf(14)));
          hens(ctx, t);
        }
        for (const a of cast) if (a.gain < 0) goat(ctx, a, t);
        for (const a of cast) person(ctx, a, t);
        for (const a of cast) {
          if (!a.leads) continue;
          const calm = Math.sin(t * 1.3 + a.i) * 0.08;
          sky.bell(ctx, a.x, a.rung < 0 ? calm : calm + Math.sin(a.rung * 13) * Math.exp(-a.rung * 1.4), climb);
        }
        sky.front(ctx, at);
      },
    };
  },
};
