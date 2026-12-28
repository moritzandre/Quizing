/* ====================================================================
   BAND MOVES — how the music gets into the legs
   --------------------------------------------------------------------
   Framework-free. Turns what is to be heard (scene/music.js) into poses for
   the five musicians (bandPlayers.js). Everybody listens to a part of their
   own: the cow to the deepest bands, the pig to the middle, the donkey to
   where voices are, the mouse to the very top, and the hen hits something
   whenever a new note begins. A conductor in the background finds the beat
   for feet and shoulders.

   Eyes move first, then heads; ears, tails, hats and the bell hang on
   springs and come later. Everything that swings follows the beat's own
   clock, so when the music runs backwards, so do they.
   ==================================================================== */

import { TAU, between, clamp, oneOf, smooth } from "../scene/pixelTools.js";
import { IN_HAND, IN_THE_AIR, ON_HEAD, atEase } from "./bandPlayers.js";

const mix = (a, b, f) => a + (b - a) * f;
/** Up and down again while f goes from 0 to 1. */
const bump = (f) => (f <= 0 || f >= 1 ? 0 : Math.sin(f * Math.PI));

/* ---- springs ---- */

/** Something that hangs on a spring: it gets to where it should be, and a little beyond. */
export const spring = (x = 0) => ({ x, v: 0 });
/** Pull it towards `goal`; without any time (a still picture) it is there at once. */
export function pull(s, goal, dt, stiff, damp) {
  if (!dt) {
    s.x = goal;
    s.v = 0;
    return s.x;
  }
  for (let left = dt; left > 0; left -= 0.012) {
    const h = Math.min(left, 0.012);
    s.v += ((goal - s.x) * stiff - s.v * damp) * h;
    s.x += s.v * h;
  }
  return s.x;
}

/* ---- who listens to what ---- */

/** A musician's ear: `level` is how loud the bands from … to are, compared to how loud they have been lately. */
function createEar(from, to) {
  let top = 0.5;
  let before = 0;
  const ear = { level: 0, slow: 0, best: from, since: 9, count: 0, fresh: false };
  ear.hear = (dt, m) => {
    let now = 0;
    for (let b = from; b <= to; b++)
      if (m.levels[b] > now) {
        now = m.levels[b];
        ear.best = b;
      }
    top = Math.max(0.45, now, top - dt * 0.04);
    const level = now / top;
    ear.since += dt;
    // what was just as loud a moment ago is no news
    ear.fresh = level > 0.35 && level - before > 0.17 && ear.since > 0.13;
    before += (level - before) * Math.min(1, dt * 9);
    if (ear.fresh) {
      ear.since = 0;
      ear.count += 1;
    }
    ear.level = dt ? ear.level + (level - ear.level) * Math.min(1, dt * 24) : level;
    ear.slow = dt ? ear.slow + (level - ear.slow) * Math.min(1, dt * 2.4) : level;
  };
  return ear;
}

/** Finds the beat: a clock of its own that every new note pushes a little into place. */
function createConductor() {
  let pace = 1.85; // beats per second
  let owed = 0; // a correction is spread over some frames, so nobody twitches
  const c = {
    phase: 0.36, // how many beats there were; it runs backwards when the music does
    /** How deep they are in their knees, 1 on the beat; `later` = beats behind it. */
    dip(later = 0) {
      const f = c.phase - later - Math.floor(c.phase - later);
      return Math.max(Math.exp(-5 * f), smooth(0.78, 1, f));
    },
    /** A foot that comes down on every second beat (`which` = 0 or 1), 0 … 1. */
    tap(which) {
      const p = (c.phase + which) / 2;
      return bump((p - Math.floor(p) - 0.62) / 0.38);
    },
    /** From side to side, `beats` for the way there and back. */
    swing: (beats, later = 0) => Math.sin(((c.phase - later) / beats) * TAU),
  };
  c.step = (dt, m) => {
    c.phase += pace * m.speed * dt;
    if (m.note) {
      // a note falls on a beat or in the middle between two
      const off = c.phase * 2 - Math.round(c.phase * 2);
      owed += off * 0.17;
      pace = clamp(pace - off * 0.06 * Math.sign(m.speed || 1), 1.35, 2.3);
    }
    const paid = owed * Math.min(1, dt * 11);
    c.phase -= paid;
    owed -= paid;
  };
  return c;
}

