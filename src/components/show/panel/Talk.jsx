/* ====================================================================
   THE PANEL: what the chat says besides its votes
   --------------------------------------------------------------------
   While a question is open, a chat is nothing but letters. Whoever wants to
   talk with their viewers finds here what is left without them. It stays at
   the newest message, unless somebody is reading further up.
   ==================================================================== */

import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, MessageSquareText } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { FOCUS } from "../../ui.jsx";
import { Face, FoldPart } from "./pieces.jsx";

/** So near (px) to the end still is the end. */
const NEAR = 24;

/**
 * @param {object} props
 * @param {Array<{id: string, name: string, chat: string, text: string}>} props.talk the newest last
 * @param {object[]} props.chats of `host.show`
 */
export default function Talk({ talk, chats }) {
  const { t } = useI18n();
  const box = useRef(null);
  const [away, setAway] = useState(false); // is somebody reading further up?
  const newest = talk.at(-1)?.id;
  const toEnd = () => box.current && (box.current.scrollTop = box.current.scrollHeight);
  useLayoutEffect(() => {
    if (!away) toEnd();
  }, [newest, away]);
  return (
    <FoldPart name="talk" icon={MessageSquareText} title={t("show.panel.talk")}>
      <div className="relative">
        <div
          ref={box}
          tabIndex={0}
          role="log"
          aria-label={t("show.panel.talk")}
          onScroll={({ currentTarget: el }) => setAway(el.scrollHeight - el.scrollTop - el.clientHeight > NEAR)}
          className={`qn-scroll h-44 overflow-y-auto rounded-lg bg-stone-100/80 px-2.5 py-2 text-[13px] leading-snug dark:bg-stone-800/60 ${FOCUS}`}
        >
          {talk.map(({ id, name, chat, text }) => {
            const home = chats.length > 1 && chats.find((one) => one.id === chat);
            return (
              <p key={id} className="mb-1 wrap-anywhere">
                {home && <Face chat={home} size={14} className="mr-1 align-[-2px]" />}
                <span className="font-semibold text-indigo-700 dark:text-indigo-300">{name}</span> {text}
              </p>
            );
          })}
        </div>
        {away && (
          <button
            type="button"
            onClick={() => setAway(false)}
            className={`qn-pop absolute bottom-2 left-1/2 -ml-16 flex w-32 items-center justify-center gap-1 rounded-full bg-indigo-600 py-1.5 text-xs font-semibold text-white shadow-md ${FOCUS}`}
          >
            <ArrowDown size={13} /> {t("show.panel.talk.newest")}
          </button>
        )}
      </div>
    </FoldPart>
  );
}
