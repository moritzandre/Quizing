/* ====================================================================
   FARM PAINTER — the still parts of the valley
   --------------------------------------------------------------------
   Framework-free. Paints the valley in layers for a given size, season and
   time of day, and reports where everything ended up. It works in small
   steps (`work(until)`), so the next season can be painted while the game is
   running and nobody notices.

   Sizes are in art pixels; `u` is the shorter screen side, `k` how big things
   are. Layers are MARGIN wider than the screen on either side, because the
   camera sways. All places are given on the layer they belong to, i.e. MARGIN
   further to the right than on the screen.

   What is made where: farmSky.js (sky, clouds), farmLand.js (hills, meadow),
   farmHouse.js, farmBarn.js, farmTree.js (the landmarks), farmYard.js (paths,
   pond, beds, and the stories of each season), farmBits.js (what moves).
   ==================================================================== */

import { clamp, makeCanvas, seeded, valueNoise } from "../scene/pixelTools.js";
import { barn, mill, sails } from "./farmBarn.js";
import {
  bends,
  cloudShadows,
  flakes,
  fogBanks,
  grassTufts,
  halo,
  hotAirBalloon,
  pinwheel,
  smokePuffs,
  swingFor,
  washingLine,
} from "./farmBits.js";
import { M, SHADE, at as toneAt, cast, develop, lampLight, mixColours, put, shadow, sheet } from "./farmBrush.js";
import { farmhouse } from "./farmHouse.js";
import { blades, hamlet, hill, hump, meadow, mountains, river, skyline, wood } from "./farmLand.js";
import { lookOf } from "./farmLooks.js";
import { paintCloud, paintSky, scatterStars } from "./farmSky.js";
import { crop, thing } from "./farmStandIns.js";
import { appleTree } from "./farmTree.js";
import { furnish, lampsOf, paintGround, ruler, shines, washingDay, yardFence } from "./farmYard.js";

const MARGIN = 16;

/** Sizes and lines everything else goes by. */
function plan(W, H, season, night) {
  const u = Math.min(W, H);
  const wide = W > u * 1.25;
  // on a wide screen the buildings leave the middle free, however high the window is
  const k = clamp(wide ? Math.min(u / 270, W / 480) : u / 270, 0.72, 1.6);
  const w = W + MARGIN * 2;
  const noise = valueNoise(seeded(12), 64);
  const part = (x) => (x - MARGIN) / W;
  const edge = H * 0.757;
  const weather = { snow: season.key === "snow", frost: season.key === "frost" };
  const look = lookOf(season.key, night);
  return {
    W,
    H,
    u,
    k,
    w,
    h: H + 6,
    wide,
    margin: MARGIN,
    night,
    season,
    weather,
    white: weather.snow || weather.frost, // the ground
    look,
    // Sun or moon, on the screen. On a phone the player's score lies over the top, so they stand below it.
    disc: [W * look.disc.x, wide ? H * look.disc.y : Math.min(130, H * 0.4) + u * (look.disc.y - 0.2)],
    noise,
    part,
    edge,
    z: (n) => Math.round(n * k),
    // where the land begins, far away
    backTop: skyline(
      w,
      (x) =>
        edge -
        u * (0.05 + 0.1 * hump(part(x), 0.27, 0.26) + 0.11 * hump(part(x), 0.76, 0.24) + 0.035 * noise(x / 40, 8)),
    ),
    // where the meadow in front of us ends: a gentle hump
    meadowTop: skyline(
      w,
      (x) => edge + u * (0.012 * Math.sin(part(x) * 5 + 0.6) - 0.012 * hump(part(x), 0.9, 0.35)) + noise(x / 9, 3) * 2,
    ),
  };
}

/* ---- the layers, from back to front: `{picture, y}`, y = the row where the picture begins ---- */

/** From which row on something is hidden by the land that begins at `top`, however the camera sways. */
const hiddenBy = (top) => Math.max(...top) + 6;

/** Develop a layer, but only as much of it as there is to be seen: it is drawn anew in every frame. */
function* layer(s, colours, air, hidden = s.h) {
  const first = Math.max(0, Math.floor(s.px.findIndex(Boolean) / s.w));
  return { picture: yield* develop(s, colours, { ...air, rows: [first, hidden] }), y: first };
}

