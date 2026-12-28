/* ====================================================================
   BAND PLAYERS — the five musicians of the barn band
   --------------------------------------------------------------------
   Framework-free. Everybody is a puppet (bandPuppet.js) with a pose: a
   handful of numbers that say how they are standing, what their hands are
   doing and how they feel. bandMoves.js works those numbers out of the
   music; here they become animals.

   The cow with a wreath of daisies plucks the double bass, the pig sits on
   a bale of hay with a banjo, the donkey sings, the hen drums on whatever
   the kitchen had to offer, and the mouse waits for the highest notes.
   ==================================================================== */

import { clamp, smooth } from "../scene/pixelTools.js";
import { FLAT, LINE, material } from "./bandPuppet.js";
import { EBONY, PALE, PLANK, RED, TINWARE, bandThings, chewDaisy } from "./bandThings.js";

const COW = material(["#fffdf5", "#f3e7d3", "#d5c0a4", "#a78c70", "#86694f"], "#5c4030");
const PATCH = material(["#dd9a58", "#c98348", "#a05e2e", "#74401f", "#5a3019"], "#43230f");
const SKIN = material(["#ffd9cc", "#ffc9b8", "#f0a394", "#cf7a70", "#ad5c57"], "#8c463f");
const HORN = material(["#fff0c9", "#f3dba9", "#d9b87f", "#b08a55", "#8d6a3f"], "#7d5c34");
const HOOF = material(["#8a6450", "#6b4a36", "#47301f", "#38251a", "#301f15"], "#2b180e");
const BELL = material(["#fff2ae", "#ffd65c", "#d99327", "#9a5f1a", "#7c4914"], "#6f4312");
const PIG = material(["#ffd3c6", "#f9afa2", "#e08883", "#b96467", "#97505a"], "#7e3b42");
const SNOUT = material(["#ffb8ae", "#ff9f97", "#e87c7b", "#c65d63", "#a14850"], "#7e3b42");
const DENIM = material(["#9cc0e2", "#6a94c6", "#476ea1", "#33507c", "#263c60"], "#1c2d49");
const DONKEY = material(["#c4bab0", "#9d928a", "#766c67", "#574e4b", "#463d3b"], "#3a3231");
const MANE = material(["#6b5f5a", "#4c4240", "#372f2e", "#2f2726", "#292120"], "#241c1b");
const EAR = material(["#ffcabb", "#f3b6a6", "#cf8a7d", "#a5665d", "#85504a"], "#5c3a36");
const WAISTCOAT = material(["#a9d957", "#6fb544", "#478d3a", "#31692f", "#234e28"], "#17361c");
const HEN = material(["#ffffff", "#f6eee0", "#dacbb3", "#ab9a80", "#8a7760"], "#6e5a48");
const COMB = material(["#ff7a60", "#ee4a3a", "#b72a26", "#8f211f", "#7a1b1b"], "#6e1a18");
const BEAK = material(["#ffd778", "#ffc04a", "#e08a22", "#b8701c", "#9a5a16"], "#8a4d12");
const MOUSE = material(["#d8c3b1", "#b09784", "#85705f", "#665447", "#54453a"], "#45372f");

/** Eyes and mouths: white, pupil, throat, tongue, teeth. */
const FACE = material(["#ffffff", "#2b180e", "#7e2320", "#f08a7c", "#fff6e2"], "#4a2018");
const PUPIL = FACE + 1;
const THROAT = FACE + 2;
const TONGUE = FACE + 3;
const TEETH = FACE + 4;

const mix = (a, b, f) => a + (b - a) * f;
const SIDES = [-1, 1];

/** Where a hat is. (The hen has none, she throws a spoon.) */
export const ON_HEAD = 0;
export const IN_HAND = 1;
export const IN_THE_AIR = 2;

/* ---- what they have in common ---- */

const bend = { x: 0, y: 0 };
/** Where the elbow is when an arm of that length reaches from a to b; `side` says which way it sticks out. */
function elbow(ax, ay, bx, by, long, side) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 0.01;
  const out = (Math.sqrt(Math.max(0, long * long - d * d)) / 2) * side;
  bend.x = (ax + bx) / 2 - (dy / d) * out;
  bend.y = (ay + by) / 2 + (dx / d) * out;
  return bend;
}

/** An arm or a leg, from thick to thin. */
function reach(p, m, ax, ay, r1, bx, by, r2, long, side, more = 0) {
  const e = elbow(ax, ay, bx, by, long, side);
  const r = (r1 + r2) / 2;
  p.limb(m, ax, ay, r1, e.x, e.y, r, more);
  p.limb(m, e.x, e.y, r, bx, by, r2, more);
}

/** An ear in two pieces: `a` is how far it is turned from pointing up, `later` how far its tip is behind. */
function ear(p, coat, inner, u, v, a, later, long, r1, r2, r3) {
  const mu = u + Math.sin(a) * long;
  const mv = v - Math.cos(a) * long;
  const tu = mu + Math.sin(a + later) * long;
  const tv = mv - Math.cos(a + later) * long;
  p.limb(coat, u, v, r1, mu, mv, r2);
  p.limb(coat, mu, mv, r2, tu, tv, r3);
  p.line();
  p.limb(inner, mix(u, mu, 0.4), mix(v, mv, 0.4), r2 * 0.36, mu, mv, r2 * 0.5);
  p.limb(inner, mu, mv, r2 * 0.5, mix(mu, tu, 0.6), mix(mv, tv, 0.6), r3 * 0.4);
  p.next();
}

