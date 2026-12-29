/* ====================================================================
   WHAT A GUEST HAS IN FRONT OF THEM, from the first check to the podium
   --------------------------------------------------------------------
   The pad (ShowPad.jsx) while something is asked. Before the game it is
   tried out here, with the same buzzer in the same place. In between it
   says how things stand: with which keys the next round is played, what the
   last answer has earned; and there is something to play with.
   ==================================================================== */

import {
  Armchair,
  Check,
  CloudOff,
  Crown,
  Ear,
  Equal,
  Eye,
  Flag,
  Frown,
  Headphones,
  Hourglass,
  LayoutGrid,
  ListChecks,
  Loader2,
  Mic,
  Minus,
  Trophy,
  VolumeX,
} from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { useEdition } from "../EditionProvider.jsx";
import { FirstBadge } from "../kit.jsx";
import { Avatar, Button, ON_SCENE, cardCls } from "../ui.jsx";
import SeatGlobe from "./SeatGlobe.jsx";
import ShowPad from "./ShowPad.jsx";
import Shrink from "./Shrink.jsx";
import { Key } from "./StatusLine.jsx";
import { counted } from "./counted.js";
import { HAND_ICONS } from "./handIcons.js";
import { handsOf, restOf } from "./seatSteps.js";
import { useDesk } from "./useFront.js";

/** What the pad is told while the buzzer is only tried out. */
const TRIAL = { phase: "buzz", qKey: "trial", asked: "trial", options: [], scores: [], out: [], misses: 0 };

/** How the line on top looks for whatever `restOf` has to say. */
const LINES = {
  offline: ["wait", Loader2],
  gone: ["wait", Loader2],
  watch: ["calm", Eye],
  full: ["calm", Armchair],
  board: ["calm", LayoutGrid],
  talk: ["go", Mic],
  soon: ["calm", Hourglass],
  review: ["calm", ListChecks],
  closing: ["wait", Hourglass],
  right: ["good", Check],
  close: ["good", Check],
  gain: ["good", Check],
  lost: ["stop", Minus],
  wrong: ["calm", Frown],
  far: ["calm", Frown],
  nothing: ["calm", CloudOff],
  after: ["calm", Hourglass],
  lead: ["good", Crown],
  level: ["calm", Equal],
  even: ["calm", Flag],
  place: ["calm", Trophy],
  won: ["now", Crown],
  wonToo: ["now", Crown],
  end: ["calm", Trophy],
};

/** The keys of a round, for whoever has some: [what is on it, how wide it is]. */
const capsOf = (hand, few, t) =>
  ({
    buzz: [[t("show.seat.space"), "h-12 w-52"]],
    choice: ["1", "2", ...(few ? [] : ["3", "4"])].map((digit) => [digit, "size-12"]),
    number: [
      ["4", "size-12"],
      ["2", "size-12"],
      ["Enter", "h-12 px-4"],
    ],
    text: [
      ["O", "size-12"],
      ["K", "size-12"],
      ["Enter", "h-12 px-4"],
    ],
    slider: [
      ["←", "size-12"],
      ["→", "size-12"],
      ["Enter", "h-12 px-4"],
    ],
  })[hand] ?? [];

/** What the next round is played with. */
function Hands({ hand, few }) {
  const { t } = useI18n();
  const desk = useDesk();
  const Icon = HAND_ICONS[hand];
  const caps = desk ? capsOf(hand, few, t) : [];
  return (
    <div aria-hidden className="m-auto flex flex-wrap items-center justify-center gap-2.5 p-4">
      {caps.length ? (
        caps.map(([cap, size], i) => (
          <span key={cap} className="qn-arrive" style={{ "--i": i * 2, "--after": "0.3s" }}>
            <span className="qn-float block" style={{ "--i": i }}>
              <Key className={`${size} text-sm shadow-lg`}>{cap}</Key>
            </span>
          </span>
        ))
      ) : (
        <span className={`qn-float rounded-full p-7 text-indigo-600 dark:text-indigo-300 ${cardCls}`}>
          <Icon size={64} strokeWidth={2} />
        </span>
      )}
    </div>
  );
}

/** Points for us. */
const Gain = ({ n, look }) => (
  <div aria-hidden className="m-auto flex flex-col items-center p-3">
    <Avatar {...look} size={104} className="qn-hop" />
    <p
      className="qn-pop z-10 -mt-3 rounded-2xl border-4 border-white bg-emerald-700 px-5 py-3 font-pixel text-3xl text-white shadow-lg dark:border-stone-900"
      style={{ animationDelay: "0.3s" }}
    >
      +{n}
    </p>
  </div>
);

/**
 * To play with, until there is something to do; for whoever has won, it is the trophy. What flies around it ends at the
 * edge of the pad, as with the buzzers in ShowPad.jsx.
 */
function Toy({ look, won, says = false, className = "" }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  return (
    <div className={`-mx-2 flex min-h-0 flex-1 flex-col items-center justify-center overflow-clip px-2 ${className}`}>
      <SeatGlobe look={look} won={won} stands={says} />
      {says && <p className={`mt-1 shrink-0 text-center text-sm font-medium ${ON_SCENE}`}>{t(`toy.${edition}`)}</p>}
    </div>
  );
}