function* paintAlps(scene) {
  const { H, u, w, look, colours } = scene;
  const s = sheet(w, H);
  const foot = Math.round(scene.edge);
  const rnd = seeded(18);
  const n = Math.max(4, Math.round(w / (u * 0.24)));
  const peaks = Array.from({ length: n }, (_, i) => {
    const x = ((i + 0.5 + (rnd() - 0.5) * 0.7) / n) * w;
    const f = scene.part(x);
    const h = u * (0.13 + 0.09 * hump(f, 0.36, 0.2) + 0.08 * hump(f, 0.68, 0.22) + rnd() * 0.07);
    return { x, h, w: h * (1.25 + rnd() * 0.5) };
  });
  yield* mountains(s, { peaks, foot, m: M.alp, seed: 18, snow: scene.white ? 0.75 : 0.32 });
  return yield* layer(s, colours, { far: look.air.alp }, hiddenBy(scene.backTop));
}

/** Which fields there are on the hills (see FIELDS in farmLand.js), the more often the more of them. */
const FIELDS = {
  blossom: ["meadow", "pasture", "bright", "lines", "ribs", "meadow", "lanes", "mown"],
  sunflower: ["meadow", "pasture", "bright", "lanes", "lines", "ribs", "mown", "pasture"],
  harvest: ["meadow", "ribs", "bright", "lanes", "lines", "mown", "lanes", "pasture"],
  snow: ["meadow", "pasture", "bright", "lanes", "lines", "mown", "meadow", "ribs"],
  rain: ["meadow", "pasture", "bright", "lanes", "lines", "pasture", "ribs", "mown"],
  wheat: ["meadow", "ribs", "bright", "lanes", "lines", "mown", "ribs", "bright"],
  mist: ["meadow", "ribs", "bright", "lanes", "lines", "pasture", "mown", "pasture"],
  frost: ["meadow", "pasture", "bright", "lanes", "lines", "mown", "ribs", "meadow"],
};

function* paintBack(scene) {
  const { H, u, w, look, colours, edge, white, backTop: top } = scene;
  const s = sheet(w, H);
  yield* hill(s, { top, foot: edge + 6, cx: w * 0.3, u, seed: 5, kinds: FIELDS[scene.season.key], size: 0.62 });
  const foot = (x) => top[clamp(Math.round(x), 0, w - 1)] + 2;
  const firs = white ? 0.7 : 0.3;
  wood(s, { foot, from: [w * 0.58, w * 0.86], rows: 3, r: u * 0.012, seed: 9, firs });
  wood(s, { foot, from: [w * 0.12, w * 0.3], rows: 2, r: u * 0.011, seed: 10, firs });
  yield;
  const { air } = look;
  const mist = (_, y) => (air.floor || 0) * clamp((y - (edge - u * 0.12)) / (u * 0.13), 0, 1);
  scene.farside = s;
  return yield* layer(s, colours, { far: air.back, mist }, Math.ceil(edge + 6));
}

