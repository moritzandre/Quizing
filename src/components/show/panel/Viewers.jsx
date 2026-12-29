/* ====================================================================
   THE PANEL: the best viewers
   --------------------------------------------------------------------
   Their names are here some seconds before they are in the picture. So
   whoever has a name that nobody should have to read out loud is gone with
   one tap. It takes two to bring them back, or a double click would do that.
   Everybody else who plays along can be looked for: they may be the next in
   the picture, or want to be forgotten. Only the host gets to see this.
   ==================================================================== */

import { useReducer, useState } from "react";
import { Eye, EyeOff, Search, Trash2, Trophy } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import { FOCUS, Rank, inputCls } from "../../ui.jsx";
import { SMALL, STRUCK } from "./looks.js";
import { Careful, Face, Fold, FoldPart, Small } from "./pieces.jsx";
import { useKept } from "./useKept.js";

/** So many are always there; the others when somebody asks for them. */
const SHOWN = 5;
/** So many of those who are found: with the next letter there are fewer. */
const FOUND = 3;

/** Beside a name: the eye, and for whoever is hidden, a way to be rid of them altogether. */
function Eyes({ one: { user, name, hidden }, act }) {
  const { t } = useI18n();
  if (!hidden)
    return (
      <Small label={t("show.panel.viewers.hide", { name })} onClick={() => act("hideName", { user, yes: true })}>
        <Eye size={15} />
      </Small>
    );
  const key = {
    variant: "ghost",
    className: "h-7 min-w-7 px-1.5 py-0 text-xs pointer-coarse:h-10 pointer-coarse:min-w-10",
  };
  return (
    <>
      <Careful
        {...key}
        label={t("show.panel.viewers.forget", { name })}
        onClick={() => act("forgetName", { user, yes: true })}
      >
        <Trash2 size={14} />
      </Careful>
      <Careful
        {...key}
        label={t("show.panel.viewers.unhide", { name })}
        onClick={() => act("hideName", { user, yes: false })}
      >
        <EyeOff size={15} className="text-red-600 dark:text-red-400" />
      </Careful>
    </>
  );
}

/** `home` = the chat somebody writes in, where there are several. (Only the best have a place.) */
const Viewer = ({ one, home, act }) => (
  <div className="flex min-h-7.5 items-center gap-2 text-[13px]">
    {one.place && <Rank i={one.place - 1} className="size-5 text-[8px]" />}
    {home && <Face chat={home} size={16} />}
    <span className={`min-w-0 flex-1 truncate font-medium ${one.hidden ? STRUCK : ""}`}>{one.name}</span>
    <span className={`font-semibold tabular-nums ${one.hidden ? STRUCK : ""}`}>{one.points}</span>
    <Eyes one={one} act={act} />
  </div>
);

/** Anybody, by a part of their name. */
function Finder({ find, row }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const found = find(text);
  const says = !found.length ? "nobody" : found.length > FOUND ? "more" : null;
  return (
    <>
      <label className="relative mt-2 block">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500 dark:text-stone-400" />
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("show.panel.viewers.find")}
          aria-label={t("show.panel.viewers.find")}
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          className={`block py-1.5 pl-8 pr-2 text-[13px] pointer-coarse:py-2.5 ${inputCls}`}
        />
      </label>
      <Fold open={!!text.trim()}>
        {/* (there is room for all that may be said, so nothing moves with every letter) */}
        <div className="min-h-29 pt-1 pointer-coarse:min-h-36">
          <Glide className="flex flex-col">{found.slice(0, FOUND).map(row)}</Glide>
          <p role="status" className={SMALL}>
            {says && t(`show.panel.viewers.${says}`)}
          </p>
        </div>
      </Fold>
    </>
  );
}

/**
 * @param {object} props
 * @param {object[]} props.viewers the conductor's, the best first
 * @param {?(text: string) => object[]} props.find the conductor's
 * @param {object[]} props.chats of `host.show`
 * @param {(action: string, args: object) => void} props.act
 */
export default function Viewers({ viewers, find, chats, act }) {
  const { t } = useI18n();
  const [all, setAll] = useKept("allViewers", false);
  // (whoever is hidden, but isn't among the best, is no news: nobody would draw this anew for them)
  const [, lookAgain] = useReducer((n) => n + 1, 0);
  const press = (action, args) => {
    act(action, args);
    lookAgain();
  };
  const homeOf = (one) => (chats.length > 1 ? chats.find(({ id }) => id === one.chat) : null);
  const row = (one) => <Viewer key={one.user} one={one} home={homeOf(one)} act={press} />;
  return (
    <FoldPart name="viewers" icon={Trophy} title={t("show.panel.viewers")}>
      <Glide className="flex flex-col">{viewers.slice(0, SHOWN).map(row)}</Glide>
      {viewers.length > SHOWN && (
        <>
          <Fold open={all}>
            <Glide className="flex flex-col">{viewers.slice(SHOWN).map(row)}</Glide>
          </Fold>
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className={`mt-0.5 rounded-md py-1.5 text-xs font-semibold text-stone-600 underline decoration-current/40 underline-offset-2 hover:decoration-current dark:text-stone-300 ${FOCUS}`}
          >
            {t(all ? "show.panel.viewers.fewer" : "show.panel.viewers.all", { n: viewers.length })}
          </button>
        </>
      )}
      <p className={`mt-1 ${SMALL}`}>{t("show.panel.viewers.how")}</p>
      {find && <Finder find={find} row={row} />}
    </FoldPart>
  );
}
