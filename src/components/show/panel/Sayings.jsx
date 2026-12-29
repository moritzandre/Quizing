/* ====================================================================
   THE PANEL: what the chats have typed
   --------------------------------------------------------------------
   Where words are asked for, somebody always has a spelling that nobody has
   thought of. Two taps, and it is right as well, for everybody who has typed
   it. At the buzzer one is enough, and it is a chat's press: then the host
   says whether it was right. (What is right presses by itself.)

   As long as the answer is covered, this list doesn't say either what is
   right, not even by a button that all the others have. That comes with
   the answer.

   The list only changes its order when one is clearly ahead, and not at all
   as long as a hand is over it, or a finger has just been there: it has to
   tap twice.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { writeNumber } from "../../../lib/guess.js";
import { sayingsOf, steady } from "../../../lib/stream/panel.js";
import Glide from "../../Glide.jsx";
import { Button } from "../../ui.jsx";
import { FADES_IN, SMALL, STRUCK } from "./looks.js";
import { Careful, Face } from "./pieces.jsx";

const SLIM = "h-7 min-w-19 px-2 py-0 text-xs pointer-coarse:h-10";
/** So high is a line, and there is room for so many of them from the start. */
const LINE = "[--line:2.125rem] pointer-coarse:[--line:2.75rem]";
const ROOM = 3;
/** After this time (ms) the host's page has counted the chats once more, or hasn't heard that it should. */
const COUNTED = 4000;
/** So long (ms) a finger that has been there may come back. */
const COMES_BACK = 3000;

/**
 * @param {object[]} lists see `sayingsOf`
 * @returns {[object[], object]} the same, each in the order in which it is to stand there, and what the box around them
 *   needs
 */
function useSteady(lists) {
  const shown = useRef([]);
  const [held, setHeld] = useState(false);
  const letGo = useRef(0);
  const hold = () => {
    clearTimeout(letGo.current);
    setHeld(true);
  };
  const leave = ({ pointerType }) => {
    letGo.current = setTimeout(() => setHeld(false), pointerType === "mouse" ? 0 : COMES_BACK);
  };
  useEffect(() => () => clearTimeout(letGo.current), []);
  const next = lists.map(({ chat, rows }) => {
    const before = shown.current.find((list) => list.chat?.id === chat?.id);
    return { chat, rows: steady(before?.rows ?? [], rows, held) };
  });
  useEffect(() => {
    shown.current = next;
  });
  return [next, { onPointerEnter: hold, onPointerLeave: leave }];
}

/**
 * What was accepted here a moment ago. All that is right is one line in the list, so soon this one is gone: until then
 * it says so already, and it doesn't take that back while it goes.
 * @param {object[]} chats of `host.show`
 * @param {string} question
 * @returns {[(said: string) => boolean, (said: string) => void]}
 */
function useAccepted(chats, question) {
  const [wish, setWish] = useState(null); // {said, question}
  const isListed = !!wish && chats.some(({ top }) => top.some(({ said, right }) => !right && said === wish.said));
  useEffect(() => {
    if (!isListed) return;
    const id = setTimeout(() => setWish(null), COUNTED);
    return () => clearTimeout(id);
  }, [isListed, wish]);
  return [(said) => wish?.said === said && wish.question === question, (said) => setWish({ said, question })];
}

/** What there is to say or to do about an answer: how it is, or the button with which it becomes something else. */
function Verdict({ chat, said, struck, right, taken, over, onAccept, onTake }) {
  const { t } = useI18n();
  if (struck) return <span className={SMALL}>{t("show.panel.state.wrong")}</span>;
  if (right)
    return (
      <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
        <Check size={14} strokeWidth={3} /> {t("show.panel.right")}
      </span>
    );
  if (over) return null;
  if (!chat)
    return (
      <Careful className={SLIM} aria-label={t("show.panel.accept.which", { said })} onClick={onAccept}>
        {t("show.panel.accept")}
      </Careful>
    );
  return (
    <Button
      type="button"
      variant="outline"
      className={SLIM}
      aria-label={t("show.panel.take.which", { said, chat: chat.name })}
      disabled={chat.sits || taken}
      onClick={onTake}
    >
      {t("show.panel.take")}
    </Button>
  );
}