const head = { x: 0, y: 0, a: 0 };
/** What follows belongs to the head. */
function turnTo(p, x, y, a) {
  head.x = x;
  head.y = y;
  head.a = a;
  p.frame(x, y, a);
}
/** Small things in a face are painted straight, or they would fall apart when the head turns. */
const level = (p, u, v) => p.frame(p.x(u, v), p.y(u, v));
const again = (p) => p.frame(head.x, head.y, head.a);

/**
 * The left (`side` −1) or right eye, `w` × `h`, with its upper left corner here. Closed ones are a curve: down when
 * somebody is asleep, up when they are happy. The head looks round (`yaw`): on the far side of the nose less is to
 * be seen of an eye.
 */
function eye(p, side, u, v, w, h, s, lid, shut) {
  const line = lid + LINE;
  const closed = s.wink === side ? 1 : shut;
  const wide = s.yaw * side > 0.6 ? w - 1 : w;
  level(p, u + s.yaw * 1.8 + (side < 0 && wide < w ? 1 : 0), v + s.pitch * 1.7);
  if (closed > 0.9) {
    const y = h - 3;
    p.dot(line, 0, y);
    p.dot(line, 1, y + (s.happy ? -1 : 1), wide - 2, 1);
    p.dot(line, wide - 1, y);
  } else {
    const more = s.wide ? 1 : 0;
    p.dot(line, 1, -1 - more, wide - 2, 1);
    p.dot(FACE, 1, -more, wide - 2, h + more);
    p.dot(FACE, 0, 1 - more, wide, h - 2 + more);
    if (more) p.dot(PUPIL, Math.floor(wide / 2) - 1, Math.floor(h / 2) - 1, 2, 2);
    else {
      const x = Math.round((wide - 3) / 2 + s.look * 1.4);
      const y = Math.round((h - 4) / 2 + s.up * 1.4);
      p.dot(PUPIL, x, y, 3, 4);
      p.dot(FACE, x, y, 1, 2);
    }
    const down = Math.round(closed * (h - 1));
    if (down > 0) {
      p.dot(lid + 1, 0, 0, wide, down);
      p.dot(line, 0, down, wide, 1);
    }
  }
  again(p);
}

/** A hat sits on the head, or it is somewhere else; whoever puts it on again wants to know where that was. */
function hatOnHead(p, s, hat, u, v, a) {
  s.at.hatX = p.x(u, v);
  s.at.hatY = p.y(u, v);
  s.at.hatA = a + s.tilt;
  if (s.hat !== ON_HEAD) return;
  p.place(hat, u, v - s.pop, a + s.hatTilt);
  p.line();
}
/** The hand that catches it, holds it out for the bow and puts it back. */
function hatInHand(p, s, hat, u, v, a) {
  s.at.handX = u;
  s.at.handY = v;
  s.at.handA = a;
  if (s.hat !== IN_HAND) return;
  p.place(hat, mix(u, s.at.hatX, s.don), mix(v, s.at.hatY, s.don), mix(a, s.at.hatA, s.don));
  p.line();
}
/** Where songs and bubbles come from. */
function mouthAt(p, s, u, v) {
  s.at.mouthX = p.x(u, v);
  s.at.mouthY = p.y(u, v);
}

/* ---- the donkey who sings ---- */