function* paintHills(scene) {
  const { H, u, w, k, z, look, colours, part, edge, noise, white, night, season } = scene;
  const s = sheet(w, H);
  const kinds = FIELDS[season.key];
  const at = (list) => (x) => list[clamp(Math.round(x), 0, w - 1)];
  const left = skyline(w, (x) => edge + 5 - u * (0.262 * hump(part(x), -0.02, 0.5) + 0.02 * noise(x / 34, 2)));
  const right = skyline(w, (x) => edge + 5 - u * (0.29 * hump(part(x), 1.02, 0.52) + 0.02 * noise(x / 30, 5)));
  scene.slopes = [left, right];
  const foot = Math.ceil(edge + u * 0.05);
  const firs = white ? 0.8 : 0.22;
  yield* hill(s, { top: left, foot, cx: w * 0.04, u, seed: 21, kinds });
  wood(s, { foot: at(left), from: [-6, w * 0.16], rows: 3, r: u * 0.022, seed: 31, firs });
  yield;
  yield* hill(s, { top: right, foot, cx: w * 0.97, u, seed: 34, kinds });
  wood(s, { foot: at(right), from: [w * 0.84, w + 6], rows: 3, r: u * 0.022, seed: 33, firs });
  yield;

  scene.hillside = s;

  // the river comes through the valley between them; in the mist season it lies somewhere below the mist
  scene.riverGlints = [];
  if (!look.mist) {
    const course = [
      [0.53, -0.05, 0.004],
      [0.5, -0.035, 0.008],
      [0.54, -0.02, 0.012],
      [0.49, 0.014, 0.022],
    ].map(([x, y, r]) => [w * x, edge + u * y, u * r]);
    river(s, course, seeded(3));
    for (const [i, f] of [0.1, 0.35, 0.55, 0.8, 0.95].entries()) {
      const n = Math.min(2, Math.floor(f * 3));
      const [a, b, g] = [course[n], course[n + 1], f * 3 - n];
      scene.riverGlints.push([
        Math.round(a[0] + (b[0] - a[0]) * g + (i % 2 ? 3 : -2) * k),
        Math.round(a[1] + (b[1] - a[1]) * g),
        Math.max(1, a[2] * 0.6),
      ]);
    }
  }
  // and the hamlet lies beside it, where one looks between house and barn
  const lamps = [];
  const hx = scene.wide ? ruler(scene).x("l204") : Math.round(w * 0.42);
  const ground = (x) => (scene.wide ? at(scene.meadowTop)(x) - 2 : at(left)(x) + 2);
  scene.hamletLights = [];
  hamlet(
    s,
    hx,
    ground,
    k,
    (x, y, lw, lh) => {
      for (let j = 0; j < lh; j++)
        for (let i = 0; i < lw; i++) s.px[(y + j) * w + x + i] = night ? M.lamp + 2 : M.glass + 3;
      scene.hamletLights.push({ x, y, w: lw, h: lh });
      if (night) lamps.push({ x, y: y + 1, r: 5 * k, power: 0.5 });
    },
    white,
  );
  scene.hamletSmoke = ["winter", "autumn"].includes(season.time)
    ? [-12, 13].map((dx) => [hx + z(dx), Math.round(ground(hx + dx * k) - 8 * k)])
    : [];
  yield;
  const { air } = look;
  const mist = (_, y) => (air.floor || 0) * clamp((y - (edge - u * 0.14)) / (u * 0.15), 0, 1) ** 1.4;
  const glow = night ? lampLight(w, H, lamps) : undefined;
  return yield* layer(s, colours, { far: air.hills, mist, glow }, hiddenBy(scene.meadowTop));
}

/**
 * The windmill on the hill behind the barn: its tower, and the sails in every position. It looks over the roof, so that
 * the middle stays calm; on a phone it stands between the two houses.
 */
function* paintMill(scene) {
  const { look, colours, night, wide } = scene;
  const k = scene.k * (wide ? 0.92 : 1);
  const tower = mill({ ...scene, k });
  const to = ruler(scene);
  const [left, top] = wide
    ? [to.x("r434") - tower.ox, to.v(167) - tower.oy]
    : [to.x("r352") - tower.ox, to.v(207) - tower.oy];
  const far = (look.air.hills || 0) * (wide ? 0.75 : 0.55);
  const lamps = tower.places.windows.map((p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2, r: 12 * k, power: 0.6 }));
  const { w, h } = tower.sheet;
  yield;
  const picture = yield* develop(tower.sheet, colours, { far, glow: night ? lampLight(w, h, lamps) : undefined });
  yield;
  const wings = yield* sails({ ...scene, k });
  return {
    x: left,
    y: top,
    tower: picture,
    sails: yield* develop(wings.sheet, colours, { far }),
    size: wings.size,
    hub: [left + tower.places.hub[0], top + tower.places.hub[1]],
    long: Math.round(38 * k),
    top: [left + tower.places.top[0], top + tower.places.top[1]],
    windows: tower.places.windows.map((p) => ({ ...p, x: p.x + left, y: p.y + top })),
  };
}

/* ---- things that are set down ---- */

/** Lay a finished piece onto a layer, its corner at x/y. @returns {object} its places, on that layer */
function place(s, { sheet: piece, ox, oy, places }, x, y) {
  const [left, top] = [Math.round(x) - ox, Math.round(y) - oy];
  put(s, piece, left, top);
  const move = (p) => {
    if (!p || typeof p !== "object") return p;
    if (!Array.isArray(p)) return { ...p, x: p.x + left, y: p.y + top, ...(p.wreath && { wreath: move(p.wreath) }) };
    return typeof p[0] === "number" ? [p[0] + left, p[1] + top] : p.map(move);
  };
  return Object.fromEntries(Object.entries(places).map(([name, p]) => [name, move(p)]));
}