/** "Did you hear that?", and what helps if not. Which of the two is asked is `check.at`. */
function Hearing({ check }) {
  const { t } = useI18n();
  const wide = "w-full shrink-0 px-5 py-3.5 text-base";
  if (check.at === "hear")
    return (
      <div className="my-auto flex min-h-0 flex-col items-center gap-2.5 py-2">
        <Shrink className="short:hidden">
          <FirstBadge />
        </Shrink>
        <Button variant="accent" className={wide} onClick={check.yes}>
          <Check size={20} />
          {t("show.seat.heard.yes")}
        </Button>
        <Button variant="outline" className={wide} onClick={check.no}>
          <VolumeX size={20} />
          {t("show.seat.heard.no")}
        </Button>
      </div>
    );
  return (
    <div className={`${cardCls} my-auto p-4`}>
      <ul className="list-disc space-y-2 pl-5 text-pretty leading-snug">
        {["tab", "device", "volume"].map((tip) => (
          <li key={tip}>{t(`show.seat.deaf.${tip}`)}</li>
        ))}
      </ul>
      <Button variant="accent" className={`${wide} mt-4`} onClick={check.press}>
        <Ear size={20} />
        {t("show.seat.deaf.again")}
      </Button>
      <Button variant="ghost" className="mt-1 w-full" onClick={check.without}>
        {t("show.seat.deaf.without")}
      </Button>
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.room What useSeat returns.
 * @param {"hello"|"lobby"|"flight"|"table"|"pause"|"thanks"} props.scene See `sceneOf` in seatSteps.js.
 * @param {?object} props.mine Our row in the standings.
 * @param {number} props.earned By how much our score has changed since this question was put.
 * @param {boolean} props.offline Our own line is down.
 * @param {object} props.opening See useOpening.js.
 * @param {{name: string, color: ?string, emoji: ?string}} props.look
 * @param {object} props.check See useSeatCheck.js.
 * @param {{hideMine: boolean, veiled: boolean, onVeil: (yes: boolean) => void}} props.secret What the viewers of this
 *   window are not to see, see ShowPad.jsx.
 * @param {boolean} [props.still] See there, too.
 * @param {boolean} [props.blank] Nobody sees it, so there is nothing on it.
 */
export default function SeatPad(props) {
  const { room, scene, mine, earned, offline, opening, look, check, secret, still = false, blank = false } = props;
  const { t } = useI18n();
  const { state, present, live, alive, deviceId, late, signs } = room;
  const ready = alive && !offline;
  const me = { id: mine?.id, ...look };

  const line = (mood, icon, text) => ({ mood, icon, text: t(text), more: t(`${text}.why`) });
  /** What `restOf` says, as a line. */
  const rest = () => {
    const { kind, vars } = restOf(room, { mine, earned, offline });
    const key = `show.seat.rest.${kind}`;
    const [mood, icon] = kind.startsWith("hands.") ? ["calm", HAND_ICONS[kind.slice(6)]] : LINES[kind];
    return { kind, vars, idle: { mood, icon, text: t(key, vars), more: counted(t, `${key}.why`, vars?.n, vars) } };
  };

  /** What there is while nothing is asked: { id, idle, content, next }, or a trial of the buzzer. */
  const before = () => {
    if (!ready) return { ...rest(), id: "toy", content: <Toy look={look} /> };
    if (check.at === "press") return { trial: true };
    if (check.at === "hear")
      return { id: "hear", idle: line("now", Headphones, "show.seat.heard"), content: <Hearing check={check} /> };
    if (check.at === "deaf")
      return { id: "deaf", idle: line("wait", VolumeX, "show.seat.deaf"), content: <Hearing check={check} /> };
    return {
      id: "toy",
      idle: line("good", Check, "show.seat.set"),
      // (in space, everybody climbs into a rocket that stands right here; and on a phone, who jumps needs room above them)
      content: <Toy look={look} says className="max-sm:pt-7 space:landscape:hidden" />,
    };
  };
  const during = () => {
    const { kind, vars, idle } = rest();
    if (["soon", "board"].includes(kind))
      return { id: "toy", idle, content: <Toy look={look} />, next: handsOf(present) };
    if (kind.startsWith("hands.")) {
      const few = ["truefalse", "higherlower"].includes(present.roundType);
      const hand = handsOf(present);
      return { id: `hands-${present.ri}`, idle, content: <Hands hand={hand} few={few} />, next: hand };
    }
    if (["right", "close", "gain"].includes(kind))
      return { id: `gain-${present.qKey}`, idle, content: <Gain n={vars.n} look={look} /> };
    const won = kind === "won" || kind === "wonToo";
    return { id: won ? "trophy" : "toy", idle, content: <Toy look={look} won={won} /> };
  };
  const early = scene === "hello" || scene === "lobby";
  const { trial = false, id, idle, content, next } = blank ? { id: "blank" } : early ? before() : during();

  const { sendPin, sendAnswer } = room;
  return (
    <ShowPad
      state={trial ? TRIAL : state}
      deviceId={deviceId}
      me={me}
      on={trial ? { buzz: check.press } : { buzz: opening.buzzer.press, sendPin, sendAnswer }}
      buzzer={trial ? null : opening.buzzer}
      late={late}
      known={!!mine && live?.qKey === state?.qKey && !!live?.answered.includes(mine.id)}
      signs={signs}
      keys
      {...secret}
      open={trial || (!blank && scene === "table" && ready && !!mine && opening.open)}
      still={still}
      trial={trial}
      id={id}
      idle={idle}
      next={next}
    >
      {content}
    </ShowPad>
  );
}