function donkey(p, s) {
  const { microphone, microphoneFlipped, topHat } = bandThings();
  const { yaw, pitch } = s;
  p.jump(s.hop);
  const hip = s.sway * 1.8;
  const hipY = -20 + s.bob * 3;
  const chest = s.sway * 4;
  const chestY = -39 + s.bob * 4.5 + s.bow * 8;

  // the tail comes last in everything
  p.limb(DONKEY, hip + 8, hipY - 3, 1.5, hip + 15 + s.tail, hipY + 3, 1.2, 1);
  p.limb(MANE, hip + 15 + s.tail, hipY + 3, 1.7, hip + 17 + s.tail * 1.7, hipY + 10, 1.1);
  p.line();
  for (const side of SIDES) {
    const foot = side * 7;
    const up = side < 0 ? s.stepL : s.stepR;
    reach(p, DONKEY, hip + side * 4.8, hipY, 4.6, foot, -5 - up, 3.2, 15, side, 1);
    p.limb(HOOF, foot - 0.8, -2.6 - up, 3.3, foot + side + 0.6, -2.4 - up, 3.3);
    p.line();
  }
  // a pear in a green waistcoat
  p.limb(DONKEY, hip, hipY - 5, 10.4, chest, chestY, 8);
  p.spot(PALE, mix(hip, chest, 0.8), chestY - 1, 4.2, 14);
  p.stripe(WAISTCOAT, hip - 8, hipY - 5, 6.4, chest - 7.5, chestY + 3, 4.6);
  p.stripe(WAISTCOAT, hip + 8, hipY - 5, 6.4, chest + 7.5, chestY + 3, 4.6);
  p.spot(WAISTCOAT, hip, hipY - 6, 10, 4);
  p.dim(1, chest, chestY - 6, 8, 5);
  p.dot(BELL + 1, hip, hipY - 9, 2, 2);
  p.dot(BELL + 1, hip, hipY - 6, 2, 2);
  p.line();

  // one arm tells the story
  let armX = chest + mix(mix(13, 25, s.reach), 19, s.lift) - s.sleep;
  let armY = mix(mix(-22, -52, s.reach), -74, s.lift) + s.bob * 2 + s.sleep * 2;
  armX = mix(mix(armX, chest + 21, s.hold), s.at.hatX + 11, s.don);
  armY = mix(mix(armY, -30 + s.bow * 4, s.hold), s.at.hatY + 1, s.don);
  reach(p, DONKEY, chest + 7, chestY - 2, 3.8, armX, armY, 2.6, 24, -1);
  p.limb(HOOF, armX, armY, 2.9, armX + 0.6, armY - 1.6, 2.9);
  p.line();

  const x = chest + s.sway * 2.6 + s.sleep * -2 + s.headX;
  const y = -63 + s.bob * 5.5 + s.nod + s.sleep * 12 + s.bow * 24;
  p.limb(DONKEY, chest, chestY - 5, 5.6, x, y + 4, 5.4, 1);
  p.line();
  // his red bow tie
  p.limb(RED, chest - 4.5, chestY - 5.4, 2.7, chest, chestY - 4.6, 1.1);
  p.limb(RED, chest + 4.5, chestY - 5.4, 2.7, chest, chestY - 4.6, 1.1);
  p.line();
  p.dot(RED + 3, chest - 1, chestY - 6, 2, 3);
  p.next();

  turnTo(p, x, y, s.tilt);
  // what is closer to us moves farther when a head turns, and what lies behind goes the other way
  ear(p, DONKEY, EAR, -6 - yaw, -9 - pitch * 1.4, -0.5 - s.ears[0], -s.ears[1], 11.5, 2.8, 3.8, 1.2);
  ear(p, DONKEY, EAR, 6 - yaw, -9 - pitch * 1.4, 0.5 + s.ears[2], s.ears[3], 11.5, 2.8, 3.8, 1.2);
  const mu = yaw * 3.2;
  const mv = pitch * 2.4;
  const open = s.mouth;
  p.oval(PALE, mu, 11 + mv + open * 6, 6.6, 4.6);
  p.line();
  if (open > 0.08) {
    p.limb(THROAT, mu, 11 + mv, 4.6, mu, 11 + mv + open * 5, 4.2, FLAT);
    p.next();
  }
  p.oval(DONKEY, 0, -4, 9.4, 8.8);
  p.limb(DONKEY, yaw * 0.5, -2, 8.4, mu * 0.8, 6 + mv, 6.8);
  p.oval(PALE, mu, 8 + mv, 8.8, 5.8);
  p.line();
  if (open > 0.08) {
    // two big teeth, and a tongue when it gets loud
    if (open > 0.45) p.dot(TONGUE, mu - 2, 12 + mv + open * 5, 5, 2);
    p.dot(TEETH, mu - 3, 12 + mv, 3, open > 0.5 ? 3 : 2);
    p.dot(TEETH, mu + 1, 12 + mv, 2, open > 0.5 ? 3 : 2);
  } else {
    const corner = s.sleep > 0.5 ? 12 : 10;
    p.dot(PALE + 4, mu - 3, 11 + mv, 6, 1);
    p.dot(PALE + 4, mu - 4, corner + mv);
    p.dot(PALE + 4, mu + 3, corner + mv);
  }
  p.dot(PALE + 4, mu * 1.2 - 5, 5 + mv, 2, 2);
  p.dot(PALE + 4, mu * 1.2 + 3, 5 + mv, 2, 2);
  eye(p, -1, -7, -6, 5, 6, s, DONKEY, s.shut);
  eye(p, 1, 2, -6, 5, 6, s, DONKEY, s.shut);
  // brows are half of the song
  const brow = -9 + pitch * 1.7 - s.brow;
  for (const side of SIDES) {
    const from = yaw * 1.8 + (side < 0 ? -7 : 3);
    p.dot(MANE + 1, from + (side < 0 ? 2 : 0), brow, 2, 1);
    p.dot(MANE + 1, from + (side < 0 ? 0 : 2), brow + (s.brow > 0.5 ? 1 : 0), 2, 1);
  }
  p.next();
  // a tuft of mane under the hat, and more of it when he bows
  p.limb(MANE, -1, -12, 2.4, -2 + s.ears[1] * 2, -9.4 + s.bow * 3, 1.1);
  p.limb(MANE, 1, -12, 2.2, 1.4 + s.ears[1] * 2, -8.6 + s.bow * 4, 0.9);
  p.line();
  hatOnHead(p, s, topHat, 1 - yaw * 0.8, -12 + pitch * 0.5, 0.1);
  mouthAt(p, s, mu, 12 + mv);
  p.frame();
  hatInHand(p, s, topHat, armX + 1, armY - 3, 0.3);

  // the other hand keeps hold of the microphone, which stays on the floor when he jumps
  const lean = mix(s.sway * 5 + s.mic * 3, 0, s.lift);
  p.jump(0);
  p.paste(s.flip ? microphoneFlipped : microphone, -19, 2, lean);
  p.next();
  p.jump(s.hop);
  const holdX = mix(-18 + lean * 0.7, chest - 19, s.lift);
  const holdY = mix(-36 + s.sleep * 7 + s.bow * 7, -74, s.lift);
  reach(p, DONKEY, chest - 7, chestY - 2, 3.8, holdX, holdY, 2.6, 21, -1);
  p.limb(HOOF, holdX, holdY, 2.9, holdX + 0.4, holdY - 1.6, 2.9);
  p.line();
}

/* ---- the cow with the double bass ---- */