/** Everything that is worked out anew in every frame. */
function relax(s) {
  s.hop = s.nod = s.tilt = s.headX = s.mouth = s.brow = s.shut = s.wink = 0;
  s.lift = s.bow = s.hold = s.don = s.flight = 0;
  s.wide = s.happy = false;
  s.hat = ON_HEAD;
}

/* ---- the big moment ---- */

/** When the hats go back to where they belong. */
const HOME = 3.6;
/** What everybody does when the song is solved, `T` seconds after they noticed: leap, wave, catch, bow. */
function celebrate(s, T) {
  s.hop += T < 0.8 ? bump((T - 0.2) / 0.58) * 19 : bump((T - 0.86) / 0.36) * 8;
  s.lift = smooth(0.14, 0.32, T) * (1 - smooth(1.5, 1.84, T));
  s.hold = smooth(1.5, 1.84, T) * (1 - smooth(HOME, HOME + 0.16, T));
  s.don = smooth(HOME, HOME + 0.3, T) * (1 - smooth(HOME + 0.42, HOME + 0.75, T));
  s.bow = smooth(2.05, 2.42, T) * (1 - smooth(3.05, 3.45, T));
  // deep in the knees before every jump and after it
  const knees = Math.max(bump(T / 0.22) * 1.2, bump((T - 0.76) / 0.16) * 0.9, bump((T - 1.2) / 0.2) * 0.6);
  s.bob = Math.max(s.bob * (1 - s.lift), knees) + s.bow * 0.3;
  // everybody looks after their hats and waves
  s.sway = mix(s.sway, Math.sin(T * 8.4) * 0.9, s.lift);
  s.nod -= 2 * s.lift;
  s.yaw = mix(s.yaw, 0, Math.max(s.lift, s.bow));
  s.pitch = mix(mix(s.pitch, -1, s.lift), 1.3, s.bow);
  s.mouth = Math.max(s.mouth, s.lift * 0.9) * (1 - s.bow);
  s.brow = Math.max(s.brow, s.lift * 2);
  s.happy = true;
  if (T < HOME) s.shut = (T > 0.24 && T < 0.8) || s.bow > 0.2 ? 1 : 0;
  s.wide = false;
  if (T >= 0.26 && T < 1.5) {
    s.hat = IN_THE_AIR;
    s.flight = (T - 0.26) / 1.24;
  } else if (T >= 1.5 && T < HOME + 0.42) s.hat = IN_HAND;
}

/* ---- everybody's own way ---- */

const HANDS = ["left", "right"];
const FRETS = [0.15, 0.8, 0.4, 1, 0.6];
/** How high a spoon is raised above every piece of the kit and where it hits it: the hand, and the spoon's angle. */
const KIT = {
  can: { up: [-32, -57, -0.9], down: [-30, -48, 0.5] },
  board: { up: [-27, -44, 1.9], down: [-22, -32, 2.2] },
  small: { up: [32, -55, 4.1], down: [29, -45, 2.64] },
  lid: { up: [16, -62, 5.5], down: [15, -56, 6.9] },
};
const RHYTHM = ["can", "small", "can", "lid", "can", "small", "board", "lid"];

