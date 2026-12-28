/* ====================================================================
   THE MAP AS A CHESSBOARD
   --------------------------------------------------------------------
   Nobody can tap a map in a chat, but everybody can write "K7". Columns A
   to X go around the world (15° each), rows 1 to 9 from the north down to
   Cape Horn, so a field is always one letter and one digit, and still wide
   enough to be read on a small stream.

   The middle of the right field is about 600 km from the place itself.
   Many people who point at neighbouring fields get closer than that:
   see `crowdSpot`. Pure and framework-free.
   ==================================================================== */

const STEP = 15; // degrees

/** The board: its edges in degrees, how big a field is, and what the columns are called. */
export const GRID = { north: 75, south: -60, west: -180, east: 180, step: STEP, columns: "ABCDEFGHIJKLMNOPQRSTUVWX" };
const WIDE = GRID.columns.length;
const HIGH = (GRID.north - GRID.south) / STEP;

const within = (n, min, max) => Math.min(max, Math.max(min, n));
const turn = (lng) => ((((lng + 180) % 360) + 360) % 360) - 180;
const nameOf = (column, row) => `${GRID.columns[(column + WIDE) % WIDE]}${row + 1}`;
const placeOf = (cell) => ({ column: GRID.columns.indexOf(cell[0]), row: +cell[1] - 1 });

/** The field a place lies in. (Beyond the edge of the board, north or south, it is the last one.) */
export const cellAt = (lat, lng) =>
  nameOf(Math.floor((turn(lng) - GRID.west) / STEP), within(Math.floor((GRID.north - lat) / STEP), 0, HIGH - 1));

/**
 * The middle of a field.
 * @param {string} cell e.g. "K7"
 * @returns {{lat: number, lng: number}}
 */
export function cellMiddle(cell) {
  const { column, row } = placeOf(cell);
  return { lat: GRID.north - (row + 0.5) * STEP, lng: GRID.west + (column + 0.5) * STEP };
}

const ALONE = /^[^\p{L}\p{N}]*(?:([a-x])\s*-?\s*([1-9])|([1-9])\s*-?\s*([a-x]))[^\p{L}\p{N}]*$/iu;
const AMONG = /(?<![\p{L}\p{N}])([a-x][1-9])(?![\p{L}\p{N}])/giu;

/**
 * The field somebody means: "K7", "k 7", "7k", or one in the middle of a sentence ("I'd say K7").
 * @param {string} text
 * @returns {string|null} null if there is none, or more than one.
 */
export function readCell(text) {
  const alone = ALONE.exec(text);
  if (alone) return `${alone[1] ?? alone[4]}${alone[2] ?? alone[3]}`.toUpperCase();
  const named = new Set(Array.from(text.matchAll(AMONG), ([, cell]) => cell.toUpperCase()));
  return named.size === 1 ? [...named][0] : null;
}

/** The field itself and the eight around it that are on the board. */
const around = (cell) => {
  const { column, row } = placeOf(cell);
  const cells = [];
  for (let y = Math.max(0, row - 1); y <= Math.min(HIGH - 1, row + 1); y++)
    for (let x = column - 1; x <= column + 1; x++) cells.push({ cell: nameOf(x, y), x, y });
  return cells;
};

/**
 * Where a crowd points: around the field with the most votes in it and next to it, and there in the
 * middle of these votes. So it doesn't matter if the place lies on a line and the crowd is divided
 * between two fields, or if some have pointed at the other end of the world.
 * @param {Record<string, number>} votes How many have named a field.
 * @returns {{lat: number, lng: number, cell: string} | null} null without a vote.
 */
export function crowdSpot(votes) {
  const named = Object.keys(votes).filter((cell) => votes[cell] > 0);
  if (!named.length) return null;
  const weight = (cell) => around(cell).reduce((sum, near) => sum + (votes[near.cell] || 0), votes[cell]);
  const best = named.sort().reduce((a, b) => (weight(b) > weight(a) ? b : a));
  let all = 0;
  let x = 0;
  let y = 0;
  for (const near of around(best)) {
    const n = votes[near.cell] || 0;
    all += n;
    x += n * near.x;
    y += n * near.y;
  }
  return {
    lat: GRID.north - (y / all + 0.5) * STEP,
    lng: turn(GRID.west + (x / all + 0.5) * STEP),
    cell: best,
  };
}