function cow(p, s) {
  const { bass, bassFlipped, wreath } = bandThings();
  const { yaw, pitch } = s;
  p.jump(s.hop);
  const hip = s.sway * 1.5;
  const hipY = -23 + s.bob * 2.4;
  const chest = s.sway * 3.6;
  const chestY = -39 + s.bob * 3.4 + s.bow * 7;

  p.limb(COW, hip - 10, hipY - 4, 1.4, hip - 17 - s.tail, hipY + 4, 1.2, 1);
  p.limb(PATCH, hip - 17 - s.tail, hipY + 4, 1.9, hip - 18 - s.tail * 1.7, hipY + 11, 1.2);
  p.line();
  for (const side of SIDES) {
    const foot = side * 8;
    const up = side < 0 ? s.stepL : s.stepR;
    reach(p, COW, hip + side * 6, hipY + 5, 5, foot, -5 - up, 3.8, 14, side, 1);
    p.limb(HOOF, foot - 1.2, -2.8 - up, 3.6, foot + side * 0.8 + 0.8, -2.6 - up, 3.6);
    p.line();
  }
  p.limb(COW, hip, hipY - 1, 13, chest, chestY, 9.6);
  p.spot(PATCH, hip - 11, hipY - 8, 7, 8, 0.4);
  p.spot(PATCH, hip + 9, hipY + 4, 6, 7);
  p.spot(SKIN, hip + 1, hipY + 10, 5, 4);
  p.dim(1, chest, chestY - 7, 10, 5);
  p.line();

  const x = chest * 1.3 - 5 + s.sleep * 7 + s.headX;
  const y = -60 + s.bob * 4.6 + s.nod + s.sleep * 6 + s.bow * 22;
  p.limb(COW, chest - 1, chestY - 5, 6.4, x, y + 5, 6, 1);
  p.line();
  // a red collar with a bell that swings behind the beat
  p.limb(RED, chest - 6.5, chestY - 7, 1.7, chest + 4.5, chestY - 6, 1.7);
  p.line();
  p.limb(BELL, chest - 1 + s.bell, chestY - 3, 1.8, chest - 1 + s.bell * 1.6, chestY + 0.5, 3);
  p.line();
  p.dot(BELL + 4, chest - 1.5 + s.bell * 2, chestY + 3, 2, 1);
  p.next();

  turnTo(p, x, y, s.tilt);
  const back = -yaw * 0.9;
  const low = -pitch * 1.4;
  for (const side of SIDES) {
    p.limb(HORN, side * 7 + back, -10 + low, 2.6, side * 12 + back, -16.5 + low, 2);
    p.limb(HORN, side * 12 + back, -16.5 + low, 2, side * 10.6 + back, -22 + low, 0.9);
    p.line();
  }
  ear(p, COW, SKIN, -8.5 + back, -5.5 + low, -1.75 - s.ears[0], -s.ears[1], 5.4, 2.6, 3.6, 1.5);
  ear(p, PATCH, SKIN, 8.5 + back, -5.5 + low, 1.75 + s.ears[2], s.ears[3], 5.4, 2.6, 3.6, 1.5);
  const { chew } = s;
  const mu = yaw * 3.2;
  const mv = pitch * 2.2;
  p.oval(SKIN, mu + chew * 0.8, 9.5 + mv + s.mouth * 3, 7.4, 4.6);
  p.line();
  p.oval(COW, 0, -4, 10, 9);
  p.limb(COW, yaw * 0.5, -2, 9.4, mu * 0.6, 4 + mv * 0.6, 8.4);
  p.spot(PATCH, 6.5 + yaw * 1.8, -5 + pitch, 6, 7.6);
  p.oval(SKIN, mu, 6.6 + mv, 11, 6.2);
  p.line();
  p.dot(SKIN + 4, mu * 1.15 - 6, 4 + mv, 2, 2);
  p.dot(SKIN + 4, mu * 1.15 + 4, 4 + mv, 2, 2);
  if (s.mouth > 0.1) {
    p.oval(THROAT, mu, 11 + mv, 4.4, 1.4 + s.mouth * 2.4, 0, FLAT);
    p.dot(TONGUE, mu - 2, 11 + mv + s.mouth * 2, 4, 1);
  } else {
    p.dot(SKIN + 4, mu - 4 + chew, 10 + mv, 8, 1);
    p.dot(SKIN + 4, mu - 5 + chew, 9 + mv);
  }
  // half closed is as far as they ever open, unless something bangs
  const calm = s.wide || s.flip || s.lift > 0.5 ? s.shut : clamp(0.42 + s.shut * 0.6, 0, 1);
  eye(p, -1, -7, -6, 5, 6, s, COW, calm);
  eye(p, 1, 2, -6, 5, 6, s, PATCH, calm);
  p.dot(COW + LINE, yaw * 1.8 - 9, -4 + pitch * 1.7 + calm * 3, 2, 1);
  p.dot(PATCH + LINE, yaw * 1.8 + 7, -4 + pitch * 1.7 + calm * 3, 2, 1);
  p.next();
  // the straw every musician needs, with a flower at its end
  if (s.mouth < 0.1) chewDaisy(p, mu + 5 + chew, 9.6 + mv, 0.25 + s.stalk);
  p.limb(PATCH, -1, -12, 2.6, -4 - s.ears[1] * 2, -8 + s.bow * 2, 1.2);
  p.limb(PATCH, 1, -12, 2.4, 1 - s.ears[1] * 2, -8 + s.bow * 3, 1);
  p.line();
  hatOnHead(p, s, wreath, back, -10 + pitch * 0.5, 0);
  mouthAt(p, s, mu, 10 + mv);
  p.frame();

  const lean = -4 + s.sway * 3.4 + s.sleep * -3;
  const bassX = 21;
  const at = (v) => bassX + (lean * -v) / 76;
  // one arm goes around the neck, only the hand comes out in front
  const fret = mix(mix(-58 + s.fret * 15, -78, s.lift), -46, Math.max(s.bow, s.sleep * 0.5)) + s.bob;
  const neckX = mix(at(fret), 25, s.lift);
  reach(p, COW, chest + 8, chestY - 2, 4.6, neckX + 2.5, fret + 1, 3.2, 36, 1);
  p.line();
  p.jump(0);
  p.paste(s.flip ? bassFlipped : bass, bassX, 0, lean);
  p.next();
  // the strings shiver when they have been plucked
  const string = (v) => (s.flip ? -73 - v : v);
  for (const u of SIDES) {
    p.stroke(PALE + 2, at(string(-64)) + u, string(-64), at(string(-40)) + u + s.hum, string(-40));
    p.stroke(PALE + 1, at(string(-40)) + u + s.hum, string(-40), at(string(-21)) + u, string(-21));
    p.stroke(PALE + 3, at(string(-19)) + u, string(-19), at(string(-13)) + u, string(-13));
  }
  p.next();
  p.jump(s.hop);
  p.limb(HOOF, neckX + 1, fret, 3.1, neckX - 1, fret - 0.6, 3);
  p.line();
  // the other one plucks
  let pluckX = mix(at(-29) - 6 + s.pluck * 5 - s.swing * 4, -24, s.lift);
  let pluckY = mix(-31 + s.pluck * 3 - s.swing * 5, -72, s.lift);
  pluckX = mix(mix(pluckX, chest - 24, s.hold), s.at.hatX - 13, s.don);
  pluckY = mix(mix(pluckY, -27 + s.bow * 4, s.hold), s.at.hatY + 1, s.don);
  reach(p, COW, chest - 8.5, chestY - 2, 4.8, pluckX, pluckY, 3.1, 32, 1);
  p.limb(HOOF, pluckX, pluckY, 3.2, pluckX + 1.4, pluckY + 0.8, 3);
  p.line();
  hatInHand(p, s, wreath, pluckX - 2, pluckY - 1, -0.5);
}

