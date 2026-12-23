/* ====================================================================
   ROUND BODY — read-only round renderer for the TV presenter
   --------------------------------------------------------------------
   Renders the clean, audience-facing view of the current question from the
   streamed present/live payload (see lib/model buildPresentQ / buildLive).
   It is purely presentational: no controls, no awarding; map pins appear only
   on reveal (guess coordinates aren't sent until then). Reuses the
   pure media children (MorphImage / FusionImage / HintMedia / YouTubePlayer
   / LeafletMap). The host screen keeps its own interactive rendering.
   ==================================================================== */

import { hintHasContent, mapillaryEmbedUrl, clipEnd, crowdWinners } from "../lib/model.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { optionsFor, Avatar, ON_SCENE, SCENE_PLATE } from "./ui.jsx";
import { GuessGrid, TraitLegend, AnyQuote, AnyColors } from "./anythingleTraits.jsx";
import { Check, X, Target, Volume2 } from "lucide-react";
import MorphImage from "./MorphImage.jsx";
import FusionImage from "./FusionImage.jsx";
import HintMedia from "./HintMedia.jsx";
import MediaPlayer from "./MediaPlayer.jsx";
import LeafletMap from "./LeafletMap.jsx";
import MapillaryEmbed from "./MapillaryEmbed.jsx";
import SpectrumBar from "./SpectrumBar.jsx";

const LETTERS = ["A", "B", "C", "D", "E", "F"];
const answerCls = "qn-pop qn-answer mt-6 text-3xl font-bold text-indigo-600 dark:text-indigo-400 md:text-4xl";

/** Hints / clues are anchored at the bottom: nobody scrolls a TV, so when a long
    ladder outgrows the screen it's the oldest hint that leaves, not the newest. */
const ladderCls = "mx-auto flex h-full min-h-0 w-full flex-col-reverse overflow-y-auto";

/** Question heading (module-scope so it reconciles by type, not remounts per live update).
    Its width follows the font size, so a line never runs into the Christmas moon. */
const Q = ({ children }) => (
  <h2 className="mx-auto max-w-3xl text-balance text-2xl font-bold leading-snug tracking-tight md:max-w-[12.8em] md:text-4xl">
    {children}
  </h2>
);

/** The letter in front of an option (A, B, C…). */
const Letter = ({ on = false, children }) => (
  <span
    className={`qn-read flex h-[1.5em] w-[1.5em] shrink-0 items-center justify-center rounded-full text-xl font-bold ${
      on ? "bg-emerald-500 text-white" : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
    }`}
  >
    <span className="text-[0.7em]">{children}</span>
  </span>
);

/**
 * @param {object} props
 * @param {string} props.type Round type.
 * @param {object} props.q Static display fields (present.q).
 * @param {boolean} props.revealed
 * @param {number} props.hintsShown
 * @param {number} props.step Morph/fusion reveal step (also the video clip-ladder step).
 * @param {object|null} props.reveal Answer data (live.reveal), present once revealed.
 * @param {{n:number,action:string}|null} [props.transport] Remote media transport (play/pause/restart).
 * @param {boolean} [props.stage] This screen is the audio/video stage — render the real player (else a placeholder).
 * @param {boolean} [props.compact] Smaller media heights (for the host phone mirror).
 * @param {string} [props.qKey] Stable per-question key so the player remounts on a new question (even same URL).
 */
