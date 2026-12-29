/* ====================================================================
   WHAT A TILE LOOKS LIKE, by the room there is
   --------------------------------------------------------------------
   Pure. PartyTile.jsx draws them, and whoever puts a crown on somebody's
   head has to know where that is.
   ==================================================================== */

import { FRAME, PAD } from "../../../lib/stream/layouts.js";

/** From this width on there is room for a name beside an avatar. */
export const ROOMY = 300;
/** … and for a chat with a score of its own next to that. */
const ROOMY_FOR_TWO = 480;
/** Below this height, name and score stand side by side … */
export const LOW = 90;
/** … and above that one, everything is larger. */
export const HIGH = 140;
/** Below this width, the name is more important than an avatar. */
export const FACED = 230;

/** How large an avatar is on a wide tile of this height, and how far it is from the edge. */
export const faceOn = (height) => (height < LOW ? 52 : Math.min(108, height - 32));
export const EDGE = 16;
/** … and on a scoreboard. */
export const DUEL = { face: 84, edge: 24 };
/** On a narrow tile the streamer is in the upper left corner, and their chat in the lower right one: how large all of that is
    on one of this height, … */
export const narrowOn = (height) =>
  height > HIGH
    ? { top: 20, face: 60, gap: 6, chat: 52, name: 42, points: 60 }
    : { top: 14, face: 40, gap: 0, chat: 36, name: 34, points: 44 };
/** … and the chat where there is no room for the streamer's avatar. */
export const TINY = { face: 30, points: 34 };

/** What there is room for above a camera: a chat with a score of its own (`both`), and an avatar beside the name. */
export const plateHas = (width, both) => ({ chat: both && width >= ROOMY, avatar: width >= (both ? 380 : ROOMY) });
/** The chat's face on that plate, and the room for its points … */
export const THEIRS = { face: 34, gap: 8, points: 62 };
/** … or both of them in the upper right corner of a small camera, where nobody has their face. */
export const CORNER = { face: 30, top: 6, width: 72 };

/** So wide is a digit of the scores, for each pixel of its size. */
const DIGIT = 0.6;

/**
 * How large scores can be that share a row.
 * @param {Array<?number>} scores
 * @param {number} room for all of them together
 * @param {number} most
 */
export function pointsSize(scores, room, most) {
  const digits = scores.reduce((n, score) => n + (score == null ? 0 : String(score).length), 0);
  return Math.max(24, Math.min(most, Math.floor(room / DIGIT / (digits || 1))));
}

/**
 * @param {{person: ?object, chat: ?object}} tile from `tilesOf`
 * @param {import("../../../lib/stream/layouts.js").Tile} place
 * @param {boolean} alone nobody else plays
 * @returns {"plate"|"duel"|"wide"|"narrow"} "plate" = above a camera, "duel" = a streamer against their chat
 */
export function kindOf({ person, chat }, { box, cam }, alone) {
  if (cam) return "plate";
  const both = !!person && !!chat;
  if (alone && both) return "duel";
  return box.w >= (both ? ROOMY_FOR_TWO : ROOMY) || box.h < LOW ? "wide" : "narrow";
}

/**
 * Where on the picture a crown sits: on the head where there is one near the edge, otherwise on the corner.
 * @param {ReturnType<typeof kindOf>} kind
 * @param {import("../../../lib/stream/layouts.js").Tile} place
 * @param {boolean} right of the chat, which sits on the other side
 * @returns {{x: number, y: number, size: number}} the middle of the head's upper edge; `size` = how many pixels one of
 *   the crown's has
 */
export function crownAt(kind, { box, plate }, right) {
  const face = kind === "duel" ? DUEL.face : faceOn(box.h);
  const edge = kind === "duel" ? DUEL.edge : EDGE;
  const faced = box.w >= FACED;
  const narrow = narrowOn(box.h);
  const [x, y, size] = {
    duel: [edge + face / 2, (box.h - face) / 2, 6],
    wide: [edge + face / 2, (box.h - face) / 2, 6],
    narrow: right
      ? [PAD + narrow.chat / 2, narrow.top + narrow.face + narrow.gap + 6, Math.round(narrow.chat / 10)]
      : [PAD + narrow.face / 2, faced ? narrow.top : 4, narrow.face / 10],
    plate: !right
      ? [31, 7, 4]
      : plateHas(plate.w, true).chat
        ? [PAD + THEIRS.points + THEIRS.gap + THEIRS.face / 2, (plate.h - THEIRS.face) / 2, 4]
        : [FRAME + CORNER.width / 2, plate.h + FRAME + CORNER.top, 4],
  }[kind];
  return { x: right ? box.x + box.w - x : box.x + x, y: box.y + y, size };
}

/** The chat's own card below the only camera (Extra.jsx): how large its face is, … */
export const CARD_FACE = 104;
/** … how high the card is, … */
export const cardHeight = (box, shared) => Math.min(shared ? 132 : 176, box.h);
/** … and where its crown sits. */
export const crownOnCard = (box, shared) => ({
  x: box.x + 20 + CARD_FACE / 2,
  y: box.y + (cardHeight(box, shared) - CARD_FACE) / 2,
  size: 6,
});