/** How much lamplight there is at a place, 0 … 1. */
const lampAt = (lamps, x, y) =>
  lamps.reduce(
    (all, l) =>
      Math.max(all, l.power * Math.max(0, 1 - Math.hypot((x - l.x) / l.r, (y - l.y) / (l.r * (l.flat || 1))))),
    0,
  );

/**
 * A picture of the library as it looks at a place. At night the lamps near it shine on it: then it has the colours of
 * the day again, only warmer. (Lamps themselves have to go on shining.)
 */
function relit(scene, of, name, x, y) {
  const { night, colours, warm, weather, lamps } = scene;
  const own = of(name, { ...weather, night, colours });
  const level = night ? Math.ceil(Math.min(1, lampAt(lamps, x, y) * 1.15) * 5) / 5 : 0;
  if (level < 0.25) return own;
  const key = `${name} ${level}`;
  scene.relit ??= new Map();
  if (!scene.relit.has(key)) {
    const c = makeCanvas(own.width, own.height);
    const ctx = c.getContext("2d");
    ctx.drawImage(own, 0, 0);
    ctx.globalAlpha = level * 0.85;
    ctx.drawImage(of(name, { ...weather, night: shines(name), colours: warm }), 0, 0);
    scene.relit.set(key, c);
  }
  return scene.relit.get(key);
}

/** The shade of a thing that is set down: right under it, and its own shape lying beside it. */
function shade(ctx, picture, x, y, color) {
  const { width: w, height: h } = picture;
  const c = makeCanvas(w, h);
  const own = c.getContext("2d");
  own.fillStyle = color;
  own.fillRect(0, 0, w, h);
  own.globalCompositeOperation = "destination-in";
  own.drawImage(picture, 0, 0);
  const [long, low] = SHADE;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.transform(1, 0, -long, -low, Math.round(x - w / 2) + h * long, y + h * low);
  ctx.drawImage(c, 0, 0);
  ctx.restore();
}

/** What stands in the beds: every plant with its pictures in the wind. */
function* plantBeds(scene) {
  const { beds, k } = scene;
  const rnd = seeded(97);
  const pictures = new Map(); // the same plant in the same light is only bent once
  const plants = [];
  for (const bed of beds) {
    for (
      let x = bed.x + bed.apart * (0.4 + rnd() * 0.3);
      x < bed.x + bed.w - bed.apart * 0.2;
      x += bed.apart * (0.94 + rnd() * 0.12)
    ) {
      const stage = rnd() < 0.36 ? 3 : 4;
      const y = bed.y + Math.floor(rnd() * 2.6);
      const own = relit(scene, (name, how) => crop(bed.crop, stage, how), `${bed.crop} ${stage}`, x, y - 10 * k);
      if (!pictures.has(own)) {
        const sheen = bed.crop === "wheat" ? 0.3 : 0;
        pictures.set(own, bends(own, own.height > 24 * k ? [-2, -1, 0, 1, 2] : [-1.2, 0, 1.2], true, sheen));
        yield;
      }
      const sway = pictures.get(own);
      plants.push({
        x: Math.round(x),
        y,
        left: Math.round(x - sway[0].width / 2),
        top: y - own.height + 2,
        sway,
        phase: x * 0.045,
      });
    }
  }
  return plants;
}

/** Of all the places where the water glitters, those that nothing stands in front of. */
function openWater(glints, s, things, front) {
  const isWater = (x, y) => {
    const c = toneAt(s, Math.round(x), y);
    return c >= M.water && c < M.water + 6;
  };
  const before = [
    ...things.filter((t) => !t.spot).map((t) => [t.x - t.wide / 2, t.y - t.high, t.wide, t.high]),
    ...front.map(({ left, top, picture, sway }) => {
      const { width, height } = picture || sway[0];
      return [left, top, width, height];
    }),
  ];
  return glints.filter(
    ([x, y, wide]) =>
      isWater(x - wide / 2 - 1, y) &&
      isWater(x + wide / 2 + 1, y) &&
      !before.some(([left, top, w, h]) => x + wide / 2 > left && x - wide / 2 < left + w && y > top && y < top + h),
  );
}