export default function RoundBody({
  type,
  q = {},
  revealed = false,
  hintsShown = 1,
  step = 0,
  morphProgress = 0,
  reveal = null,
  transport = null,
  stage = false,
  compact = false,
  qKey = "",
  volume = 100,
  whoknows = null,
  anythingle = null,
  toplist = null,
  tally = null,
  review = false,
}) {
  const { t } = useI18n();
  // Options sit in boxes that grow with the TV; the phone mirror keeps its fixed padding.
  const row = compact ? "px-4 py-3" : "qn-read px-[0.55em] py-[0.4em]";

  if (type === "classic" || type === "jeopardy") {
    const clueMedia = type === "jeopardy" && q.media && hintHasContent(q.media) ? q.media : null;
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center text-center">
        {(type !== "jeopardy" || q.clue) && <Q>{type === "jeopardy" ? q.clue : q.q}</Q>}
        {clueMedia && (
          <div className={`mx-auto w-full max-w-2xl ${q.clue ? "mt-6" : ""}`}>
            <HintMedia hint={clueMedia} />
          </div>
        )}
        {revealed && reveal?.answer != null && <p className={answerCls}>{reveal.answer}</p>}
      </div>
    );
  }

  if (type === "hints") {
    const all = (Array.isArray(q.hints) ? q.hints : []).filter(hintHasContent);
    // A pub-quiz review shows the full ladder — the guessing already happened.
    const shown = review ? all : all.slice(0, Math.max(1, hintsShown));
    return (
      <div className={`${ladderCls} max-w-3xl xl:max-w-5xl`}>
        <div className="my-auto shrink-0">
          <div className="space-y-3">
            {shown.map((h, i) => (
              <div
                key={i}
                className="qn-fade-up rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
              >
                <HintMedia hint={h} />
              </div>
            ))}
          </div>
          {revealed && reveal?.answer != null && <p className={`${answerCls} text-center`}>{reveal.answer}</p>}
        </div>
      </div>
    );
  }

  if (type === "connect") {
    const all = (Array.isArray(q.clues) ? q.clues : []).filter(hintHasContent);
    const shown = review ? all : all.slice(0, Math.max(1, hintsShown));
    return (
      <div className={`${ladderCls} max-w-3xl xl:max-w-5xl`}>
        {/* the padding keeps the number badges inside the scroll box */}
        <div className="my-auto shrink-0 pl-2 pt-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {shown.map((c, i) => (
              <div
                key={i}
                className="qn-fade-up relative rounded-2xl border-2 border-blue-200 bg-white p-4 dark:border-blue-500/30 dark:bg-stone-900"
              >
                <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 font-pixel text-[10px] text-white shadow">
                  {i + 1}
                </span>
                <HintMedia hint={c} />
              </div>
            ))}
          </div>
          {revealed && reveal?.answer != null && <p className={`${answerCls} mt-4 text-center`}>{reveal.answer}</p>}
        </div>
      </div>
    );
  }

  if (type === "video" || type === "clip") {
    return (
      <div className="flex h-full min-h-0 flex-col text-center">
        {q.q && (
          <div className="shrink-0">
            <Q>{q.q}</Q>
          </div>
        )}
        <div className="relative mt-4 min-h-0 flex-1">
          {stage ? (
            <div className="absolute inset-0 m-auto aspect-video max-h-full max-w-full">
              <MediaPlayer
                key={qKey || q.url || "none"}
                url={q.url}
                audioOnly={!!q.audioOnly}
                reverse={!!q.reverse}
                revealed={revealed}
                start={q.start}
                end={clipEnd(q, step)}
                transport={transport}
                controls={false}
                volume={volume}
              />
            </div>
          ) : (
            <div className="absolute inset-0 m-auto flex aspect-video max-h-full max-w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 text-stone-400 dark:border-stone-700 dark:text-stone-500 xmas:bg-white/70 xmas:dark:bg-stone-950/60">
              <Volume2 size={compact ? 28 : 44} />
              <p className="qn-read text-sm font-medium">{t("play.clipElsewhere")}</p>
            </div>
          )}
        </div>
        {revealed && reveal?.answer != null && <p className={`${answerCls} shrink-0`}>{reveal.answer}</p>}
      </div>
    );
  }

  if (type === "image") {
    return (
      <div className="flex h-full min-h-0 flex-col text-center">
        {q.q && (
          <div className="shrink-0">
            <Q>{q.q}</Q>
          </div>
        )}
        <div className="mt-4 flex min-h-0 flex-1 items-center justify-center">
          {q.url ? (
            <img
              src={q.url}
              alt=""
              className="max-h-full max-w-full rounded-2xl border border-stone-200 bg-white object-contain shadow-sm dark:border-stone-800 dark:bg-stone-900"
            />
          ) : null}
        </div>
        {revealed && reveal?.answer != null && <p className={`${answerCls} shrink-0`}>{reveal.answer}</p>}
      </div>
    );
  }

  if (type === "morph") {
    return (
      <div className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col items-center justify-center text-center">
        <MorphImage url={q.url} effect={q.effect} progress={review ? 1 : morphProgress} revealed={revealed} />
        {revealed && reveal?.answer != null && <p className={`${answerCls} shrink-0`}>{reveal.answer}</p>}
      </div>
    );
  }

  if (type === "fusion") {
    return (
      <div className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col items-center justify-center text-center">
        <FusionImage urlA={q.urlA} urlB={q.urlB} steps={q.steps} step={step} revealed={revealed} />
        {revealed && reveal?.answer != null && <p className={`${answerCls} shrink-0`}>{reveal.answer}</p>}
      </div>
    );
  }

  if (type === "map") {
    const ans = revealed ? reveal?.answer : null;
    // Before reveal, show the street view (the puzzle) if the question has one;
    // on reveal switch to the map so the answer location is shown.
    const showStreet = !revealed && mapillaryEmbedUrl(q.street);
    return (
      <div className="flex h-full min-h-0 flex-col text-center">
        {q.q && (
          <div className="shrink-0">
            <Q>{q.q}</Q>
          </div>
        )}
        <div className="mt-4 min-h-0 flex-1">
          {showStreet ? (
            <MapillaryEmbed street={q.street} className="h-full w-full" />
          ) : (
            <LeafletMap
              key={qKey}
              answer={
                ans && ans.lat != null && ans.lng != null ? { lat: ans.lat, lng: ans.lng, label: ans.name } : undefined
              }
              guesses={revealed ? reveal?.guesses || [] : []}
              showLines={revealed}
              tileLayer={q.tileLayer}
              className="h-full w-full"
            />
          )}
        </div>
        {ans?.name && <p className={`${answerCls} shrink-0`}>{ans.name}</p>}
      </div>
    );
  }

  if (type === "choice" || type === "truefalse" || type === "higherlower") {
    const options = optionsFor(type, q, t);
    const binary = type !== "choice";
    return (
      <div className="flex h-full min-h-0 flex-col justify-center overflow-y-auto text-center">
        <Q>{q.q}</Q>
        <div className="mx-auto mt-6 grid w-full max-w-2xl gap-3 sm:grid-cols-2 xl:max-w-5xl">
          {options.map((opt, oi) => {
            const correct = revealed && reveal?.correct === oi;
            return (
              <div
                key={oi}
                className={`flex items-center gap-3 rounded-2xl border text-left ${row} ${
                  correct
                    ? "border-emerald-400 bg-emerald-50 dark:border-emerald-500/50 dark:bg-emerald-500/10"
                    : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                }`}
              >
                {!binary && <Letter on={correct}>{LETTERS[oi]}</Letter>}
                <span className="qn-read min-w-0 flex-1 font-medium md:text-lg">{opt}</span>
                {correct && (
                  <Check size={compact ? 18 : 26} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
              </div>
            );
          })}
        </div>
        {revealed && binary && reveal?.note && (
          <p
            className={`qn-read mx-auto mt-4 max-w-xl text-sm text-stone-500 dark:text-stone-400 md:text-lg xl:max-w-4xl ${ON_SCENE}`}
          >
            {reveal.note}
          </p>
        )}
      </div>
    );
  }

  if (type === "crowdsays") {
    const options = q.options || [];
    const counts = options.map((_, oi) => (Array.isArray(tally) ? Math.max(0, tally[oi] || 0) : 0));
    const total = counts.reduce((a, b) => a + b, 0);
    const winners = revealed && q.mode !== "poll" ? crowdWinners(counts, q.mode) : [];
    const capKey =
      q.mode === "minority" ? "play.crowdMinority" : q.mode === "poll" ? "play.crowdPoll" : "play.crowdMajority";
    return (
      <div className="flex h-full min-h-0 flex-col justify-center overflow-y-auto text-center">
        <Q>{q.q}</Q>
        <div className="mx-auto mt-6 w-full max-w-2xl space-y-2 xl:max-w-4xl">
          {options.map((opt, oi) => {
            const won = winners.includes(oi);
            const pct = total ? Math.round((counts[oi] / total) * 100) : 0;
            return (
              <div
                key={oi}
                className={`relative overflow-hidden rounded-2xl border text-left transition ${row} ${
                  revealed && !won ? "opacity-50" : ""
                } ${
                  won
                    ? "border-rose-400 bg-rose-50 dark:border-rose-500/50 dark:bg-rose-500/10"
                    : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-rose-100 transition-[width] duration-500 dark:bg-rose-500/15"
                  style={{ width: `${pct}%` }}
                />
                <div className="relative flex items-center gap-3">
                  <Letter>{LETTERS[oi]}</Letter>
                  <span className="qn-read min-w-0 flex-1 font-medium md:text-lg">{opt}</span>
                  {won && <Check size={compact ? 18 : 26} className="shrink-0 text-rose-600 dark:text-rose-400" />}
                  <span className="qn-read text-sm font-bold tabular-nums text-stone-400">{counts[oi]}</span>
                </div>
              </div>
            );
          })}
        </div>
        {revealed && <p className={`${answerCls} md:text-3xl`}>{t(capKey)}</p>}
      </div>
    );
  }

  if (type === "number") {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center text-center">
        <Q>{q.q}</Q>
        {revealed && reveal?.answer != null && (
          <p className={`${answerCls} inline-flex items-center gap-2`}>
            <Target size={28} /> {reveal.answer}
            {reveal.unit ? ` ${reveal.unit}` : ""}
          </p>
        )}
      </div>
    );
  }

  if (type === "typeit") {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center text-center">
        <Q>{q.q}</Q>
        {revealed && reveal?.answer != null && <p className={answerCls}>{reveal.answer || "—"}</p>}
      </div>
    );
  }

  if (type === "spectrum") {
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center text-center">
        <Q>{q.q}</Q>
        <div className="mt-8 w-full">
          <SpectrumBar
            left={q.left}
            right={q.right}
            target={revealed ? (reveal?.target ?? null) : null}
            band={reveal?.band ?? 15}
            marks={revealed ? reveal?.marks || [] : []}
            revealed={revealed}
            compact={compact}
          />
        </div>
        {revealed && reveal?.target != null && (
          <p className={`${answerCls} md:text-3xl`}>{t("play.spectrumTargetAt", { n: reveal.target })}</p>
        )}
      </div>
    );
  }

  if (type === "toplist") {
    const tll = toplist || {};
    const foundMap = new Map((Array.isArray(tll.found) ? tll.found : []).map((f) => [f.i, f]));
    const full = revealed && Array.isArray(reveal?.entries) ? reveal.entries : null;
    const n = full ? full.length : Math.max(q.count || 0, foundMap.size);
    return (
      <div className="flex h-full min-h-0 flex-col text-center">
        <Q>{q.q}</Q>
        {!revealed && tll.active && (
          <p className="qn-read mt-2 inline-flex items-center justify-center gap-2 text-sm font-semibold text-yellow-600 dark:text-yellow-400">
            <Avatar color={tll.active.color} emoji={tll.active.emoji} name={tll.active.name} size={compact ? 20 : 34} />
            {t("play.anyTurn", { name: tll.active.name })}
          </p>
        )}
        <div className="qn-scroll mx-auto mt-5 min-h-0 w-full max-w-3xl flex-1 overflow-y-auto xl:max-w-6xl">
          <div className="grid gap-2 sm:grid-cols-2">
            {Array.from({ length: n }, (_, i) => {
              const f = foundMap.get(i);
              const entry = f || (full ? full[i] : null);
              const missed = revealed && !f;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-2xl border text-left ${row} ${
                    f
                      ? "qn-fade-up border-yellow-400 bg-yellow-50 dark:border-yellow-500/50 dark:bg-yellow-500/10"
                      : missed
                        ? "border-stone-200 bg-white opacity-70 dark:border-stone-800 dark:bg-stone-900"
                        : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                  }`}
                >
                  <span
                    className={`qn-read flex h-[1.5em] w-[1.5em] shrink-0 items-center justify-center rounded-full font-pixel text-xl ${
                      f
                        ? "bg-yellow-500 text-white"
                        : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
                    }`}
                  >
                    <span className="text-[0.5em]">{i + 1}</span>
                  </span>
                  {entry ? (
                    <span className="qn-read min-w-0 flex-1 md:text-lg">
                      <span className="block truncate font-medium">{entry.name}</span>
                      {entry.value && (
                        <span className="block truncate text-[max(0.75rem,0.6em)] text-stone-400">{entry.value}</span>
                      )}
                    </span>
                  ) : (
                    <span className="min-w-0 flex-1 text-left tracking-widest text-stone-300 dark:text-stone-600">
                      · · ·
                    </span>
                  )}
                  {f?.by && <Avatar color={f.by.color} emoji={f.by.emoji} name={f.by.name} size={compact ? 24 : 34} />}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (type === "whoknows") {
    const wkk = whoknows || {};
    const picked = wkk.picked || [];
    const claimed = wkk.claimed || 0;
    const pickedIdx = new Set(picked.map((p) => p.i));
    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-center text-center">
        <Q>{q.q}</Q>
        <p className={`qn-read mt-1 text-sm text-stone-400 dark:text-stone-500 xmas:mt-3 ${ON_SCENE}`}>
          {t("play.wkTotal", { n: wkk.total || 0 })}
        </p>
        {wkk.phase === "auction" ? (
          <p className="mt-8 text-3xl font-bold text-violet-600 dark:text-violet-400 xmas:dark:text-amber-300">
            {t("play.wkAuctionTitle")}
          </p>
        ) : (
          <>
            <div className={`qn-read mt-4 flex items-center justify-center gap-2 text-lg ${ON_SCENE}`}>
              {wkk.winner && (
                <span className="inline-flex items-center gap-2 font-semibold">
                  <Avatar
                    color={wkk.winner.color}
                    emoji={wkk.winner.emoji}
                    name={wkk.winner.name}
                    size={compact ? 28 : 38}
                  />
                  {wkk.winner.name}
                </span>
              )}
              <span className="text-stone-400">·</span>
              <span className="text-stone-500 dark:text-stone-400">{t("play.wkClaimsN", { n: claimed })}</span>
              {wkk.phase === "answering" && (
                <span
                  className={`ml-1 rounded-full px-3 py-0.5 font-bold tabular-nums ${
                    wkk.secsLeft <= 5
                      ? "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300"
                      : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                  }`}
                >
                  {wkk.secsLeft <= 0 ? t("play.wkTimeUp") : t("play.wkPerAnswerLeft", { n: wkk.secsLeft })}
                </span>
              )}
            </div>
            <div className="mt-6 flex max-w-4xl flex-wrap justify-center gap-2 xl:max-w-6xl">
              {Array.from({ length: claimed }).map((_, si) => {
                const p = picked[si];
                return (
                  <div
                    key={si}
                    className={`qn-read flex h-[1.9em] min-h-9 min-w-[2.6em] items-center justify-center rounded-xl border px-[0.6em] text-lg font-semibold ${
                      p
                        ? "qn-pop border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "border-dashed border-stone-300 text-stone-300 dark:border-stone-700 dark:text-stone-600 xmas:bg-white/70 xmas:text-stone-500 xmas:dark:border-stone-500 xmas:dark:bg-stone-900/80 xmas:dark:text-stone-400"
                    }`}
                  >
                    {p ? p.text : si + 1}
                  </div>
                );
              })}
            </div>
            {wkk.phase === "done" && (
              <p
                className={`mt-5 font-bold ${compact ? "text-xl" : "text-[clamp(1.5rem,3.4vh,2.25rem)]"} ${SCENE_PLATE} ${
                  wkk.result === "deliver" ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                }`}
              >
                {wkk.result === "deliver"
                  ? t("play.wkDelivered", { n: claimed })
                  : t("play.wkBust", { n: picked.length })}
              </p>
            )}
            {wkk.showAll && (wkk.answers || []).length > 0 && (
              // chips as wide as their text: the most answers on one screen, none cut short
              <div className="mt-5 flex max-h-[34vh] max-w-3xl flex-wrap justify-center gap-1.5 overflow-y-auto text-left xl:max-w-6xl">
                {wkk.answers.map((ans, ai) => (
                  <div
                    key={ai}
                    className={`flex max-w-full items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm ${
                      wkk.answers.length > 24 ? "" : "qn-read"
                    } ${
                      pickedIdx.has(ai)
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "border-red-200 bg-red-50 text-red-600 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
                    }`}
                  >
                    {pickedIdx.has(ai) ? (
                      <Check size={14} className="shrink-0" />
                    ) : (
                      <X size={14} className="shrink-0" />
                    )}
                    <span className="min-w-0 truncate">
                      {wkk.ordered ? `${ai + 1}. ` : ""}
                      {ans}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  if (type === "anythingle") {
    const a = anythingle || {};
    const guesses = a.guesses || [];
    const solved = a.solvedBy;
    return (
      <div className="flex h-full min-h-0 flex-col items-center text-center">
        {/* pinned header: prompt + turn + the colour/quote hints */}
        <div className="w-full shrink-0">
          <Q>{q.q}</Q>
          {a.active && !revealed && !solved && (
            <p className="mt-2 inline-flex items-center gap-2 text-lg font-semibold text-pink-600 dark:text-pink-400">
              <Avatar color={a.active.color} emoji={a.active.emoji} name={a.active.name} size={26} />
              {t("play.anyTurn", { name: a.active.name })}
            </p>
          )}
          {!revealed && !solved && <AnyColors colors={a.colors} />}
          {!revealed && !solved && <AnyQuote quote={a.quote} />}
        </div>
        {guesses.length > 0 ? (
          <>
            {/* the board scrolls inside this box (newest on top) so a long run of
                guesses never overflows the screen or the score belt below it */}
            <div
              className={`qn-scroll mt-4 min-h-0 w-full flex-1 overflow-y-auto ${compact ? "max-w-2xl" : "max-w-[112rem]"}`}
            >
              <GuessGrid guesses={guesses} big={!compact} />
            </div>
            <div className="mt-3 shrink-0">
              <TraitLegend />
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <p className={`text-stone-400 dark:text-stone-500 ${ON_SCENE}`}>{t("play.anyNoGuesses")}</p>
          </div>
        )}
        {(revealed || solved) && a.target?.name && (
          <p className={`${answerCls} shrink-0`}>
            {solved ? `${t("play.anySolvedBy", { name: solved.name })} ` : `${t("play.anySecret")}: `}
            {a.target.name}
          </p>
        )}
      </div>
    );
  }

  return null;
}