/* ---- the pig with the banjo ---- */

function pig(p, s) {
  const { strawHat } = bandThings();
  const { yaw, pitch } = s;
  p.jump(s.hop);
  const hip = s.sway;
  const chest = s.sway * 3.4;
  const seat = -16;
  const chestY = -32 + s.bob * 2.6 + s.bow * 5;

  // a curly tail peeps out at the side
  p.limb(PIG, hip + 13, seat - 6, 1.3, hip + 17 + s.tail * 0.5, seat - 9, 1.2);
  p.limb(PIG, hip + 17 + s.tail * 0.5, seat - 9, 1.2, hip + 15 + s.tail, seat - 12, 0.9);
  p.line();
  p.limb(PIG, hip, seat - 7, 14.4, chest, chestY, 10);
  p.stripe(DENIM, hip - 10, seat - 4, 9.5, hip + 10, seat - 4, 9.5);
  p.stripe(DENIM, chest - 6, chestY - 8, 1.6, hip - 7, seat - 10, 2);
  p.stripe(DENIM, chest + 6, chestY - 8, 1.6, hip + 7, seat - 10, 2);
  p.dim(1, chest, chestY - 7, 10, 4);
  p.line();
  for (const side of SIDES) {
    const up = side < 0 ? s.stepL : s.stepR;
    const knee = side * 10 + hip;
    p.limb(DENIM, hip + side * 7, seat + 1, 5.4, knee, seat + 1 - up * 0.4, 5);
    p.limb(DENIM, knee, seat + 1 - up * 0.4, 4.6, side * 11, -7 - up, 3.8, 1);
    p.stripe(PIG, side * 11, -7 - up, 5, side * 11, -3 - up, 5);
    p.limb(HOOF, side * 11 - 0.8, -2.6 - up, 3, side * 11.6 + 0.6, -2.4 - up, 3.1);
    p.line();
  }

  // the banjo has a frame of its own: along it goes the neck
  const hand = s.flip ? -1 : 1;
  const bx = chest + hand * (-5 + s.lift * 3);
  const by = -25 + s.bob * 2 + s.lift * 2;
  const a = -0.5 - s.swing * 0.22 + s.sway * 0.1 + s.sleep * 0.3 + s.bow * 0.3;
  p.frame(bx, by, s.flip ? Math.PI - a : a);
  p.oval(TINWARE, 0, 0, 12, 12, 0, 0.6);
  p.line();
  p.oval(PALE, 0, 0, 9.4, 9.4, 0, -0.8);
  p.line();
  p.limb(EBONY, 9, 0, 2, 31, 0, 1.7);
  p.line();
  p.limb(PLANK, 32, 0, 2.6, 36.5, 0.4, 3.2);
  p.line();
  // pegs, the bridge and the strings
  for (let u = 32; u < 40; u += 4) {
    p.dot(TINWARE + 1, u, -4);
    p.dot(TINWARE + 1, u, 3);
  }
  p.dot(EBONY + 1, -5, -2, 1, 5);
  p.stroke(TINWARE + 3, -7, -1 + s.hum, 8, -1);
  p.stroke(TINWARE + 3, -7, 1 - s.hum, 8, 1);
  p.stroke(PALE + 1, 8, -1, 32, -1);
  p.stroke(PALE + 2, 8, 1, 32, 1);
  p.next();
  const fret = 27 - s.fret * 11;
  const neckX = p.x(fret, 1.5);
  const neckY = p.y(fret, 1.5);
  const strumX = p.x(1, s.strum * 7);
  const strumY = p.y(1, s.strum * 7);
  p.frame();

  const upX = mix(neckX, hand * 22, s.lift);
  const upY = mix(neckY, -64, s.lift);
  reach(p, PIG, chest + hand * 9, chestY - 2, 4.2, upX, upY, 3, 22, hand);
  p.oval(HOOF, upX, upY, 3, 3);
  p.line();

  const x = chest + s.sway * 2.2 + s.sleep * -2 + s.headX;
  const y = -51 + s.bob * 4.4 + s.nod + s.sleep * 7 + s.bow * 17;
  turnTo(p, x, y, s.tilt);
  const top = -5.5 - pitch * 1.4;
  ear(p, PIG, SNOUT, -9.5 - yaw, top, -1.3 - s.ears[0] * 0.6, -1 - s.ears[1], 6, 3.6, 3.9, 1.2);
  ear(p, PIG, SNOUT, 9.5 - yaw, top, 1.3 + s.ears[2] * 0.6, 1 + s.ears[3], 6, 3.6, 3.9, 1.2);
  const mu = yaw * 3.6;
  const mv = pitch * 2.4;
  p.oval(PIG, 0, 0, 12.4, 11.2);
  p.spot(SNOUT, yaw * 2 - 8.5, 4.5 + pitch * 1.6, 3, 2.2);
  p.spot(SNOUT, yaw * 2 + 8.5, 4.5 + pitch * 1.6, 3, 2.2);
  p.line();
  if (s.mouth > 0.1) {
    p.oval(THROAT, mu * 0.8, 8 + mv, 4, 1.4 + s.mouth * 2.2, 0, FLAT);
    p.dot(TONGUE, mu * 0.8 - 2, 8 + mv + s.mouth * 1.8, 4, 1);
    p.next();
  } else {
    p.dot(PIG + 4, mu * 0.8 - 3, 8 + mv, 6, 1);
    p.dot(PIG + 4, mu * 0.8 - 4, 7 + mv);
    p.dot(PIG + 4, mu * 0.8 + 3, 7 + mv);
  }
  p.oval(SNOUT, mu, 2.8 + mv, 5.6, 4);
  p.line();
  p.dot(SNOUT + 4, mu * 1.2 - 3, 2 + mv, 2, 2);
  p.dot(SNOUT + 4, mu * 1.2 + 1, 2 + mv, 2, 2);
  eye(p, -1, -8, -5, 5, 6, s, PIG, s.shut);
  eye(p, 1, 3, -5, 5, 6, s, PIG, s.shut);
  p.next();
  hatOnHead(p, s, strawHat, -yaw * 0.8, -11 + pitch * 0.5, 0.08);
  mouthAt(p, s, mu, 4 + mv);
  p.frame();

  let handX = mix(strumX, hand * -22, s.lift);
  let handY = mix(strumY, -64, s.lift);
  handX = mix(mix(handX, chest - 21, s.hold), s.at.hatX - 14, s.don);
  handY = mix(mix(handY, -29 + s.bow * 3, s.hold), s.at.hatY + 1, s.don);
  reach(p, PIG, chest - hand * 9.5, chestY - 2, 4.4, handX, handY, 3, 23, hand);
  p.oval(HOOF, handX, handY, 3, 3);
  p.line();
  hatInHand(p, s, strawHat, handX - 1, handY - 2, -0.4);
}

