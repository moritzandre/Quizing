/* ====================================================================
   WAGON RIG — tractor, hay wagon and everybody on it, in motion
   --------------------------------------------------------------------
   Framework-free. The way to the first round (wagonRide.js) says in numbers
   where the vehicle is and what is going on; how that looks is decided here:
   wheels that turn, a body that shakes on its springs, passengers who are
   thrown up and sink into the hay, hens that flutter, a cat that couldn't
   care less. The pictures come from tractorArt.js, farmerArt.js, wagonArt.js
   and the library, the numbers from wagonPose.js, the smoke from
   wagonDust.js.

   A state goes in (RideState in wagonPose.js) and a picture comes out. Only
   `emit` remembers something. So the same state always looks the same, on
   every screen. Lengths are art pixels, times are seconds.

     const rig = createRig(crew);
     rig.emit(fx, state, dt, near);  // once per frame, before the particles are moved on
     fx.draw(ctx, snap);             // what flies about behind the wagon
     rig.draw(ctx, state, snap);     // tractor, wagon, and everybody
     near.draw(ctx, snap);           // what flies about in front of it
   ==================================================================== */

import { bayer } from "../pixelArt.js";
import { dice } from "../scene/journey.js";
import { TAU, clamp, makeCanvas } from "../scene/pixelTools.js";
import { animal } from "./animals.js";
import { SNOW_UP, once, snowOn, turnOf } from "./easel.js";
import { FARMER, farmer, hat } from "./farmerArt.js";
import { HEAD, drawArms, drawLegs, elbowRoom, headOf } from "./riderArt.js";
import { thing } from "./things.js";
import { mix } from "./tones.js";
import { BEAM, SHEET, TRACTOR, TURNS, TYRES, beam, body, eye, flap, horn, mudguard, tyre } from "./tractorArt.js";
import { AXLES, MARGIN, NEST, PENNANT, WAGON, WHEEL, nest, pennant, wagon, wheel } from "./wagonArt.js";
import { createDust } from "./wagonDust.js";
import { DOG_LEAP, GAP, LEAP, NOSE, complete, jolt, jump, leap, onto, place, seatedFor, thud } from "./wagonPose.js";

/* ---- pictures that are only needed here ---- */

