/* ====================================================================
   WHERE EVERYTHING LIES IN THE BROADCAST PICTURE
   --------------------------------------------------------------------
   The picture is laid out in the pixels of the stream: 1920 × 1080, or
   1080 × 1920 for people who hold their phone upright. The page inside of
   OBS draws it (components/show/Picture.jsx), and the studio shows it in
   small and says where the cameras belong. Both ask here.

   What the numbers go by:
   - What has to be read stays clear of the edges (SAFE): Twitch's player lays
     its buttons there, and a tall chat covers the lower third of an upright
     picture. A face may be covered for a moment, a name or a score may not.
     So names stand above the cameras, and the cameras reach further down.
   - The line that tells the chat what to type has a place of its own, and it
     never depends on what is asked.
   - Everything lies on a grid of 4 pixels, like the scenery's own pixels and
     like the blocks a stream is made of.
   - A camera's hole is exactly 16:9, in steps of 64 × 36, so that a camera
     fits into it without a gap at the edge.
   - Nobody changes places: the order is the one of the scoreboard.

   Pure and framework-free.
   ==================================================================== */

import { MOST_PLAYERS } from "./payload.js";

/** @typedef {{x: number, y: number, w: number, h: number}} Box */
/** @typedef {{box: Box, plate: Box, cam: ?Box}} Tile `plate` = the part with the name and the score in it */

/** Whatever somebody needs to read lies in here. */
export const SAFE = {
  wide: { x: 96, y: 130, w: 1728, h: 830 },
  upright: { x: 20, y: 150, w: 1040, h: 1120 },
};

/** The frame around a camera's hole. It lies outside of it, so a camera needs exactly the numbers of the hole. */
export const FRAME = 8;
/** What is written on a tile keeps this distance from its left and right edge. */
export const PAD = 12;

const GAP = 12;
/** How high a tile without a camera is, and the plate with a name above a camera. */
const TILE = 112;
const PLATE = 52;
/** Whoever only asks isn't one of those who play, and sits a little apart. */
const APART = 32;
/** With more than these beside the only camera, the others get a row of their own. */
const BESIDE = 3;
/** How wide the only tile gets: it has a streamer on one side and their chat on the other, like the board of a match. */
const SCOREBOARD = 1200;

/** From where to where things are read, and how high the chat's line is. */
const WIDE = { width: 1920, height: 1080, from: 96, to: 1824, top: 132, bottom: 960, line: 104 };
const UPRIGHT = { width: 1080, height: 1920, from: 40, to: 1040, top: 152, bottom: 1268, line: 148 };
/** Cameras may reach further down than that. */
const CAMERAS_END = 1056;

const grid = (n) => Math.floor(n / 4) * 4;
const box = (x, y, w, h) => ({ x, y, w, h });

/* ---- tiles ---- */

/** How much room a camera takes with its frame and its plate. `size` = steps of 64 × 36. */
const wide = (size) => 64 * size + 2 * FRAME;
const high = (size, plate = PLATE) => plate + 36 * size + 2 * FRAME;

/** @returns {Tile} */
const withCamera = (x, y, size, plate = PLATE) => ({
  box: box(x, y, wide(size), high(size, plate)),
  plate: box(x, y, wide(size), plate),
  cam: box(x + FRAME, y + plate + FRAME, 64 * size, 36 * size),
});
/** @returns {Tile} */
const withoutCamera = (x, y, w, h) => ({ box: box(x, y, w, h), plate: box(x, y, w, h), cam: null });

/**
 * Where things of the same width begin that stand side by side: from edge to edge, but no further from each other than
 * `most`, and then in the middle. `apart` = how much further away from the others the first one stands.
 */
function sideBySide(many, width, from, to, { apart = 0, most = Infinity } = {}) {
  const more = many > 2 ? apart : 0;
  const gap = many > 1 ? Math.min(most, grid((to - from - more - many * width) / (many - 1))) : 0;
  const start = grid((from + to - more - many * width - (many - 1) * gap) / 2);
  return Array.from({ length: many }, (_, i) => start + i * (width + gap) + (i ? more : 0));
}

/** Tiles without cameras in rows of at most `columns`. The last row ends at `bottom`. */
function strip(many, columns, bottom, { from, to }, { widest, apart = 0, tall = TILE }) {
  const rows = Math.ceil(many / columns);
  const top = bottom - rows * tall - (rows - 1) * GAP;
  const across = Math.min(many, columns);
  const width = Math.min(widest, grid((to - from - (across > 2 ? apart : 0) - (across - 1) * GAP) / across));
  return Array.from({ length: rows }, (_, row) =>
    sideBySide(Math.min(columns, many - row * columns), width, from, to, { most: GAP, apart: row ? 0 : apart }).map(
      (x) => withoutCamera(x, top + row * (tall + GAP), width, tall),
    ),
  ).flat();
}

