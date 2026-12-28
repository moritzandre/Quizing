/* ====================================================================
   THE PANEL: the best viewers
   --------------------------------------------------------------------
   Their names are here some seconds before they are in the picture. So
   whoever has a name that nobody should have to read out loud is gone with
   one tap, and one more brings them back. Only the host gets to see this.
   ==================================================================== */

import { Eye, EyeOff, Trash2, Trophy } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import { FOCUS, Rank } from "../../ui.jsx";
import { SMALL, STRUCK } from "./looks.js";
import { Careful, Face, Fold, FoldPart, Small } from "./pieces.jsx";
import { useKept } from "./useKept.js";

/** So many are always there; the others when somebody asks for them. */
const SHOWN = 5;

/** The eye beside a name. */
function HideIt({ one: { user, name, hidden }, act }) {
  const { t } = useI18n();
  return (
    <>
      {hidden && (
        <Careful
          bare
          variant="ghost"
          aria-label={t("show.panel.viewers.forget", { name })}
          title={t("show.panel.viewers.forget", { name })}
          className="h-7 min-w-7 px-1.5 py-0 text-xs"
          onClick={() => act("forgetName", { user, yes: true })}
        >
          <Trash2 size={14} />
        </Careful>
      )}
      <Small
        label={t(hidden ? "show.panel.viewers.unhide" : "show.panel.viewers.hide", { name })}
        aria-pressed={!!hidden}
        onClick={() => act("hideName", { user, yes: !hidden })}
      >
        {hidden ? <EyeOff size={15} className="text-red-600 dark:text-red-400" /> : <Eye size={15} />}
      </Small>
    </>
  );
}

/** `home` = the chat somebody writes in, where there are several. */
const Viewer = ({ one, home, act }) => (
  <div className="flex min-h-7.5 items-center gap-2 text-[13px]">
    <Rank i={one.place - 1} className="size-5 text-[8px]" />
    {home && <Face chat={home} size={16} />}
    <span className={`min-w-0 flex-1 truncate font-medium ${one.hidden ? STRUCK : ""}`}>{one.name}</span>
    <span className={`font-semibold tabular-nums ${one.hidden ? STRUCK : ""}`}>{one.points}</span>
    <HideIt one={one} act={act} />
  </div>
);

/**
 * @param {object} props
 * @param {{mine: object[], first: object[]}} props.names the conductor's
 * @param {object[]} props.chats of `host.show`
 * @param {(action: string, args: object) => void} props.act
 */
export default function Viewers({ names: { mine = [], first = [] }, chats, act }) {
  const { t } = useI18n();
  const [all, setAll] = useKept("allViewers", false);
  const isHidden = (user) => !!mine.find((one) => one.user === user)?.hidden;
  const homeOf = (one) => (chats.length > 1 ? chats.find(({ id }) => id === one.chat) : null);
  const row = (one) => <Viewer key={one.user} one={one} home={homeOf(one)} act={act} />;
  return (
    <FoldPart name="viewers" icon={Trophy} title={t("show.panel.viewers")}>
      {first.length > 0 && (
        <div className="mb-1 rounded-lg bg-stone-100/80 px-2 py-1.5 dark:bg-stone-800/60">
          <h3 className={`font-semibold ${SMALL}`}>{t("show.panel.viewers.first")}</h3>
          {first.map((one) => (
            <div key={one.user} className="flex min-h-7 items-center gap-2 text-[13px]">
              <span className={`min-w-0 flex-1 truncate font-medium ${isHidden(one.user) ? STRUCK : ""}`}>
                {one.name}
              </span>
              <HideIt one={{ ...one, hidden: isHidden(one.user) }} act={act} />
            </div>
          ))}
        </div>
      )}
      <Glide className="flex flex-col">{mine.slice(0, SHOWN).map(row)}</Glide>
      {mine.length > SHOWN && (
        <>
          <Fold open={all}>
            <Glide className="flex flex-col">{mine.slice(SHOWN).map(row)}</Glide>
          </Fold>
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className={`mt-0.5 rounded-md py-1.5 text-xs font-semibold text-stone-600 underline decoration-current/40 underline-offset-2 hover:decoration-current dark:text-stone-300 ${FOCUS}`}
          >
            {t(all ? "show.panel.viewers.fewer" : "show.panel.viewers.all", { n: mine.length })}
          </button>
        </>
      )}
      <p className={`mt-1 ${SMALL}`}>{t("show.panel.viewers.how")}</p>
    </FoldPart>
  );
}