/* ---- the hen and her kitchen ---- */

/** The angles of her tail feathers, where there are feathers to be seen on her chest, and those that hold a spoon. */
const FAN = [0.5, 0.95, 1.4];
const DOWN = [[-5, -31], [3, -31], [-1, -28], [-7, -26], [6, -26], [2, -24], [-3, -23]]; // prettier-ignore
const FINGERS = [-0.7, 0.1, 0.9];

/** A wing, with a spoon in it if she hasn't thrown it. `late` = how far the feathers along it are behind. */
function drumArm(p, sx, sy, x, y, a, side, spoon, late) {
  const e = elbow(sx, sy, x, y, 25, side);
  const ex = e.x;
  const ey = e.y;
  // they hang from the lower edge, in a row of their own behind it
  for (let i = 0; i < 4; i++) {
    const f = 0.1 + i * 0.27;
    const u = mix(ex, x, f);
    const v = mix(ey, y, f);
    p.limb(HEN, u, v, 2.8, u + side * (3 - i * 0.6) + late, v + 7.6 - i, 1.5, 1.1);
  }
  p.line();
  if (spoon) {
    p.place(spoon, x, y, a);
    p.next();
  }
  p.limb(HEN, sx, sy, 4.6, ex, ey, 4, -0.7);
  p.limb(HEN, ex, ey, 4, x, y, 2.7, -0.7);
  for (const f of FINGERS) p.limb(HEN, x, y, 2, x + Math.cos(a + f) * 2.9, y + Math.sin(a + f) * 3.4, 1.1);
  p.line();
}

