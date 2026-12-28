/* ====================================================================
   WHO SITS AT THE TABLE OF A SHOW, AND WHAT WOULD BE RIGHT
   --------------------------------------------------------------------
   lib/stream/studio.js knows the rules; here they get names, colours and
   the language of the page. The studio starts a show with these players,
   and ShowRoom lets those join who come later.
   ==================================================================== */

import "../../i18n/show/table.js";
import { writeNumber } from "../../lib/guess.js";
import { BINARY_TYPES, HOST_DEVICE } from "../../lib/model.js";
import { optionSigns, rightAnswers } from "../../lib/stream/chatRound.js";
import { castOf } from "../../lib/stream/studio.js";
import { ALL_SPRITES, colorAt, optionsFor, spriteAt } from "../ui.jsx";

/**
 * Everybody who scores.
 * @param {object} settings of the studio
 * @param {object[]} guests of the room
 * @param {{t: Function, edition: string}} page
 * @returns {ReturnType<typeof castOf>} the `players` for a game
 */
export const tableOf = (settings, guests, { t, edition }) =>
  castOf(
    { ...settings, name: settings.name || settings.channel || t("show.host") },
    // (somebody may look like anything, but not like nothing at all)
    guests.map((one) => (ALL_SPRITES.includes(one.emoji) ? one : { ...one, emoji: null })),
    {
      // (with one chat there is no doubt whose it is)
      chatName: (name) => (settings.way === "guests" ? t("show.chatOf", { name }) : t("show.chat")),
      look: (i) => ({ color: colorAt(i), emoji: spriteAt(i, edition) }),
    },
  );

/** The host as everybody sees them: also one who only asks has a camera and a name. */
export const hostOf = (settings, { t, edition }) => ({
  id: HOST_DEVICE,
  name: settings.name || settings.channel || t("show.host"),
  color: settings.color || colorAt(0),
  emoji: settings.emoji || spriteAt(0, edition),
});

/**
 * What would be right, in one line, for those who help the host.
 * @param {object} round
 * @param {object} q one of its questions
 * @param {number} qi the how-manieth it is
 * @param {{t: Function, lang: string}} page
 * @returns {string} "" = there is nothing to know: an opinion was asked, or there is a list of answers (hostAux)
 */
export function answerLine({ type }, q, qi, { t, lang }) {
  if (BINARY_TYPES.includes(type)) {
    const options = optionsFor(type, q, t);
    return `${optionSigns(options, qi)[q.correct]} · ${options[q.correct] ?? ""}`;
  }
  if (type === "number") return `${writeNumber(q.answer, lang)} ${q.unit ?? ""}`.trim();
  if (type === "spectrum") return t("show.between", { n: Math.round(q.target), left: q.left, right: q.right });
  if (type === "map") return q.name ?? "";
  if (type === "anythingle") return q.target?.name ?? "";
  if (["crowdsays", "whoknows", "toplist"].includes(type)) return "";
  return rightAnswers(type, q)[0] ?? "";
}
