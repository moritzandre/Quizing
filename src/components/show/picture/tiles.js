/* ====================================================================
   WHAT A TILE LOOKS LIKE, by the room there is
   --------------------------------------------------------------------
   Pure. PartyTile.jsx draws them, and whoever puts a crown on somebody's
   head has to know where that is.
   ==================================================================== */

/** From this width on there is room for a name beside an avatar. */
export const ROOMY = 300;
/** … and for a chat with a score of its own next to that. */
const ROOMY_FOR_TWO = 480;
/** Below this height, name and score stand side by side. */
export const LOW = 90;

/** How large an avatar is on a wide tile of this height, and how far it is from the edge. */
export const faceOn = (height) => (height < LOW ? 52 : Math.min(108, height - 32));
export const EDGE = 16;
/** … and on a scoreboard. */
export const DUEL = { face: 84, edge: 24 };

/** The chat's sticker in the upper right corner of a camera: its place, its avatar, and the room for the points. */
export const STICKER = { right: 12, top: 14, face: 36, points: 66 };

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
  const [x, y, size] = {
    duel: [edge + face / 2, (box.h - face) / 2, 6],
    wide: [edge + face / 2, (box.h - face) / 2, 6],
    narrow: [34, 4, 4],
    plate: right ? [STICKER.right + STICKER.points + 40, plate.h + STICKER.top + 6, 4] : [31, 7, 4],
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
