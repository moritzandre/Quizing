/* ====================================================================
   THE PANEL: what the chats have typed
   --------------------------------------------------------------------
   Where words are asked for, somebody always has a spelling that nobody has
   thought of. Two taps, and it is right as well, for everybody who has typed
   it. At the buzzer one is enough, and it is a chat's press: then the host
   says whether it was right. (What is right presses by itself.)

   The list only changes its order when one is clearly ahead, and not at all
   as long as a hand is over it.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { writeNumber } from "../../../lib/guess.js";
import { sayingsOf, steady } from "../../../lib/stream/panel.js";
import Glide from "../../Glide.jsx";
import { Button } from "../../ui.jsx";
import { SMALL, STRUCK } from "./looks.js";
import { Careful, Face } from "./pieces.jsx";

const SLIM = "h-7 min-w-19 px-2 py-0 text-xs";
/** So high is a line (rem; `h-8.5`), and there is room for so many of them from the start. */
const LINE = 2.125;
const ROOM = 3;

/** @returns {[object[], object]} the lists, each in the order in which it is to stand there, and what the box around them needs */
function useSteady(lists) {
  const shown = useRef([]);
  const [held, setHeld] = useState(false);
  const next = lists.map(({ chat, rows }) => {
    const before = shown.current.find((list) => list.chat?.id === chat?.id);
    return { chat, rows: steady(before?.rows ?? [], rows, held) };
  });
  useEffect(() => {
    shown.current = next;
  });
  return [next, { onPointerEnter: () => setHeld(true), onPointerLeave: () => setHeld(false) }];
}

/** What there is to say or to do about an answer: how it is, or the button with which it becomes something else. */
function Verdict({ chat, said, right, struck, taken, act }) {
  const { t } = useI18n();
  if (struck) return <span className={SMALL}>{t("show.panel.state.wrong")}</span>;
  if (right)
    return (
      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        <Check size={14} strokeWidth={3} /> {t("show.panel.right")}
      </span>
    );
  if (!chat)
    return (
      <Careful className={SLIM} onClick={() => act("chatAccept", { said })}>
        {t("show.panel.accept")}
      </Careful>
    );
  return (
    <Button
      type="button"
      variant="outline"
      className={SLIM}
      disabled={chat.sits || taken}
      onClick={() => act("chatTake", { id: chat.id, said })}
    >
      {t("show.panel.take")}
    </Button>
  );
}

/**
 * One list: what all chats have typed, or (`chat`, while there is a buzzer to win) only one of them.
 * @param {{chat: ?object, rows: object[], several: boolean, taken: boolean, act: Function}} props `several` = other chats
 *   have lists, too; `taken` = somebody has the buzzer already
 */
function List({ chat, rows, several, taken, act }) {
  const { lang } = useI18n();
  return (
    <div className={several ? "relative pl-7" : ""}>
      {several && <Face chat={chat} size={20} className="absolute left-0 top-1.75" />}
      <Glide className="flex flex-col">
        {rows.map(({ key, said, votes, right, struck }) => (
          <div key={key} className="flex h-8.5 items-center gap-2 text-[13px]">
            <span
              title={said}
              className={`min-w-0 flex-1 truncate font-medium ${
                struck ? STRUCK : right ? "text-emerald-700 dark:text-emerald-300" : ""
              }`}
            >
              {said}
            </span>
            <span className="min-w-8 text-right font-semibold tabular-nums">{writeNumber(votes, lang)}</span>
            <span className="flex min-w-19 justify-end">
              <Verdict {...{ chat, said, right, struck, taken, act }} />
            </span>
          </div>
        ))}
      </Glide>
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.data `host.show`
 * @param {{phase: ?string, out: ?boolean, taken: boolean}} props.asked see `askedOf`
 * @param {(action: string, args: object) => void} props.act
 */
export default function Sayings({ data, asked, act }) {
  const { t } = useI18n();
  const [lists, hold] = useSteady(sayingsOf(data.chats, asked));
  const lines = lists.reduce((sum, { rows }) => sum + rows.length, 0);
  return (
    <div className="mt-1.5 border-t border-stone-200 pt-1.5 dark:border-stone-700">
      <h3 className={`font-semibold ${SMALL}`}>{t("show.panel.sayings")}</h3>
      <div
        {...hold}
        style={{ height: `${Math.max(ROOM, lines) * LINE}rem` }}
        className="overflow-y-clip transition-[height] duration-500 ease-glide motion-reduce:transition-none"
      >
        {lists.map(({ chat, rows }) => (
          <List
            key={chat?.id ?? "all"}
            {...{ chat, rows, act }}
            several={!!chat && data.chats.length > 1}
            taken={asked.taken}
          />
        ))}
        {!lists.length && <p className={`pt-1.5 ${SMALL}`}>{t("show.panel.sayings.none")}</p>}
      </div>
    </div>
  );
}