/** Tiles without cameras one below the other. A single one gets half of the room, not all of it. */
function stack(many, { x, y, w, h }) {
  const rows = Math.max(2, many);
  const each = grid((h - (rows - 1) * GAP) / rows);
  return Array.from({ length: many }, (_, i) => withoutCamera(x, y + i * (each + GAP), w, each));
}

/** The one with the camera takes their place among the others, who keep their order. */
const among = (others, own, at) => [...others.slice(0, at), own, ...others.slice(at)];

/* ---- the two shapes ---- */

/** The chat's line ends at `end`, and the stage gets all the room above it. */
function stageAndLine(end, { from, to, top, line }) {
  const y = end - line;
  return { stage: box(from, top, to - from, y - GAP - top), line: box(from, y, to - from, line) };
}

/** The lowest edge of the stage when the line lies at the bottom, and there is a column or a row beside it. */
const WIDE_FLOOR = WIDE.bottom - WIDE.line - GAP;

/** The stage leaves room for a column on its right. */
const besideColumn = (x, floor) => box(WIDE.from, WIDE.top, x - 2 * GAP - WIDE.from, floor - WIDE.top);

function wideWithout(many, apart) {
  const people =
    many > 9
      ? strip(many, 6, WIDE_FLOOR, WIDE, { widest: 568, apart, tall: 80 })
      : strip(many, 9, WIDE_FLOOR, WIDE, { widest: many > 1 ? 568 : SCOREBOARD, apart });
  const { stage, line } = stageAndLine(WIDE.bottom, WIDE);
  return { stage: { ...stage, h: (people.length ? people[0].box.y - GAP : WIDE_FLOOR) - WIDE.top }, line, people };
}

/** One camera in a column on the right. The others sit below it; if there are many, in a row. */
function wideWithOne(many, mine, apart) {
  const own = withCamera(WIDE.to - wide(8), WIDE.top, 8);
  const { x, w } = own.box;
  const y = own.box.y + own.box.h + GAP;
  const others = many - 1;
  const row = others > BESIDE ? wideWithout(others, mine ? apart : 0) : null;
  const floor = row ? row.stage.y + row.stage.h : WIDE_FLOOR;
  const people = row?.people ?? stack(others, box(x, y, w, floor - y));
  const free = row || !others ? y : people.at(-1).box.y + people.at(-1).box.h + GAP;
  return {
    stage: besideColumn(x, floor),
    line: stageAndLine(WIDE.bottom, WIDE).line,
    people: among(people, own, mine),
    extra: floor - free >= TILE ? box(x, free, w, floor - free) : null,
  };
}

function wideWithAll(many, apart) {
  // Two who play against each other: large, one above the other.
  if (many === 2) {
    const x = WIDE.to - wide(7);
    return {
      stage: besideColumn(x, WIDE_FLOOR),
      line: stageAndLine(WIDE.bottom, WIDE).line,
      people: [withCamera(x, WIDE.top, 7), withCamera(x, WIDE_FLOOR - high(7), 7)],
    };
  }
  // Up to six in a row, like people behind their desks.
  if (many <= 6) {
    const size = 10 - many;
    const y = CAMERAS_END - high(size);
    return {
      ...stageAndLine(y - GAP, WIDE),
      people: sideBySide(many, wide(size), WIDE.from - FRAME, WIDE.to + FRAME, { apart }).map((x) =>
        withCamera(x, y, size),
      ),
    };
  }
  // In a row, more than six are too small to see a face. So half of them sit on each side.
  const plate = 48;
  const half = Math.ceil(many / 2);
  const size = 8 - half;
  const lowest = Math.min(CAMERAS_END - high(size, plate), WIDE.bottom - plate);
  const step = grid((lowest - WIDE.top) / (half - 1));
  const left = WIDE.from - FRAME;
  const from = left + wide(size) + 2 * GAP;
  return {
    ...stageAndLine(WIDE.bottom, { ...WIDE, from, to: WIDE.width - from, line: 136 }),
    people: Array.from({ length: many }, (_, i) =>
      withCamera(i < half ? left : WIDE.width - left - wide(size), WIDE.top + (i % half) * step, size, plate),
    ),
  };
}

const uprightRows = (many, bottom) =>
  strip(many, many > 4 ? Math.ceil(many / 2) : 4, bottom, UPRIGHT, { widest: many > 1 ? 492 : SCOREBOARD });

