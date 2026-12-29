/* ====================================================================
   ASK YOUR CHAT
   --------------------------------------------------------------------
   A question for the chat, a minute of answers, and the quiz has one more
   round, in which the guests guess what was said. Asked here, best while
   everybody is still waiting for the start; the dialog (SurveyDialog.jsx)
   does the rest. Of its rounds only the questions are to be seen on this
   page, since it may be on the stream.
   ==================================================================== */

import { Suspense, lazy, useState } from "react";
import { Megaphone, MessagesSquare, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { behindOf } from "../../../lib/stream/channel.js";
import { MOST_EXTRA } from "../../../lib/stream/studio.js";
import Glide from "../../Glide.jsx";
import { IconButton } from "../../ui.jsx";
import { HOW, SMALL, counted } from "./looks.js";
import { Press, Row } from "./pieces.jsx";

const SurveyDialog = lazy(() => import("../SurveyDialog.jsx"));

/** As long as nobody knows how far a chat is behind, it is this far (s). */
const UNKNOWN = 12;
/** So long (s) it takes to read the last seconds of a clock, to type, and to press Enter. */
const TYPING = 4;

/** @param {object} props the studio, as useStudio makes it */
export default function AskChat({ studio }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const { settings, snapshot, show, room, chats, partOf, game } = studio;
  const rounds = settings.extra;
  const asked = chats.filter(({ login }) => !partOf(login).rests);
  const behind = asked.map(({ login }) => behindOf(login, snapshot).seconds ?? UNKNOWN);
  const running = game?.show?.way === "guests";
  const whyNot = () => {
    if (!asked.length) return t("show.studio.ask.noChat");
    return rounds.length < MOST_EXTRA ? null : t("show.studio.ask.full", { n: MOST_EXTRA });
  };
  const why = whyNot();

  return (
    <>
      <Row
        icon={MessagesSquare}
        title={t("show.studio.ask")}
        value={rounds.length ? counted(t, "show.studio.ask.rounds", rounds.length) : t("show.studio.ask.none")}
      >
        <p className={HOW}>
          {t("show.studio.ask.how")} {running && `${t("show.studio.ask.running")} `}
          {t("show.studio.ask.careful")}
        </p>
        {rounds.length > 0 && (
          <Glide className="flex flex-col gap-2">
            {rounds.map(({ id, questions: [{ q, entries }] }) => (
              <div
                key={id}
                className="flex items-center gap-2 rounded-xl bg-stone-100/80 py-2 pl-3 pr-2 dark:bg-stone-800/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-medium leading-snug wrap-anywhere">{q}</p>
                  <p className={SMALL}>{t("show.studio.ask.answers", { n: entries.length })}</p>
                </div>
                <IconButton
                  label={t("show.studio.ask.drop", { q })}
                  onClick={() => room.panel("dropRound", { id })}
                  className="shrink-0"
                >
                  <X size={16} />
                </IconButton>
              </div>
            ))}
          </Glide>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Press main={!rounds.length} disabled={!!why} onClick={() => setAsking(true)}>
            <Megaphone size={16} /> {t(`show.studio.ask.${rounds.length ? "another" : "now"}`)}
          </Press>
          {why && <p className={`min-w-40 flex-1 ${HOW}`}>{why}</p>}
        </div>
      </Row>
      {asking && (
        <Suspense fallback={null}>
          <SurveyDialog
            listen={show.listen}
            removed={show.removed}
            rehearse={snapshot.rehearsal ? show.explain : undefined}
            words={settings.words}
            late={Math.max(0, ...behind) + TYPING}
            onAsk={(question, now) => room.panel("ask", { question, ...now })}
            onRound={(round) => room.panel("addRound", { round })}
            onClose={() => setAsking(false)}
          />
        </Suspense>
      )}
    </>
  );
}
