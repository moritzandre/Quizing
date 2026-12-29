import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { FARM_SEQUENCES, RIDE } from "../../lib/farmSounds.js";
import { DEPARTURE, LAUNCH, SEATS } from "../../lib/launch.js";
import { createCrew } from "../scene/journey.js";
import { createCrowd } from "./rideCrew.js";
import {
  AT_EASE,
  AT_REST,
  BEATS,
  IN_SIGHT,
  THROW,
  actAt,
  arrivalAt,
  bagAt,
  layDrive,
  leapAt,
  restAt,
  risen,
  sitsAt,
} from "./rideMoves.js";
import { TIMES, isUpright, layRoad } from "./rideRoad.js";
import { sunPlace } from "./rideSky.js";
import { laySummer } from "./rideSummer.js";
import { wagonPlan } from "./wagonArt.js";
import { createDust } from "./wagonDust.js";
import { GAP, LEAP, NOSE, complete, onto, place } from "./wagonPose.js";

const FRAME = 1 / 60;
const SCREENS = {
  tv: { W: 480, H: 270 },
  low: { W: 427, H: 227 },
  huge: { W: 768, H: 432 },
  tablet: { W: 256, H: 341 },
  phone: { W: 195, H: 422 },
  smallPhone: { W: 180, H: 320 },
  lyingPhone: { W: 422, H: 195 },
};
/** All the numbers of players there can be on the wagon. */
const CREWS = Array.from({ length: SEATS + 1 }, (_, n) => n);
/** So many players, each in a colour of their own: by that they can be told apart. */
const players = (n) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, color: `#${(0x305070 + i * 0x0a0b0c).toString(16)}` }));

/* ---- the choreography ---- */

describe("the timetable", () => {
  it("is the one that the sounds are composed to", () => {
    expect(RIDE).toMatchObject(TIMES);
    expect(TIMES.end).toBe(LAUNCH);
  });

  it("has a stroke of the engine wherever one is to be heard", () => {
    const heard = FARM_SEQUENCES.launch.filter((s) => s.of === "engine").map((s) => s.start);
    const bang = TIMES.coughs[1] + 0.5; // (that one is another sound …
    const whirrs = (at) => at >= TIMES.jump && at < TIMES.land; // … and in the air they all are a single one)
    const seen = BEATS.filter((at) => Math.abs(at - bang) > 0.01 && !whirrs(at));
    expect(seen).toHaveLength(heard.length);
    heard.sort((a, b) => a - b).forEach((at, i) => expect(seen[i]).toBeCloseTo(at, 5));
  });

  it("lets the hay rustle when somebody lands in it (if there are five of them; others come in between)", () => {
    RIDE.hay.forEach((at, i) => expect(leapAt(i, RIDE.hay.length) + LEAP).toBeCloseTo(at, 5));
  });
});