/** The cat on the bonnet: it sleeps (0), opens one eye (1), or both of them (2). */
const cat = (eyes, night) =>
  once(`cat ${eyes} ${night}`, () => {
    const asleep = animal("cat", "sleep", 0, { night, coat: 1 });
    const canvas = makeCanvas(asleep.width, asleep.height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(asleep, 0, 0);
    for (const x of [14, 11].slice(0, eyes)) {
      ctx.fillStyle = night ? "#ffe27a" : "#ffd04a";
      ctx.fillRect(x, 5, 2, 2);
      ctx.fillStyle = "#262630";
      ctx.fillRect(x + 1, 5, 1, 2);
    }
    return canvas;
  });

/** Where the middle of the bag of seeds is, on the tractor, while the farmer holds it. */
const BAG = [16, -47];
/** Where the dog's feet are when it sits in the hay. */
const DOG_SEAT = [10, -34];
/** What somebody does with their arms on the way from the platform into the hay. */
const FLYING = [0.8, 0.8];
const GLOW = 21;
/** The light around the lantern: it melts away dot by dot, so it has no edge. */
const glow = () =>
  once("glow", () => {
    const canvas = makeCanvas(GLOW * 2, GLOW * 2);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffcf6b";
    for (let y = 0; y < GLOW * 2; y++)
      for (let x = 0; x < GLOW * 2; x++) {
        const near = Math.max(0, 1 - Math.hypot(x + 0.5 - GLOW, y + 0.5 - GLOW) / GLOW);
        const steps = Math.floor(near ** 1.5 * 5 + bayer(x, y));
        ctx.globalAlpha = steps * 0.05;
        if (steps) ctx.fillRect(x, y, 1, 1);
      }
    return canvas;
  });

/**
 * The shadow of tractor and wagon by day and by night: on the bare road, and step by step up to a road that is all white.
 * There every shadow is blue, and a grey one would look like a strip of tar.
 */
const SHADES = [
  ["#2c5596", 0.28, 0.38],
  ["#0a1c50", 0.42, 0.42],
].map(([blue, bare, white]) =>
  [0, 0.25, 0.5, 0.75, 1].map((f) => ({ color: mix("#0b1a24", blue, f), much: bare + (white - bare) * f })),
);

/* ---- how to draw something on a vehicle ---- */

/** How far something is turned on the screen: so little that it would only chew up its pixels doesn't count. */
const turned = (a) => (Math.abs(a) > 0.004 ? a : 0);

/**
 * Draw something with x/y as the origin. It stays upright, however far what it stands on is `tilted`: then its pixels
 * stay square, and so do faces.
 */
function upright(ctx, tilted, x, y, draw) {
  ctx.save();
  ctx.translate(x, y);
  if (tilted) ctx.rotate(tilted);
  draw();
  ctx.restore();
}

/**
 * The snow on a picture that has been drawn at x/y. It doesn't come to everybody at the same moment; `i` = whose it
 * is, `most` = how high it gets.
 */
function drawSnow(ctx, s, picture, x, y, i = 0, most = 4) {
  const much = Math.min(most, Math.ceil(s.snow * 4.6 - dice(i, 9) * 0.6));
  if (much > 0) ctx.drawImage(snowOn(picture, much, s.night), x, y - SNOW_UP);
}

/** With the ground below a vehicle's rear end (or axle) as the origin, and its floor level. */
function inside(ctx, vehicle, snap, draw) {
  ctx.save();
  ctx.translate(snap(vehicle.x), snap(vehicle.y));
  if (turned(vehicle.a)) ctx.rotate(-vehicle.a);
  draw();
  ctx.restore();
}

/** A wheel: its picture stays upright, so its pixels stay square. */
function roll(ctx, vehicle, snap, dx, dy, picture) {
  const [x, y] = onto(vehicle, dx, dy);
  ctx.drawImage(picture, snap(x - picture.width / 2), snap(y - picture.height / 2));
}

/** An animal with its feet at x/y. */
function stand(ctx, picture, x, y, left = false) {
  const [px, py] = [Math.round(x - picture.width / 2), y - picture.height];
  if (!left) return ctx.drawImage(picture, px, py);
  ctx.save();
  ctx.translate(px + picture.width, py);
  ctx.scale(-1, 1);
  ctx.drawImage(picture, 0, 0);
  ctx.restore();
}

/**
 * The hay wagon with everybody on it.
 * @param {{list: Array<{i: number, face: Function}>, plan: ReturnType<import("./wagonArt.js").wagonPlan>}} crew From
 *   `createCrew(faceFor, wagonPlan)` in scene/journey.js. Whoever comes or goes later is noticed.
 */
export function createRig(crew) {
  const dust = createDust();

  /* -- how everything shakes -- */

  /** How far the wagon goes down on its springs. */
  const sinks = (s) => {
    let y = thud(s.landed) * 5.5 + Math.sin(s.way * 0.055) * 0.5 * s.gait - jolt(s.way - 60) * 1.2 * s.gait;
    for (const one of crew.list) y += Math.max(0, thud(seatedFor(s, one.i), 17, 6)) * 2.2;
    return clamp(y, -3, 4);
  };
  /** How high somebody is when everything is weightless, and how they come down again. `i` = a number of their own. */
  const thrown = (s, i, high = 1) =>
    (s.air * (5 + 6 * dice(i, 2) + Math.sin(s.clock * 5 + i * 2.1) * 0.9) - thud(s.landed - 0.08, 13, 5) * 9) * high;
  /** Where the middle of passenger i's face is, seen from their seat. */
  const bobs = (s, i, seat) => {
    const own = jolt(s.way - (crew.plan.long - seat.x) - 40); // the wheels in front get to a stone first
    const sways = Math.sin(s.way * 0.04 + i * 1.9) * 1.1;
    const above = seat.back ? 7 * s.air : 0; // up there, their faces would be behind the hats of the others
    return [-s.lean * 2.6, (sways - own * 3) * s.gait + thud(seatedFor(s, i), 14, 5) * 7 - thrown(s, i) - above];
  };

  /* -- the animals -- */

  /** What a hen does while nothing happens. */
  const henAtRest = (s, k, slot) => {
    const what = dice(slot, k + 7);
    if (s.gait > 0.1) return what < 0.2 ? "look" : what < 0.27 ? "blink" : "sit";
    return ["sit", "sit", "look", "look", "peck", "peck", "blink", "stand"][Math.floor(what * 8)];
  };

  /** Two hens, each with its feet at x/y: one on top of the rack, one at the back in the hay (or on the pig). */
  const drawHen = (ctx, s, snap, k, x, y) => {
    const { clock, night, going } = s;
    const bump = jolt(s.way - (crew.plan.long - x) - 40) * s.gait;
    const startled = [
      bump * 0.5,
      going.what === "hens" && k ? Math.abs(Math.sin(going.f * Math.PI * 3)) * (0.62 - going.f * 0.3) : 0, // three hops
      s.speed < 5 && !s.waiting ? s.power * Math.abs(Math.sin(s.strokes * Math.PI)) * 0.4 : 0,
      k && s.farmer === "horn" ? 0.55 + Math.sin(clock * 9) * 0.12 : 0, // it is blown right at her
    ];
    const flies = s.landed >= 0 ? clamp(1 - s.landed / 1.1, 0, 1) : s.air;
    const up = Math.max(flies, ...startled);
    if (up > 0.05) {
      const high = up * 15 + Math.sin(clock * 9 + k * 2) * 2 * flies;
      const aside = (k ? -5 : 7) * flies; // out of the way of the farmer's hat and the pennant
      return stand(ctx, animal("hen", "flap", clock * 13 + k, { night, coat: k }), x + aside, y - snap(high));
    }
    const slot = Math.floor(clock / 1.4 + k * 0.5);
    const pose = henAtRest(s, k, slot);
    const picture = animal("hen", pose, clock * 5, { night, coat: k });
    stand(ctx, picture, x, y - snap(bump * 3), dice(Math.floor(slot / 3), k) > 0.66);
  };

  /** A wagon with a single row has room for a pig, and the pig has room for a hen. */
  const drawPig = (ctx, s, snap) => {
    const x = crew.plan.long - 26;
    const y = -44 - snap(thrown(s, 23, 0.8) + jolt(s.way - 50) * 2 * s.gait);
    const pose = s.air > 0.3 ? "jump" : (s.clock * 0.29) % 1 < 0.03 ? "blink" : "look";
    stand(ctx, animal("pig", pose, 0, { night: s.night }), x, y);
    drawHen(ctx, s, snap, 0, x - 7, y - 13);
  };

  /** The dog behind the wagon: it sits there, runs after it, and takes off. */
  const drawDogOnRoad = (ctx, s, cart, snap) => {
    const { behind, pose } = s.dog;
    const { night, clock } = s;
    if (behind >= DOG_LEAP || pose || s.speed < 1) {
      const runs = pose ? pose === "run" : s.speed > 5;
      const waits = s.going.what === "bark" ? "bark" : clock % 5 < 3 ? "wag" : "sit";
      const step = runs ? (s.way - behind) / 4 : clock * 6;
      const x = s.x - behind;
      return stand(ctx, animal("dog", runs ? "run" : pose || waits, step, { night }), x, snap(s.road(x)));
    }
    const f = 1 - behind / DOG_LEAP;
    const [x0, y0] = [s.x - DOG_LEAP, s.road(s.x - DOG_LEAP)];
    const [x1, y1] = onto(cart, ...DOG_SEAT);
    const over = 2 * (y1 - 16) - (y0 + y1) / 2;
    const y = (1 - f) ** 2 * y0 + 2 * f * (1 - f) * over + f * f * y1;
    stand(ctx, animal("dog", "run", f < 0.75 ? 0 : 3, { night }), x0 + (x1 - x0) * f, snap(y));
  };

  /** The dog at the back in the hay. */
  const drawDogAboard = (ctx, s, snap) => {
    const { night, clock } = s;
    const barks = jolt(s.way - crew.plan.long) * s.gait > 0.1 || s.farmer === "horn";
    const pose = s.air > 0.3 ? "run" : barks ? "bark" : (clock * 0.37) % 1 < 0.03 ? "blink" : "sit";
    const picture = animal("dog", pose, pose === "bark" ? clock * 7 : 0, { night });
    stand(ctx, picture, DOG_SEAT[0], DOG_SEAT[1] - snap(thrown(s, 31, 0.9)));
  };

  /* -- the passengers -- */

  /**
   * One row of them, on a wagon that is so far `tilted`. First everybody's arms and legs and then all faces, so nobody's
   * hand lies on a neighbour's face; only what is closer to themselves is in front of them.
   */
  const drawRow = (ctx, s, snap, back, tilted) => {
    const { plan } = crew;
    const { night } = s;
    const row = [];
    for (const { i, face } of crew.list) {
      const seat = plan.seats[i];
      if (!seat || seat.back !== back || seatedFor(s, i) < 0) continue;
      const [dx, dy] = bobs(s, i, seat);
      const act = s.acts(i);
      row.push({ i, face, act, x: seat.x + snap(dx + (act?.x || 0)), y: seat.y + snap(dy + (act?.y || 0)) });
      ctx.drawImage(nest(plan, i, night), seat.x - (NEST - 1) / 2, seat.y - (NEST - 1) / 2);
    }
    for (const { face, act, x, y } of row)
      if (act)
        upright(ctx, tilted, x, y, () => {
          // (the hay in front of them hides their legs for as long as they sit in it)
          drawLegs(ctx, face, 0, 0, act.legs, night);
          drawArms(ctx, face, 0, 0, act.arms, night);
        });
    for (const { i, face, act, x, y } of row)
      upright(ctx, tilted, x, y, () => {
        face(ctx, 0.5, 0.5, s.clock, act ? snap(act.hat) : 0);
        if (s.snow) drawSnow(ctx, s, headOf(face), -HEAD.x, -HEAD.y, i);
        if (act) drawArms(ctx, face, 0, 0, act.arms, night, elbowRoom(plan.gap));
      });
  };

  /** Whoever is on their way into the hay: in the first half in front of everything, then behind the side of it. */
  const drawLeaps = (ctx, s, cart, landing, back) => {
    for (const { i, face } of crew.list) {
      const seat = crew.plan.seats[i];
      const f = s.jumped(i) / LEAP;
      if (!seat || f < 0 || f >= 1 || f > 0.5 !== landing || (landing && seat.back !== back)) continue;
      const { x, y, turn } = leap(s.from(i), onto(cart, seat.x, seat.y), f);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      if (face.color) drawLegs(ctx, face, 0, 0, "tuck", s.night);
      face(ctx, 0, 0, 1);
      if (face.color) drawArms(ctx, face, 0, 0, FLYING, s.night);
      ctx.restore();
    }
  };

  /* -- the wagon -- */

  /** It hangs from its hook and swings as it likes, however far the wagon is `tilted`. */
  const drawLantern = (ctx, s, tilted, snap) => {
    const swing =
      Math.sin(s.clock * 1.9) * 0.05 +
      (0.1 + Math.sin(s.way * 0.045) * 0.13) * s.gait +
      s.lean * 0.3 +
      Math.sin(s.strokes * Math.PI) * s.power * 0.12 +
      (s.landed < 0 ? s.air * 0.9 : Math.cos(s.landed * 8) * Math.exp(-s.landed * 1.6) * 0.8);
    const picture = thing("lanternHanging", { night: s.night });
    ctx.save();
    ctx.translate(WAGON.hook[0] + 0.5, WAGON.hook[1]);
    ctx.rotate(tilted + swing);
    if (s.night)
      upright(ctx, -swing, 0, 13, () => {
        ctx.globalAlpha = 0.85 + 0.15 * Math.sin(s.clock * 7 + Math.sin(s.clock * 13));
        ctx.drawImage(glow(), -GLOW, -GLOW);
      });
    ctx.drawImage(picture, -picture.width / 2, snap(0));
    ctx.restore();
  };

  const drawCart = (ctx, s, cart, snap) => {
    const { plan } = crew;
    const { night } = s;
    const { long } = plan;
    const fast = s.speed > 170;
    const spokes = [AXLES.rear, long - AXLES.front];
    const down = snap(sinks(s));
    const tilt = turned(s.lean * 0.014 + thud(s.landed - 0.1, 12, 4) * 0.02);
    const tilted = turned(cart.a) + tilt;
    const hang = s.air * 1.5 - WHEEL.r; // in the air the wheels drop a little
    const layer = (name) => {
      const picture = wagon(plan, name, night);
      if (!picture) return;
      ctx.drawImage(picture, -MARGIN.left, -MARGIN.top);
      // in front of the faces, of either row, there must not be much
      if (s.snow) drawSnow(ctx, s, picture, -MARGIN.left, -MARGIN.top, 0, name === "back" ? 4 : 2);
    };
    const onSprings = (draw) =>
      inside(ctx, cart, snap, () => {
        ctx.translate(long / 2, down);
        if (tilt) ctx.rotate(-tilt);
        ctx.translate(-long / 2, 0);
        draw();
      });

    for (const x of spokes) roll(ctx, cart, snap, x + 4, hang - 2, wheel(s.way + 3, { night, fast, far: true }));
    onSprings(() => {
      layer("back");
      const wind = [12, 70, 150].filter((speed) => s.speed > speed).length;
      const flag = pennant(wind, s.way * 0.1 + s.clock * 3, night);
      ctx.drawImage(flag, WAGON.mast[0] - PENNANT.x, WAGON.mast[1] - PENNANT.y);
      if (plan.rows > 1) drawHen(ctx, s, snap, 0, 17, -51);
      else drawPig(ctx, s, snap);
      drawRow(ctx, s, snap, true, tilted);
    });
    drawLeaps(ctx, s, cart, true, true);
    onSprings(() => {
      layer("middle");
      drawRow(ctx, s, snap, false, tilted);
    });
    drawLeaps(ctx, s, cart, true, false);
    if (s.dog && s.dog.behind < DOG_LEAP / 2 && s.dog.behind > 0) drawDogOnRoad(ctx, s, cart, snap);
    onSprings(() => {
      if (s.dog && s.dog.behind <= 0) drawDogAboard(ctx, s, snap);
      if (s.going.what === "mouse") {
        const up = Math.min(1, Math.sin(s.going.f * Math.PI) * 2.4) * 9;
        stand(ctx, animal("mouse", "nibble", s.clock * 6, { night }), long - 24, -25 - Math.round(up));
      }
      layer("front");
      drawHen(ctx, s, snap, 1, long, -48);
      drawLantern(ctx, s, tilted, snap);
    });
    for (const x of spokes) roll(ctx, cart, snap, x, hang, wheel(s.way, { night, fast }));
  };

  /* -- the tractor -- */

  /** What its eyes do: how far the hoods have come down, and where it looks. */
  const looks = (s) => {
    if (s.landed >= 0 && s.landed < 0.28) return [3, "ahead"];
    if (s.landed >= 0 && s.landed < 0.8) return [0, "ahead"];
    if (s.air > 0.15) return [0, "down"];
    if (s.farmer === "throw") return [0, "up"]; // there it goes
    if (s.lean < -0.4 || s.slip > 0.3) return [3, "ahead"]; // it does what it can
    if (s.speed > 5) return [(s.clock * 0.36) % 1 < 0.04 ? 3 : 1, "ahead"];
    if (s.power > 0.25) return [s.farmer === "tug" && s.strokes % 1 < 0.5 ? 3 : 0, "ahead"];
    if (crew.list.some(({ i }) => Math.abs(s.jumped(i) - LEAP) < 0.3)) return [0, "back"]; // what was that?
    return [s.clock % 4.4 < 0.5 ? 3 : s.waiting ? 2 : 1, "ahead"];
  };

  const drawFarmer = (ctx, s, snap, pose) => {
    const { night, clock } = s;
    const bounce = (Math.sin(s.way * 0.05 + 1) * 0.9 - jolt(s.way - 20) * 2) * s.gait + thud(s.landed, 15, 5) * 4;
    const shake = s.speed < 5 ? Math.abs(Math.sin((s.strokes - 0.2) * Math.PI)) * s.power * 1.5 : 0;
    const [x, y] = [TRACTOR.seat[0], TRACTOR.seat[1] + snap(bounce - shake)];
    if (pose === "hold") {
      // the hat is still up there
      ctx.save();
      ctx.translate(x - s.air * 4, y - 30 - snap(6 + s.air * 9 + Math.sin(clock * 6)));
      ctx.rotate(Math.sin(clock * 5) * 0.12 - 0.12);
      ctx.drawImage(hat(night), -14, -7);
      ctx.restore();
    }
    const shut = (clock * 0.31) % 1 < 0.03;
    const picture = farmer(pose, { shut, night });
    ctx.drawImage(picture, x - FARMER.x, y - FARMER.y);
    if (s.snow && pose !== "hold") drawSnow(ctx, s, picture, x - FARMER.x, y - FARMER.y);
    if (pose === "lift") {
      const sack = thing("sack", { night });
      const [dx, dy] = [BAG[0] - TRACTOR.seat[0], BAG[1] - TRACTOR.seat[1]];
      ctx.drawImage(sack, x + dx - Math.round(sack.width / 2), y + dy - Math.round(sack.height / 2));
    }
  };
  const poseOf = (s) => {
    if (s.farmer === "tug") return s.power > 0.15 ? "tug1" : "tug0";
    const pose = s.farmer !== "idle" ? s.farmer : ["wave", "back"].includes(s.going.what) ? s.going.what : "watch";
    return pose === "wave" ? `wave${Math.floor(s.clock * 5) % 2}` : pose;
  };

  /** What it pulls the wagon with. */
  const drawBar = (ctx, s, { tractor, cart }, snap) => {
    const [x0, y0] = onto(cart, crew.plan.long - 3, -12);
    const [x1, y1] = onto(tractor, ...TRACTOR.hitch);
    const n = Math.max(1, Math.round(x1 - x0));
    const [light, dark] = s.night ? ["#3b4249", "#1c262e"] : ["#857a72", "#322b2a"];
    for (let i = 0; i <= n; i++) {
      const [x, y] = [snap(x0 + ((x1 - x0) * i) / n), snap(y0 + ((y1 - y0) * i) / n)];
      ctx.fillStyle = light;
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = dark;
      ctx.fillRect(x, y + 1, 1, 2);
    }
  };

  const drawTractor = (ctx, s, tractor, snap) => {
    const { night } = s;
    const { rear, front } = TYRES;
    const hind = { night, fast: s.speed > 170 || s.slip > 0.3 };
    const fore = { night, fast: s.speed > 120 };
    const hang = s.air * 1.5;
    // on its springs it shakes with every stroke of the engine, leans back and dives forward
    const shake = Math.abs(Math.sin(s.strokes * Math.PI)) * s.power * (s.speed < 5 ? 2.6 : 1);
    const sways = Math.sin(s.way * 0.07 + 2) * 0.5 - jolt(s.way) * 1.5;
    const down = snap(thud(s.landed) * 4.8 - shake + sways * s.gait);
    const aside = snap(Math.sin(s.strokes * Math.PI) * s.power * 0.7);
    const tilt =
      s.lean * 0.055 +
      Math.sin(s.strokes * Math.PI) * s.power * 0.02 +
      thud(s.landed, 13, 4) * 0.04 -
      jolt(s.way) * 0.02 * s.gait;
    const onSprings = (draw) =>
      inside(ctx, tractor, snap, () => {
        ctx.translate(aside, down - rear.r);
        if (Math.abs(tilt) > 0.004) ctx.rotate(-tilt);
        ctx.translate(0, rear.r);
        draw();
      });
    const pose = poseOf(s);
    const [hood, look] = looks(s);

    roll(ctx, tractor, snap, 5, hang - rear.r - 2, tyre("rear", s.way + s.spin + 4, { ...hind, far: true }));
    roll(ctx, tractor, snap, TRACTOR.base + 5, hang - front.r - 2, tyre("front", s.way + 2, { ...fore, far: true }));
    const part = (picture, x, y) => {
      ctx.drawImage(picture, x, y);
      if (s.snow) drawSnow(ctx, s, picture, x, y);
    };
    onSprings(() => {
      part(body(night), -SHEET.x, -SHEET.y);
      // the flap on the exhaust jumps open with every puff, and rattles in the wind of a jump
      const puffs = [3, 2, 1, 0, 0][Math.floor(clamp(s.strokes % 1, 0, 0.99) * 5)];
      const open = s.air > 0.3 ? 2 + turnOf(s.clock * 12, 2) : s.power > 0.05 ? puffs : 0;
      ctx.drawImage(flap(open, night), TRACTOR.exhaust[0] - 6, TRACTOR.exhaust[1] - 7);
      const [scared, curious] = [
        s.air > 0.2 || (s.landed >= 0 && s.landed < 0.6),
        (s.power > 0.5 && s.speed < 5) || s.slip > 0.3 || s.farmer === "horn" || s.going.what === "cat",
      ];
      const puss = cat(scared ? 2 : curious ? 1 : 0, night);
      const high = Math.max(-1, thrown(s, 12, 0.8));
      part(puss, TRACTOR.warm[0] - puss.width / 2, TRACTOR.warm[1] - puss.height - snap(high));
      drawFarmer(ctx, s, snap, pose);
    });
    roll(ctx, tractor, snap, 0, hang - rear.r, tyre("rear", s.way + s.spin, hind));
    onSprings(() => {
      part(mudguard(night, s.lean < -0.3), -SHEET.x, -SHEET.y);
      ctx.drawImage(horn(pose === "horn", night), TRACTOR.horn[0] - 1, TRACTOR.horn[1] - 1);
    });
    roll(ctx, tractor, snap, TRACTOR.base, hang - front.r, tyre("front", s.way, fore));
    onSprings(() => {
      const rattle = snap(Math.sin(s.strokes * TAU * 1.5 + 1) * s.power * 0.6);
      TRACTOR.lamps.forEach(([x, y], i) => part(eye(hood, look, night), x - 1, y - 1 + (i ? rattle : -rattle)));
      if (!night || hood > 2) return;
      // the headlamps come on with the engine. (In the air there is nothing to be lit, only a moon to be smeared)
      const on = s.speed > 5 || s.air ? 1 - s.air * 1.5 : s.power < 0.1 ? 0 : s.strokes % 1 < 0.5 ? 0.9 : 0.3;
      if (on <= 0) return;
      ctx.globalAlpha = on;
      ctx.drawImage(beam(), TRACTOR.light[0] - BEAM.x, TRACTOR.light[1] - BEAM.y);
      ctx.globalAlpha = 1;
    });
  };

  /**
   * The shadow lies on the road, over hill and dale, from the wheels on the far side to a little in front of the near
   * ones. In the air tractor and wagon each have their own, which gets fainter and shorter the higher up they are.
   */
  const drawShades = (ctx, s, { cart, tractor }, snap) => {
    const shades = SHADES[s.night ? 1 : 0];
    const { long } = crew.plan;
    for (const [{ x, y }, from, to] of s.flight
      ? [
          [cart, 1, long + 3],
          [tractor, -18, 47],
        ]
      : [[cart, 1, long + GAP + 47]]) {
      const middle = x + (from + to) / 2;
      const near = s.flight || s.lift > 0 ? clamp(1 - (s.road(middle) - y) / 95, 0, 1) : 1;
      if (near < 0.05) continue;
      const half = Math.round(((to - from) / 2) * (0.6 + near * 0.4));
      let run = null; // columns side by side that are equally high and on the same ground are drawn as one
      const lay = ({ at, top, thick, wide, shade }) => {
        ctx.fillStyle = shade.color;
        ctx.globalAlpha = shade.much * near;
        ctx.fillRect(at, top, wide, thick);
      };
      for (let i = -half; i < half; i++) {
        const edge = half - Math.abs(i + 0.5);
        const thick = edge < 2 ? 3 : edge < 6 ? 6 : 9;
        const at = Math.round(middle) + i;
        if (at > s.edge) break;
        const top = snap(s.road(at + 0.5)) - (thick - 2);
        const shade = shades[Math.round(s.white(at) * (shades.length - 1))];
        if (run?.top !== top || run.thick !== thick || run.shade !== shade) {
          if (run) lay(run);
          run = { at, top, thick, shade, wide: 0 };
        }
        run.wide++;
      }
      if (run) lay(run);
      ctx.globalAlpha = 1;
    }
  };

  const draw = (ctx, state, snap) => {
    const s = complete(state);
    const vehicles = place(s, crew.plan.long);
    drawShades(ctx, s, vehicles, snap);
    if (s.dog && s.dog.behind >= DOG_LEAP / 2) drawDogOnRoad(ctx, s, vehicles.cart, snap);
    drawCart(ctx, s, vehicles.cart, snap);
    drawBar(ctx, s, vehicles, snap);
    drawTractor(ctx, s, vehicles.tractor, snap);
    drawLeaps(ctx, s, vehicles.cart, false);
  };

  return {
    /** From the wagon's rear end to the tip of the daisy. The lantern hangs out 14 farther, the hat is 72 high. */
    get length() {
      return crew.plan.long + GAP + NOSE;
    },

    /** Where the middle of passenger i's face belongs once they sit in the hay: [x, y] on the screen. */
    seatAt(i, state) {
      const { x, y } = crew.plan.seats[i];
      return onto(place(state, crew.plan.long).cart, x, y);
    },

    /**
     * A certain place: [x, y] on the screen.
     * @param {"smoke"|"light"|"bag"|"nose"|"tail"|"lantern"} which "light" = the headlamps, "bag" = the middle of the
     *   bag of seeds in the farmer's hands (thing("sack") in things.js), "nose" and "tail" = both ends, on the ground.
     * @param {import("./wagonPose.js").RideState} state
     */
    spotAt(which, state) {
      const { cart, tractor } = place(state, crew.plan.long);
      if (which === "tail") return onto(cart, 0, 0);
      if (which === "lantern") return onto(cart, WAGON.hook[0], WAGON.hook[1] + 12);
      return onto(tractor, ...{ smoke: TRACTOR.exhaust, light: TRACTOR.light, bag: BAG, nose: [NOSE, 0] }[which]);
    },

    /**
     * A jump, for `flight` in the state: see `jump` in wagonPose.js.
     * @param {import("./wagonPose.js").RideState} from The state when it takes off, …
     * @param {import("./wagonPose.js").RideState} to … and when it touches down. Both without a flight.
     * @param {{high?: number, tilt?: number}} [how]
     */
    jump: (from, to, how) => jump(from, to, crew.plan.long, how),

    /**
     * Everything, from the shadow on the road to the light of the headlamps.
     * @param {CanvasRenderingContext2D} ctx
     * @param {import("./wagonPose.js").RideState} state
     * @param {(v: number) => number} snap From the stage: onto the canvas's own pixels.
     */
    draw,

    /**
     * Smoke, dust, hay and feathers since the last call: once per frame, before the particles are moved on.
     * @param {ReturnType<import("../scene/particles.js").createParticles>} fx What is drawn behind the vehicle.
     * @param {import("./wagonPose.js").RideState} state
     * @param {number} dt
     * @param {ReturnType<import("../scene/particles.js").createParticles>} [near] A second set that is drawn in front
     *   of it: some of the dust, the hay and the snow. Without one, all of it is behind.
     */
    emit(fx, state, dt, near = fx) {
      const s = complete(state);
      dust.make(fx, near, s, place(s, crew.plan.long), crew, dt);
    },

    /** It starts all over again: `emit` forgets what has just happened. */
    reset: () => dust.reset(),

    /** Every cloud that it can make, as a list of functions that paint one each: for whoever has time to do it early. */
    clouds: (night) => dust.pictures(night),

    /**
     * What will be needed on the way, painted bit by bit: made for `lazily` in scene/journey.js. For whoever is there
     * by then; if somebody else comes along, the wagon is painted once more, which takes a moment.
     * @param {boolean} night
     * @returns {{work: (until?: number) => boolean}}
     */
    pictures(night) {
      const todo = dust.pictures(night);
      const later = (paint) => todo.push(paint);
      // a rehearsal, on a canvas that nobody sees: whatever is still missing for a moment like that is there afterwards
      const stage = makeCanvas(1, 1).getContext("2d");
      const usual = { x: 0, road: () => 0, way: 0, speed: 200, clock: 0, night, dog: { behind: 0 } };
      for (const moment of [
        ...[0.2, 0.4, 0.6, 0.8, 1].flatMap((snow) => [{ snow }, { snow, slip: 1 }]),
        ...[0, 1, 2, 3].map((i) => ({ snow: 1, landed: 0.05, clock: i / 13, farmer: "hold" })),
        ...[1, 0.7, 0.5, 0.3].map((left) => ({ strokes: 1 - left, power: 1, farmer: "horn", lean: -1 })),
      ])
        later(() => draw(stage, { ...usual, ...moment }, Math.round));
      for (const far of [false, true]) {
        for (const kind of ["rear", "front"]) {
          const step = (TAU * TYRES[kind].r) / TYRES[kind].holes / TURNS;
          for (let i = 0; i < TURNS; i++) later(() => tyre(kind, (i + 0.5) * step, { night, far }));
          later(() => tyre(kind, 0, { night, far, fast: true }));
        }
        for (let way = 0; way < 45; way += 0.6)
          for (const fast of [false, true]) later(() => wheel(way, { night, far, fast }));
      }
      for (const pose of ["drive", "tug0", "tug1", "horn", "wave0", "wave1", "hold", "brake", "lift", "throw"])
        for (const shut of [false, true]) later(() => farmer(pose, { night, shut }));
      for (let i = 0; i < 6; i++) later(() => animal("dog", "run", i, { night }));
      for (const look of ["ahead", "down", "back", "up"]) for (let i = 0; i < 4; i++) later(() => eye(i, look, night));
      // the big ones, and the snow on them
      const { plan } = crew;
      for (const [paint, most] of [
        [() => wagon(plan, "back", night), 4],
        [() => wagon(plan, "middle", night), 2],
        [() => wagon(plan, "front", night), 2],
        [() => body(night), 4],
        [() => mudguard(night), 4],
        [() => mudguard(night, true), 4],
        [() => farmer("drive", { night }), 4],
        [() => farmer("tug0", { night }), 4],
        [() => farmer("tug1", { night }), 4],
      ])
        for (let much = most; much >= 1; much--) later(() => paint() && snowOn(paint(), much, night));
      for (const eyes of [0, 1, 2]) later(() => cat(eyes, night));
      return {
        work(until = Infinity) {
          while (todo.length && performance.now() < until) todo.pop()();
          return !todo.length;
        },
      };
    },
  };
}