/** Long grass here and there on the meadow, but not in front of something that stands there. */
function plantTufts(scene, s, things) {
  const { meadowTop: top, H, w, k, white } = scene;
  const rnd = seeded(121);
  const kinds = grassTufts(scene);
  const tufts = [];
  for (let i = 0; i < (white ? 40 : 90) * ((w * (H - top[0])) / 32000); i++) {
    const x = Math.round(rnd() * w);
    const y = Math.round(top[clamp(x, 0, w - 1)] + 4 + rnd() * (H - top[0] - 8));
    const c = toneAt(s, x, y);
    if (
      c < M.grass ||
      c > M.grass + 4 ||
      things.some((t) => Math.abs(t.x - x) < t.wide / 2 + 5 && y < t.y + 1 && y > t.y - t.high)
    )
      continue;
    const sway = kinds[Math.floor(rnd() * kinds.length)];
    tufts.push({ left: x - Math.round(sway[0].width / 2), top: y - sway[0].height + 1, y, sway, phase: x * 0.045 + 1 });
  }
  return tufts.sort((a, b) => a.y - b.y).slice(0, Math.round(60 * k));
}

/* ---- the ground right in front of us, and everything on it ---- */

/**
 * Two layers: the ground with house, barn and tree on it, and `rail`: the fence of the pasture and whatever stands in
 * front of it. So animals can graze between the two.
 */