describe.each(Object.entries(SCREENS))("the way on a %s", (_, { W, H }) => {
  const sun = sunPlace({ W, H, u: Math.min(W, H) });
  const drive = layDrive({ W, H }, layRoad({ W, H }), sun);
  const planFor = (n) => wagonPlan(n, isUpright({ W, H }));
  /** Where tractor and wagon for n players are at second t. */
  const during = (n) => {
    const { long } = planFor(n);
    const length = long + GAP + NOSE;
    const goal = { x: Math.round(Math.min((W - length) / 2, W - length - 4)), y: Math.round(H * 0.91) };
    return (t) => {
      if (t < TIMES.land) return place(drive.stateAt(t, { long, length }, goal), long);
      const own = arrivalAt(t - TIMES.land, W);
      return place({ ...own, x: goal.x + own.x, road: () => goal.y + risen(t, H) }, long);
    };
  };
  const numbers = ({ cart, tractor }) => [cart.x, cart.y, tractor.x, tractor.y, cart.a * 60, tractor.a * 60];
  const most = (list) => Math.max(...list.map(Math.abs));

  it("never jumps from one picture to the next, and is smooth in the air", () => {
    for (const n of [0, 5, 8, 12]) {
      const at = during(n);
      let [before, pace] = [numbers(at(0)), null];
      for (let t = FRAME; t < TIMES.end + 1; t += FRAME) {
        const now = numbers(at(t));
        const step = now.map((v, i) => v - before[i]);
        if (most(step) > H * 0.034 + 1) expect.fail(`${most(step)} px at ${t} s, ${n} players`);
        if (t > TIMES.jump + 0.05 && t < TIMES.land && most(step.map((v, i) => v - pace[i])) > 0.9)
          expect.fail(`a jolt at ${t} s, ${n} players`);
        [before, pace] = [now, step];
      }
    }
  });

  it("hangs in front of the giant sun, and everybody is in it", () => {
    for (const n of [0, 5, 8, 12]) {
      const { long, seats } = planFor(n);
      const { cart, tractor } = during(n)((TIMES.jump + TIMES.land) / 2);
      const middle = (cart.x + onto(tractor, NOSE, 0)[0]) / 2;
      expect(Math.abs(middle - sun.x)).toBeLessThan(W * 0.06);
      // (the longest wagons are a little longer than the smallest suns are wide)
      for (const [x, y] of [...seats.map((seat) => onto(cart, seat.x, seat.y)), onto(cart, long, -30)])
        expect(Math.hypot(x - sun.x, y - sun.y)).toBeLessThan(sun.r * 1.35);
      // and where a phone is too narrow for the wagon, it is not the players who are cut off
      expect(Math.min(...seats.map((seat) => onto(cart, seat.x, seat.y)[0] - 8), 0)).toBe(0);
    }
  });

  it("takes a long breath there before the valley comes up, and that comes little by little", () => {
    const hangs = drive.stateAt(IN_SIGHT, { long: 84, length: 84 + GAP + NOSE }, { x: 0, y: H * 0.91 }).flight;
    expect(hangs.air).toBe(1);
    expect(IN_SIGHT - TIMES.jump).toBeGreaterThan(0.7);
    expect(risen(IN_SIGHT, H)).toBeGreaterThan(H * 0.85); // (all that sticks out of the ground is not as high as that)
    for (let t = IN_SIGHT; t < TIMES.land; t += FRAME)
      expect(risen(t, H) - risen(t + FRAME, H)).toBeLessThan(H * 0.045);
  });

  it("loses nobody at the edge of the screen on the hill and in the air, if the wagon fits on it at all", () => {
    for (const n of CREWS.slice(1)) {
      const { long, seats } = planFor(n);
      if (long + GAP + NOSE + 8 > W) continue;
      const at = during(n);
      for (let t = TIMES.winter; t < TIMES.end; t += 0.05) {
        const { cart, tractor } = at(t);
        // (where it comes down it has to roll on a little, and on a phone that costs the last one half a second)
        const out = t > 10.2 && t < TIMES.brake[0] ? 16 : 5;
        const last = Math.min(...seats.map(({ x, y }) => onto(cart, x, y)[0]));
        if (last < -out) expect.fail(`the last one of ${n} is at ${last} at ${t} s`);
        const nose = onto(tractor, NOSE, 0)[0];
        if (nose > W) expect.fail(`the nose is at ${nose} at ${t} s, ${n} players`);
      }
    }
  });

  it("doesn't leave the dog behind, whose paws never slide", () => {
    for (const n of [0, 12]) {
      const { long } = planFor(n);
      const vehicle = { long, length: long + GAP + NOSE };
      const goal = { x: 20, y: H * 0.91 };
      const road = layRoad({ W, H });
      let before = null;
      for (let t = TIMES.go - 0.1; t < TIMES.summer; t += FRAME) {
        const { x, dog } = drive.stateAt(t, vehicle, goal);
        const place = x + road.cameraAt(t).x - dog.behind;
        if (dog.behind <= 0) break;
        if (before !== null) {
          if (place < before - 0.01) expect.fail(`it slides back at ${t} s, ${n} players`);
          if (place - before > 14) expect.fail(`it leaps ${place - before} px at ${t} s, ${n} players`);
          if (dog.pose === "bark") expect(place - before).toBeLessThan(0.01); // it can't believe it
        }
        before = place;
      }
      expect(drive.stateAt(TIMES.summer, vehicle, goal).dog.behind).toBe(0);
    }
  });

  it("shows the dog barking when it is to be heard", () => {
    const vehicle = { long: 84, length: 84 + GAP + NOSE };
    for (const at of RIDE.barks)
      expect(drive.stateAt(at, vehicle, { x: 20, y: H * 0.91 }).dog.pose, `at ${at} s`).toBe("bark");
  });

  it("knows where the road is white, so that the shadow is blue there and nowhere else", () => {
    const { long } = planFor(8);
    const vehicle = { long, length: long + GAP + NOSE };
    /** How white it is under both ends of the vehicle. */
    const under = (t) => {
      const { x, white } = complete(drive.stateAt(t, vehicle, { x: 20, y: H * 0.91 }));
      return [x, x + vehicle.length].map(white);
    };
    expect(under(0)).toEqual([0, 0]);
    expect(under(TIMES.autumn + 0.5)).toEqual([0, 0]);
    expect(under(TIMES.winter)).toEqual([0, 1]); // the tractor gets there first
    // (on a phone the hill is so short that the end of the wagon is still among the last leaves)
    expect(under(TIMES.jump - FRAME)).toEqual([isUpright({ W, H }) ? expect.any(Number) : 1, 1]);
    expect(under(TIMES.land - FRAME)).toEqual([0, 0]); // and there it is spring
    // in the valley, the season says so
    expect([0, 0.35, 0.7].map((snow) => complete({ snow }).white(9))).toEqual([0, 1, 1]);
  });

  it("ends with a bag of seeds that leaves the picture at the top, in the middle", () => {
    const top = [W / 2, -0.2 * Math.min(W, H)];
    const last = bagAt(THROW - 0.001, [W * 0.6, H * 0.7], top);
    expect(Math.abs(last.x - W / 2)).toBeLessThan(1);
    expect(last.y).toBeLessThan(-20);
    expect(last.seed.y).toBeLessThan(last.y); // that is what comes down again as the first round
    expect(bagAt(THROW, [0, 0], top)).toBeNull();
    expect(TIMES.seeds + THROW).toBeLessThan(TIMES.end);
  });
});

