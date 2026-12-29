/* ====================================================================
   THE PANEL: the best viewers
   --------------------------------------------------------------------
   Their names are here some seconds before they are in the picture. So
   whoever has a name that nobody should have to read out loud is gone with
   one tap. It takes two to bring them back, or a double click would do that.
   Only the host gets to see this.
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

/** `home` = the chat somebody writes in, where there are several. */
const Viewer = ({ one, home, act }) => (
  <div className="flex min-h-7.5 items-center gap-2 text-[13px]">
    <Rank i={one.place - 1} className="size-5 text-[8px]" />
    {home && <Face chat={home} size={16} />}
    <span className={`min-w-0 flex-1 truncate font-medium ${one.hidden ? STRUCK : ""}`}>{one.name}</span>
    <span className={`font-semibold tabular-nums ${one.hidden ? STRUCK : ""}`}>{one.points}</span>
    <Eyes one={one} act={act} />
  </div>
);

/**
 * @param {object} props
 * @param {object[]} props.viewers the conductor's, the best first
 * @param {object[]} props.chats of `host.show`
 * @param {(action: string, args: object) => void} props.act
 */
export default function Viewers({ viewers, chats, act }) {
  const { t } = useI18n();
  const [all, setAll] = useKept("allViewers", false);
  const homeOf = (one) => (chats.length > 1 ? chats.find(({ id }) => id === one.chat) : null);
  const row = (one) => <Viewer key={one.user} one={one} home={homeOf(one)} act={act} />;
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
    </FoldPart>
  );
}