/** @type {Record<string, () => (s: object, ear: object, b: object, t: number, dt: number) => void>} */
const OWN = {
  /** Cool: slow hips, half closed eyes, and a hand that lets go of the string exactly when it is to be heard. */
  cow() {
    const fret = spring(0.3);
    return (s, ear, b, t, dt) => {
      const { go, beat } = b;
      const amp = go * (0.45 + 0.7 * ear.slow);
      s.sway = beat.swing(4) * amp;
      s.bob = beat.dip() * 0.6 * amp;
      s.nod = beat.dip(0.12) * 3 * amp - 1;
      s.tilt = beat.swing(4, 0.4) * 0.15 * amp;
      s.stepL = beat.tap(0) * 3.4 * go;
      const { since } = ear;
      s.pluck = since < 0.05 ? 1 : 1 - smooth(0.05, 0.16, since);
      s.swing = bump((since - 0.08) / 0.4) * clamp(ear.level + 0.3, 0, 1) * go;
      s.hum =
        since < 0.42 && go > 0.3
          ? (Math.floor(t * 26) % 2 ? 1 : -1) * (since < 0.2 || Math.floor(t * 13) % 2 ? 1 : 0)
          : 0;
      s.fret = pull(fret, FRETS[ear.count % FRETS.length], dt, 160, 20);
      s.chew = Math.sin(t * 2.4) > 0.35 && s.sleep < 0.5 ? 1 : 0;
      s.stalk = Math.sin(t * 2.4 - 0.8) * 0.16;
    };
  },
  /** Bounces on the bale, taps with both feet, and strums as fast as there is something to strum. */
  pig() {
    const fret = spring(0.4);
    let stroke = 1.9;
    let bliss = 0;
    return (s, ear, b, t, dt) => {
      const { go, beat } = b;
      const amp = go * (0.4 + 0.6 * ear.slow);
      s.sway = beat.swing(2) * 0.85 * amp;
      s.bob = beat.dip() * 0.75 * amp;
      s.hop += bump(beat.phase - Math.floor(beat.phase)) * 3 * go * smooth(0.45, 0.95, ear.slow);
      s.nod = beat.dip(0.1) * 1.6 * amp;
      s.tilt = -beat.swing(2, 0.22) * 0.17 * amp;
      s.stepL = beat.tap(0) * 3.6 * go;
      s.stepR = beat.tap(1) * 3.6 * go;
      stroke += dt * b.speed * (5 + 17 * ear.level);
      s.strum = Math.sin(stroke) * (0.16 + 0.84 * ear.level) * go;
      s.swing = beat.swing(4, 0.3) * 0.5 * amp;
      s.hum = ear.level > 0.4 && go > 0.3 ? (Math.floor(t * 22) % 2 ? 1 : 0) : 0;
      s.fret = pull(fret, clamp((ear.best - 3) / 2, 0, 1) * 0.7 + (ear.count % 3) * 0.14, dt, 220, 24);
      bliss = clamp(bliss + dt * (ear.slow > 0.74 ? 1.6 : -1.2), 0, 1);
      if (bliss > 0.5) {
        s.shut = 1;
        s.happy = true;
      }
      s.mouth = smooth(0.7, 1, ear.level) * 0.8 * go;
    };
  },
  /** Every note is a matter of life and death. */
  donkey() {
    const arm = spring();
    const lids = spring();
    return (s, ear, b, t, dt) => {
      const { go, beat } = b;
      const voice = smooth(0.24, 0.92, ear.level) * go;
      const amp = go * (0.4 + 0.6 * ear.slow);
      s.sway = beat.swing(4, 0.9) * 0.95 * amp;
      s.bob = beat.dip(0.04) * 0.45 * amp;
      s.mouth = clamp(voice + (voice > 0.6 ? Math.sin(t * 34) * 0.07 : 0), 0, 1);
      s.nod = beat.dip(0.16) * 1.6 * amp - voice * 3;
      s.tilt = beat.swing(4, 1.3) * 0.11 * amp - voice * 0.07;
      s.reach = clamp(
        pull(arm, go * (0.12 + 0.5 * ear.slow + 0.45 * voice + 0.16 * beat.swing(4)), dt, 70, 11),
        0,
        1.1,
      );
      // he sings into the microphone, or to where his hand points
      s.yaw = mix(s.yaw, mix(-0.8, 0.7, smooth(0.3, 0.9, s.reach)), go);
      s.pitch = mix(s.pitch, -voice, go);
      s.brow = voice * 2.6;
      s.mic = beat.swing(4, 0.7) * 0.5 * amp;
      s.stepR = beat.tap(1) * 2.6 * go;
      const lost = pull(lids, ear.slow > 0.62 && voice > 0.35 ? 1.1 : 0, dt, 60, 14);
      if (go > 0.3) s.shut = Math.max(s.shut, clamp(lost, 0, 1));
    };
  },
  /** Two spoons, one foot, and a head that stands still in the air while the rest of her dances. */
  hen() {
    const lid = spring();
    const hands = { left: { x: -31, y: -52, a: -0.4 }, right: { x: 31, y: -50, a: 4 } };
    const next = { left: "can", right: "small" };
    const since = { left: 9, right: 9 };
    const board = { stroke: 0, on: 0 };
    let kick = 9;
    return (s, ear, b, t, dt) => {
      const { go, beat, m } = b;
      const amp = go * (0.45 + 0.55 * ear.slow);
      s.sway = beat.swing(2, 0.5) * 0.8 * amp;
      s.bob = (beat.dip() + beat.dip(0.5)) * 0.42 * amp;
      // hens keep their eyes where they are and let the body go on
      s.headX = -s.sway * 3 + (Math.floor(beat.phase * 2) % 2 ? 1.5 : -1.5) * amp;
      s.nod = -s.bob * 3 + beat.dip(0.5) * 1.5 * amp;
      kick += dt;
      if (b.kick) kick = 0;
      s.kick = kick < 0.16 ? 1 : 0;
      since.left += dt;
      since.right += dt;
      if (m.note) {
        const piece = RHYTHM[m.count % RHYTHM.length];
        const hand = piece === "can" || piece === "board" ? "left" : "right";
        next[hand] = piece;
        since[hand] = 0;
        if (piece === "lid") lid.v += 26;
      }
      s.can = next.left === "can" && since.left < 0.12 ? 1 : 0;
      s.small = next.right === "small" && since.right < 0.12 ? 1 : 0;
      s.lid = pull(lid, 0, dt, 170, 2.6);
      // nothing but a hiss up there: that is for the washboard
      board.on = clamp(board.on + dt * (since.left > 0.45 && m.levels[10] > 0.3 ? 5 : -7), 0, 1);
      board.stroke += dt * b.speed * 22;
      // when it is quiet she counts them in: one, two, three, four
      const count = go * smooth(0.25, 0.6, b.hush);
      for (const hand of HANDS) {
        const side = hand === "left" ? -1 : 1;
        const { up, down } = KIT[next[hand]];
        // down in no time, bounce back, get ready for the next one, and sink when it doesn't come
        const ago = since[hand];
        const ready = 0.3 + (0.7 * smooth(0.14, 0.4, ago) * (1 - smooth(0.7, 1.4, ago)) + 0.14 * beat.dip(0.5)) * go;
        const high = ago < 0.045 ? ready * (1 - ago / 0.045) : ready * smooth(0.05, 0.15, ago);
        let x = mix(down[0], up[0], high);
        let y = mix(down[1], up[1], high);
        let a = mix(down[2], up[2], high);
        if (hand === "left" && board.on) {
          x = mix(x, -21, board.on);
          y = mix(y, -35 + Math.sin(board.stroke) * 7 * (0.4 + 0.6 * m.levels[10]), board.on);
          a = mix(a, 2.4, board.on);
        }
        if (count > 0) {
          const click = beat.dip();
          x = mix(x, side * (13 - click * 4.5), count);
          y = mix(y, -59 + click * 2, count);
          a = mix(a, side < 0 ? -0.9 : 4.04, count);
        }
        const h = hands[hand];
        const quick = since[hand] < 0.05 || !dt ? 1 : Math.min(1, dt * 26);
        h.x += (x - h.x) * quick;
        h.y += (y - h.y) * quick;
        h.a += (a - h.a) * quick;
        Object.assign(s[hand], h);
      }
      s.mouth = Math.max(kick < 0.14 ? 0.7 : 0, m.beat > 0.75 ? 0.5 : 0) * go;
    };
  },
  /** Has two notes in the whole song and doesn't want to miss them. */
  mouse() {
    const swing = spring();
    let ready = 0;
    return (s, ear, b, t, dt) => {
      const { go, beat } = b;
      s.sway = beat.swing(2, 0.25) * 0.5 * go;
      s.bob = beat.dip() * 0.35 * go;
      s.stepR = beat.tap(0) * 1.6 * go;
      ready = clamp(ready + dt * (ear.level > 0.45 ? 5 : -2), 0, 1);
      if (ear.fresh && go > 0.3) swing.v += 9;
      const { since } = ear;
      s.strike = since < 0.09 ? 1 : 0.35 * ready * (1 - bump((since - 0.09) / 0.25));
      s.swing = pull(swing, 0, dt, 90, 3) * 0.5;
      s.mouth = since < 0.3 && go > 0.3 ? 0.5 : 0;
      if (since < 0.3 && go > 0.3) {
        s.yaw = -0.5;
        s.pitch = 0.6;
      }
    };
  },
};

