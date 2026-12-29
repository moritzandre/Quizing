/* ====================================================================
   WHO PLAYS IN A REHEARSAL, if nobody is there yet
   --------------------------------------------------------------------
   Whoever opens the studio for the first time wants to see a show before
   they type in anything. So a rehearsal brings along who is missing: a chat
   to play against, or the chats of two guests. Its made-up viewers answer
   for them, as they do for any other chat (lib/stream/rehearsal.js).
   ==================================================================== */

import { HOST_DEVICE, chatDevice } from "../../../lib/model.js";
import { colorAt } from "../../ui.jsx";

/** (No channel is really called that: a name on Twitch never begins with an underscore.) */
const CHANNELS = ["_probe1", "_probe2"];
const GUESTS = ["Mia", "Ben"];

/**
 * @param {object[]} players who would score (table.js)
 * @param {{way: string, channel: string}} settings of the studio
 * @param {(key: string, vars?: object) => string} t
 * @returns {object[]} the players of a rehearsal
 */
export function withStandIns(players, { way, channel }, t) {
  const guests = way === "guests";
  const isSomebody = ({ id, chat }) => id !== HOST_DEVICE && !(guests && chat === channel);
  if (players.some(isSomebody)) return players;
  const names = guests ? GUESTS.map((name) => t("show.chatOf", { name })) : [t("show.chat")];
  const chats = names.map((name, i) => {
    const id = chatDevice(CHANNELS[i]);
    return { id, name, color: colorAt(i + 1), emoji: "chat", deviceIds: [id], chat: CHANNELS[i] };
  });
  return [...players, ...chats];
}