function hen(p, s) {
  const { tub, can, smallCan, lid, washboard, spoon } = bandThings();
  const { yaw, pitch } = s;
  p.jump(s.hop);
  const body = s.sway * 1.6;
  const y0 = s.bob * 2.4;

  for (let i = 0; i < FAN.length; i++) {
    const turn = FAN[i] + s.tail * 0.06;
    const long = 19 - i * 2;
    p.limb(HEN, body + 8, -26 + y0, 4, body + 8 + Math.sin(turn) * long, -26 + y0 - Math.cos(turn) * long, 2.6, 1);
    p.line();
  }
  for (const side of SIDES) {
    p.limb(BEAK, side * 6, -12, 1.4, side * 7, -2, 1.4, 1);
    p.line();
  }
  p.limb(HEN, body, -22 + y0, 14.6, body * 1.6, -36 + y0 + s.bow * 6, 10.4);
  for (const [u, v] of DOWN) {
    p.dot(HEN + 2, body + u, v + y0, 3, 1);
    p.dot(HEN + 2, body + u + 1, v + 1 + y0);
  }
  p.line();

  // her head goes under the wing when she sleeps
  const hide = smooth(0.35, 1, s.sleep);
  const x = body * 2 + s.sway * 1.6 + hide * -9 + s.headX;
  const y = -52 + s.bob * 5 + s.nod + hide * 15 + s.bow * 17;
  p.limb(HEN, body * 1.6, -38 + y0 + s.bow * 6, 9, x, y + 2, 7.4);
  p.line();
  turnTo(p, x, y, s.tilt - hide);
  const w = s.ears[1] * 3 - yaw * 1.2;
  p.oval(COMB, -5 + w * 0.5, -7.5, 3, 3.4, -0.4);
  p.oval(COMB, w, -10, 3.2, 4);
  p.oval(COMB, 5 + w * 0.7, -7.5, 3, 3.4, 0.4);
  p.line();
  p.oval(HEN, 0, 0, 9, 8.4);
  p.line();
  const mu = yaw * 3.4;
  const mv = pitch * 1.8;
  const late = s.ears[1] * 4;
  for (const side of SIDES)
    p.limb(COMB, mu * 0.8 + side * 1.7, 6 + mv, 1.7, mu * 0.8 + side * 1.9 + late, 9.5 + mv + s.mouth * 2, 2.3);
  p.line();
  if (s.mouth > 0.1) {
    p.limb(BEAK, mu, 4 + mv, 2.6, mu, 5 + mv + s.mouth * 3.4, 1.4, 1.4);
    p.line();
  }
  p.limb(BEAK, mu * 0.8, 1.6 + mv, 3.6, mu * 1.2, 5 + mv, 1.2);
  p.line();
  eye(p, -1, -7, -5, 5, 6, s, HEN, s.shut);
  eye(p, 1, 2, -5, 5, 6, s, HEN, s.shut);
  p.next();
  mouthAt(p, s, mu, 5 + mv);
  p.frame();

  // the kit stays where it is when she jumps, and rattles
  p.jump(s.hop * 0.15);
  p.limb(PLANK, 26, -2, 1, 26, -45, 1);
  p.line();
  p.paste(washboard, -26, 1);
  p.next();
  p.paste(tub, 0, 2 - s.kick * 1.4);
  p.next();
  p.limb(PLANK, -24, -27 - s.kick, 1.5, 22, -27 - s.kick, 1.5);
  p.line();
  p.paste(can, -17, -28 - s.kick + s.can * 1.4);
  p.next();
  p.paste(smallCan, 16, -28 - s.kick + s.small * 1.4);
  p.next();
  p.place(lid, 26, -46 + Math.abs(s.lid) * 1.2, s.lid * 0.3);
  p.next();
  p.jump(s.hop);

  if (hide > 0.6) {
    // the wing comes over it
    p.limb(HEN, body - 12, -36 + y0, 5, body - 4, -28 + y0, 7.4);
    p.limb(HEN, body - 4, -28 + y0, 7.4, body + 6, -31 + y0, 3);
    p.line();
    return;
  }
  for (const side of SIDES) {
    const to = side < 0 ? s.left : s.right;
    const hx = mix(mix(to.x, side * 23, s.lift), side * 15, s.bow);
    const hy = mix(mix(to.y, -61, s.lift), -33, s.bow);
    const a = mix(mix(to.a, -Math.PI / 2 + side * 0.4, s.lift), Math.PI / 2 - side * 0.7, s.bow);
    if (side > 0) {
      s.at.hatX = s.at.handX = hx;
      s.at.hatY = s.at.handY = hy;
      s.at.hatA = s.at.handA = a;
    }
    drumArm(p, body * 1.6 + side * 11, -37 + y0, hx, hy, a, side, side > 0 && s.hat === IN_THE_AIR ? null : spoon, late * 0.8); // prettier-ignore
  }
}

/* ---- the mouse with the triangle ---- */