/**
 * The bands everybody listens to, after how many quiet seconds they nod off, how quickly they are awake again, how
 * late they are when everybody jumps, what their ears weigh, how fast they turn their heads, and where they like to
 * look (to the side, down; −1 … 1).
 */
const PARTS = {
  cow: { from: 0, to: 2, tired: 4.6, wakes: 0.16, late: 0.1, ears: 0.8, turns: 40, looks: [[0.15, 0.1], [0.9, 0.5], [-0.8, 0], [0.7, -0.4]] }, // prettier-ignore
  pig: { from: 3, to: 5, tired: 2.4, wakes: 0.02, late: 0.02, ears: 1, turns: 80, looks: [[0, 0], [-0.4, 0.9], [0.9, 0.3], [-0.9, -0.2]] }, // prettier-ignore
  donkey: { from: 5, to: 8, tired: 6, wakes: 0.24, late: 0.06, ears: 1.3, turns: 70, looks: [[0.1, 0], [-0.9, 0.1], [0.9, -0.2]] }, // prettier-ignore
  hen: { from: 0, to: 11, tired: 3.4, wakes: 0.07, late: 0, ears: 1, turns: 700, looks: [[0, 0], [-1, 0.5], [1, 0.4], [-0.9, -0.3], [0.5, -0.4]] }, // prettier-ignore
  mouse: { from: 9, to: 11, tired: 7, wakes: 0.3, late: 0.14, ears: 0.4, turns: 160, looks: [[-0.9, 0.3], [0.9, 0.7], [0, 0], [-0.4, -0.6]] }, // prettier-ignore
};

