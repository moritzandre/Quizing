/* ====================================================================
   BAND ENGINE — the barn band plays the song
   --------------------------------------------------------------------
   Framework-free; scene/SongCanvas.jsx puts it on the page. A barn on a hay
   wagon has its doors wide open, and in it plays a band of animals: everyone
   moves as much as their part of the music sounds (bandMoves.js). The twelve
   sunflowers in front of the stage are the twelve bands. With every note
   something made of straw flies up, or a butterfly, and a chick hops.

   When the music stops, they doze off one after the other, and when it goes
   on, they are startled and find their places. Backwards the notes return to
   where they came from, and nothing is the right way up. Once the song is
   solved, the hats fly and the banner turns over.

   The barn is painted in bandWagon.js, the animals in bandPlayers.js (what
   they hold and wear: bandThings.js), everything small in bandBits.js.
   ==================================================================== */

import { BANDS } from "../../lib/spectrum.js";
import { createParticles } from "../scene/particles.js";
import { TAU, between, clamp, oneOf, seeded, smooth } from "../scene/pixelTools.js";
import { BANNER, bandBits } from "./bandBits.js";
import { createBand, pull, spring } from "./bandMoves.js";
import { IN_THE_AIR, PLAYERS } from "./bandPlayers.js";
import { createPuppet, tints } from "./bandPuppet.js";
import { bandThings } from "./bandThings.js";
import { AT, H, MIN, bandWagon, hasBarn, layoutFor, seasonOf, shaftAt, surfaceAt } from "./bandWagon.js";

/** Room above the barn, for the weathercock and whatever is thrown into the air. */
const AIR = 8;
/** What everybody throws when the song is solved. */
const HATS = { cow: "wreath", pig: "strawHat", donkey: "topHat", mouse: "acorn", hen: "spoon" };
/** What falls out of the banner together with the straw. */
const PETALS = ["#ff8a7a", "#ffffff", "#f9a8c4", "#ffd94a", "#8fcf4d"];
/** What a sunflower shakes off in winter. */
const SNOW = ["#ffffff", "#d6e6f5"];
/** Where it takes longer than this (ms) to paint all of them, only some get a new picture in every frame, in turns. */
const TOO_LONG = 2.5;
/** So fast asleep that there is a bubble at the nose (`sleep` of the pose). */
const DEEP = 0.93;
/** On which side of the mouth that is, how far from it, and how far above it. */
const NOSES = { cow: [-1, 5, 6], pig: [1, 2, 3], donkey: [1, 5, 7], mouse: [1, 1, 3] };

/* ---- who stands where ---- */

/** The barn's measures, and a place in it for everybody. The pig stays at home when it gets too tight. */
function arrange(W) {
  const l = layoutFor(W);
  const half = l.open / 2;
  const all = l.open >= 246;
  const cow = Math.round(-half + 33);
  const hen = Math.round(half - 43);
  const donkey = Math.round(all ? half * 0.1 : (cow + hen) / 2 - 6);
  const mouse = donkey + (all ? 39 : 35);
  const pig = Math.round((cow + donkey) / 2 + 3);
  l.donkey = donkey;
  l.places = [
    ["mouse", mouse, 95],
    ...(all ? [["pig", pig, 138]] : []),
    ["cow", cow, 142],
    ["hen", hen, 142],
    ["donkey", donkey, 143],
  ];
  // the mouse stands on two bales, the pig sits on one
  l.bales = [
    [-half + 3, 131, 34, 15, 1],
    [half - 36, 131, 34, 15, 3],
    [mouse - 18, 131, 35, 15, 4],
    [mouse - 16, 112, 31, 13, 5],
    ...(all ? [[pig - 19, 137, 38, 15, 6]] : []),
  ];
  l.lamps = [
    [Math.round(all ? (cow + pig) / 2 + 2 : (cow + donkey) / 2 + 8), 66],
    [Math.round((mouse + hen) / 2 + 3), 66],
  ];
  l.wheels = [-l.body / 2 + 38, l.body / 2 - 38];
  return l;
}

/* ---- the stage ---- */