// (phones don't play the sounds of the ride)
describe.each(["tv", "low", "huge"])("what passes by on a %s", (screen) => {
  const { W, H } = SCREENS[screen];
  const road = layRoad({ W, H });
  /** Where on the screen something beside the road is, and where a sound comes from: 0 = left, 1 = right. */
  const seen = (x, t) => (x - road.cameraAt(t).x) / W;
  const heard = ({ start, dur, pan: [from, to] }, t) => (1 + from + ((to - from) * (t - start)) / dur) / 2;

  it("is to be heard where it is to be seen", () => {
    const { hives } = laySummer({ u: Math.min(W, H) }, { road, line: () => 0 });
    const places = { bees: hives.reduce((sum, { x }) => sum + x, 0) / hives.length, wind: road.at.autumn };
    for (const [what, x] of Object.entries(places)) {
      const sound = FARM_SEQUENCES.launch.find(({ start, pan }) => pan && start === RIDE[what]);
      for (let t = sound.start; t <= sound.start + sound.dur; t += 0.05)
        expect(Math.abs(heard(sound, t) - seen(x, t)), `the ${what} at ${t} s`).toBeLessThan(0.15);
    }
  });
});

describe("the end of the way", () => {
  it("is where the wagon is parked", () => {
    for (const { W } of Object.values(SCREENS))
      for (const s of [TIMES.end - TIMES.land, AT_REST]) {
        const state = arrivalAt(s, W);
        for (const key of ["x", "way", "speed", "pan", "lift", "slip", "power"]) expect(state[key]).toBeCloseTo(0, 5);
        expect(Math.abs(state.lean)).toBeLessThan(s < AT_REST ? 0.05 : 1e-4);
        // (the farmer still waves when round 1 begins, and then he sits down)
        expect(state).toMatchObject({ farmer: s < AT_REST ? "wave" : "idle", dog: { behind: 0 } });
      }
    expect(risen(TIMES.end, 270)).toBeLessThan(0.01);
  });

  it("finds everybody at ease", () => {
    for (const i of CREWS) {
      const [before, after] = [actAt(12.6, i, 0.5), actAt(12.61, i, 0.5)];
      expect(after).toEqual(AT_EASE);
      expect(before.legs).toBe(AT_EASE.legs);
      for (const key of ["x", "y", "hat"]) expect(Math.abs(before[key])).toBeLessThan(0.3);
    }
  });
});