/** One camera, as large as it gets, and the others beside it or above it. */
function uprightWithOne(many, mine) {
  const others = many - 1;
  const inTheMiddle = (y, size) => withCamera((UPRIGHT.width - wide(size)) / 2, y, size);
  const y = UPRIGHT.bottom - high(8);
  if (!others) return [inTheMiddle(y, 9)];
  if (others > BESIDE) {
    const own = inTheMiddle(UPRIGHT.bottom - PLATE, 6);
    return among(uprightRows(others, own.box.y - GAP), own, mine);
  }
  const own = withCamera(UPRIGHT.from, y, 8);
  const x = own.box.x + own.box.w + GAP;
  return among(stack(others, box(x, y, UPRIGHT.to - x, own.box.h)), own, mine);
}

/** How many cameras stand side by side on an upright picture, and their size. */
const ACROSS = {
  2: [2, 7],
  3: [3, 5],
  4: [2, 6],
  5: [3, 5],
  6: [3, 5],
  7: [4, 3],
  8: [4, 3],
  9: [5, 3],
  10: [5, 3],
  11: [6, 2],
};

/** Two rows at most: the names of a third one would lie where the chat covers them. */
function uprightWithAll(many) {
  const [columns, size] = ACROSS[many];
  const step = high(size) + 16;
  const y = UPRIGHT.bottom - (many > columns ? step + PLATE : high(size));
  return Array.from({ length: Math.ceil(many / columns) }, (_, row) =>
    sideBySide(Math.min(columns, many - row * columns), wide(size), 12, UPRIGHT.width - 12, { most: 16 }).map((x) =>
      withCamera(x, y + row * step, size),
    ),
  ).flat();
}

/* ---- the picture ---- */

/**
 * Where everything lies.
 * @param {object} show
 * @param {boolean} [show.upright] 1080 × 1920 instead of 1920 × 1080
 * @param {"none"|"mine"|"all"} [show.cameras] whose cameras are in the picture
 * @param {number} [show.people] how many tiles there are: a streamer and their chat share one (see `partiesOf`)
 * @param {boolean} [show.hostAsks] the first one only asks
 * @param {number} [show.mine] with `cameras: "mine"`, which of them has the camera: 0 = the first one, the host
 * @returns {{width: number, height: number, top: Box, stage: Box, line: Box, people: Tile[], extra: ?Box}}
 *   `top` = the band above the stage, only for decoration: covers of clips lie there · `stage` = question, answers,
 *   reveal · `line` = what the chat has to type · `people` = one tile each, in their order, `cam` = the hole for the
 *   camera · `extra` = a free place below the only camera, if there is one
 */
export function layoutOf({ upright = false, cameras = "none", people = 1, hostAsks = false, mine = 0 } = {}) {
  const many = Math.max(0, Math.min(MOST_PLAYERS + 1, Math.round(people)));
  const seen = !many ? "none" : cameras === "all" && many === 1 ? "mine" : cameras;
  const own = Math.max(0, Math.min(many - 1, mine));
  if (upright) {
    const tiles = {
      none: () => uprightRows(many, UPRIGHT.bottom),
      mine: () => uprightWithOne(many, own),
      all: () => uprightWithAll(many),
    }[seen]();
    const highest = Math.min(UPRIGHT.bottom + GAP, ...tiles.map((tile) => tile.box.y));
    return {
      width: UPRIGHT.width,
      height: UPRIGHT.height,
      top: box(40, 40, 1000, 100),
      ...stageAndLine(highest - GAP, UPRIGHT),
      people: tiles,
      extra: null,
    };
  }
  const apart = hostAsks ? APART : 0;
  return {
    width: WIDE.width,
    height: WIDE.height,
    top: box(96, 24, 1728, 96),
    extra: null,
    ...{
      none: () => wideWithout(many, apart),
      mine: () => wideWithOne(many, own, apart),
      all: () => wideWithAll(many, apart),
    }[seen](),
  };
}

/** Does an upright picture suit a window of this size better? */
export const isUpright = (width, height) => height > width;

/**
 * A picture as large as it gets in a window that isn't made for it, and in the middle of it.
 * @param {{width: number, height: number}} layout
 * @param {{width: number, height: number}} window
 */
export function fitInto(layout, { width, height }) {
  const scale = Math.min(width / layout.width, height / layout.height);
  return { scale, x: (width - layout.width * scale) / 2, y: (height - layout.height * scale) / 2 };
}

/**
 * Who shares a tile: a streamer and their chat, which have the same channel. The order stays as it is.
 * @template {{id: string, channel: ?string, chat: boolean}} T
 * @param {T[]} cast `state.show.cast`
 * @returns {Array<{id: string, channel: ?string, person: ?T, chat: ?T}>}
 */
export function partiesOf(cast) {
  const parties = [];
  for (const one of cast) {
    const place = one.chat ? "chat" : "person";
    const theirs = one.channel && parties.find((party) => party.channel === one.channel && !party[place]);
    if (theirs) theirs[place] = one;
    else parties.push({ id: one.id, channel: one.channel ?? null, person: null, chat: null, [place]: one });
  }
  return parties;
}