/** One of them: `s` is the pose, `step` brings it up to date. */
function createPlayer(who, number) {
  const part = PARTS[who];
  const own = OWN[who]();
  const ear = createEar(part.from, part.to);
  const s = Object.assign(atEase(), { flight: 0 });
  const heavy = spring(); // follows the head: what hangs on it is late
  const heavier = spring();
  const aside = spring();
  const tail = spring();
  const bell = spring();
  const pop = spring();
  const hatLean = spring();
  const turnX = spring();
  const turnY = spring();
  let sleep = 0;
  let jolt = 9; // seconds since something frightened them
  let blink = between(0.5, 4);
  let look = part.looks[0];
  let bored = between(0.8, 2.6); // until they look somewhere else

  const step = (t, dt, b) => {
    const { m, still, odd, go } = b;
    ear.hear(dt, m);
    relax(s);
    bored -= dt;
    if (bored < 0) {
      look = oneOf(part.looks);
      bored = who === "hen" ? between(0.25, 1.1) : between(0.8, 2.8);
      if (Math.random() < 0.5) blink = 0.13;
    }
    [s.yaw, s.pitch] = look;

    // one after the other they nod off; the donkey fights it, and loses
    const tired = b.quiet - part.tired;
    if (still) sleep = b.asleep ? 1 : 0;
    else if (b.asleep && tired > 0) {
      const fight = who === "donkey" && tired > 1.5 && tired < 2.3;
      if (fight) sleep = Math.max(0, sleep - dt * 6);
      else sleep = Math.min(who === "donkey" && tired < 1.5 ? 0.6 : 1, sleep + dt * 0.8);
    } else if (sleep > 0 && b.awake > part.wakes) {
      if (sleep > 0.5) jolt = 0;
      sleep = Math.max(0, sleep - dt * 8);
    }
    if (b.turned) jolt = -part.wakes * 0.3;
    s.sleep = sleep * sleep * (3 - 2 * sleep);

    own(s, ear, b, t, dt);

    // while nothing is to be heard: breathe, blink, yawn
    const breath = Math.sin(t * (sleep > 0.5 ? 1.5 : 2.1) + number * 1.7);
    s.bob += (1 - go) * (0.14 + 0.14 * breath) + s.sleep * (0.3 + 0.12 * breath);
    blink -= dt;
    if (blink < 0) blink = between(1.6, 5);
    if (blink < 0.13 && !still) s.shut = 1;
    const yawn = b.asleep && !sleep ? bump((tired + 1.3) / 1.3) : 0;
    if (yawn > 0) {
      s.mouth = Math.max(s.mouth, yawn);
      s.shut = Math.max(s.shut, smooth(0.3, 0.7, yawn));
      s.pitch = mix(s.pitch, -1, yawn);
      s.nod -= yawn * 2;
      s.brow = yawn * 2;
    }
    if (sleep > 0.05) {
      const side = number % 2 ? 1 : -1;
      s.shut = Math.max(s.shut, smooth(0.05, 0.4, sleep));
      s.tilt += s.sleep * side * 0.14;
      s.yaw = mix(s.yaw, side * 0.4, s.sleep);
      s.pitch = mix(s.pitch, 1, s.sleep);
      s.happy = false;
    }

    if (b.cheer >= 0) celebrate(s, b.cheer - part.late);

    // what a fright looks like
    jolt += dt;
    if (jolt >= 0 && jolt < 0.55 && b.cheer < 0) {
      s.hop += bump(jolt / 0.34) * 9;
      s.nod -= bump(jolt / 0.4) * 4;
      s.wide = !odd;
      s.shut = 0;
      s.mouth = Math.max(s.mouth, 0.4);
      s.brow = 2;
      s.pitch = -0.4;
      if (jolt <= dt) pop.v += 60;
    }

    // the eyes are where they want to look at once, the head follows
    s.look = clamp(s.yaw * 1.3, -1, 1);
    s.up = clamp(s.pitch * 1.2, -1, 1);
    s.flip = odd;
    const dizzy = odd && go > 0.2;
    if (dizzy) {
      // backwards nobody knows where that is
      s.look = Math.sin(t * 6 + number);
      s.up = Math.cos(t * 6 + number);
      s.yaw = Math.sin(t * 2.3 + number * 2) * 0.9;
      s.pitch = Math.cos(t * 1.9 + number) * 0.6;
      const n = Math.floor(t * 3.1 + number * 1.4) % 5;
      s.shut = 0;
      s.wink = n === 0 ? -1 : n === 2 ? 1 : 0;
      s.wide = false;
    }
    const damp = Math.sqrt(part.turns) * 1.6;
    s.yaw = clamp(pull(turnX, s.yaw * 0.9, dt, part.turns, damp), -1.1, 1.1);
    s.pitch = clamp(pull(turnY, s.pitch * 0.9, dt, part.turns, damp) + s.nod * 0.1, -1.1, 1.3);

    // ears, tail, bell and hat learn of it a little later
    const y = s.bob * 6 + s.nod - s.hop + s.sleep * 8 + s.bow * 22;
    const x = s.sway * 7;
    const up = y - pull(heavy, y, dt, 190, 15);
    const later = heavy.x - pull(heavier, heavy.x, dt, 150, 13);
    const over = x - pull(aside, x, dt, 120, 9);
    const droop = s.sleep * 1.9 + s.bow * 1.1 - (jolt >= 0 && jolt < 0.4 ? 0.5 : 0);
    const k = 0.085 * part.ears;
    s.ears[0] = clamp(droop - up * k + over * k * 0.8, -0.7, 2.5);
    s.ears[2] = clamp(droop - up * k - over * k * 0.8, -0.7, 2.5);
    s.ears[1] = clamp(droop * 0.2 - later * k * 1.5 + over * k * 0.5, -1.1, 1.1);
    s.ears[3] = clamp(droop * 0.2 - later * k * 1.5 - over * k * 0.5, -1.1, 1.1);
    s.tail = pull(tail, -s.sway * 3.4 + Math.sin(t * 2.2 + number) * 1.2 * (1 - s.sleep), dt, 60, 5);
    s.bell = clamp(pull(bell, -s.sway * 2.6, dt, 85, 3.2), -5, 5);
    if (b.kick && who !== "hen" && go > 0.4) pop.v += 16;
    s.pop = pull(pop, dizzy ? 9 + Math.sin(t * 3 + number) * 1.6 : s.sleep * -3, dt, 260, 13);
    if (s.pop < 0 && sleep < 0.1) {
      pop.x = s.pop = 0;
      pop.v *= -0.3;
    }
    s.hatTilt = pull(hatLean, (odd ? Math.PI : 0) + s.sway * -0.07 + s.sleep * (number % 2 ? 0.2 : -0.2), dt, 90, 9);
  };
  return { who, s, ear, step };
}