describe("everybody", () => {
  /** Nobody gets anywhere in no time. The most they do is to fall back into the hay when the wagon lands. */
  const neverJerks = (at, from, to) => {
    let before = at(from);
    for (let t = from + FRAME; t < to; t += FRAME) {
      const act = at(t);
      for (const key of ["x", "y", "hat"])
        if (Math.abs(act[key] - before[key]) > 3) expect.fail(`${key}: ${before[key]} to ${act[key]} at ${t} s`);
      before = act;
    }
  };

  it("sits in the hay when it sets off, also whoever has only just come", () => {
    for (const n of CREWS) for (let i = 0; i < n; i++) expect(leapAt(i, n) + LEAP).toBeLessThanOrEqual(TIMES.go);
    const station = {
      platform: { x0: 10, x1: 150 },
      rows: { back: 202, front: 208 },
      crewAt: (i) => ({ x: 140 - i * 11, y: i % 2 ? 202 : 208 }),
    };
    for (const n of CREWS)
      for (const late of [9, 0.2, 1, 2, 2.4, 2.9]) {
        const crew = createCrew(() => () => {}, wagonPlan);
        const crowd = createCrowd(crew);
        crowd.at(station, false);
        crew.set(players(n));
        for (let clock = 0; clock < 1; clock += FRAME) crowd.step(FRAME, clock, null);
        for (let t = 0; t < TIMES.go; t += FRAME) {
          if (t >= late) crew.set(players(Math.min(SEATS, n + 1)));
          crowd.step(FRAME, 1 + t, t);
        }
        for (const { i } of crew.list) expect(crowd.jumped(i, TIMES.go)).toBeGreaterThan(LEAP - 1e-9);
      }
  });

  it("is on the move from the horn to the end", () => {
    const plan = wagonPlan(12);
    for (const i of plan.seats.keys()) neverJerks((t) => actAt(t, i, sitsAt(plan, i), 1), TIMES.go, 13);
  });

  it("has something to do in the valley, but not all the time", () => {
    for (const i of [0, 5, 11]) {
      const joy = { from: 60, to: 61.4 };
      neverJerks((t) => restAt(t, i, { joy }), 0, 90);
      const calm = Array.from({ length: 900 }, (_, k) => restAt(k / 10, i) === AT_EASE).filter(Boolean).length;
      expect(calm).toBeGreaterThan(500);
      expect(calm).toBeLessThan(890);
      expect(restAt(60.5, i, { joy }).arms.every((arm) => arm > 0.5)).toBe(true);
    }
  });
});

describe("fresh hay", () => {
  it("comes in a cloud as soon as another row is needed, or one less", () => {
    const dust = createDust();
    const state = complete({ x: 40, road: () => 200, way: 0, speed: 0 });
    /** Are there clouds when so many are on it? */
    const flies = (n) => {
      let much = 0;
      const fx = { add: () => much++ };
      const plan = wagonPlan(n);
      dust.make(fx, fx, state, place(state, plan.long), { list: [], plan }, FRAME);
      return much > 30;
    };
    expect([4, 4, 5, 8, 4, 0].map(flies)).toEqual([false, false, true, false, true, false]);
    dust.reset(); // it is somewhere else now
    expect(flies(8)).toBe(false);
  });
});

/* ---- a whole evening, on a canvas that nobody sees ---- */