function* paintNear(scene) {
  const { H, h, u, w, k, z, look, colours, meadowTop: top, white, night, wide } = scene;
  const s = sheet(w, h);
  const rail = sheet(w, h);
  const to = ruler(scene);
  yield* meadow(s, { top, u, seed: 44, white, drifts: scene.season.key === "snow" });
  blades(s, { top, n: Math.round((w * u) / 90), seed: 45, white });
  yield;
  scene.widthOf = (key) => crop(key, 4, { ...scene.weather, night, colours }).width;
  yield* paintGround(s, rail, scene);
  yield;

  /* the three landmarks: farmhouse, barn, tree */
  const yard = to.v(230);
  const spots = {
    house: [to.x(wide ? "l58" : "l26"), yard],
    barn: [to.x("r384"), yard + z(2)],
    tree: [to.x(wide ? "l28" : "l4"), yard + z(6)],
  };
  const cottage = yield* farmhouse(scene);
  yield;
  const shed = yield* barn(scene);
  yield;
  const oak = yield* appleTree(scene);
  yield;
  const fence = wide && yardFence(scene);
  // first the shade they throw: onto the ground, but not onto each other
  const dark = new Uint8Array(w * h);
  const by = white ? 2 : 1;
  const [ox, oy] = [spots.tree[0] - oak.ox, spots.tree[1] - oak.oy];
  for (const c of oak.clumps)
    cast(s, c.front, Math.round(ox + c.x - c.mid), Math.round(oy + c.y - c.mid), spots.tree[1], dark, by);
  for (const [piece, [x, y]] of [
    [oak, spots.tree],
    [cottage, spots.house],
    [shed, spots.barn],
  ])
    cast(s, piece.sheet, x - piece.ox, y - piece.oy, y, dark, by);
  yield;
  if (!white) {
    // and it is darkest right at their feet
    shadow(s, spots.house[0] + z(56), spots.house[1] + z(1), z(74), z(7), 1);
    shadow(s, spots.barn[0] + z(34), spots.barn[1] + z(1), z(74), z(7), 1);
    shadow(s, spots.tree[0] + z(9), spots.tree[1] + z(2), z(36), z(6), 1);
  }
  scene.house = place(s, cottage, ...spots.house);
  scene.barn = place(s, shed, ...spots.barn);
  scene.tree = place(s, oak, ...spots.tree);
  scene.yard = yard;
  yield;
  if (fence) {
    const [fx, fy] = [to.x("l133") + fence.x, to.v(253) + fence.y];
    cast(s, fence.sheet, fx, fy, to.v(253), dark, by);
    put(s, fence.sheet, fx, fy);
    scene.pickets = fence.heads.map(([x, y]) => [x + fx, y + fy]);
    scene.picketed = { sheet: fence.sheet, x: fx, y: fy, foot: to.v(253) };
  }
  const line = washingDay(rail, scene);

  /* light: from the windows, the lanterns, and what else glows at night */
  const things = furnish(scene);
  const hang = swingFor(scene, scene.tree.swing);
  scene.lamps = night ? lampsOf(scene, things, hang) : [];
  const light = { far: look.air.near || 0, glow: night ? lampLight(w, h, scene.lamps) : undefined };
  yield;
  const near = yield* layer(s, colours, light);
  const behind = { picture: yield* develop(rail, colours, { ...light, rows: [to.v(190), to.v(262)] }), y: to.v(190) };
  yield;

  /* what lies around in the yard, and what stands in the beds */
  const front = yield* plantBeds(scene);
  const [ground, standing] = [near, behind].map(({ picture, y }) => {
    const ctx = picture.getContext("2d");
    ctx.translate(0, -y);
    return ctx;
  });
  const shadeColor = white ? "rgba(70,100,160,.35)" : night ? "rgba(8,20,34,.4)" : "rgba(24,52,28,.36)";
  scene.hot = [];
  scene.stoves = [];
  for (const [i, t] of things.entries()) {
    const turns =
      t.name === "pinwheel" &&
      pinwheel((paint, n) => relit(scene, (_, how) => paint(how.colours), `pinwheel ${n}`, t.x, t.y - 30));
    const picture = turns ? turns[0] : relit(scene, thing, t.name, t.x, t.y - (t.scarecrow ? 26 : 6) * k);
    Object.assign(t, { picture, wide: picture.width, high: picture.height });
    const [left, head] = [Math.round(t.x - picture.width / 2), t.spot === "hoist" ? t.y : t.y - picture.height + 2];
    if (t.hot) scene.hot.push([t.x - 3, head]);
    if (t.stove) scene.stoves.push([t.x + t.stove[0], t.y - t.stove[1]]);
    if (!t.spot) shade(ground, picture, t.x, t.y, shadeColor);
    if (t.spot === "crown") scene.stuck = { picture, x: left, y: head };
    else if (t.spot === "swing") hang.picture = picture;
    else if (t.front) front.push({ x: t.x, y: t.y, left, top: head, picture, turns });
    else {
      const { fence } = scene;
      const over = fence && !t.spot && head < fence.y && t.x > fence.x && t.x < fence.x + fence.w && t.y > fence.y;
      (over ? standing : ground).drawImage(picture, left, head);
    }
    if (i % 4 === 3) yield;
  }
  scene.front = front.sort((a, b) => a.y - b.y);
  scene.things = things;
  scene.floor = s;
  scene.railing = rail;
  const doll = things.find((t) => t.scarecrow);
  if (doll) {
    // both arms and the hat: no bird has ever been afraid of it
    const { x, y, high } = doll;
    scene.scarecrow = {
      x,
      y,
      high,
      perches: [
        [x - 11, y - 28],
        [x + 11, y - 28],
        [x, y - 41],
      ],
    };
  }
  scene.glints = openWater(scene.glints, s, things, front);
  yield;
  scene.tufts = plantTufts(scene, s, things);
  yield;
  scene.swing = hang;
  scene.washing = line && washingLine(scene, ...line);
  scene.rail = behind;
  scene.near = near;
  yield;

  /* the crown of the tree, clump by clump */
  scene.crown = [];
  for (const [i, c] of oak.clumps.entries()) {
    const [x, y] = [Math.round(ox + c.x - c.mid), Math.round(oy + c.y - c.mid)];
    const nearby = scene.lamps.map((l) => ({ ...l, x: l.x - x, y: l.y - y }));
    scene.crown.push({
      x,
      y,
      front: yield* develop(c.front, colours, { glow: night ? lampLight(c.front.w, c.front.h, nearby) : undefined }),
      back: yield* develop(c.back, colours),
      phase: i * 1.7,
      loose: 0.6 + (1 - c.lower) * 0.25,
    });
    if (i % 3 === 2) yield;
  }
  if (scene.stuck) scene.stuck.after = Math.min(6, scene.crown.length - 1);
}

/* ---- everything together ---- */

/** Clouds that are lit up from inside, for a thunderstorm far away. */
const FLASH = ["#ffffff", "#f3e6ff", "#cdb4ee", "#9a83cf", "#6f5fae"];