/* ---- all of them ---- */

/**
 * @param {string[]} cast Who plays.
 * @returns {{players: object[], beat: object, step: (t: number, dt: number, m: object) => object}} `step` is called once
 *   per frame and returns how the band is doing: `go` (0 = still … 1 = playing), `odd` (backwards), `asleep`, `kick`
 *   (somebody hits the big drum in this frame), `turned` (the direction has just changed), `still` (a single picture).
 */
export function createBand(cast) {
  const beat = createConductor();
  const drum = createEar(0, 1);
  const players = cast.map(createPlayer);
  const b = { beat, m: null, cheer: -1, go: 0, speed: 0, quiet: 0, awake: 0, hush: 0, odd: false, asleep: false, kick: false, turned: false, still: false }; // prettier-ignore
  return {
    players,
    beat,
    step(t, dt, m) {
      let loud = 0;
      for (const level of m.levels) loud = Math.max(loud, level);
      b.m = m;
      b.still = !dt && t > 0;
      // a still picture shows the middle of the party
      b.cheer = b.still && m.cheer >= 0 ? 0.9 : m.cheer;
      b.speed = b.still && loud > 0.02 ? 1 : m.speed;
      b.go = clamp(Math.abs(b.speed) * 1.25 - 0.08, 0, 1);
      const back = b.speed < -0.06 ? true : b.speed > 0.06 ? false : b.odd;
      b.turned = back !== b.odd;
      b.odd = back;
      // the song is paused, or only quiet for a moment (`hush`)
      b.asleep = Math.abs(b.speed) < 0.12 && b.cheer < 0;
      b.quiet = b.asleep ? b.quiet + dt : 0;
      b.awake = b.asleep ? 0 : b.awake + dt;
      b.hush = loud > 0.12 || b.still ? 0 : b.hush + dt;
      drum.hear(dt, m);
      b.kick = drum.fresh && b.go > 0.3;
      beat.step(dt, m);
      for (const p of players) p.step(t, dt, b);
      return b;
    },
  };
}
