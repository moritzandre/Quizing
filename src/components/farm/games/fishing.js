/* ====================================================================
   FISHING — an evening at the pond
   --------------------------------------------------------------------
   Everybody sits on the jetty with a rod. Whatever bites goes over their
   head into the basket; how full that gets shows what the round was worth,
   and the frog on the gauge beside them climbs to their score. Something big
   passes below, and it is whoever leads who has it on the hook in the end.
   Whoever has lost points is robbed by the cat or by a pelican.
   A game for the arcade machine (recap/arcade/machine.js). With many players
   on a narrow screen there is a second jetty behind the first one.
   ==================================================================== */

import { shatter } from "../../recap/arcade/machine.js";
import { glyphsForDelta } from "../../recap/recapShared.js";
import { dice, settleDown } from "../../scene/journey.js";
import { TAU, between, box, clamp, makeCanvas, oneOf, rasterise, smooth, withOutline } from "../../scene/pixelTools.js";
import { INK, LAMP } from "../palette.js";
import { seasonAt } from "../seasons.js";
import { ALAS, BOW, sprite } from "./art.js";
import { JUNK, LARGE, SMALL, catchOf, lootOf } from "./catch.js";
import { mix, moodOf, moonlit } from "./country.js";
import { dress, sleeve, strand } from "./people.js";
import { BEAM, PLANKS, createPond, paintJetty, paintReeds, ringOf } from "./pond.js";

const DROP = 11; // from the edge of the planks down to the water
const BITES = 5; // nobody gets more than that on the hook, however many points it were

// what happens on the way to a catch, 0…1
const PLOP = 0.1; // the float is in the water again
const STRIKE = 0.5; // it goes under
const OUT = 0.64; // whatever it was leaves the water

const LINE = INK.day;

const PRIZES = ["chest", "tub", "sub", "diver"];
const GAGS = ["ducks", "bather", "heron", "mole"];

/** Two jetties, one behind the other: for many people on a narrow screen. */
const inTwoRows = (n, wide) => n > 5 && wide < 0.9;

/** A pelican, or else the cat? */
const seaRobber = (a, round) => dice(a.i + 3, round + 0.4) < 0.4;
/** One out of a list, the same on every screen. */
const oneBy = (list, seed) => list[Math.floor(dice(list.length, seed + 0.9) * list.length)];

/** What this player pulls out, one after the other: the more points a catch stands for, the bigger. */
function haulOf(a, round, worth, withCrab) {
  return Array.from({ length: a.steps }, (_, k) => {
    if (withCrab && k === Math.min(1, a.steps - 1)) return "crab";
    const luck = dice(a.i * 7 + k + round, a.to + 1);
    if (luck < 0.3) {
      const junk = JUNK[Math.floor(dice(k + a.i, round + a.from + 5) * JUNK.length)];
      if (junk !== "crab") return junk;
    }
    const list = luck < 0.3 + worth * 0.62 ? LARGE : SMALL;
    return list[Math.floor(dice(luck * 9, k + a.i) * list.length)];
  });
}