function* paint(scene) {
  const { look, night, season, k, z } = scene;
  scene.colours = mixColours(look, night);
  // how things look by lamplight
  if (night)
    scene.warm = mixColours({ ...look, light: { tint: "#ffcb80", bright: 0.8, shade: "#3a1f2c", dim: 0.3 } }, false);
  yield;
  scene.sky = yield* paintSky(scene, hiddenBy(scene.backTop));
  scene.stars = night ? scatterStars(scene, look.stars || 0) : [];
  scene.clouds = [];
  scene.lit = night && season.key === "wheat" ? [] : null;
  for (const [i, [cw, ch]] of (look.clouds?.shapes || []).entries()) {
    const seed = 60 + i * 7 + season.key.length;
    scene.clouds.push(paintCloud(cw * k, ch * k, look.clouds.tones, seed));
    yield;
    scene.lit?.push(paintCloud(cw * k, ch * k, FLASH, seed));
    yield;
  }
  scene.alps = yield* paintAlps(scene);
  yield;
  scene.back = yield* paintBack(scene);
  yield;
  scene.hills = yield* paintHills(scene);
  yield;
  scene.mill = yield* paintMill(scene);
  yield;
  yield* paintNear(scene);
  yield;
  scene.puffs = smokePuffs(scene, Math.ceil(12 * k));
  yield;
  if (["petals", "leaves", "mist"].includes(season.air)) scene.flakes = flakes(scene);
  if (season.key === "sunflower" && !night) scene.balloon = hotAirBalloon(scene);
  yield;
  // how far one sees a lantern glow: mist makes it bigger
  const r = z(season.air === "mist" ? 30 : 19);
  const glow = halo(r);
  scene.halos = scene.lamps
    .filter((l) => l.halo)
    .map((l) => ({ x: Math.round(l.x) - r, y: Math.round(l.y) - r, picture: glow, power: l.halo }));
  yield;
  if (season.air === "mist") scene.fog = yield* fogBanks(scene);
  else if (!night) scene.shadows = yield* cloudShadows(scene);
}

/**
 * Begin to paint the valley for a screen of W × H art pixels.
 *
 * Once it is finished, `valley` has everything farmLife.js needs, and the places others may want. They are given on the
 * near layer, i.e. `valley.margin` further to the right than on the screen; `y` is always where something stands.
 * - `beds` [{x, y, w, tall, crop, apart}], from back to front; `front`: every plant in them {x, y, left, top, sway}
 * - `pasture` {x, y, w, deep}: free ground for grazing, behind `fence` {x, y, w, high} with its `gate` [x, y] (there is
 *   no fence on a phone, where the pasture is in front of the barn)
 * - `pond` {x, y, rx, ry} and `jetty` [x, y]; `path` [[x, y] …] from the lower edge to the gate
 * - `house` {windows, lanterns, chimneys, roof, sill, sill2, door, steps, nest, post}, `barn` {door, windows, lanterns,
 *   hoist, vane, bell, silo, nests, perches}, `tree` {crown {x, y, rx, ry}, trunk, hole, swing, branch, ladder, perches}
 * - `pickets` [[x, y] …] the heads of the white fence, `scarecrow` {x, y, high, perches} (neither is there on a phone),
 *   `swing`, `washing`, `lamps`
 * - on the hills: `mill` {hub, long, top, windows}, `hamletLights`, `slopes` [left, right]: where the two nearest hills
 *   end, y for every x
 * - for whoever walks around (residentPlaces.js): `floor`, `railing`, `hillside` and `farside`, the near layer, the one
 *   with the fence, the two nearest hills and the one behind them as sheets of palette numbers; `things` with {name, x,
 *   y, wide, high, picture, front?, spot?}; `picketed` {sheet, x, y, foot}, the white fence
 * @param {number} W
 * @param {number} H
 * @param {import("./seasons.js").Season} season
 * @param {boolean} night
 * @returns {{valley: object, work: (until?: number) => boolean}} `work` goes on until that moment
 *   (performance.now()) and returns true once the picture is finished.
 */
export function startValley(W, H, season, night) {
  const valley = plan(W, H, season, night);
  const job = paint(valley);
  let done = false;
  return {
    valley,
    work(until = Infinity) {
      while (!done) {
        done = job.next().done;
        if (performance.now() > until) break;
      }
      return done;
    },
  };
}
