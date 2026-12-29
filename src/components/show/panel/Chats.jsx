/* ====================================================================
   THE PANEL: the chats
   --------------------------------------------------------------------
   How many have voted, and how long they still have: the line below the
   title is that clock. Every chat has a row, and behind it what somebody
   rarely needs: how far its viewers are behind, and letting it sit out.
   Below that is what they have typed (Sayings.jsx), and once the answer is
   out, a way to take the question back.

   Which option is ahead is said nowhere before the answer is out.
   ==================================================================== */

import { useEffect, useState } from "react";
import { ChevronDown, MessagesSquare, Minus, Plus, Undo2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { writeNumber } from "../../../lib/guess.js";
import { ENOUGH } from "../../../lib/stream/delay.js";
import { listsSayings, mayStrike, votersOf } from "../../../lib/stream/panel.js";
import { Avatar, Button, FOCUS } from "../../ui.jsx";
import Sayings from "./Sayings.jsx";
import { useLeft } from "./clocks.js";
import { KEY, SMALL, TONES } from "./looks.js";
import { Careful, Dot, Fold, Part, Small } from "./pieces.jsx";
import { useCover } from "./useCover.js";
import { useKept } from "./useKept.js";

/** Nobody is further behind than this (s). */
const FURTHEST = 60;

/** How a chat is doing, in one or two words. null = nothing out of the ordinary. */
function stateOf({ state, sits }, { link, rehearsal }) {
  if (state === "off") return ["off", "off"];
  if (!rehearsal && (link === "lost" || link === "refused")) return ["bad", "lost"];
  if (state === "joining") return ["wait", "joining"];
  if (state !== "on") return ["warn", state];
  return sits ? ["off", "wrong"] : null;
}

/** How many seconds a chat is behind, by hand. Taps add up, while the news of the last one is still on its way. */
function Delay({ chat: { login, delay, measured }, act }) {
  const { t } = useI18n();
  const [wish, setWish] = useState(null);
  const [byHand, setByHand] = useKept(`byHand.${login}`, false);
  useEffect(() => {
    if (wish === null) return;
    const id = setTimeout(() => setWish(null), delay === wish ? 0 : 4000);
    return () => clearTimeout(id);
  }, [wish, delay]);
  const secs = Math.round(wish ?? delay);
  const change = (by) => {
    const next = Math.max(0, Math.min(FURTHEST, secs + by));
    setWish(next);
    setByHand(true);
    act("chatDelay", { login, seconds: next });
  };
  const step = "size-8! border border-stone-300 dark:border-stone-600";
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 text-[13px]">{t("show.panel.delay")}</span>
        <Small label={t("show.panel.delay.less")} className={step} disabled={secs <= 0} onClick={() => change(-1)}>
          <Minus size={14} />
        </Small>
        <span className="w-9 text-center text-sm font-bold tabular-nums">{secs} s</span>
        <Small
          label={t("show.panel.delay.more")}
          className={step}
          disabled={secs >= FURTHEST}
          onClick={() => change(1)}
        >
          <Plus size={14} />
        </Small>
      </div>
      <p className={`mt-1 ${SMALL}`}>
        {byHand ? (
          <>
            {t("show.panel.delay.byHand")}{" "}
            <button
              type="button"
              onClick={() => {
                setWish(null);
                setByHand(false);
                act("chatDelay", { login, seconds: null });
              }}
              className={`rounded font-semibold text-stone-700 underline decoration-current/40 underline-offset-2 hover:decoration-current dark:text-stone-200 ${FOCUS}`}
            >
              {t("show.panel.delay.auto")}
            </button>
          </>
        ) : measured >= ENOUGH ? (
          t("show.panel.delay.measured", { n: measured })
        ) : (
          t("show.panel.delay.guessed")
        )}
      </p>
    </>
  );
}