/** @type {import("../scene/SongCanvas.jsx").default} what a `stage` is, see there */
export const BARN_BAND = {
  H: H + AIR,
  MIN,
  build(W) {
    const l = arrange(W);
    const { mid } = l;
    const band = createBand(l.places.map(([who]) => who));
    const players = band.players.map((p, i) => {
      const { paint, w, h, x, y } = PLAYERS[p.who];
      return { ...p, paint, sheet: createPuppet(w, h, x, y), x: mid + l.places[i][1], y: l.places[i][2], from: { x: 0, y: 0, a: 0 }, bubble: 0 }; // prettier-ignore
    });
    const find = (who) => players.find((p) => p.who === who);
    const tossed = createPuppet(45, 45, 22, 22); // a hat in the air
    const sparks = createParticles([]);
    const notes = createParticles([]); // these stay behind the musicians, so they never cover a face
    const rnd = seeded(W);

    // the sunflowers stand in a row in front of the wagon
    const span = Math.min(l.half - 13, 196);
    const apart = (span * 2) / (BANDS - 1);
    const size = apart < 24 ? 0 : 1;
    const flowers = Array.from({ length: BANDS }, (_, i) => {
      const x = Math.round(-span + i * apart);
      return { x: mid + x, y: AT.ground - 4 + surfaceAt(x) + 3, tall: spring(18), lean: spring(), nod: 0, side: x < 0 ? 1 : -1, late: rnd(), far: Math.abs(x) > l.open / 2 ? 1 : 0 }; // prettier-ignore
    });

    // the audience: two sit on the edge of the stage, and where there is room one on the shaft and one in the grass
    const edge = l.body / 2 - 9;
    const gap = Math.round(-span + apart / 2); // between two flowers
    const chicks = [
      { x: mid - edge, y: AT.floor + 1, side: 1, far: 0 },
      { x: mid + edge, y: AT.floor + 1, side: -1, far: 0 },
      ...(l.door > 20 ? [{ x: mid + gap, y: shaftAt(l, gap) + 1, side: 1, far: 1 }, { x: mid - gap, y: AT.ground - 4 + surfaceAt(-gap), side: -1, far: 1 }] : []), // prettier-ignore
    ].map((c, i) => ({ ...c, since: 9, sleep: 0, tired: 3 + ((i * 7) % 4) * 0.9 }));

    const lamps = l.lamps.map(([x]) => ({ x: mid + x, swing: spring() }));
    const vane = { turn: spring(0.3), spin: 0 };
    const fluffs = Array.from({ length: 4 }, (_, i) => ({ x: (rnd() - 0.5) * l.open, y: AT.beam + 10 + i * 17, a: rnd() * TAU })); // prettier-ignore
    const motes = Array.from({ length: 30 }, () => ({ x: (rnd() - 0.5) * l.open, y: AT.beam + 4 + rnd() * 84, v: 2 + rnd() * 5, a: rnd() * TAU })); // prettier-ignore
    let set = null;
    let time = "";
    let season = "";
    let shed = 0; // how much straw has fallen out of the banner
    let owlUp = 0;
    let effort = 0; // how long it takes to paint one musician (ms, on average)
    let turn = 0;

    /* ---- what flies ---- */

    /** Where the note of a band comes from. */
    const source = (bandNumber) => {
      const p =
        find(bandNumber < 3 ? "cow" : bandNumber < 6 ? "pig" : bandNumber < 9 ? "donkey" : "mouse") ?? find("hen");
      const { at, hop } = p.s;
      if (p.who === "cow") return [p.x + 20, p.y - 38 - hop];
      if (p.who === "pig") return [p.x + 4, p.y - 34 - hop];
      if (p.who === "donkey") return [p.x + at.mouthX, p.y + at.mouthY - hop];
      return p.who === "mouse" ? [p.x - 12, p.y - 24 - hop] : [p.x + 24, p.y - 52 - hop];
    };

    /** A note goes up; or it comes back down to where it was played, when everything runs backwards. */
    const flyNote = (art, bandNumber, back) => {
      const [x0, y0] = source(bandNumber);
      const picture = oneOf(art.notes);
      const vx = ((x0 - mid) / (l.open / 2)) * 13 + between(-11, 11);
      const vy = -between(27, 38);
      const wave = between(0, TAU);
      notes.add({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: between(1.9, 2.6),
        draw(ctx) {
          const since = back ? this.life - this.age : this.age;
          const grown = clamp(since * 5, 0.25, 1) * clamp((this.life - since) * 3, 0, 1);
          const w = picture.width * grown;
          const h = picture.height * grown;
          const x = x0 + vx * since + Math.sin(since * 4.4 + wave) * 3;
          ctx.drawImage(picture, x - w / 2, y0 + vy * since + 4 * since * since - h * 0.6, w, h);
        },
      });
    };

    /**
     * A butterfly was sitting on that flower; at night it's a firefly, and in winter a blue tit or a bit of frost that
     * glitters. It leaves in front of the stage, below all faces, and goes up where there is some sky beside the barn.
     */
    const flyOff = (art, f, back) => {
      const y0 = f.y - f.tall.x;
      const x0 = f.x;
      const side = Math.sign(x0 - mid) * (Math.abs(x0 - mid) < 30 ? oneOf([-1, 1]) : 1) || 1;
      const beside = W / 2 - l.body / 2 - 12; // how much sky there is
      const x1 = mid + side * (beside > 8 ? l.body / 2 + between(8, beside) : W / 2 - 10);
      const y1 = beside > 8 ? between(12, 52) : between(98, 118);
      const xm = x0 + (x1 - x0) * 0.8;
      const wave = between(0, TAU);
      const winter = season === "winter";
      const wings = winter ? art.tits[side < 0 ? 0 : 1] : oneOf(art.butterflies);
      const night = time === "night";
      sparks.add({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: between(3.6, 4.8),
        draw(ctx) {
          const since = back ? this.life - this.age : this.age;
          const at = since / this.life;
          const g = 1 - at;
          // a curve that begins flat; and no butterfly ever flew straight on
          const x = g * g * x0 + 2 * g * at * xm + at * at * x1 + Math.sin(since * 3.1 + wave) * 6;
          const y = g * g * y0 + 2 * g * at * Math.max(y0, 132) + at * at * y1 - Math.abs(Math.sin(since * 5.4)) * 5;
          const small = clamp((this.life - since) * 1.4, 0, 1) * clamp(0.3 + since * 5, 0, 1);
          if (night) {
            const shine = 0.5 + 0.5 * Math.sin(since * 7 + wave);
            ctx.globalAlpha = (0.25 + shine * 0.35) * small;
            ctx.fillStyle = winter ? "#a9d4ff" : "#c8f26a";
            ctx.fillRect(x - 2, y - 1, 5, 3);
            ctx.fillRect(x - 1, y - 2, 3, 5);
            ctx.globalAlpha = small;
            ctx.fillStyle = winter ? "#ffffff" : shine > 0.5 ? "#fdffd0" : "#d8f06a";
            ctx.fillRect(x, y, 1, 1);
            ctx.globalAlpha = 1;
            return;
          }
          const beat = Math.floor(since * 15) % 4;
          const wing = wings[beat > 2 ? 1 : beat];
          const w = wing.width * small;
          const h = wing.height * small;
          ctx.drawImage(wing, x - w / 2, y - h / 2, w, h);
        },
      });
    };

    /** A bit of straw, tumbling; or a petal, which is shorter and `thick`. */
    const flyStraw = (x, y, vx, vy, life, color, long, thick = 1) => {
      const spin = between(5, 11) * (Math.random() < 0.5 ? -1 : 1);
      const wave = between(0, TAU);
      sparks.add({
        x,
        y,
        vx,
        vy,
        g: 62,
        drag: 1.7,
        life,
        draw(ctx, px, py) {
          const a = Math.floor((((this.age * spin + wave) % 4) + 4) % 4);
          const sx = px + Math.sin(this.age * 3 + wave) * 3;
          ctx.fillStyle = color;
          if (a === 0) ctx.fillRect(sx, py, long, thick);
          else if (a === 2) ctx.fillRect(sx + 1, py - 1, thick, long - 1);
          else
            for (let i = 0; i < long - 1; i++)
              ctx.fillRect(sx + i, py + (a === 1 ? i : long - 2 - i) - 1, thick, thick);
        },
      });
    };
    /** Something from the banner: straw, and every third time a petal. */
    const shedOne = (left, art, life) => {
      const petal = Math.random() < 0.34;
      flyStraw(left + between(4, BANNER.w - 4), between(42, 52), between(-30, 30), between(-26, 18), life, oneOf(petal ? PETALS : art.straw), petal ? 3 : oneOf([4, 5, 6]), petal ? 2 : 1); // prettier-ignore
    };
    const puff = (x, y, n, colors) => {
      for (let i = 0; i < n; i++) flyStraw(x + between(-7, 7), y + between(-3, 2), between(-26, 26), -between(12, 42), between(0.5, 1), oneOf(colors), 3); // prettier-ignore
    };

    /* ---- drawing ---- */

    const drawBanner = (ctx, t, dt, b, art) => {
      const turned = b.still ? (b.cheer >= 0 ? 1 : 0) : b.cheer < 0 ? 0 : smooth(0.14, 0.62, b.cheer);
      const c = Math.cos(turned * Math.PI);
      const picture = art.banner[c < 0 ? 1 : 0];
      const high = Math.max(1, Math.abs(c) * BANNER.h);
      const left = mid - BANNER.w / 2;
      const stir = 0.6 + b.go * 0.7;
      // it hangs between three nails
      const hang = (x) => {
        const sag = 2.6 * Math.sin((((x + 2) % 74) / 74) * Math.PI);
        return Math.round((37 + sag + Math.sin(t * 2 - x * 0.07) * 0.5 * stir) * 2) / 2;
      };
      let x = 0;
      while (x < BANNER.w) {
        const y = hang(x);
        let wide = 4;
        while (x + wide < BANNER.w && hang(x + wide) === y) wide += 4;
        ctx.drawImage(picture, x, 0, wide, BANNER.h, left + x, y, wide, high);
        x += wide;
      }
      if (b.cheer < 0.2 || b.cheer > 1.8) return;
      for (shed += dt * 120; shed > 1; shed -= 1) shedOne(left, art, between(2.2, 3.6));
    };

    const drawOwl = (ctx, t, dt, b, art) => {
      owlUp = Math.max(0, owlUp - dt);
      if (b.cheer >= 0 || (b.kick && b.m.loud > 0.8 && Math.random() < 0.12)) owlUp = 1.3;
      const night = time === "night";
      const awake = night ? !b.asleep || Math.sin(t * 0.4) > 0 : owlUp > 0;
      const blink = Math.sin(t * 1.3) > 0.985;
      const look =
        !awake || blink
          ? 3
          : owlUp > 0
            ? 4
            : clamp(Math.round(b.beat.swing(8) * 1.4) * (b.go > 0.2 ? 1 : 0), -1, 1) + 1;
      const y = 21 - (awake ? b.beat.dip() * b.go : 0) + (awake ? 0 : 1);
      ctx.drawImage(art.owl[look], 0, 0, 19, 14, mid - 9.5, y, 19, 14);
    };

    const drawVane = (ctx, t, dt, b, art) => {
      if (b.cheer >= 0 && b.cheer < 1.4) vane.spin = 13;
      vane.spin *= Math.exp(-dt * 0.9);
      if (b.odd) vane.spin = -3.2;
      const wind = 0.34 * Math.sin(t * 0.5) + 0.16 * Math.sin(t * 1.7) + b.beat.swing(4) * 0.24 * b.go;
      if (Math.abs(vane.spin) > 0.5) {
        vane.turn.x += vane.spin * dt;
        vane.turn.v = vane.spin;
      } else pull(vane.turn, Math.round(vane.turn.x / TAU) * TAU + wind, dt, 14, 2.4);
      const c = Math.cos(vane.turn.x);
      if (Math.abs(c) < 0.42) {
        ctx.drawImage(art.slimCock, mid - 5, AT.vane - 15);
        return;
      }
      const w = Math.abs(c) * art.cock.width;
      ctx.save();
      ctx.translate(mid + 0.5, AT.vane - 15);
      if (c < 0) ctx.scale(-1, 1);
      ctx.drawImage(art.cock, -w / 2, 0, w, art.cock.height);
      ctx.restore();
    };

    const drawLamps = (ctx, t, dt, b, art) => {
      lamps.forEach((lamp, i) => {
        if (b.kick) lamp.swing.v += (i ? -1 : 1) * 9;
        const x = pull(lamp.swing, Math.sin(t * 0.9 + i * 2) * 0.7, dt, 26, 1.6) + lamp.x;
        if (art.glow) {
          // it falls on the barn, not on the sky above
          ctx.globalCompositeOperation = "source-atop";
          ctx.globalAlpha = 0.8 + 0.12 * Math.sin(t * 9 + i * 4) * Math.sin(t * 5.3) + 0.08 * b.m.beat;
          ctx.drawImage(art.glow, x - art.glow.width / 2, AT.beam + 14 - art.glow.height / 2);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "source-over";
        }
        ctx.drawImage(art.lantern[Math.floor(t * 7 + i * 1.7) % 3], x - 9.5, AT.beam - 2);
      });
    };

    /** Hay dust in the light, and fluff that never comes down. */
    const drawMotes = (ctx, t, dt, b, art) => {
      ctx.fillStyle = time === "night" ? "#ffdf9a" : "#fff4cf";
      const stir = 1 + b.m.loud * 5 * b.go;
      for (const f of fluffs) {
        f.x += (2.4 + 2.6 * Math.sin(t * 0.5 + f.a)) * (0.6 + stir * 0.4) * dt * (b.odd ? -1 : 1);
        f.y += (1.6 * Math.sin(t * 0.8 + f.a * 2) - (b.kick ? 40 : 0)) * dt;
        if (Math.abs(f.x) > l.open / 2 - 6) f.x *= -0.98;
        f.y = clamp(f.y, AT.beam + 4, AT.floor - 26);
        ctx.drawImage(art.fluff, mid + f.x - 2.5, f.y + Math.sin(t * 1.3 + f.a) * 2);
      }
      for (const d of motes) {
        d.x += Math.sin(t * 0.7 + d.a) * d.v * stir * dt;
        d.y -= (d.v * 0.5 * stir - 3 * b.m.beat) * dt * (b.odd ? -1 : 1);
        if (d.y < AT.beam + 2) d.y = AT.floor - 6;
        if (d.y > AT.floor - 5) d.y = AT.beam + 3;
        ctx.globalAlpha = clamp(0.4 + 0.45 * Math.sin(t * 1.6 + d.a * 3), 0, 1);
        ctx.fillRect(mid + d.x, d.y, 1, 1);
      }
      ctx.globalAlpha = 1;
    };

    /** `anew` = in the pose of now, or else the picture of last time will do. */
    const drawPlayer = (ctx, p, b, colors, anew) => {
      const { s, sheet } = p;
      if (anew) {
        const t0 = performance.now();
        sheet.wipe();
        p.paint(sheet, s);
        sheet.show(ctx, p.x, p.y, colors);
        effort += (performance.now() - t0 - effort) * 0.02;
      } else sheet.show(ctx, p.x, p.y);
      // where the hat was when it was thrown
      if (s.hat !== IN_THE_AIR || b.still) {
        p.from.x = p.x + s.at.hatX;
        p.from.y = p.y - s.hop + s.at.hatY;
        p.from.a = s.at.hatA;
      }
      if (b.kick && p.who === "pig" && b.go > 0.5) puff(p.x + between(-14, 14), p.y - 17, 2, bandBits(time).straw);
    };

    /** A hat on its way up and down into the hand. */
    const drawHat = (ctx, p, i, colors) => {
      const { s, from } = p;
      if (s.hat !== IN_THE_AIR) return;
      const { at, flight: f } = s;
      const x = p.x + at.handX;
      const y = p.y - s.hop + at.handY;
      const high = (from.y + y) / 2 - 8 - ((i * 5) % 13);
      const turns = p.x < mid ? 2 : -2;
      tossed.wipe();
      tossed.place(bandThings()[HATS[p.who]], 0, 0, from.a + (at.handA - from.a + TAU * turns) * f);
      tossed.show(ctx, from.x + (x - from.x) * f, from.y + (y - from.y) * f - 4 * f * (1 - f) * high, colors);
    };

    /** Snoring: a bubble that grows and shrinks, and bursts when somebody wakes them up. The hen blows a feather. */
    const drawSnore = (ctx, t, dt, p, art) => {
      const { s } = p;
      const bubbles = p.who !== "hen";
      if (s.sleep < DEEP) {
        if (bubbles && p.bubble > 0.6) puff(p.x + s.at.mouthX, p.y + s.at.mouthY - 4, 3, ["#e2f6ff", "#ffffff"]);
        p.bubble = 0;
        return;
      }
      p.bubble += dt;
      const breath = 0.5 + 0.5 * Math.sin(t * 1.5 + p.x);
      const ready = dt ? clamp(p.bubble * 0.8, 0, 1) : 1;
      if (!bubbles) {
        const drift = Math.sin(t * 1.1);
        const feather = art.feathers[Math.round(Math.cos(t * 1.1) * 1.2) + 1];
        ctx.drawImage(feather, p.x - 18 + drift * 8, p.y - 58 - breath * 17 * ready);
        return;
      }
      const size = Math.round(breath * (p.who === "mouse" ? 4 : 6) * ready);
      if (size < 1) return;
      const picture = art.bubbles[size - 1];
      const [side, off, up] = NOSES[p.who];
      const x = p.x + s.at.mouthX + side * (off + picture.width / 2) - picture.width / 2;
      ctx.drawImage(picture, x, p.y + s.at.mouthY - up - picture.height / 2);
    };

    const drawChicks = (ctx, t, dt, b, art) => {
      if (b.m.note) chicks[b.m.count % chicks.length].since = 0;
      chicks.forEach((c, i) => {
        c.since += dt;
        c.sleep = b.still ? (b.asleep ? 1 : 0) : clamp(c.sleep + dt * (b.asleep && b.quiet > c.tired ? 1 : -7), 0, 1);
        const party = b.cheer >= 0 && b.cheer < 3.8;
        const f = party ? (b.cheer * 2.6 + i * 0.37) % 1 : c.since / 0.42;
        const up = f > 0.16 && f < 1 ? Math.sin(((f - 0.16) / 0.84) * Math.PI) : 0;
        const singing = b.go > 0.3 && b.m.levels[(i * 3 + 4) % BANDS] > 0.7;
        const pose = c.sleep > 0.6 ? 3 : up > 0.12 ? 2 : f < 0.16 || (f >= 1 && f < 1.18) ? 1 : singing ? 4 : 0;
        const picture = art.chicks[c.far][b.odd === c.side > 0 ? 0 : 1][pose];
        ctx.drawImage(picture, c.x - 10.5, c.y - 18 - up * (party ? 13 : 10));
      });
    };

    const drawFlowers = (ctx, t, dt, b, art) => {
      const { m } = b;
      flowers.forEach((f, i) => {
        const level = m.levels[i];
        const tired = b.asleep ? b.quiet - 1.4 - f.late * 1.6 : -1;
        f.nod = b.still ? (b.asleep ? 1 : 0) : clamp(f.nod + dt * (tired > 0 ? 0.9 : -5), 0, 1);
        const wave = b.cheer >= 0 && b.cheer < 4 ? (0.5 + 0.5 * Math.sin(b.cheer * 9 - i * 0.62)) * 15 * smooth(4, 3.2, b.cheer) : 0; // prettier-ignore
        const goal = 17 + Math.max(level * 36, wave + level * 18) + Math.sin(t * 1.3 + i) * 0.8;
        const tall = Math.max(10, pull(f.tall, goal, dt, 260, 15));
        const lean = pull(f.lean, b.beat.swing(4, i * 0.1) * 4.5 * b.go + Math.sin(t * 0.8 + i * 0.5) * 1.6 + f.nod * f.side * 4, dt, 46, 5); // prettier-ignore
        const { stalk, heads } = art.plants[f.far];
        // the stalk follows in slices, the lower the less
        const height = Math.round(tall);
        const bent = (v) => Math.round(lean * ((v + 2) / tall) ** 2);
        let v = 0;
        while (v < height) {
          const off = bent(v);
          let h = 4;
          while (v + h < height && bent(v + h) === off) h += 4;
          h = Math.min(h, height - v);
          ctx.drawImage(stalk, 0, height - v - h + (i % 3) * 3, 27, h, f.x + off - 13, f.y - v - h, 27, h);
          v += h;
        }
        const head = heads[size + (level > 0.72 ? 1 : 0)];
        const x = f.x + lean;
        const y = f.y - tall;
        if (f.nod > 0.2) {
          const deep = Math.min(2, Math.floor(f.nod * 2.9));
          ctx.drawImage(head.shut[f.side < 0 ? 0 : 1][deep], x - 16, y - 14);
        } else ctx.drawImage(head.open[((Math.round(lean * 0.7) % 4) + 4) % 4], x - 14, y - 14);
        if (season === "winter") ctx.drawImage(art.snowcap, x - 6, y - (f.nod > 0.2 ? 7 : 11 + size));
      });
    };

    return (ctx, t, dt, m) => {
      const root = document.documentElement;
      const now = root.classList.contains("dark") ? "night" : "day";
      const then = seasonOf(root.dataset.season);
      if (now !== time || then !== season) {
        // The very first barn takes a few frames, and so does one in another light, while the old one is still there. But
        // when only the size is new, nobody should see an empty place; and a still picture has just this one frame.
        const next = bandWagon(l, now, then, (!dt && t > 0) || (!set && hasBarn()));
        if (next) {
          set = next;
          time = now;
          season = then;
        } else if (!set) return;
      }
      const art = bandBits(time);
      const colors = tints(time);
      const b = band.step(t, dt, m);

      if (m.note) {
        const f = flowers[m.band];
        f.tall.v += 60;
        if (season === "winter") puff(f.x, f.y - f.tall.x - 9, 4, SNOW);
        if (m.count % 4 === 3) flyOff(art, f, b.odd);
        else flyNote(art, m.band, b.odd);
      }
      // while everybody jumps up in fright, the instruments are turned around
      if (b.turned && b.awake > 0.05) for (const p of players) puff(p.x, p.y - 6, 7, art.straw);
      if (b.cheer < 0) shed = 0;
      if (b.still && b.cheer >= 0 && !shed) {
        // the middle of the party, for those who want a still picture
        for (let i = 0; i < 90; i++) {
          shedOne(mid - BANNER.w / 2, art, 3);
          sparks.step(0.013, { H, u: H });
        }
        shed = 1;
      }
      sparks.step(dt, { H, u: H });
      notes.step(dt, { H, u: H });

      ctx.translate(0, AIR);
      ctx.drawImage(set.back, 0, 0);
      drawVane(ctx, t, dt, b, art);
      drawOwl(ctx, t, dt, b, art);
      drawBanner(ctx, t, dt, b, art);
      drawLamps(ctx, t, dt, b, art);
      drawMotes(ctx, t, dt, b, art);
      notes.draw(ctx, (v) => v);
      const rest = clamp(Math.ceil((effort * players.length) / TOO_LONG), 1, 3);
      turn += 1;
      players.forEach((p, i) => drawPlayer(ctx, p, b, colors, b.still || (turn + i) % rest === 0));
      for (const p of players) drawSnore(ctx, t, dt, p, art);
      ctx.drawImage(set.front, 0, 0);
      drawChicks(ctx, t, dt, b, art);
      drawFlowers(ctx, t, dt, b, art);
      players.forEach((p, i) => drawHat(ctx, p, i, colors));
      sparks.draw(ctx, (v) => v);
    };
  },
};