function mouse(p, s) {
  const { triangle, acorn } = bandThings();
  const { yaw, pitch } = s;
  p.jump(s.hop);
  const chest = s.sway * 1.8;
  const chestY = -14 + s.bob * 2 + s.bow * 3 + s.sleep * 3;
  p.limb(EAR, 5, -3, 1.1, 11, -2 + s.tail * 0.3, 0.9);
  p.limb(EAR, 11, -2 + s.tail * 0.3, 0.9, 15, -6 - s.tail, 0.7);
  p.line();
  for (const side of SIDES) {
    const up = side < 0 ? s.stepL : s.stepR;
    p.limb(EAR, side * 3.6 - 0.6, -1.4 - up, 1.7, side * 4.6 + 0.6, -1.2 - up, 1.8);
    p.line();
  }
  p.limb(MOUSE, 0, -8, 7, chest, chestY, 5.6);
  p.spot(PALE, 0, -7, 4.4, 6);
  p.line();
  const x = chest * 1.5;
  const y = -26 + s.bob * 3 + s.nod + s.bow * 8 + s.sleep * 7;
  turnTo(p, x, y, s.tilt);
  for (const side of SIDES) {
    const turn = side * (0.75 + s.ears[0]);
    const u = Math.sin(turn) * 11 - yaw * 1.2;
    const v = 1 - Math.cos(turn) * 11 - pitch;
    p.oval(MOUSE, u, v, 5.6, 5.8);
    p.line();
    p.oval(EAR, u + 0.4, v + 0.6, 3.4, 3.6);
    p.next();
  }
  p.oval(MOUSE, 0, 0, 8.6, 7.4);
  const mu = Math.round(yaw * 2.4);
  const mv = Math.round(pitch * 1.6);
  p.spot(PALE, mu, 5.6 + mv, 5, 3.4);
  p.line();
  p.dot(SNOUT + 1, mu - 1, 2 + mv, 3, 2);
  if (s.mouth > 0.1) p.dot(THROAT, mu - 1, 5 + mv, 2, s.mouth > 0.6 ? 3 : 2);
  else p.dot(MOUSE + 4, mu - 1, 5 + mv, 2, 1);
  p.stroke(MOUSE + 4, mu - 4, 3 + mv, mu - 9, 2 + mv);
  p.stroke(MOUSE + 4, mu - 4, 5 + mv, mu - 8, 6 + mv);
  p.stroke(MOUSE + 4, mu + 5, 3 + mv, mu + 9, 2 + mv);
  p.stroke(MOUSE + 4, mu + 5, 5 + mv, mu + 8, 6 + mv);
  eye(p, -1, -6, -4, 4, 5, s, MOUSE, s.shut);
  eye(p, 1, 3, -4, 4, 5, s, MOUSE, s.shut);
  p.next();
  hatOnHead(p, s, acorn, -yaw * 0.7, -8 + pitch * 0.4, 0);
  mouthAt(p, s, mu, 4 + mv);
  p.frame();

  const holdX = mix(-13, -14, s.lift);
  const holdY = mix(-20 + s.bob, -33, s.lift) + s.sleep * 5;
  p.place(triangle, holdX - 0.5, holdY, s.swing);
  p.next();
  reach(p, MOUSE, chest - 4.5, chestY - 1, 1.8, holdX, holdY, 1.6, 10, -1);
  p.line();
  let nailX = mix(mix(11, -4, s.strike), 14, s.lift);
  let nailY = mix(mix(-16, -13, s.strike), -33, s.lift) + s.sleep * 3;
  nailX = mix(mix(nailX, 13, s.hold), s.at.hatX + 8, s.don);
  nailY = mix(mix(nailY, -14, s.hold), s.at.hatY + 1, s.don);
  if (s.hat !== IN_HAND) p.stroke(TINWARE + 1, nailX, nailY - 1, nailX - 5, nailY - 2);
  p.line();
  reach(p, MOUSE, chest + 4.5, chestY - 1, 1.8, nailX, nailY, 1.6, 11, 1);
  p.line();
  hatInHand(p, s, acorn, nailX + 2, nailY, 0.4);
}

/* ---- */

/** A pose in which nobody does anything; everybody gets a copy of their own. */
export const atEase = () => ({
  // the body: how high it has jumped (pixels), how far it leans (−1 … 1), sinks (0 … 1), and what the feet do (pixels)
  hop: 0,
  sway: 0,
  bob: 0,
  stepL: 0,
  stepR: 0,
  // the head: up and down (pixels), its angle, and where it is turned to (−1 left, up … 1 right, down)
  nod: 0,
  tilt: 0,
  headX: 0,
  yaw: 0,
  pitch: 0,
  // the face; `look` and `up` move the pupils like yaw and pitch move the head
  mouth: 0,
  shut: 0,
  look: 0,
  up: 0,
  brow: 0,
  wide: false,
  wink: 0, // −1 the left eye, 1 the right one
  happy: false,
  // what comes later than the rest: ears (angle and the tips' delay, left and right), tail, bell
  ears: [0, 0, 0, 0],
  tail: 0,
  bell: 0,
  // the hands: how far the free one reaches out, where they are on the strings, what the strings do
  reach: 0,
  mic: 0,
  pluck: 0,
  swing: 0,
  strum: 0,
  fret: 0,
  hum: 0,
  chew: 0,
  stalk: 0,
  left: { x: -14, y: -38, a: 1.2 },
  right: { x: 14, y: -38, a: 1.9 },
  kick: 0,
  can: 0,
  small: 0,
  lid: 0,
  strike: 0,
  // the music runs backwards, and they hold everything the wrong way round
  flip: false,
  // moods, 0 … 1: asleep, bowing, arms up in the air
  sleep: 0,
  bow: 0,
  lift: 0,
  // the hat: where it is, how far it has popped up, its angle, and whether the hand holds it or puts it on (0 … 1)
  hat: ON_HEAD,
  pop: 0,
  hatTilt: 0,
  hold: 0,
  don: 0,
  // where things are, filled in while the figure is painted
  at: { mouthX: 0, mouthY: 0, hatX: 0, hatY: 0, hatA: 0, handX: 0, handY: 0, handA: 0 },
});

/** Who there is: how to paint them, and the size of their sheet with the spot they stand on; above them is room to jump. */
export const PLAYERS = {
  cow: { paint: cow, w: 89, h: 130, x: 48, y: 125 },
  pig: { paint: pig, w: 88, h: 114, x: 42, y: 110 },
  donkey: { paint: donkey, w: 88, h: 138, x: 45, y: 133 },
  hen: { paint: hen, w: 90, h: 114, x: 45, y: 109 },
  mouse: { paint: mouse, w: 62, h: 82, x: 26, y: 79 },
};
