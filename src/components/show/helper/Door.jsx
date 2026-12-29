/* ====================================================================
   A HELPER IN FRONT OF THE DOOR
   --------------------------------------------------------------------
   Who are you, please wait, not this time, it's over: always one thing to
   know, and at most one thing to do. In a tab, on a phone, and in OBS,
   where there is hardly more room than for the card itself.
   ==================================================================== */

import { useEffect, useState } from "react";
import { DoorOpen, Hand, HeartHandshake, LoaderCircle, Unlink, Unplug, WifiOff } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { fmtClock } from "../../../lib/model.js";
import { MAX_NAME } from "../../../lib/stream/names.js";
import LetterTiles from "../../LetterTiles.jsx";
import Swap from "../../Swap.jsx";
import { Button, FOCUS, ON_SCENE, Words, cardCls, inputCls } from "../../ui.jsx";
import { useUntil } from "../panel/clocks.js";
import { PATIENCE } from "./steps.js";

const ICONS = {
  link: Unlink,
  old: Unlink,
  refused: Hand,
  out: Hand,
  left: DoorOpen,
  back: Unplug,
  offline: WifiOff,
  over: HeartHandshake,
};
/** Where there is something to do: to come in (again). */
const BACK_IN = { refused: "again", out: "again", left: "comeBack" };

const CARD = `${cardCls} w-full p-5 text-center`;
const HEADLINE = "text-balance text-2xl font-bold leading-tight tracking-tight";
const WHY = "mt-2 text-pretty text-stone-700 dark:text-stone-200";
const SMALL = "text-pretty text-xs leading-snug text-stone-600 dark:text-stone-300";

/** What the button says that knocks. (Mostly the host's page answers at once, so nothing flies away for that.) */
function KnockButton({ busy, disabled, waits, children, ...props }) {
  const { t } = useI18n();
  const Icon = busy ? LoaderCircle : DoorOpen;
  return (
    <Button
      variant="accent"
      className="mt-4 w-full px-3 py-3.5 text-base"
      disabled={busy || disabled || waits}
      aria-busy={busy}
      {...props}
    >
      {/* (in a dock, there is only room for it or for the clock) */}
      {!waits && <Icon size={19} className={busy ? "motion-safe:animate-spin" : ""} />}
      {busy ? t("show.panel.door.knocking") : children}
    </Button>
  );
}

function Form({ name: before, busy, onKnock }) {
  const { t } = useI18n();
  const [name, setName] = useState(before);
  return (
    <form
      className={CARD}
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() && !busy) onKnock(name.trim());
      }}
    >
      <h2 className={HEADLINE}>
        <Words text={t("show.panel.door.hello")} />
      </h2>
      <p className={WHY}>{t("show.panel.door.hello.why")}</p>
      <label className="mt-4 block text-left">
        <span className="mb-1 block text-sm font-semibold">{t("show.panel.door.name")}</span>
        <input
          type="text"
          autoComplete="nickname"
          maxLength={MAX_NAME}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${inputCls} h-12 px-4 text-lg font-semibold`}
        />
      </label>
      <KnockButton type="submit" busy={busy} disabled={!name.trim()}>
        {t("show.panel.door.ask")}
      </KnockButton>
      <p className={`mt-3 ${SMALL}`}>{t("show.panel.door.data")}</p>
    </form>
  );
}

/** Knock again, as soon as the host can hear it. */
function AgainButton({ kind, since, busy, onKnock }) {
  const { t } = useI18n();
  const left = useUntil(kind === "left" ? null : since + PATIENCE, Date.now);
  return (
    <KnockButton type="button" busy={busy} waits={left > 0} onClick={onKnock}>
      {t(`show.panel.door.${BACK_IN[kind]}`)}
      {left > 0 && <span className="tabular-nums">({fmtClock(left)})</span>}
    </KnockButton>
  );
}

/** So long (ms) the two words stay after the host has taken them away: mostly the answer is right behind that. */
const LINGER = 400;

/** What was there a moment ago, if there is nothing now. */
function useLinger(now) {
  const [last, setLast] = useState(now);
  if (now && now !== last) setLast(now);
  useEffect(() => {
    if (now) return;
    const id = setTimeout(() => setLast(null), LINGER);
    return () => clearTimeout(id);
  }, [now]);
  return now ?? last;
}

/** They have asked. Now both have the same two words in front of them, so nobody lets in the wrong one. */
function Waiting({ word: now, onChange }) {
  const { t } = useI18n();
  const word = useLinger(now);
  const text = `show.panel.door.${word ? "waiting" : "nobody"}`;
  return (
    <div className={CARD}>
      <h2 className={HEADLINE}>
        <Words key={text} text={t(text)} />
      </h2>
      {word && <LetterTiles compact letters={word} className="mb-3 mt-5" />}
      <p className={WHY}>{t(`${text}.why`)}</p>
      <button
        type="button"
        onClick={onChange}
        className={`mt-3 rounded-md px-2 py-1.5 text-sm font-semibold text-stone-600 underline decoration-current/40 underline-offset-2 hover:decoration-current dark:text-stone-300 ${FOCUS}`}
      >
        {t("show.panel.door.change")}
      </button>
    </div>
  );
}

/** One thing to know, and perhaps the way back in. */
function Notice({ kind, since, busy, onKnock }) {
  const { t } = useI18n();
  const Icon = ICONS[kind];
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <span className="qn-float rounded-full border-4 border-white bg-stone-200 p-3.5 text-stone-700 shadow-lg dark:border-stone-800 dark:bg-stone-700 dark:text-stone-50">
        <Icon size={36} />
      </span>
      <div className={CARD}>
        <h2 className={HEADLINE}>
          <Words text={t(`show.panel.door.${kind}`)} />
        </h2>
        <p className={WHY}>{t(`show.panel.door.${kind}.why`)}</p>
        {BACK_IN[kind] && <AgainButton kind={kind} since={since} busy={busy} onKnock={onKnock} />}
      </div>
    </div>
  );
}

/**
 * @param {object} props
 * @param {ReturnType<import("./useSteps.js").useSteps>} props.steps
 * @param {?string} props.word Two words that the host sees as well; null = the host hasn't heard us yet, or is gone.
 */
export default function Door({ steps, word }) {
  const { t } = useI18n();
  const { page, name, since, busy, long, knock } = steps;
  const [changing, setChanging] = useState(false); // (they have asked, and want to give another name)
  const shown = page === "back" && !long ? "connecting" : page === "waiting" && changing ? "form" : page;
  return (
    <Swap id={shown} box="mx-auto w-full max-w-md" className="flex flex-col items-center">
      {shown === "connecting" ? (
        <p
          className={`qn-arrive flex items-center gap-2.5 text-lg font-semibold ${ON_SCENE}`}
          style={{ "--after": "0.4s" }}
        >
          <LoaderCircle size={22} className="motion-safe:animate-spin" /> {t("show.panel.door.moment")}
        </p>
      ) : shown === "form" ? (
        <Form
          name={name}
          busy={busy}
          onKnock={(next) => {
            setChanging(false);
            knock(next);
          }}
        />
      ) : shown === "waiting" ? (
        <Waiting word={word} onChange={() => setChanging(true)} />
      ) : (
        <Notice kind={shown} since={since} busy={busy} onKnock={() => knock(name)} />
      )}
    </Swap>
  );
}
