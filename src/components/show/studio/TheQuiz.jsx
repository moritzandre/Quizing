/* ====================================================================
   THE QUIZ
   --------------------------------------------------------------------
   Which one, how long it takes, and what the chat has to do in it. Some of
   it may be left out on a stream; the studio says what, and why. Clips and
   pictures from elsewhere are named by where they are in the quiz and where
   they come from, never by what they show: this page may be on the stream,
   and a title is often the answer.
   ==================================================================== */

import { useState } from "react";
import { Check, Film, Image as ImageIcon, ImageOff, ListChecks } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { allow, clear, rundownOf } from "../../../lib/stream/rundown.js";
import Modal from "../../Modal.jsx";
import { QuizEmblem } from "../../kit.jsx";
import { Button, FOCUS, TypeBadge } from "../../ui.jsx";
import AskChat from "./AskChat.jsx";
import { HOW, SMALL, counted, inARow } from "./looks.js";
import { Card, Fold, Notice, Row, Switch } from "./pieces.jsx";

/** Which quiz it is to be. Each one says how long it takes the way it would be played now. */
function QuizDialog({ studio, onClose }) {
  const { t } = useI18n();
  const { quizzes, quiz, settings, set } = studio;
  return (
    <Modal title={t("show.studio.quiz.pick")} icon={ListChecks} onClose={onClose} className="max-w-xl">
      <div className="flex flex-col gap-2">
        {quizzes.map((one, n) => {
          const on = one.id === quiz.id;
          const { many, minutes } = rundownOf(one, settings);
          return (
            <button
              key={one.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                set({ quizId: one.id });
                onClose();
              }}
              className={`flex items-center gap-3.5 rounded-xl border-2 px-3 py-2 text-left transition-[border-color,background-color,translate] duration-200 motion-safe:hover:translate-x-1 ${FOCUS} ${
                on
                  ? "border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-500/15"
                  : "border-stone-200 hover:border-stone-400 dark:border-stone-700 dark:hover:border-stone-500"
              }`}
            >
              <span className="size-12 shrink-0">
                <QuizEmblem n={n} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-semibold leading-snug wrap-anywhere">{one.title}</span>
                <span className={`mt-0.5 block ${HOW}`}>
                  {counted(t, "show.studio.quiz.facts", many, { m: minutes })}
                </span>
              </span>
              {on && <Check size={20} strokeWidth={3} className="shrink-0 text-indigo-600 dark:text-indigo-400" />}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

/** How much of something is in, and what goes with the rest: "2 of 5 are played, one question missing". */
const inPlay = (t, { n, total, lost }) =>
  [
    n ? t("show.studio.clips.some", { n, total }) : t("show.studio.clips.out"),
    lost > 0 && counted(t, "show.studio.clips.lost", lost),
  ]
    .filter(Boolean)
    .join(", ");

/** Whoever shows something from there can't say that they may: neither of them allows it. */
const NOT_ALLOWED = ["youtube", "spotify"];
const saysOf = ({ kind }) => `show.studio.clips.${NOT_ALLOWED.includes(kind) ? "risk" : "mine"}`;

/** The clips of a round, each with a switch of its own. */
function ClipsOfRound({ round, onClear }) {
  const { t } = useI18n();
  const { n, type, clips } = round;
  const all = clips.every(({ yes }) => yes);
  const risk = clips.find(({ kind }) => NOT_ALLOWED.includes(kind));
  const where = ({ ci, qi }) =>
    ci === null ? t("show.studio.clip.question", { n: qi + 1 }) : t("show.studio.clip.tile", { c: ci + 1, n: qi + 1 });
  // (a hint ladder can have several in one question)
  const nth = (clip) => {
    const beside = clips.filter(({ ci, qi }) => ci === clip.ci && qi === clip.qi);
    return beside.length > 1 ? ` (${beside.indexOf(clip) + 1})` : "";
  };
  return (
    <div className="rounded-xl bg-stone-100/80 p-3 dark:bg-stone-800/60">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h4 className="text-sm font-semibold">{t("show.studio.round", { n })}</h4>
        <TypeBadge type={type} />
        <span aria-hidden className={`ml-auto ${SMALL}`}>
          {t(saysOf(risk ?? clips[0]))}
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {clips.map((clip) => (
          <Switch
            key={clip.key}
            title={
              <>
                {where(clip)}
                {nth(clip)}, {t(`show.studio.clip.${clip.kind}`, { from: clip.from })}
                <span className="sr-only">: {t(saysOf(clip))}</span>
              </>
            }
            on={clip.yes}
            onChange={(yes) => onClear([clip.key], yes)}
          />
        ))}
        {/* (Spotify doesn't allow a single one of them, so nobody gets to say so of a whole round) */}
        {clips.length > 1 && !clips.some(({ kind }) => kind === "spotify") && (
          <div className="border-t border-stone-300 pt-2 dark:border-stone-600">
            <Switch
              title={t(`show.studio.clips.all${risk ? ".risk" : ""}`, { n })}
              on={all}
              onChange={(yes) =>
                onClear(
                  clips.map(({ key }) => key),
                  yes,
                )
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** @param {object} props the studio, as useStudio makes it */
export default function TheQuiz({ studio, i }) {
  const { t, lang } = useI18n();
  const { settings, set, quizzes, quiz, rundown } = studio;
  const { many, minutes, forChat, rounds, pictures, servers, lost } = rundown;
  const [picking, setPicking] = useState(false);

  const named = (some) =>
    inARow(
      lang,
      some.map(({ n, type }) => `${t("show.studio.round", { n })} (${t(`round.${type}.label`)})`),
    );
  const table = rounds.filter(({ gone }) => gone === "table");
  const watch = rounds.filter(({ gone, part }) => !gone && part === "out");
  const clips = rounds.flatMap((round) => round.clips);
  const cleared = clips.filter(({ yes }) => yes).length;
  const pictureCount = (some) => some.reduce((sum, { n }) => sum + n, 0);
  const allowed = pictureCount(servers.filter(({ yes }) => yes));
  const chatPlays = forChat === many ? "all" : forChat ? "some" : "none";
  const withChat = studio.chats.length > 0 || settings.way !== "guests";

  return (
    <Card
      id="quiz"
      n={3}
      i={i}
      done={many > 0}
      title={t("show.studio.quiz")}
      aside={
        <Button type="button" variant="outline" className="px-3.5 py-2 text-sm" onClick={() => setPicking(true)}>
          <ListChecks size={16} /> {t("show.studio.quiz.other")}
        </Button>
      }
    >
      <div key={quiz.id} className="qn-arrive flex gap-4">
        <div className="size-[74px] shrink-0">
          <QuizEmblem n={Math.max(0, quizzes.indexOf(quiz))} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-lg font-semibold leading-snug wrap-anywhere">{quiz.title}</p>
          {many > 0 && (
            <p className="mt-0.5 text-sm leading-snug text-stone-700 dark:text-stone-300">
              {counted(t, "show.studio.quiz.facts", many, { m: minutes })}{" "}
              {withChat && t(`show.studio.quiz.${chatPlays}`, { n: forChat })}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {rounds.map(({ id, type, gone }) => (
              <span key={id} className={`relative flex transition-[filter] duration-500 ${gone ? "grayscale" : ""}`}>
                <TypeBadge type={type} />
                {gone && (
                  <>
                    <span aria-hidden className="absolute inset-x-1.5 top-[calc(50%-0.5px)] h-px bg-current" />
                    <span className="sr-only">({t("show.studio.clips.out")})</span>
                  </>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>

      <Fold open={!many} className="pt-3">
        <Notice>{t(clips.length || servers.length ? "show.studio.quiz.emptyMedia" : "show.studio.quiz.empty")}</Notice>
      </Fold>
      <Fold open={many > 0 && table.length + watch.length > 0} className="flex flex-col gap-1.5 pt-3">
        {table.length > 0 && <p className={HOW}>{t("show.studio.quiz.table", { rounds: named(table) })}</p>}
        {watch.length > 0 && withChat && <p className={HOW}>{t("show.studio.quiz.watch", { rounds: named(watch) })}</p>}
      </Fold>
      {pictures > 0 && (
        <p className={`mt-3 flex gap-2 ${HOW}`}>
          <ImageIcon size={16} className="mt-px shrink-0" />
          <span>
            {counted(t, "show.studio.pictures", pictures)}{" "}
            {settings.way === "guests" && t("show.studio.pictures.guests")}
          </span>
        </p>
      )}

      {clips.length + servers.length > 0 && (
        <div className="mt-4">
          {clips.length > 0 && (
            <Row
              icon={Film}
              title={t("show.studio.clips")}
              value={inPlay(t, { n: cleared, total: clips.length, lost: lost.clips })}
            >
              <p className={HOW}>{t("show.studio.clips.how")}</p>
              {rounds
                .filter((round) => round.clips.length)
                .map((round) => (
                  <ClipsOfRound
                    key={round.id}
                    round={round}
                    onClear={(keys, yes) => set({ rights: clear(quiz, settings.rights, keys, yes) })}
                  />
                ))}
            </Row>
          )}
          {servers.length > 0 && (
            <Row
              icon={ImageOff}
              title={t("show.studio.servers")}
              value={inPlay(t, { n: allowed, total: pictureCount(servers), lost: lost.pictures })}
            >
              <p className={HOW}>{t("show.studio.servers.how")}</p>
              {servers.map(({ from, n, yes }) => (
                <Switch
                  key={from}
                  title={<span className="wrap-anywhere">{t("show.studio.server", { from })}</span>}
                  how={counted(t, "show.studio.server.many", n)}
                  on={yes}
                  onChange={(on) => set({ rights: allow(settings.rights, from, on) })}
                />
              ))}
            </Row>
          )}
        </div>
      )}
      {/* (without guests, everybody who plays would know what was said) */}
      <Fold open={settings.way === "guests"} className={clips.length + servers.length ? "" : "pt-4"}>
        <AskChat studio={studio} />
      </Fold>
      {picking && <QuizDialog studio={studio} onClose={() => setPicking(false)} />}
    </Card>
  );
}