/** @param {{chat: object, data: object, only: boolean, asked: boolean, act: Function}} props `only` = the only one */
function Chat({ chat, data, only, asked, act }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const { id, login, name, color, state, delay, voters } = chat;
  const off = state === "off";
  const news = stateOf(chat, data);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`group flex min-h-8 w-full items-center gap-2 rounded-lg text-left ${FOCUS}`}
      >
        <Avatar
          color={color}
          emoji="chat"
          name={name}
          size={22}
          className={`transition-opacity duration-500 ${off ? "opacity-40" : ""}`}
        />
        <span className={`min-w-0 flex-1 truncate text-[13px] font-medium ${off ? "opacity-60" : ""}`}>
          {only ? login : name}
        </span>
        {news ? (
          <span className={`flex shrink-0 items-center gap-1.5 text-xs font-semibold ${TONES[news[0]][1]}`}>
            <Dot tone={news[0]} /> {t(`show.panel.state.${news[1]}`)}
          </span>
        ) : (
          <span className={`shrink-0 tabular-nums ${SMALL}`}>{t("show.panel.behind", { n: Math.round(delay) })}</span>
        )}
        {!only && (
          <span className="min-w-8 shrink-0 text-right text-[13px] font-semibold tabular-nums">
            {asked && voters > 0 && writeNumber(voters, lang)}
          </span>
        )}
        <ChevronDown
          size={15}
          className={`shrink-0 text-stone-500 transition-transform duration-300 ease-spring dark:text-stone-400 ${
            open ? "rotate-180" : "motion-safe:group-hover:translate-y-0.5"
          }`}
        />
      </button>
      <Fold open={open} className="pb-2 pl-7.5 pt-1">
        {!off && <Delay chat={chat} act={act} />}
        <Button
          type="button"
          variant="outline"
          className={`w-full ${KEY} ${off ? "" : "mt-2"}`}
          onClick={() => act("chatOff", { id, off: !off })}
        >
          {t(off ? "show.panel.backIn" : "show.panel.sitOut")}
        </Button>
      </Fold>
    </li>
  );
}

/** Nobody gets anything for this question. That is said once more afterwards: it can't be seen anywhere else. */
function Strike({ asked, act }) {
  const { t } = useI18n();
  const [struck, setStruck] = useState(false);
  const may = mayStrike(asked);
  if (struck && !may) setStruck(false); // (another question)
  return (
    <Fold open={may} className="pt-2.5">
      {struck ? (
        <p role="status" className="qn-pop flex min-h-9 items-center justify-center text-[13px] font-semibold">
          {t("show.panel.struck")}
        </p>
      ) : (
        <Careful
          className={`min-h-9 w-full ${KEY}`}
          sure={t("show.panel.strike.sure")}
          onClick={() => {
            act("strike", {});
            setStruck(true);
          }}
        >
          <Undo2 size={15} /> {t("show.panel.strike")}
        </Careful>
      )}
    </Fold>
  );
}

/**
 * @param {object} props
 * @param {object} props.data `host.show`
 * @param {string} props.where
 * @param {{stage: ?string, phase: ?string, out: ?boolean}} props.asked see `askedOf`
 * @param {boolean} props.later they have answered already, but we only hear that with the answer: see `follow`
 * @param {string} props.question another one has another key
 * @param {(action: string, args: object) => void} props.act
 */
export default function Chats({ data, where, asked, later, question, act }) {
  const { t, lang } = useI18n();
  const { chats } = data;
  const { secs, share } = useLeft(data, question);
  const voters = votersOf(data);
  const isAsked = asked.phase !== null || asked.stage === null; // (or we don't know)
  const isCounted = voters > 0 || (asked.out === true && !later); // (nobody else is coming)
  const only = chats.length === 1;
  const hasSayings = listsSayings(data, where, asked);
  const { covered } = useCover(where, asked);
  return (
    <Part
      icon={MessagesSquare}
      title={t(only ? "show.panel.chat" : "show.panel.chats")}
      aside={
        <>
          <span
            aria-hidden={!secs}
            className={`tabular-nums text-stone-500 transition-opacity duration-300 dark:text-stone-400 ${secs ? "" : "opacity-0"}`}
          >
            {t("show.panel.secs", { n: secs })}
          </span>
          {isAsked && (
            <span className="min-w-21 text-right font-semibold tabular-nums">
              {isCounted ? (
                t(voters === 1 ? "show.panel.votes.one" : "show.panel.votes", { n: writeNumber(voters, lang) })
              ) : (
                <span className="font-normal text-stone-500 dark:text-stone-400">
                  {t(later ? "show.panel.votes.in" : "show.panel.votes.none")}
                </span>
              )}
            </span>
          )}
        </>
      }
    >
      <div aria-hidden className="mb-1 mt-1 h-0.75 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
        <div
          className="size-full origin-left rounded-full bg-indigo-500 transition-transform duration-1000 ease-linear"
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
      <ul>
        {chats.map((chat) => (
          <Chat key={chat.id} chat={chat} data={data} only={only} asked={isAsked} act={act} />
        ))}
      </ul>
      <Fold open={hasSayings}>{hasSayings && <Sayings {...{ data, asked, later, covered, question, act }} />}</Fold>
      <Strike asked={asked} act={act} />
    </Part>
  );
}