/**
 * One list: what all chats have typed, or (`chat`, while there is a buzzer to win) only one of them.
 * @param {{chat: ?object, rows: object[], several: boolean, told: boolean, taken: boolean, over: boolean, isAccepted:
 *   Function, onAccept: Function, onTake: Function}} props `several` = other chats have lists, too; `told` = there is
 *   something to say about each line; `taken` = somebody has the buzzer already; `over` = there is nothing to decide
 */
function List({ chat, rows, several, told, taken, over, isAccepted, onAccept, onTake }) {
  const { lang } = useI18n();
  return (
    <div className={several ? "relative pl-7" : ""}>
      {several && <Face chat={chat} size={20} className={`absolute left-0 top-1.75 ${FADES_IN}`} />}
      <Glide className="flex flex-col">
        {rows.map(({ key, said, votes, right, struck }) => {
          const isRight = right || isAccepted(said);
          return (
            <div key={key} className={`flex h-(--line) items-center gap-2 text-[13px] ${FADES_IN}`}>
              <span
                title={said}
                className={`min-w-0 flex-1 truncate font-medium transition-colors duration-300 ${
                  struck ? STRUCK : isRight ? "text-emerald-700 dark:text-emerald-300" : ""
                }`}
              >
                {said}
              </span>
              {told && (
                <span className={`flex min-w-19 justify-end ${FADES_IN}`}>
                  <Verdict
                    {...{ chat, said, struck, taken, over }}
                    right={isRight}
                    onAccept={() => onAccept(said)}
                    onTake={() => onTake(said)}
                  />
                </span>
              )}
              <span className="min-w-8 text-right font-semibold tabular-nums">{writeNumber(votes, lang)}</span>
            </div>
          );
        })}
      </Glide>
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.data `host.show`
 * @param {import("../../../lib/stream/panel.js").Asked} props.asked
 * @param {boolean} props.later it comes with the answer
 * @param {boolean} props.covered the answer is
 * @param {string} props.question another one has another key
 * @param {(action: string, args: object) => void} props.act
 */
export default function Sayings({ data, asked, later, covered, question, act }) {
  const { t } = useI18n();
  const [lists, hold] = useSteady(sayingsOf(data.chats, asked, covered));
  const [isAccepted, accept] = useAccepted(data.chats, question);
  const lines = lists.reduce((sum, { rows }) => sum + rows.length, 0);
  const why = later ? "later" : asked.out ? "nobody" : "none";
  return (
    <div className="mt-1.5 border-t border-stone-200 pt-1.5 dark:border-stone-700">
      <h3 className={`font-semibold ${SMALL}`}>{t("show.panel.sayings")}</h3>
      <div
        {...hold}
        style={{ height: `calc(${Math.max(ROOM, lines)} * var(--line))` }}
        className={`${LINE} overflow-y-clip transition-[height] duration-500 ease-glide motion-reduce:transition-none`}
      >
        <Glide className="flex flex-col">
          {lists.map(({ chat, rows }) => (
            <List
              key={chat?.id ?? "all"}
              {...{ chat, rows, isAccepted }}
              several={!!chat && data.chats.length > 1}
              taken={asked.taken}
              over={!!data.struck || !!data.away}
              told={!!chat || !covered || asked.out === null} // (null = we'll never hear that it is out)
              onAccept={(said) => {
                accept(said);
                act("chatAccept", { said });
              }}
              onTake={(said) => act("chatTake", { id: chat.id, said })}
            />
          ))}
          {!lines && (
            <p key={why} className={`pt-1.5 ${SMALL} ${FADES_IN}`}>
              {t(`show.panel.sayings.${why}`)}
            </p>
          )}
        </Glide>
      </div>
    </div>
  );
}
