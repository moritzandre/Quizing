/* ====================================================================
   THE QUESTION THAT IS ON (for viewers)
   --------------------------------------------------------------------
   Finds the scene for the kind of round, and what they all need to know. It
   stays the same scene from the question to the answer.
   ==================================================================== */

import { clipLadderActive, onlyHeard, openCards } from "../../../lib/model.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { TYPES } from "../../ui.jsx";
import { useWindowSize } from "../../useWindowSize.js";
import { chatsPlay, contentOf, nowOf, voicesOf } from "../onStage.js";
import Auction from "./Auction.jsx";
import Choice from "./Choice.jsx";
import Clues from "./Clues.jsx";
import Guesses from "./Guesses.jsx";
import Hints from "./Hints.jsx";
import MapBoard from "./MapBoard.jsx";
import Scale from "./Scale.jsx";
import Shown from "./Shown.jsx";
import Spoken from "./Spoken.jsx";
import TopList from "./TopList.jsx";
import Traits from "./Traits.jsx";
import Typed from "./Typed.jsx";

const SCENES = {
  classic: Spoken,
  jeopardy: Spoken,
  hints: Hints,
  connect: Clues,
  video: Shown,
  clip: Shown,
  image: Shown,
  morph: Shown,
  fusion: Shown,
  choice: Choice,
  truefalse: Choice,
  higherlower: Choice,
  crowdsays: Choice,
  number: Guesses,
  spectrum: Scale,
  typeit: Typed,
  map: MapBoard,
  toplist: TopList,
  whoknows: Auction,
  anythingle: Traits,
};

/** What it is worth goes down while nobody knows it. (Where a clip is only to be heard, its stage says so already.) */
const MELTS = {
  hints: () => true,
  connect: () => true,
  morph: () => true,
  fusion: () => true,
  clip: (q, loud) => clipLadderActive(q) && (!q.values || (loud && !onlyHeard(q))),
};

/** The stage is about twice as wide as it is high: two things fit side by side. */
const WIDE = 1.85;

/**
 * @typedef {object} Body What every scene is given.
 * @property {string} type the round's
 * @property {object} q the question, as far as it may be known (`present.q`)
 * @property {string} qKey
 * @property {?object} now what `live` says about it
 * @property {boolean} revealed
 * @property {?object} reveal `live.reveal`, once the answer is out
 * @property {ReturnType<typeof voicesOf>} voices who said what, once the answer is out
 * @property {boolean} chats a chat plays along
 * @property {import("./Ask.jsx").Label[]} labels what stands on the question's edge
 * @property {boolean} wide two things fit side by side
 * @property {number} shape the stage is so many times as wide as it is high
 * @property {boolean} loud clips are to be heard here
 * @property {string} again changes when there is more to see (see useFit.js)
 */

/**
 * @param {object} props
 * @param {object} props.room
 * @param {boolean} props.loud
 * @param {string} [props.category] of the tile that was chosen
 */
export default function BigQuestion({ room, loud, category = "" }) {
  const { t } = useI18n();
  const { w, h } = useWindowSize();
  const { present } = room;
  const { roundType: type, roundTitle, qKey, q = {} } = present;
  const now = nowOf(room);
  const revealed = !!now?.revealed;
  const Scene = type === "jeopardy" && openCards(type, q, 1).length ? Shown : (SCENES[type] ?? Spoken);

  const closing = !!now?.closing && !revealed;
  const title = category || roundTitle || t(`round.${type}.label`);
  const steps = type === "hints" ? q.hints?.length : type === "connect" ? q.clues?.length : 0;
  const at = { n: Math.min(steps, Math.max(1, now?.hintsShown ?? 1)), total: steps };
  const worth = now?.value > 0 && !revealed && !now.review && MELTS[type]?.(q, loud);
  const labels = closing
    ? [{ id: "counting", text: t("show.stage.counting"), look: "key", dots: true }]
    : [
        now?.review && { id: "review", text: t("play.reviewBadge"), look: "key" },
        steps > 0 && !now?.review
          ? {
              id: "step",
              text: t(`show.stage.${type === "hints" ? "hintOf" : "clueOf"}`, at),
              beats: true,
              spare: worth,
            }
          : !worth && {
              id: "round",
              text: title,
              short: t(`round.${type}.label`),
              spare: now?.review,
              icon: TYPES[type].icon,
            },
        worth && { id: "worth", text: t("show.stage.worth", { n: now.value }), look: "gold", beats: true },
        type === "jeopardy" && q.points > 0 && { id: "points", text: String(q.points), look: "gold" },
      ].filter(Boolean);
  const shape = w / h;
  const wide = shape >= WIDE;
  return (
    <Scene
      type={type}
      q={q}
      qKey={qKey}
      now={now}
      revealed={revealed}
      reveal={(revealed && now.reveal) || null}
      voices={voicesOf(now)}
      chats={chatsPlay(room)}
      labels={labels}
      wide={wide}
      shape={shape}
      loud={loud}
      again={`${wide} ${contentOf(now)}`}
    />
  );
}