export const fishing = {
  layout: "columns",
  needs: (n, wide = 2) =>
    inTwoRows(n, wide) ? { w: Math.max(100, n * 15.5), h: 176 } : { w: Math.max(116, n * 27), h: 104 },
  start(stage) {
    const { W, H, sub, snap, fx, cast, round, sound } = stage;
    const n = cast.length;
    const rows = inTwoRows(n, W / H) ? 2 : 1;
    const front = Math.round(H - (rows === 2 ? H * 0.3 : clamp(H * 0.415, 44, 62)));
    const decks = rows === 2 ? [front, Math.round(H * 0.36)] : [front];
    const last = decks[rows - 1];
    const shore = Math.round(last - clamp(H * 0.17, 19, 34));
    // how far the frogs can climb: up to the edge of the picture, or to the feet of those in the back
    const climb = Math.min(last - 17, 66, rows === 2 ? front - last - PLANKS - DROP - 17 : 99);
    const top = Math.max(1, ...cast.map((a) => Math.abs(a.to - a.from)));
    const star = cast.find((a) => a.to > a.from);
    const flat = cast.every((a) => a.to === a.from);
    // one of the others gets a crab, which prefers their hat to the basket
    const pinched = oneBy(
      cast.filter((a) => a.to > a.from && a !== star),
      round,
    );
    const total = cast.reduce((sum, a) => sum + a.to, 0);
    const prize = PRIZES[Math.floor(dice(round + 0.7, total) * PRIZES.length)];
    const gag = GAGS[Math.floor(dice(total + 2.3, round) * GAGS.length)];

    for (const a of cast) {
      const row = rows === 2 ? a.i % 2 : 0;
      const col = (W / n) * rows;
      const loose = clamp((col - 28) / 16, 0, 1);
      const deck = decks[row];
      const gain = a.to - a.from;
      a.steps = gain < 0 ? Math.min(3, -gain) : glyphsForDelta(gain, BITES);
      const water = deck + PLANKS + DROP;
      const reach = Math.round(12 + loose * 7 + clamp((col - 52) / 16, 0, 1) * 5);
      const post = Math.round(13 + loose * 5); // the gauge is on their left, the rod on their right: together in the middle
      // (on two jetties, whoever sits in the back looks over the shoulders of those in front)
      const seats = Math.ceil(n / rows);
      const middle = (k) => ((k + 0.5) * W) / seats + (post - reach) / 2 + 2 + (rows === 1 ? 0 : row ? 4 : -3);
      // the first gauge and the last float have to be in the picture; if that is tight, all of them move closer
      const from = Math.max(middle(0), post + 7);
      const to = Math.min(middle(seats - 1), W - reach - 7);
      const x = Math.round(from + ((to - from) * Math.floor(a.i / rows)) / Math.max(1, seats - 1));
      const fill = gain ? Math.max(1, Math.round((6 * Math.abs(gain)) / top)) : 0;
      Object.assign(dress(a), {
        row,
        deck,
        water,
        x,
        gain,
        reach,
        post: x - post,
        creel: x - Math.round(7 + loose * 3),
        fx: x + reach + 1,
        fy: Math.min(water + 7 + ((a.i * 5) % 4) * 2, H - 7),
        star: a === star,
        haul: gain > 0 ? haulOf(a, round, clamp(gain / a.steps / 6, 0.2, 1), a === pinched) : [],
        fill: gain < 0 ? Math.max(a.steps + 1, fill) : fill,
        level: null, // where their frog is …
        hop: 0, // … and how much of a hop is left of it
        jolt: 0,
        seen: -1, // how far things were in the last frame
        bow: withOutline(a.paint(BOW), LINE),
        gauge: null,
      });
    }

    /* ---- what the hour and the season make of it ---- */
    let look = null;
    const paintAll = (night) => {
      const mood = moodOf(seasonAt(Math.max(0, round - 1)).time, night);
      const tint = (hex) => (night ? moonlit(hex, 0.4) : hex);
      const legs = Math.max(3, Math.round(W / 42));
      const piles = Array.from({ length: legs }, (_, i) => ((i + 0.5) * W) / legs);
      const high = Math.round(H * 0.3);
      // the gauge: white and red like the ones along a river (old and pale, so that nobody looks at what is still
      // missing), up to the frog in the player's colour
      const pale = ["#d9573c", "#a83c2a", "#fff8ea", "#d9cbb0"].map((hex) => mix(tint(hex), mood.sky[2], 0.36));
      const post = makeCanvas(7, climb + 9);
      const pc = post.getContext("2d");
      box(pc, 0, 0, 7, climb + 9, LINE);
      for (let y = 1; y < climb + 8; y++)
        for (let x = 1; x < 6; x++) {
          const mark = Math.floor((climb + 7 - y) / 4) % 2;
          const red = mark ? x > 2 : x < 3 && (climb + 7 - y) % 4 > 1;
          box(pc, x, y, 1, 1, pale[(red ? 0 : 2) + (x === 5 ? 1 : 0)]);
        }
      for (const a of cast) {
        a.gauge = makeCanvas(5, climb + 7);
        const gc = a.gauge.getContext("2d");
        const [edge, face, shade, mark] = [
          mix(a.color, "#fff3dc", 0.5),
          mix(a.color, "#a9713c", 0.1),
          mix(a.color, "#2b180e", 0.32),
          mix(a.color, "#2b180e", 0.52),
        ].map(tint);
        for (let y = 0; y < climb + 7; y++)
          for (let x = 0; x < 5; x++)
            box(gc, x, y, 1, 1, (climb + 6 - y) % 4 === 0 && x > 1 ? mark : x === 0 ? edge : x === 4 ? shade : face);
      }
      const halo = makeCanvas(33, 33);
      const hc = halo.getContext("2d");
      for (let y = 0; y < 33; y++)
        for (let x = 0; x < 33; x++) {
          const d = Math.hypot(x - 16, y - 16) / 16;
          if (d < 1)
            box(
              hc,
              x,
              y,
              1,
              1,
              `rgb(255 196 96 / ${(Math.floor((1 - d) ** 1.6 * 9 + ((x + y) % 2) * 0.5) / 9) * 0.62})`,
            );
        }
      look = {
        night,
        mood,
        pond: createPond({ W, H, shore, snap }, mood),
        jetty: paintJetty(W, DROP, piles, mood),
        reeds: [paintReeds(24, high, mood, -1, 3), paintReeds(22, Math.round(high * 0.8), mood, 1, 8)],
        post,
        halo,
        // between the players, not in front of anybody's legs
        lanterns: cast
          .filter((a) => a.i >= rows && (n < 7 || a.i % 2 === 0 || rows === 2))
          .map((a) => ({ x: a.post - (rows === 2 ? 1 : 3), row: a.row })),
      };
    };

    /* ---- what is under way on the water ---- */
    const rings = decks.map(() => []);
    const ring = (a, x, y, size, life = 1.1) => {
      const { holes } = look.pond;
      // on a frozen pond there is no room for more than a hole in the ice
      if (!holes) rings[a.row].push({ x, y, size, life, age: 0 });
      else if (!a.broken || Math.abs(x - big.x) > 16)
        rings[a.row].push({ x: a.fx, y: a.fy + 1, size: Math.min(size, 6), life: life * 0.7, age: 0 });
      else rings[a.row].push({ x, y: big.y + 5, size: Math.min(size, 19), life, age: 0 });
    };
    const drops = (x, y, count, power, spread = 0.5) => {
      for (let i = 0; i < count; i++) {
        const v = power * between(0.4, 1);
        fx.add({
          x: x + between(-2, 2),
          y,
          vx: between(-1, 1) * power * spread,
          vy: -v,
          g: 150,
          life: v / 75, // until they are back in the water
          size: i % 3 ? 1 : 2,
          color: oneOf(["#ffffff", "#d9f4f4", "#8fd6e4", look.mood.water[1]]),
        });
      }
    };
    /** The ice breaks, and pieces of it fly up. */
    const floes = (x, y) => {
      for (let i = 0; i < 16; i++) {
        const v = between(50, 125);
        const w = Math.round(between(2, 7));
        const h = Math.round(between(2, 4));
        fx.add({
          x: x + between(-16, 16),
          y: y + 4,
          vx: between(-34, 34),
          vy: -v,
          g: 170,
          life: v / 85,
          draw(ctx, px, py) {
            box(ctx, px, py, w, h, look.mood.ice[0]);
            box(ctx, px, py + h - 1, w, 1, look.mood.ice[3]);
          },
        });
      }
    };
    const splash = (a, x, y, size) => {
      drops(x, y, Math.round(10 * size), 46 + size * 22);
      ring(a, x, y, 7 * size);
      ring(a, x, y, 12 * size, 1.6);
    };

    // for the water: everything that stands on a jetty, once per jetty
    const upperTop = decks.map((d) => Math.max(0, d - climb - 14));
    const upper = decks.map((d, i) => makeCanvas(W * sub, (d + PLANKS + DROP + 3 - upperTop[i]) * sub));

    let after = 0; // seconds since the end
    let boom = 0; // the big one has come out of the water: how much of the wave is left

    /** How hard somebody has to pull at the moment, and whatever else follows from the clock. */
    const read = (a, t) => {
      const f = a.next;
      a.wants = a.busy && a.gain > 0 && a.done < a.steps;
      a.fights = a.wants && a.star && a.done === a.steps - 1;
      a.robbed = a.busy && a.gain < 0;
      a.pull = 0;
      if (a.fights)
        a.pull =
          smooth(0.1, 0.24, f) * (0.86 + 0.14 * Math.sin(f * 46)) * (f > 0.66 ? 1 - smooth(0.66, 0.8, f) * 0.5 : 1);
      else if (a.wants) {
        a.pull = f < STRIKE ? Math.max(0, Math.sin((f - 0.26) * 50)) ** 4 * 0.16 * (f > 0.26) : 1 - smooth(OUT, 0.8, f);
        if (f >= STRIKE && f < OUT) a.pull = smooth(STRIKE, STRIKE + 0.05, f) * (0.84 + 0.16 * Math.sin(t * 30));
      }
      // it nearly takes them along
      a.dragged = a.fights ? smooth(0.2, 0.62, f) * (1 - smooth(0.68, 0.84, f)) : 0;
    };

    /** The rod from the hands to its tip, bent as far as something pulls at it. */
    const rod = (g, a, t) => {
      const q = a.pull;
      const long = Math.round(15 + (a.reach - 12) * 0.4);
      const rest = Math.asin(clamp((a.reach - 7) / long, 0, 0.9)) + Math.sin(t * 1.1 + a.i * 2) * 0.03;
      const angle = rest - q * 0.75;
      a.hx = a.sx + 7 - q * 2;
      a.hy = a.deck - 1 - q * 3 - a.lift;
      const over = angle + q * 1.75;
      const mx = a.hx + Math.sin(angle) * long * 0.6;
      const my = a.hy - Math.cos(angle) * long * 0.6;
      a.tx = mx + Math.sin(over) * long * 0.44;
      a.ty = my - Math.cos(over) * long * 0.44;
      const wood = look.night ? "#c99a5b" : LINE; // (bamboo; it has to stand out from what is behind it)
      box(g, a.hx - 2 - Math.sin(angle) * 2, a.hy + 2, 3, 2, LINE);
      for (let i = 0; i <= long; i++) {
        const s = i / long;
        const x = (1 - s) ** 2 * a.hx + 2 * s * (1 - s) * mx + s * s * a.tx;
        const y = (1 - s) ** 2 * a.hy + 2 * s * (1 - s) * my + s * s * a.ty;
        g.fillStyle = i < 5 ? "#f0c983" : wood;
        g.fillRect(Math.round(x), Math.round(y), i < 5 ? 2 : 1, 1);
      }
      box(g, a.hx + 1, a.hy, 2, 2, "#c9d6d8"); // the reel
    };

    /** Somebody with everything they have beside them. */
    const person = (g, a, t, dt) => {
      const { deck } = a;
      const f = a.next;
      /* the gauge, and the frog that climbs to their score */
      const goal = a.share * climb;
      a.level =
        a.level == null || Math.abs(a.level - goal) > climb * 0.6
          ? goal
          : a.level + (goal - a.level) * Math.min(1, dt * 7);
      a.hop = Math.max(0, a.hop - dt * 2.6);
      const mark = Math.round(a.level);
      g.drawImage(look.post, a.post - 3, deck - climb - 5);
      g.drawImage(a.gauge, 0, climb - mark, 5, mark + 7, a.post - 2, deck - mark - 4, 5, mark + 7);
      const frogY = snap(deck - 4 - a.level - Math.sin(a.hop * Math.PI) * 4);
      const croak = a.hop > 0.2 ? 2 : Math.sin(t * 1.7 + a.i * 1.9) > 0.93 ? 2 : Math.floor(t * 1.3 + a.i * 0.7) % 2;
      g.drawImage(sprite("frog", croak), a.post - 6, frogY - 6);
      g.drawImage(a.bow, a.post - 3, frogY + 2);
      if (after > 0 && a.to === cast[0].to && !flat) {
        const fall = clamp(after / 0.45, 0, 1);
        const y =
          frogY - 11 - (1 - fall * fall) * 16 - Math.abs(Math.sin(clamp((after - 0.45) / 0.3, 0, 1) * Math.PI)) * 3;
        g.drawImage(sprite("crown"), a.post - 4, snap(y));
      }

      /* the basket with what is in it */
      a.jolt = Math.max(0, a.jolt - dt * 3.4);
      const squash = Math.round(Math.sin(a.jolt * Math.PI) * 2);
      const kept =
        a.gain < 0
          ? a.fill - a.done - (a.robbed && f > 0.46 ? 1 : 0)
          : Math.round((a.fill * a.done) / Math.max(1, a.steps));
      const rim = deck - 5 + squash;
      if (a.robbed && !seaRobber(a, round)) cat(g, a, f, t);
      g.drawImage(sprite("creel", 0), a.creel - 7, rim - 3);
      for (let k = kept - 1; k >= 0; k--) {
        const loot = lootOf(
          a.gain < 0
            ? [...SMALL, "perch"][k % 4]
            : a.haul[Math.floor((k * a.steps) / a.fill)] === "crab"
              ? "roach"
              : a.haul[Math.floor((k * a.steps) / a.fill)],
        );
        const [dx, dy] = [
          [-3, 0],
          [3, 0],
          [0, -2],
          [-4, -4],
          [4, -4],
          [0, -7],
        ][k % 6];
        g.drawImage(loot, a.creel + dx - Math.round(loot.width / 2), rim - 6 + dy - Math.round(a.jolt * 2));
      }
      g.drawImage(sprite("creel", 1), a.creel - 7, rim - 1);

      /* they sit on the edge; whoever is pulled leans back, whoever gets something big is nearly pulled in */
      const joy = after > 0 && a.gain > 0 ? Math.abs(Math.sin(after * (a.star ? 9 : 7) + a.i)) * (a.star ? 4 : 2) : 0;
      a.lift = joy + a.dragged * 2 + a.scare * 1.5;
      a.sx = a.x + a.dragged * 4 * (0.8 + 0.2 * Math.sin(t * 33));
      const back = a.pull * 2.4;
      const jump = a.lift;
      for (const side of [0, 1]) {
        // the legs swing, each in its own time; if something big swims by, they are pulled up
        const swing = Math.sin(t * (1.6 + (a.i % 3) * 0.3) + side * 2.4 + a.i * 1.7);
        const kick =
          after > 0 && a.gain > 0
            ? Math.sin(after * 13 + side * Math.PI) * 2
            : a.dragged * Math.sin(t * 26 + side * 3) * 2;
        const up = Math.max(0, swing) * 2 + a.scare * 5 + kick;
        g.drawImage(
          a.legs[side],
          snap(a.sx - 3.5 + side * 5 + (side ? 1 : -1) * Math.max(0, -swing) * 0.7),
          snap(deck + 3 - up - jump),
        );
      }
      g.drawImage(a.body, snap(a.sx - 5.5 - back * 0.4), snap(deck - 5 - jump));
      const breath = Math.sin(t * 2 + a.i) * 0.4;
      const wobble = a.fights ? Math.sin(t * 37) * a.pull * 0.8 : 0;
      const alas = a.robbed && f > 0.46 && f < 0.95;
      a.faceX = a.sx + 2 - back + wobble + (alas ? Math.sin(t * 40) * 0.8 : 0);
      a.faceY = deck - 11 + a.pull * 1.2 - jump + breath;
      a.face(g, snap(a.faceX), snap(a.faceY), t);
      if (a.crab) {
        const pinches = Math.floor(t * (after ? 8 : 2.6)) % 2;
        g.drawImage(catchOf("crab", pinches), snap(a.faceX - 8.5), snap(a.faceY - 17 - a.hat));
      }
      if (alas) {
        const bounce = Math.abs(Math.sin(f * 20)) * 2;
        g.drawImage(sign, Math.round(a.faceX - 2), Math.round(a.faceY - 17 - a.hat - bounce));
      }
      rod(g, a, t);
      // one hand on the rod, the other one in their lap, until there is something to pull at, or to wave about
      const waving = after > 0 && a.gain > 0;
      const busy = Math.min(1, a.pull * 2);
      const lx = waving ? a.sx - 7 : a.sx + 1 + (a.hx - 3 - a.sx) * busy;
      const ly = waving ? deck - 8 - jump + Math.sin(after * 15 + a.i) * 2 : deck + 2 - jump + (a.hy - 1 - deck) * busy;
      sleeve(g, a, a.sx - 4, deck - 2 - jump, lx, ly, look.night);
      sleeve(g, a, a.sx + 6, deck - 2 - jump, a.hx, a.hy, look.night);
      if (!a.gain && !flat && a.finished === false)
        g.drawImage(sprite("kingfisher"), Math.round(a.tx - 4), Math.round(a.ty - 9));
    };

    const sign = withOutline(rasterise(ALAS, { R: "#e8482f" }), "#fff8ea");

    /** The cat pops up behind the basket, and what lies on top goes with it. */
    const cat = (g, a, f, t) => {
      const up = smooth(0.06, 0.3, f) * (1 - smooth(0.72, 0.92, f));
      const h = Math.round(15 * up);
      if (!h) return;
      const x = a.creel - 8;
      const y = a.deck - 1 - h - Math.round(Math.sin(t * 9) * 0.5);
      const has = f > 0.46;
      g.drawImage(sprite("cat", has ? 1 : 0), 0, 0, 13, h, x, y, 13, h);
      if (has && h > 9) g.drawImage(catchOf("bleak"), x, y + 6);
      if (f > 0.34 && !has)
        g.drawImage(sprite("paw"), a.creel - 1, a.deck - 13 - Math.round(Math.sin(((f - 0.34) / 0.12) * Math.PI) * 5));
    };

    /** A pelican comes by and helps itself. */
    const pelican = (ctx, a, f, t) => {
      const away = f - 0.46;
      const x = a.creel - away * 150;
      const y = a.deck - 12 - Math.abs(away) ** 1.3 * 150;
      const picture = sprite("pelican", [0, 1, 2, 1][Math.floor(t * 9) % 4]);
      ctx.save();
      ctx.translate(snap(x), snap(y));
      ctx.scale(-1, 1);
      if (away > 0) ctx.drawImage(catchOf("roach"), 5, -4);
      ctx.drawImage(picture, -14, -6);
      ctx.restore();
    };

    /** The line, from the tip of the rod to whatever hangs on it. */
    const cord = (ctx, a, x, y, sag) => {
      ctx.strokeStyle = look.night ? "rgb(220 235 255 / 0.6)" : "rgb(255 255 255 / 0.85)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(a.tx + 0.5, a.ty + 0.5);
      ctx.quadraticCurveTo((a.tx + x) / 2 + sag, (a.ty + y) / 2 + Math.abs(sag), x, y);
      ctx.stroke();
    };
    const float = (ctx, x, y, dip) => {
      const [X, Y] = [Math.round(x), snap(y + dip)];
      const h = Math.max(0, 5 - Math.round(dip));
      ctx.fillStyle = LINE;
      ctx.fillRect(X - 2, Y - 3, 5, Math.min(h, 4));
      ctx.fillStyle = "#e8482f";
      ctx.fillRect(X, Y - 5, 1, 2);
      ctx.fillRect(X - 1, Y - 3, 3, 2);
      if (h > 3) {
        ctx.fillStyle = "#fffaf0";
        ctx.fillRect(X - 1, Y - 1, 3, 1);
      }
    };
    /** Something flies through the air, head first or head over heels. */
    const tumble = (ctx, picture, x, y, angle, mirrored) => {
      ctx.save();
      ctx.translate(snap(x), snap(y));
      ctx.rotate(angle);
      if (mirrored) ctx.scale(1, -1);
      ctx.drawImage(picture, -picture.width / 2, -picture.height / 2);
      ctx.restore();
    };

    /** What happens at the other end of the line. */
    const line = (ctx, a, t, dt) => {
      const f = a.next;
      const k = a.done;
      const before = a.seen;
      const now = k + f;
      a.seen = now;
      const passes = (mark) => before >= 0 && before < k + mark && now >= k + mark && now - before < 0.5;
      if (a.fights) return hooked(ctx, a, f, t, dt, passes);
      if (a.finished && a.star && a.gain > 0) return show(ctx, a, t, dt);
      if (a.finished && a.gain > 0) {
        // done for today: the float dangles from the rod
        const x = a.tx + Math.sin(t * 2.3 + a.i) * 1.5;
        cord(ctx, a, x, a.ty + 10, 0);
        return float(ctx, x, a.ty + 14, 0);
      }
      const calm = Math.sin(t * 2.2 + a.i * 1.9) * 0.6;
      if (!a.wants) {
        cord(ctx, a, a.fx + 0.5, a.fy - 4 + calm + a.scare * 2, 1.5);
        return float(ctx, a.fx, a.fy, calm + a.scare * 2.5);
      }
      if (f < PLOP && k > 0) {
        // the line goes out again
        const g = f / PLOP;
        const x = a.tx + (a.fx - a.tx) * g;
        const y = a.ty + (a.fy - a.ty) * g * g - Math.sin(g * Math.PI) * 5;
        cord(ctx, a, x, y - 4, 2);
        return float(ctx, x, y, 0);
      }
      if (passes(PLOP) && k > 0) ring(a, a.fx, a.fy, 7);
      if (f < STRIKE) {
        // somebody takes an interest: a shadow comes closer, in circles
        const near = smooth(0.1, 0.44, f);
        const turn = f * 9 + a.i * 2 + k;
        const far = 17 * (1 - near) + 3;
        ctx.globalAlpha = 0.5 * smooth(0.1, 0.24, f);
        const wide = LARGE.includes(a.haul[k]) ? 1 : 0;
        ctx.drawImage(
          shadows[wide],
          snap(a.fx + Math.cos(turn) * far - 5 - wide * 2),
          snap(a.fy + 4 + Math.sin(turn) * far * 0.3 - 2),
        );
        ctx.globalAlpha = 1;
        const nibble = f > 0.26 ? Math.max(0, Math.sin((f - 0.26) * 50)) ** 3 * 2.4 : 0;
        if (passes(0.29) || passes(0.42)) ring(a, a.fx, a.fy, 5, 0.8);
        cord(ctx, a, a.fx + 0.5, a.fy - 4 + calm + nibble, 1.5 - nibble * 0.5);
        return float(ctx, a.fx, a.fy, calm + nibble + a.scare * 2);
      }
      if (passes(STRIKE)) {
        sound("zap"); // the reel sings
        splash(a, a.fx, a.fy, 0.5);
      }
      if (f < OUT) {
        const x = a.fx + Math.sin(t * 17 + a.i) * 2.5;
        cord(ctx, a, x, a.fy, 0);
        if (Math.random() < dt * 14) ring(a, x, a.fy, between(4, 8), 0.7);
        if (Math.random() < dt * 30) drops(x, a.fy, 1, 34);
        return;
      }
      if (passes(OUT)) {
        sound("shatter");
        splash(a, a.fx, a.fy, LARGE.includes(a.haul[k]) ? 1.25 : 0.9);
      }
      // up, over the head, and into the basket (a crab has other plans)
      const g = (f - OUT) / (1 - OUT);
      const crab = a.haul[k] === "crab";
      const [ex, ey] = crab ? [a.faceX, a.faceY - 10 - a.hat] : [a.creel, a.deck - 8];
      const [cx, cy] = [(a.fx + ex) / 2 + 3, a.deck - 78];
      const x = (1 - g) ** 2 * a.fx + 2 * g * (1 - g) * cx + g * g * ex;
      const y = (1 - g) ** 2 * (a.fy - 2) + 2 * g * (1 - g) * cy + g * g * ey;
      const picture = catchOf(a.haul[k], Math.floor(t * 9));
      if (g < 0.8) cord(ctx, a, x, y, 0);
      if (JUNK.includes(a.haul[k])) tumble(ctx, picture, x, y, crab ? 0 : g * TAU * (a.i % 2 ? 1 : -1), false);
      else {
        const vx = 2 * (1 - g) * (cx - a.fx) + 2 * g * (ex - cx);
        const vy = 2 * (1 - g) * (cy - a.fy) + 2 * g * (ey - cy);
        tumble(ctx, picture, x, y, Math.atan2(vy, vx) + Math.sin(t * 34) * 0.22, vx < 0);
      }
      if (g < 0.7 && Math.random() < dt * 40)
        fx.add({ x, y: y + 3, vx: 0, vy: 6, g: 140, life: 0.6, size: 1, color: "#d9f4f4" });
    };

    /* ---- the one who leads: something big ---- */
    const big = star && {
      half: sprite(prize).width / 2,
      x: clamp(star.fx + 4, sprite(prize).width / 2 + 1, W - sprite(prize).width / 2 - 1),
      y: Math.min(star.water + 16, H - 9),
    };
    /** It floats: only what is above the water can be seen. */
    const afloat = (ctx, picture, x, y, tilt = 0) => {
      const sunk = 5;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, big.y + picture.height / 2 - sunk);
      ctx.clip();
      tumble(ctx, picture, x, y, tilt, false);
      ctx.restore();
    };
    const hooked = (ctx, a, f, t, dt, passes) => {
      if (f < 0.1) {
        const g = f / 0.1;
        const x = a.tx + (a.fx - a.tx) * g;
        const y = a.ty + (a.fy - a.ty) * g * g - Math.sin(g * Math.PI) * 5;
        cord(ctx, a, x, y - 4, 2);
        return float(ctx, x, y, 0);
      }
      if (passes(0.1)) {
        sound("zap");
        splash(a, a.fx, a.fy, 0.8);
      }
      if (f < 0.66) {
        // it runs from one side to the other, and the line with it
        const wild = smooth(0.1, 0.3, f);
        const x = a.fx + Math.sin(f * 24) * (look.mood.ice ? 5 : 4 + wild * 8);
        const y = a.fy + 2 + Math.cos(f * 17) * 2;
        ctx.globalAlpha = 0.6 * wild;
        ctx.drawImage(shadows[2], snap(x - shadows[2].width / 2), snap(y));
        ctx.globalAlpha = 1;
        cord(ctx, a, x, y, 0);
        if (passes(0.3) || passes(0.45) || passes(0.58)) sound("zap");
        if (Math.random() < dt * 26) ring(a, x, y, between(5, 13), 0.8);
        if (Math.random() < dt * 60) drops(x, y, 1, 30 + wild * 40);
        if (Math.random() < dt * 16)
          fx.add({
            x: a.faceX + between(-8, 6),
            y: a.faceY - 6,
            vx: between(-26, 20),
            vy: -26,
            g: 110,
            life: 0.5,
            size: 1,
            color: "#d9f4f4",
          });
        return;
      }
      if (passes(0.66)) {
        sound("shatter");
        splash(a, big.x, big.y, 2.4);
        drops(big.x - 10, big.y, 16, 90, 0.4);
        drops(big.x + 10, big.y, 16, 90, 0.4);
        if (look.mood.ice) floes(big.x, big.y);
        boom = 1;
      }
      // out it comes
      const g = (f - 0.66) / 0.34;
      const picture = sprite(prize);
      const y = big.y + (1 - g) * 16 - 4 * g * (1 - g) * Math.min(46, big.y - 18);
      afloat(ctx, picture, big.x, y, Math.sin(g * Math.PI * 2) * 0.16);
      cord(ctx, a, big.x, y - picture.height / 2 + 1, 0);
      for (let i = 0; i < 2; i++)
        if (Math.random() < dt * 50)
          fx.add({
            x: big.x + between(-1, 1) * big.half,
            y: y + 6,
            vx: 0,
            vy: 10,
            g: 150,
            life: 0.7,
            size: oneOf([1, 1, 2]),
            color: "#d9f4f4",
          });
    };
    let shown = false;
    const show = (ctx, a, t, dt) => {
      if (!shown) {
        shown = true;
        // (unless this screen has only just woken up)
        if (a.seen > 0) {
          sound(prize === "diver" ? "moo" : "sparkle");
          splash(a, big.x, big.y + 4, 2);
          boom = 1;
        }
      }
      const open = Math.floor(clamp(after - 0.35, 0, 99) * 2.2);
      const picture = sprite(prize, prize === "chest" ? Math.min(1, open) : open % 2);
      const y = big.y + Math.sin(after * 2.4) * 1.2 + Math.max(0, 0.5 - after) * Math.sin(after * 22) * 5;
      afloat(ctx, picture, big.x, y, Math.sin(after * 1.9) * 0.05);
      cord(ctx, a, big.x, y - picture.height / 2 + 1, 2);
      // little waves along the edge
      ctx.fillStyle = "#ffffff";
      const edge = Math.round(big.y + picture.height / 2 - 5);
      for (let i = -Math.round(big.half); i < big.half; i += 5)
        ctx.fillRect(Math.round(big.x + i + Math.sin(t * 3 + i)), edge, 3, 1);
      if (prize === "chest" && after > 0.8 && Math.random() < dt * 14)
        fx.add({
          x: big.x + between(-9, 9),
          y: y - 4,
          vx: between(-20, 20),
          vy: between(-60, -36),
          g: 120,
          life: 0.8,
          size: 2,
          color: oneOf(["#ffd34a", "#fff3b8", "#ffb347"]),
          twinkle: true,
        });
      if (prize === "diver" && Math.sin(after * 4) > 0.6 && Math.random() < dt * 50)
        fx.add({
          x: big.x + 10,
          y: y - 11,
          vx: between(-9, 9),
          vy: between(-50, -30),
          g: 110,
          life: 0.7,
          size: 1,
          color: "#d9f4f4",
        });
    };
    /* ---- shadows of what swims down there: small, large, and the one ---- */
    const swimmer = (w, h) => {
      const c = makeCanvas(w, h);
      const g = c.getContext("2d");
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const u = (x + 0.5) / w; // the head is at 1
          const v = Math.abs((y + 0.5) / h - 0.5) * 2;
          const body = ((u - 0.62) / 0.38) ** 2 + (v / 0.74) ** 2 < 1;
          const tail = u < 0.3 && v < 0.94 - u * 2.7 && u > 0.1 * (1 - v);
          const fins =
            u > 0.44 &&
            u < 0.64 &&
            v < 1 - (0.64 - u) * 2.4 + (u - 0.44) * 0.4 &&
            v > 0.5 &&
            u < 0.66 - (v - 0.5) * 0.3;
          if (body || tail || fins) box(g, x, y, 1, 1, "#06202c");
        }
      return c;
    };
    const shadows = [swimmer(10, 5), swimmer(15, 7), swimmer(28, 11)];
    const giant = swimmer(Math.round(clamp(W * 0.3, 44, 78)), 19);
    const PASS = [0.36, 0.6];
    const giantAt = (p) => {
      const f = (p - PASS[0]) / (PASS[1] - PASS[0]);
      if (flat || !star || f <= 0 || f >= 1) return null;
      return W + giant.width * 0.6 + (star.fx - W - giant.width * 0.6) * f;
    };

    /* ---- others who happen to be here ---- */
    const guests = (ctx, t, p) => {
      const line = shore + 4;
      const along = p * 0.7 + after * 0.05;
      if (gag === "ducks") {
        const x = -30 + along * (W * 0.9);
        const y = line + 3;
        for (let i = 3; i >= 0; i--) {
          const kid = i > 0;
          const bob = Math.sin(t * 3 + i * 1.3) * 0.6;
          const picture = sprite(kid ? "duckling" : "duck");
          ctx.drawImage(
            picture,
            0,
            0,
            picture.width,
            picture.height - 2,
            snap(x - (kid ? 4 + i * 9 : -2)),
            snap(y - picture.height + 3 + bob),
            picture.width,
            picture.height - 2,
          );
          ctx.fillStyle = "rgb(255 255 255 / 0.6)";
          ctx.fillRect(Math.round(x - (kid ? 3 + i * 9 : -4)), Math.round(y + 1), kid ? 7 : 12, 1);
        }
      } else if (gag === "bather") {
        const x = W * 0.8 - along * W * 0.16;
        const y = line + 4 + Math.sin(t * 1.4) * 0.8;
        const picture = sprite("bather", Math.floor(t * 0.8) % 4 === 3 ? 1 : 0);
        ctx.drawImage(picture, snap(x), snap(y - picture.height + 3));
        ctx.fillStyle = "rgb(255 255 255 / 0.55)";
        ctx.fillRect(Math.round(x - 2 + Math.sin(t * 2)), Math.round(y + 3), 32, 1);
      } else if (gag === "heron") {
        const dips = (p > 0.3 && p < 0.4) || (p > 0.72 && p < 0.8);
        const picture = sprite("heron", dips ? 1 : 0);
        ctx.drawImage(picture, Math.round(W * 0.52), line - picture.height + 5);
        ctx.fillStyle = "rgb(255 255 255 / 0.6)";
        ctx.fillRect(Math.round(W * 0.52) + 3, line + 3, 7, 1);
      } else {
        const x = W * 0.36 + along * W * 0.22;
        const y = line + 4 + Math.sin(t * 2.1) * 0.7;
        const picture = sprite("mole");
        const oar = Math.sin(t * 5);
        strand(ctx, x + 15, y - 7, x + 19 + oar * 2, y + 1, 1, "#8a5a35");
        ctx.drawImage(picture, snap(x), snap(y - picture.height + 3));
        ctx.fillStyle = "rgb(255 255 255 / 0.55)";
        ctx.fillRect(Math.round(x + 1 + oar), Math.round(y + 3), 17, 1);
      }
    };

    /** Nobody has scored: somebody comes up to see what is wrong. */
    const wonder = (ctx, t, p) => {
      const up = smooth(0.2, 0.9, p) * (1 - smooth(1.5, 1.9, after + 1));
      const picture = sprite("carper");
      if (look.pond.holes)
        ctx.drawImage(
          look.pond.holes.sawn,
          Math.round(W / 2 - 13 + (n % 2 ? W / n / 2 : 0)),
          front + PLANKS + DROP + 11,
        );
      const h = Math.round((picture.height - 1) * Math.min(1, up * 1.2));
      const x = Math.round(W / 2 - picture.width / 2 + (n % 2 ? W / n / 2 : 0));
      const y = front + PLANKS + DROP + 17;
      if (!h) return;
      ctx.drawImage(picture, 0, 0, picture.width, h, x, y - h + Math.round(Math.sin(t * 2.6)), picture.width, h);
      if (after > 0.25 && after < 0.9 && Math.random() < 0.6)
        fx.add({
          x: x + 7,
          y: y - h + 7,
          vx: between(-12, 12) + 26,
          vy: between(-78, -60),
          g: 130,
          life: 1,
          size: oneOf([1, 2]),
          color: "#d9f4f4",
        });
    };

    /* ---- in the air: what the season lets go of ---- */
    const air = Array.from({ length: 12 }, (_, i) => ({
      x: dice(i, 1) * W,
      y: dice(i, 2) * H,
      v: 0.6 + dice(i, 3),
      phase: dice(i, 4) * TAU,
    }));
    const adrift = (ctx, t) => {
      const { time, night } = look.mood;
      const flying = {
        spring: ["#ffd6e2", "#ffb3c9"],
        summer: night ? LAMP : ["#fffbe6", "#fff3c0"],
        autumn: ["#f7a63c", "#d9602f"],
        winter: ["#ffffff", "#dfeaf6"],
      }[time];
      for (const [i, s] of air.entries()) {
        if (time === "summer" && night) {
          // glow-worms
          const glow = Math.sin(t * 1.4 * s.v + s.phase);
          if (glow < 0) continue;
          ctx.globalAlpha = glow;
          const x = s.x + Math.sin(t * 0.5 * s.v + s.phase) * 14;
          const y = shore * 0.7 + (s.y / H) * (H - shore) * 0.7 + Math.cos(t * 0.7 + s.phase) * 6;
          box(ctx, x - 1, y, 3, 1, "rgb(255 207 107 / 0.4)");
          box(ctx, x, y - 1, 1, 3, "rgb(255 207 107 / 0.4)");
          box(ctx, x, y, 1, 1, "#fff3c4");
          ctx.globalAlpha = 1;
          continue;
        }
        const x = (s.x + t * 7 * s.v + Math.sin(t * 1.3 + s.phase) * 5) % (W + 6);
        const y = (s.y + t * (time === "summer" ? 2 : 6) * s.v) % (H + 6);
        const turned = Math.sin(t * 3 * s.v + s.phase) > 0; // it tumbles
        box(ctx, x - 3, y - 3, turned ? 2 : 1, time === "winter" ? 1 : turned ? 1 : 2, flying[i % flying.length]);
      }
    };

    paintAll(document.documentElement.classList.contains("dark"));
    return {
      step(a, k) {
        if (a.gain < 0) return sound(seaRobber(a, round) ? "thud" : "zap");
        a.hop = 1;
        if (a.star && k === a.steps - 1) return;
        a.jolt = 1;
        const junk = JUNK.includes(a.haul[k]);
        sound(junk ? "thud" : "coin");
        shatter(fx, a.creel, a.deck - 9, junk ? "#d9cbb0" : "#ffd36b", 6, 26);
      },
      draw(ctx, { t, dt, p }) {
        const night = document.documentElement.classList.contains("dark");
        if (night !== look.night) paintAll(night);
        after = p >= 1 ? after + dt : 0;
        boom = Math.max(0, boom - dt * 1.5);
        const { pond, mood } = look;
        // the wave goes through everything, the whole jetty with it
        const heave = Math.round(Math.sin(boom * 17) * boom * 2);
        pond.draw(ctx, t);
        guests(ctx, t, p);
        pond.tree(ctx, t);
        const shade = giantAt(p);
        for (const a of cast) {
          read(a, t);
          a.scare = shade == null ? 0 : Math.max(0, 1 - Math.abs(shade - a.x) / 26);
          a.crab = a.haul.indexOf("crab") >= 0 && a.haul.indexOf("crab") < a.done;
          a.broken = a.star && (a.finished || (a.fights && a.next > 0.66));
        }
        for (let row = rows - 1; row >= 0; row--) {
          const deck = decks[row];
          const g = upper[row].getContext("2d");
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.clearRect(0, 0, upper[row].width, upper[row].height);
          g.setTransform(sub, 0, 0, sub, 0, -upperTop[row] * sub);
          g.imageSmoothingEnabled = false;
          g.drawImage(look.jetty, 0, deck);
          for (const l of look.lanterns)
            if (l.row === row)
              g.drawImage(sprite("lantern", night ? 1 : 0), Math.round(l.x) - 4, deck + PLANKS + BEAM - 1);
          for (const [i, name] of ["sign", "bait"].entries()) {
            // where there is room between two of them
            if (W / n < 60) break;
            const picture = sprite(name, i && Math.sin(t * 1.3) > 0.2 ? 1 : 0);
            g.drawImage(picture, cast[i].fx + (i ? 5 : 6), deck + 2 - picture.height);
          }
          for (const a of cast) if (a.row === row) person(g, a, t, dt);

          // all of that once more, standing on its head in the water, every row a little beside the other
          const water = deck + PLANKS + DROP;
          const deep = Math.min((row ? front - 4 : H) - water, 40);
          for (let d = 0; d < deep; d++) {
            const y = water - d - 1;
            if (y < upperTop[row]) break;
            ctx.globalAlpha = (mood.ice ? 0.26 : night ? 0.62 : 0.5) * (1 - d / (deep * 1.3));
            const sway = mood.ice
              ? 0
              : Math.sin(t * 2.1 + d * 0.8) * (0.4 + d * 0.045) + Math.sin(t * 1.3 - d * 0.33) * 0.6;
            ctx.drawImage(upper[row], 0, (y - upperTop[row]) * sub, W * sub, sub, snap(sway), water + d, W, 1);
          }
          ctx.globalAlpha = 1;
          if (night)
            for (const l of look.lanterns) {
              if (l.row !== row) continue;
              pond.path(ctx, l.x, water + 1, water + 20, 1.6, LAMP[1], (mood.ice ? 0 : t) + l.x, 0.75);
              ctx.globalAlpha = 0.72 + 0.1 * Math.sin(t * 5 + l.x);
              ctx.drawImage(look.halo, Math.round(l.x) - 16, deck + PLANKS + BEAM - 12);
              ctx.globalAlpha = 1;
            }
          if (shade != null && row === star.row) {
            ctx.globalAlpha = 0.46;
            ctx.save();
            ctx.translate(snap(shade), water + 7 + Math.sin(t * 2) * 1.5);
            ctx.scale(-1, 1);
            ctx.drawImage(giant, -giant.width / 2, 0);
            ctx.restore();
            ctx.globalAlpha = 1;
          }
          if (pond.holes) {
            for (const a of cast) if (a.row === row) ctx.drawImage(pond.holes.sawn, a.fx - 12, a.fy - 4);
            if (star?.row === row && star.broken)
              ctx.drawImage(pond.holes.broken, Math.round(big.x) - 27, Math.round(big.y) - 3);
          }
          rings[row] = rings[row].filter((r) => (r.age += dt) < r.life);
          for (const r of rings[row]) {
            const f = r.age / r.life;
            const picture = ringOf(1 + settleDown(f) * r.size);
            ctx.globalAlpha = (night ? 0.42 : 0.62) * (1 - f);
            ctx.drawImage(picture, Math.round(r.x - picture.width / 2), Math.round(r.y - picture.height / 2));
          }
          ctx.globalAlpha = 1;
          ctx.drawImage(upper[row], 0, upperTop[row] + heave, W, upper[row].height / sub);
          for (const a of cast) if (a.row === row) line(ctx, a, t, dt);
          for (const a of cast) if (a.row === row && a.robbed && seaRobber(a, round)) pelican(ctx, a, a.next, t);
        }
        if (flat) wonder(ctx, t, p);
        const sway = Math.round(Math.sin(t * 0.8) * 1.2);
        const [left, right] = look.reeds;
        ctx.drawImage(left, sway - 5, H - left.height + 1);
        ctx.drawImage(right, W - 13 + sway, H - right.height + 1);
        adrift(ctx, t);
      },
    };
  },
};