// (it takes a second or two to paint what a game needs, and on a busy machine more than that)
describe("an evening on the farm", { timeout: 40000 }, () => {
  let now = 0; // ms on the simulated clock
  let effort = 0; // how much later it is after each look at it (painters take one after every few strokes) …
  let spent = 0; // … and how much that has been in this picture
  let next = null; // what wants to be drawn next
  let night = false;
  let still = false;
  const odd = []; // calls with a number that isn't one: a browser just draws nothing then, and nobody notices
  let seen = []; // whose face has been drawn on the scene's canvas in this picture, and where: [colour, x, y]
  let sky = null; // what has been drawn first of all, behind everything else
  const watching = new Set(); // whoever wants to know when size or theme change
  let sheet; // the scene's canvas
  let close;
  let attach;
  let cue; // emitCue

  /** A canvas that puts up with everything and shows nothing. It only knows where on it something is drawn. */
  class Canvas {
    constructor() {
      // (the wagon in the yard is painted on a canvas of its own, and that is copied: `faces` = who is on this one)
      Object.assign(this, { width: 1, height: 1, style: {}, faces: [] });
    }
    getContext() {
      if (this.ctx) return this.ctx;
      let m = [1, 0, 0, 1, 0, 0];
      const kept = [];
      const times = (g, h, i, j, k, l) => {
        const [a, b, c, d, e, f] = m;
        m = [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
      };
      const empty = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      const call =
        (name) =>
        (...args) => {
          if (args.some((v) => typeof v === "number" && !Number.isFinite(v))) odd.push(`${name}(${args.join()})`);
        };
      const known = {
        canvas: this,
        save: () => kept.push(m),
        restore: () => (m = kept.pop()),
        setTransform: (...to) => (m = to),
        getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }),
        translate: (x, y) => times(1, 0, 0, 1, x, y),
        scale: (x, y) => times(x, 0, 0, y, 0, 0),
        rotate: (a) => times(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0),
        getImageData: (x, y, w, h) => empty(w, h),
        createImageData: empty,
        clearRect: () => (this.faces = []),
        drawImage: (picture, ...at) => {
          call("drawImage")(...at);
          if (this !== sheet) return;
          sky ??= picture;
          const [x, y, wide] = at;
          const size = wide / picture.width;
          for (const [who, u, v] of picture.faces) known.face(who, x + u * size, y + v * size);
        },
        /** Somebody's face is drawn here. */
        face: (color, x, y) => {
          const who = [color, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
          (this === sheet ? seen : this.faces).push(who);
        },
      };
      this.ctx = new Proxy(known, { get: (_, name) => (name in known ? known[name] : call(name)) });
      return this.ctx;
    }
  }
  class Watch {
    constructor(tell) {
      watching.add((this.tell = tell));
    }
    observe() {}
    disconnect() {
      watching.delete(this.tell);
    }
  }

  // For most of it these sizes will do: a new country has to be painted for every game, and that takes its time.
  const UPRIGHT = { W: 160, H: 240 };
  const WIDE = { W: 300, H: 160 };

  /** The page gets another size or theme, or is opened anew. */
  const show = ({ W, H }, { dark = false, anew = false } = {}) => {
    night = dark;
    if (anew) {
      close?.();
      sheet = new Canvas();
    }
    sheet.parentElement = { clientWidth: W * 2, clientHeight: H * 2 };
    if (anew) close = attach(sheet);
    else for (const tell of [...watching]) tell();
  };

  /** Where everybody's face is, in art pixels (2 × 2 on this page): {colour: [x, y]}. */
  const faces = () => {
    const sub = sheet.width / Math.ceil(sheet.parentElement.clientWidth / 2);
    return Object.fromEntries(seen.map(([color, x, y]) => [color, [x / sub, y / sub]]));
  };
  /** Lets the clock run on for some seconds, with so many pictures in each of them. @returns {object} See `faces`. */
  const play = (seconds, fps = 10, look = () => {}) => {
    for (let k = 1; k <= seconds * fps; k++) {
      now += Math.max(1000 / fps, spent);
      const draw = next;
      [next, seen, sky, spent] = [null, [], null, 0];
      draw?.(now);
      look(k / fps);
    }
    return faces();
  };
  /** How far somebody has got from one picture to another one. */
  const far = (a, b) =>
    Math.max(0, ...Object.keys(a).map((who) => Math.hypot(...a[who].map((v, i) => v - b[who]?.[i]))));
  /** So far it can be in the same place: they hop about on the platform, and the camera looks around in the valley. */
  const SAME = 14;

  /** Between two games. Nobody is there any more. */
  const goHome = () => {
    cue("here", { n: 0, home: true });
    expect(play(1)).toEqual({});
  };
  /** Everybody waits at the station. */
  const gather = (n) => {
    cue("crew", players(n));
    cue("here", { n: DEPARTURE });
    return play(4);
  };
  /** A game that goes on in its first round, without a ride. */
  const resume = (n) => {
    cue("crew", players(n));
    cue("here", { n: 0 });
    return play(3);
  };

  beforeAll(async () => {
    vi.stubGlobal("HTMLCanvasElement", Canvas);
    vi.stubGlobal("MutationObserver", Watch);
    vi.stubGlobal("ResizeObserver", Watch);
    vi.stubGlobal("document", {
      createElement: () => new Canvas(),
      documentElement: { dataset: {}, classList: { contains: (name) => ({ dark: night, still })[name] ?? false } },
    });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: still }) });
    vi.stubGlobal("performance", { now: () => now + (spent += effort) });
    vi.stubGlobal("requestAnimationFrame", (draw) => ((next = draw), 1));
    vi.stubGlobal("cancelAnimationFrame", () => (next = null));
    vi.resetModules();
    vi.doMock("../pixelFace.js", async (load) => ({
      ...(await load()),
      faceOf: (color) => (ctx, x, y) => ctx.face(color, x, y),
    }));
    ({ emitCue: cue } = await import("../../lib/cues.js"));
    ({ attachFarm: attach } = await import("./farmScene.js"));
    show(UPRIGHT, { anew: true });
  });
  afterEach(() => {
    effort = 0;
    expect(odd.splice(0).slice(0, 3)).toEqual([]);
  });
  afterAll(() => {
    vi.doUnmock("../pixelFace.js");
    vi.unstubAllGlobals();
  });

  it.each([
    ["smallPhone", 5, false],
    ["lyingPhone", 12, true],
  ])("everybody gets from the platform to the yard on a %s, and nobody jumps or gets lost", (screen, n, dark) => {
    show(SCREENS[screen], { dark });
    goHome();
    let before = gather(n);
    const steady = (s) => {
      expect(seen).toHaveLength(n);
      const after = faces();
      expect(Object.keys(after)).toHaveLength(n);
      if (far(after, before) > SCREENS[screen].H * 0.034 + 6) expect.fail(`${far(after, before)} px at ${s} s`);
      before = after;
    };
    play(5, 60, steady);
    cue("launch");
    play(LAUNCH, 60, steady);
    cue("warp", { n: 0 });
    const parked = play(2, 60, steady);
    expect(far(play(20), parked)).toBeLessThan(SAME); // and there they stay
  });

  it("the ride goes by the clock, however few pictures there are of it", () => {
    show(UPRIGHT);
    goHome();
    gather(4);
    cue("launch");
    const often = Array.from({ length: LAUNCH }, () => play(1, 30));
    goHome();
    gather(4);
    cue("launch");
    for (const there of often) expect(far(play(1, 1), there)).toBeLessThan(7);
  });

  it("a slow device that has only just come gets everything painted in time", () => {
    goHome();
    effort = 1; // about five times slower than the laptop on which this has been written
    show(SCREENS.phone, { dark: true });
    gather(8);
    cue("launch");
    play(0.1, 30); // (the station can't wait any longer)
    let worst = 0;
    play(9.2, 30, () => (worst = Math.max(worst, spent)));
    expect(worst).toBeLessThan(45);
  });

  it("and where frames are rare, painting takes its part of the time, so that it is finished before they set off", () => {
    goHome();
    effort = 1;
    show(SCREENS.phone);
    gather(8);
    play(50, 6);
    cue("launch");
    let worst = 0;
    play(IN_SIGHT, 6, () => (worst = Math.max(worst, spent)));
    expect(worst).toBeLessThan(10); // (that is only what it takes to look at the clock now and then)
  });

  it("the ride begins again if the host comes back, and can be cut short", () => {
    show(UPRIGHT);
    goHome();
    const parked = resume(5);
    goHome();
    const waiting = gather(5);
    expect(far(waiting, parked)).toBeGreaterThan(SAME * 2);
    for (const s of [2, 6, 10.3]) {
      cue("launch");
      play(s);
      cue("here", { n: DEPARTURE });
      expect(far(play(3), waiting), `after ${s} s`).toBeLessThan(SAME);
    }
    for (const s of [1.3, 6, 10.75]) {
      cue("launch");
      play(s, 20);
      cue("here", { n: 0 }); // from now on the wagon stands in the yard, also if it has just landed
      cue("warp", { n: 0 });
      expect(far(play(0.1), parked), `after ${s} s`).toBeLessThan(SAME);
      expect(far(play(3), parked), `after ${s} s`).toBeLessThan(SAME);
      gather(5);
    }
  });

  it("whoever comes during the countdown rides along, and the first round may be a little early", () => {
    show(UPRIGHT);
    goHome();
    const parked = resume(5);
    goHome();
    gather(3);
    cue("launch");
    play(1);
    cue("crew", players(4));
    play(1.7);
    cue("crew", players(5)); // that one is too late to jump
    for (const s of [0.5, 4, 3, 1]) {
      play(s);
      expect(seen).toHaveLength(5);
    }
    let before = faces(); // 11.2 s
    cue("here", { n: 0 });
    play(3, 60, () => {
      expect(far(faces(), before)).toBeLessThan(8);
      before = faces();
    });
    expect(far(before, parked)).toBeLessThan(SAME);
  });

  it("whoever tunes in on the way waits until the first round, and later ones don't need a ride", () => {
    show(UPRIGHT);
    goHome();
    const waiting = gather(5);
    expect(far(play(9), waiting)).toBeLessThan(SAME);
    cue("here", { n: 0 });
    const parked = play(4);
    expect(far(parked, waiting)).toBeGreaterThan(SAME * 2);
    cue("here", { n: 3 });
    expect(far(play(3), parked)).toBeLessThan(SAME);
    cue("warp", { n: 4 });
    expect(far(play(4), parked)).toBeLessThan(SAME);
  });

  it("whoever goes on with a game doesn't wait for a season because of a station that nobody will see", () => {
    goHome();
    effort = 6;
    show(WIDE);
    play(20); // (now the station for the next game is being painted once more)
    resume(5);
    play(40);
    const { dataset } = document.documentElement;
    const before = dataset.season;
    let waited = 0;
    cue("warp", { n: 1 });
    for (; dataset.season === before && waited < 20; waited += 0.1) play(0.1);
    expect(waited).toBeLessThan(2); // (a gust that can begin at once is in the middle of the picture by then)
  });

  it("the ride goes on in another size and by night, but not after a visit to another edition", () => {
    show(UPRIGHT);
    goHome();
    const parked = resume(5);
    goHome();
    const waiting = gather(5);
    cue("launch");
    play(4);
    show(WIDE, { dark: true });
    play(5.8);
    expect(seen).toHaveLength(5);
    show(UPRIGHT); // high up in the air
    play(0.4);
    expect(seen).toHaveLength(5);
    expect(far(play(5), parked)).toBeLessThan(SAME);

    goHome();
    gather(5);
    cue("launch");
    play(5);
    close();
    expect(next).toBeNull();
    now += 2000;
    show(UPRIGHT, { anew: true });
    expect(far(play(2), waiting)).toBeLessThan(SAME); // there they wait with whoever has only just tuned in
    cue("here", { n: 0 });
    expect(far(play(4), parked)).toBeLessThan(SAME);
  });

  it("nobody has to hold their breath when night falls at the station, or day breaks on the way", () => {
    show(UPRIGHT);
    goHome();
    let before = gather(5);
    effort = 1; // (see above)
    /** Goes on for some seconds. No picture may take too long, and nobody may jump. @returns {object} The sky then. */
    const calmly = (seconds) => {
      play(seconds, 60, (s) => {
        if (spent > 45) expect.fail(`a picture takes ${spent} ms, ${s} s later`);
        if (far(faces(), before) > 14) expect.fail(`somebody jumps ${far(faces(), before)} px, ${s} s later`);
        before = faces();
      });
      return sky;
    };
    const day = calmly(0.5);
    show(UPRIGHT, { dark: true });
    expect(calmly(0.1)).toBe(day); // until everything is painted for the night
    const dark = calmly(8);
    expect(dark).not.toBe(day);
    show(UPRIGHT);
    calmly(0.1);
    show(UPRIGHT, { dark: true }); // no, it was fine the way it was
    expect(calmly(1)).toBe(dark);

    cue("launch");
    const spring = calmly(3.4);
    show(UPRIGHT);
    expect(calmly(0.1)).toBe(spring);
    const landed = calmly(7.6);
    expect(calmly(8)).not.toBe(landed); // and then the sun shines on the farm
  });

  it("is only two pictures if nothing should move", () => {
    still = true;
    cue("crew", players(5));
    cue("here", { n: DEPARTURE });
    show(UPRIGHT, { anew: true });
    const waiting = faces();
    expect(Object.keys(waiting)).toHaveLength(5);
    seen = [];
    cue("launch");
    expect(seen).toEqual([]);
    cue("here", { n: 0 });
    expect(Object.keys(faces())).toHaveLength(5);
    expect(far(faces(), waiting)).toBeGreaterThan(SAME * 2);
    expect(next).toBeNull();
    still = false;
  });
});
