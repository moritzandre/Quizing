/* ====================================================================
   ROUND BODY — read-only round renderer for the TV presenter
   --------------------------------------------------------------------
   Renders the clean, audience-facing view of the current question from the
   streamed present/live payload (see lib/model buildPresentQ / buildLive).
   It is purely presentational: no controls, no awarding; map pins appear only
   on reveal (guess coordinates aren't sent until then). Reuses the
   pure media children (MorphImage / FusionImage / HintMedia / MediaPlayer
   / LeafletMap). The host screen keeps its own interactive rendering.
   ==================================================================== */

import {
  FACE_DOWN,
  LONG_LIST,
  NOTED_TYPES,
  mapillaryEmbedUrl,
  clipEnd,
  clipLadderActive,
  crowdWinners,
  isClip,
  letterTiles,
  onlyHeard,
  openCards,
} from "../lib/model.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { accentFor, optionsFor, AnimatedNumber, Avatar, Words, ON_SCENE, SCENE_PLATE } from "./ui.jsx";
import { GuessGrid, TraitLegend, AnyQuote, AnyColors } from "./anythingleTraits.jsx";
import { Faces, Outcome as OutcomeList, OutcomeStrip } from "./Outcome.jsx";
import { Check, X, Target } from "lucide-react";
import Glide from "./Glide.jsx";
import MorphImage from "./MorphImage.jsx";
import FusionImage from "./FusionImage.jsx";
import QuizPicture from "./QuizPicture.jsx";
import HintMedia from "./HintMedia.jsx";
import LetterTiles from "./LetterTiles.jsx";
import NumberTiles from "./NumberTiles.jsx";
import GuessTrack from "./GuessTrack.jsx";
import MediaPlayer from "./MediaPlayer.jsx";
import LeafletMap from "./LeafletMap.jsx";
import MapillaryEmbed from "./MapillaryEmbed.jsx";
import SpectrumBar from "./SpectrumBar.jsx";
import useThere from "./useThere.js";

const LETTERS = ["A", "B", "C", "D", "E", "F"];
/** What a question of these types is about takes a while until it is there. */
const TO_LOAD = { video: "clip", clip: "clip", image: "picture", morph: "picture", fusion: "picture" };
const answerLook = "qn-pop qn-answer text-3xl font-bold text-indigo-600 dark:text-indigo-400 md:text-4xl";
const answerCls = `${answerLook} mx-auto mt-6`;

/** Hints / clues are anchored at the bottom: nobody scrolls a TV, so when a long
    ladder outgrows the screen it's the oldest hint that leaves, not the newest. */
const ladderCls = "mx-auto flex h-full min-h-0 w-full flex-col-reverse overflow-y-auto";

/** Everything else sits in the middle; what is too tall for that starts at the top. */
const centeredCls = "flex h-full min-h-0 flex-col items-center justify-center-safe text-center";

/** Question heading (module-scope so it reconciles by type, not remounts per live update).
    Its width follows the font size, so a line never runs into the Christmas moon. */
const Q = ({ children }) => (
  <h2 className="qn-headline mx-auto max-w-3xl text-balance text-2xl font-bold leading-snug tracking-tight md:max-w-[12.8em] md:text-4xl">
    <Words text={children} />
  </h2>
);

/** Below a picture or a clip there is room for the answer from the start, so the picture
    doesn't have to shrink for it. */
const Slot = ({ compact, children }) => (
  <div className={`flex shrink-0 items-center justify-center ${compact ? "min-h-14" : "min-h-[max(4.5rem,11vh)]"}`}>
    {children != null && children !== false && <p className={answerLook}>{children}</p>}
  </div>
);

/** All the room there is between the heading and the answer: a picture sizes itself to it (cqh). */
const Room = ({ children }) => (
  <div className="qn-arrive mt-3 flex min-h-0 w-full flex-1 items-center justify-center [container-type:size]">
    <div className="w-full max-w-7xl">{children}</div>
  </div>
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

/** Who answered what: a list, or chips where so many rows would make all of it small. */
const Outcome = (how) =>
  how.fitted && how.rows.length > 6 ? (
    <OutcomeStrip {...how} brief className="mt-4" />
  ) : (
    <OutcomeList {...how} className={how.fitted ? "qn-extra" : ""} />
  );

/**
 * @param {object} props
 * @param {string} props.type Round type.
 * @param {object} props.q Static display fields (present.q).
 * @param {boolean} props.revealed
 * @param {number} props.hintsShown
 * @param {number} props.step Morph/fusion reveal step (also the video clip-ladder step).
 * @param {object|null} props.reveal Answer data (live.reveal), present once revealed.
 * @param {{n:number,action:string,at:number|null}|null} [props.transport] Remote media transport (play/pause/restart).
 *   While people play from home, it says from where and when as well (`pos`, `t`).
 * @param {() => number} [props.hostNow] What the host's clock says (ms since 1970), which `t` goes by. A page that isn't
 *   on the host's own computer has to pass it on: `hostNow` of usePresenterRoom or useSeat.
 * @param {boolean} [props.stage] Clips play on this screen (else it shows that they do on another).
 * @param {boolean} [props.compact] Smaller media heights (for the host phone mirror).
 * @param {string} [props.qKey] Stable per-question key so the player remounts on a new question (even same URL).
 * @param {Array<object>} [props.players] The standings, to show who answered what.
 * @param {number} [props.value] What the question is still worth, shown where that goes down.
 * @param {?number[]} [props.votes] What the chats of a show have voted for, in percent per option. Empty as long as
 *   nobody may know: there is room for it already, so that no words have to make way then.
 * @param {boolean} [props.grid] The map is a chessboard: a chat can only write where something is.
 * @param {import("react").ComponentType} [props.World] Draws the map; gets `players`, and everything LeafletMap does.
 * @param {boolean} [props.fitted] What doesn't fit gets smaller as a whole. So whatever there is to look at asks for some
 *   height, and isn't just as high as what everything else has left of the room, or it stands beside its question
 *   (`qn-beside`, see show/stage.css). An option keeps its room for its words: who has chosen it, and that it was right,
 *   sticks to its edge. And `qn-extra` is what can be done without.
 * @param {string} [props.note] Why there is nothing to be heard, where clips don't play here.
 * @param {?{there: (qKey: string, open: number) => void, heard: () => void, failed?: (what: string) => void}} [props.on]
 *   Who wants to know how this page is doing (see useThere).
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
  players = [],
  value = 0,
  votes = null,
  grid = false,
  World = LeafletMap,
  fitted = false,
  note = null,
  hostNow = Date.now,
  on = null,
}) {
  const { t } = useI18n();
  // Options sit in boxes that grow with the TV; the phone mirror keeps its fixed padding.
  const row = compact ? "px-4 py-3" : "qn-read px-[0.55em] py-[0.4em]";
  const ladder = `${ladderCls} ${fitted ? "max-w-5xl" : "max-w-3xl xl:max-w-5xl"}`;
  const told = fitted ? " qn-told" : ""; // (hints and clues are larger, see show/stage.css)
  const beside = fitted ? " qn-beside" : "";
  const answer = revealed && reveal?.answer != null ? reveal.answer : null;
  // Who answered what, and what it earned them. (Only sent once the answer is out.)
  const results = (revealed && reveal?.results) || [];
  const how = { type, rows: results, players, base: q.points, fitted };
  const said = Object.fromEntries(results.map((r) => [r.id, r.said]));
  const worth = !revealed && !review && value > 0 && (
    <span
      key={value}
      className={`qn-beat qn-read shrink-0 rounded-full px-[0.8em] py-[0.25em] text-sm font-bold ${accentFor(type).soft}`}
    >
      {t("play.worth", { value })}
    </span>
  );
  /** The question of a round whose points melt away, and how many are left (unless the picture
      has that on its frame). */
  const heading = (text, badge = worth) =>
    (!compact || badge) && (
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-5 gap-y-1">
        {!compact && text && <Q>{text}</Q>}
        {badge}
      </div>
    );
  const left = !review && value > 0 ? value : null;

  // The open hints or clues, or what comes with a jeopardy clue. (A pub-quiz review shows them all:
  // the guessing already happened. And the next one may be open already, but still on its way.)
  const open = openCards(type, q, review ? Infinity : hintsShown);
  const cards = open.filter((one) => one !== FACE_DOWN);
  const loads = open.flatMap((one, i) => (one === FACE_DOWN || one.type === "image" || isClip(one) ? [i] : []));
  const about = useThere(on, qKey, type in TO_LOAD ? [TO_LOAD[type]] : loads, open.length);
  const sound = { stage, transport, hostNow, volume };
  const card = (i) => ({ n: i, place: (revealed && reveal?.places?.[i]) || "", ...sound, ...about(i) });

  /** Something to know about the answer. Nobody scrolls a TV: where there isn't room for all of it, it goes on in a second
      column, which nobody gets to see. */
  const aside = revealed && NOTED_TYPES.includes(type) && reveal?.note && (
    <div
      key="aside"
      className={`flex w-full flex-col items-center ${compact ? "" : "min-h-0 flex-wrap content-start overflow-hidden"}`}
    >
      <span className="h-4 w-full shrink-0" />
      <p className={`qn-arrive qn-read max-w-xl shrink-0 text-balance text-sm md:text-lg xl:max-w-4xl ${ON_SCENE}`}>
        {reveal.note}
      </p>
    </div>
  );

  if (type === "classic" || type === "jeopardy") {
    return (
      <Glide className={centeredCls}>
        {(type !== "jeopardy" || q.clue) && <Q>{type === "jeopardy" ? q.clue : q.q}</Q>}
        {cards.map((media, i) => (
          <div key={i} className={`mx-auto w-full max-w-6xl ${q.clue ? "mt-6" : ""}`}>
            <HintMedia hint={media} size={compact ? "card" : "tv"} {...card(i)} />
          </div>
        ))}
        {answer != null && <p className={answerCls}>{answer}</p>}
        <OutcomeStrip {...how} className="mt-5" />
      </Glide>
    );
  }

  if (type === "hints") {
    return (
      <Glide className={ladder}>
        <div className="my-auto shrink-0 text-center">
          {heading(t("play.whoOrWhat"))}
          <div className={`space-y-3 text-left ${compact ? "" : "mt-5"}${told}`}>
            {cards.map((h, i) => (
              <div
                key={i}
                className="qn-arrive rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900"
              >
                <HintMedia hint={h} {...card(i)} />
              </div>
            ))}
          </div>
          {answer != null && <p className={answerCls}>{answer}</p>}
          <OutcomeStrip {...how} className="mt-5" />
        </div>
      </Glide>
    );
  }

  if (type === "connect") {
    return (
      <Glide className={ladder}>
        {/* the padding keeps the number badges inside the scroll box */}
        <div className="my-auto shrink-0 pl-2 pt-2 text-center">
          {heading(t("play.whatConnects"))}
          <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${compact ? "" : "mt-6"}${told}`}>
            {cards.map((c, i) => (
              <div
                key={i}
                className="qn-arrive relative flex items-center rounded-2xl border-2 border-blue-200 bg-white p-4 dark:border-blue-500/30 dark:bg-stone-900"
              >
                <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 font-pixel text-[10px] text-white shadow">
                  {i + 1}
                </span>
                <div className="w-full">
                  <HintMedia hint={c} {...card(i)} />
                </div>
              </div>
            ))}
          </div>
          {answer != null && <p className={answerCls}>{answer}</p>}
          <OutcomeStrip {...how} className="mt-5" />
        </div>
      </Glide>
    );
  }

  if (type === "video" || type === "clip") {
    const parts = clipLadderActive(q) ? q.steps + 1 : 0;
    // (where there is nothing to see, the song stage says what every part is worth)
    const badge = parts > 0 && (!q.values || (stage && !onlyHeard(q))) && worth;
    return (
      <div className={`flex h-full min-h-0 flex-col text-center${beside}`}>
        {(q.q || badge) && (
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-5 gap-y-1">
            {q.q && <Q>{q.q}</Q>}
            {badge}
          </div>
        )}
        <div className={`relative min-h-0 flex-1 ${compact ? "mt-2" : "mt-4"}`}>
          <MediaPlayer
            key={qKey || q.url || "none"}
            fill
            {...sound}
            {...about("clip")}
            url={q.url}
            audioOnly={!!q.audioOnly}
            reverse={!!q.reverse}
            revealed={revealed}
            start={q.start}
            end={revealed ? q.end : clipEnd(q, step)}
            slices={parts ? { step, parts, values: q.values, end: q.end } : null}
            note={stage ? null : (note ?? t("play.clipElsewhere"))}
            controls={false}
          />
        </div>
        <Slot compact={compact}>{answer}</Slot>
        <OutcomeStrip {...how} className="mt-3" />
      </div>
    );
  }

  if (type === "image") {
    return (
      <div className={`flex h-full min-h-0 flex-col text-center${beside}`}>
        {q.q && (
          <div className="shrink-0">
            <Q>{q.q}</Q>
          </div>
        )}
        <Room>
          <QuizPicture key={qKey} url={q.url} revealed={revealed} {...about("picture")} />
        </Room>
        <Slot compact={compact}>{answer}</Slot>
        <OutcomeStrip {...how} className="mt-3" />
      </div>
    );
  }

  if (type === "morph") {
    return (
      <div className={`flex h-full min-h-0 flex-col items-center text-center${beside}`}>
        {heading(t("play.whatIsThis"), false)}
        <Room>
          <MorphImage
            key={qKey}
            url={q.url}
            effect={q.effect}
            progress={review ? 1 : morphProgress}
            revealed={revealed}
            value={left}
            {...about("picture")}
          />
        </Room>
        <Slot compact={compact}>{answer}</Slot>
        <OutcomeStrip {...how} className="mt-3" />
      </div>
    );
  }

  if (type === "fusion") {
    return (
      <div className={`flex h-full min-h-0 flex-col items-center text-center${beside}`}>
        {heading(t("play.whoOrWhat"), false)}
        <Room>
          <FusionImage
            key={qKey}
            urlA={q.urlA}
            urlB={q.urlB}
            steps={q.steps}
            step={step}
            revealed={revealed}
            value={left}
            {...about("picture")}
          />
        </Room>
        <Slot compact={compact}>{answer}</Slot>
        <OutcomeStrip {...how} className="mt-3" />
      </div>
    );
  }

  if (type === "map") {
    const ans = revealed ? reveal?.answer : null;
    // Before reveal, show the street view (the puzzle) if the question has one;
    // on reveal switch to the map so the answer location is shown.
    const showStreet = !revealed && mapillaryEmbedUrl(q.street);
    // There is room for who was how close from the start, so that the map stays as it is. (Unless there is so little of it
    // that the question needs it more.)
    const kept = compact ? "min-h-14" : players.length > 5 ? "min-h-[max(8rem,20vh)]" : "min-h-[max(6rem,15.5vh)]";
    return (
      <div className={`flex h-full min-h-0 flex-col text-center${beside}`}>
        {q.q && (
          <div className="shrink-0">
            <Q>{q.q}</Q>
          </div>
        )}
        <div className="mt-4 min-h-0 flex-1">
          {showStreet ? (
            <MapillaryEmbed street={q.street} className="h-full w-full" />
          ) : (
            <World
              key={qKey}
              players={players}
              answer={
                ans && ans.lat != null && ans.lng != null ? { lat: ans.lat, lng: ans.lng, label: ans.name } : undefined
              }
              guesses={revealed ? reveal?.guesses || [] : []}
              showLines={revealed}
              tileLayer={q.tileLayer}
              grid={grid}
              className="h-full w-full"
            />
          )}
        </div>
        <div className={`flex shrink-0 flex-col items-center justify-center gap-2 pt-2 ${fitted ? "" : kept}`}>
          {ans?.name && <p className={answerLook}>{ans.name}</p>}
          <OutcomeStrip {...how} />
        </div>
      </div>
    );
  }

  if (type === "choice" || type === "truefalse" || type === "higherlower") {
    const options = optionsFor(type, q, t);
    const binary = type !== "choice";
    return (
      <Glide className={centeredCls}>
        <Q>{q.q}</Q>
        <div
          className={`qn-stagger mx-auto mt-6 grid w-full max-w-2xl gap-3 sm:grid-cols-2 xl:max-w-5xl${fitted ? " gap-y-5 lg:max-w-4xl" : ""}`}
          style={{ "--after": "0.3s" }}
        >
          {options.map((opt, oi) => {
            const correct = revealed && reveal?.correct === oi;
            const faces = <Faces of={(p) => said[p.id] === oi} players={players} />;
            return (
              <div
                key={oi}
                className={`flex items-center gap-3 rounded-2xl border text-left transition duration-500 ${row} ${
                  correct
                    ? "qn-win border-emerald-400 bg-emerald-50 dark:border-emerald-500/50 dark:bg-emerald-500/10"
                    : `border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900 ${revealed ? "qn-lost scale-95 opacity-60" : ""}`
                }${fitted ? " relative isolate" : ""}`}
              >
                {votes?.length > 0 && (
                  <span className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
                    <span
                      className={`qn-widen block h-full origin-left ${
                        correct ? "bg-emerald-200 dark:bg-emerald-500/30" : "bg-stone-200 dark:bg-stone-700"
                      }`}
                      style={{ width: `${votes[oi]}%`, "--after": "0.3s" }}
                    />
                  </span>
                )}
                {(!binary || q.signs) && <Letter on={correct}>{q.signs?.[oi] ?? LETTERS[oi]}</Letter>}
                <span className="qn-read min-w-0 flex-1 font-medium md:text-lg">{opt}</span>
                {fitted ? (
                  <span className="absolute right-[0.5em] top-0 flex -translate-y-[60%] gap-[0.25em]">
                    {correct && (
                      <Check
                        strokeWidth={4}
                        className="qn-pop size-[1.45em] shrink-0 rounded-full bg-emerald-600 p-[0.25em] text-white"
                      />
                    )}
                    {faces}
                  </span>
                ) : (
                  faces
                )}
                {correct && !fitted && (
                  <Check size={compact ? 18 : 26} className="qn-pop shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                {votes && (
                  <span className="qn-read min-w-[2.6em] shrink-0 text-right font-bold tabular-nums">
                    {votes.length > 0 && (
                      <span className="qn-pop inline-block">
                        <AnimatedNumber value={votes[oi]} from={0} /> %
                      </span>
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <OutcomeStrip {...how} rows={results.filter((r) => r.pts)} className="mt-6" />
        {aside}
      </Glide>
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
      <Glide className={centeredCls}>
        <Q>{q.q}</Q>
        <div
          className={`qn-stagger mx-auto mt-6 w-full max-w-2xl space-y-2 xl:max-w-4xl${fitted ? " qn-pairs" : ""}`}
          style={{ "--after": "0.3s" }}
        >
          {options.map((opt, oi) => {
            const won = winners.includes(oi);
            const pct = total ? Math.round((counts[oi] / total) * 100) : 0;
            return (
              <div
                key={oi}
                className={`relative overflow-hidden rounded-2xl border text-left transition duration-500 ${row} ${
                  won
                    ? "qn-win border-rose-400 bg-rose-50 dark:border-rose-500/50 dark:bg-rose-500/10"
                    : `border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900 ${revealed ? "qn-lost scale-[0.97] opacity-60" : ""}`
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-rose-100 transition-[width] duration-1000 ease-glide dark:bg-rose-500/15"
                  style={{ width: `${pct}%` }}
                />
                <div className="relative flex items-center gap-3">
                  <Letter>{q.signs?.[oi] ?? LETTERS[oi]}</Letter>
                  <span className="qn-read min-w-0 flex-1 font-medium md:text-lg">{opt}</span>
                  <Faces of={(p) => said[p.id] === oi} players={players} />
                  {won && (
                    <Check size={compact ? 18 : 26} className="qn-pop shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  {/* (in a show, nobody knows how it stands before the answer is out) */}
                  {(tally || !q.signs) && (
                    <AnimatedNumber
                      value={counts[oi]}
                      pop
                      className="qn-read text-sm font-bold tabular-nums text-stone-400"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {revealed && <p className={`${answerCls} md:text-3xl`}>{t(capKey)}</p>}
      </Glide>
    );
  }

  if (type === "number") {
    return (
      <Glide className={centeredCls}>
        <Q>{q.q}</Q>
        <NumberTiles key={qKey} value={answer} unit={q.unit} compact={compact} className={compact ? "mt-4" : "mt-8"} />
        {compact ? (
          <Outcome {...how} />
        ) : (
          <>
            <GuessTrack {...how} answer={answer} className="mt-4" />
            <OutcomeStrip {...how} brief={results.length > 4} after="1.4s" className="mt-[2.5vh]" />
          </>
        )}
        {aside}
      </Glide>
    );
  }

  if (type === "typeit") {
    return (
      <Glide className={centeredCls}>
        <Q>{q.q}</Q>
        {q.letters && (
          <LetterTiles
            key={qKey}
            letters={q.letters}
            answer={answer}
            compact={compact}
            className={compact ? "mt-4" : "mt-8"}
          />
        )}
        {/* (tiles that spell the answer are enough) */}
        {answer != null && !letterTiles(q.letters, answer).solved && <p className={answerCls}>{answer || "—"}</p>}
        <Outcome {...how} />
        {aside}
      </Glide>
    );
  }

  if (type === "spectrum") {
    return (
      <Glide className={centeredCls}>
        <Q>{q.q}</Q>
        <div className={`qn-arrive ${fitted ? "mt-4" : "mt-8"} w-full`} style={{ "--after": "0.3s" }}>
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
          <p className={`${fitted ? `${answerLook} mt-2` : answerCls} md:text-3xl`}>
            {t("play.spectrumTargetAt", { n: reveal.target })}
          </p>
        )}
        {/* (everybody stands on the scale already: where there is little room, chips are enough) */}
        {fitted ? (
          <OutcomeStrip {...how} brief={results.length > 4} after="1.4s" className="mt-4" />
        ) : (
          <Outcome {...how} />
        )}
        {aside}
      </Glide>
    );
  }

  if (type === "toplist") {
    const tll = toplist || {};
    const foundMap = new Map((Array.isArray(tll.found) ? tll.found : []).map((f) => [f.i, f]));
    const full = revealed && Array.isArray(reveal?.entries) ? reveal.entries : null;
    const n = full ? full.length : Math.max(q.count || 0, foundMap.size);
    const newest = (Array.isArray(tll.found) ? tll.found : []).at(-1)?.i;
    return (
      <div className={`flex h-full min-h-0 flex-col text-center${beside}`}>
        <Q>{q.q}</Q>
        {/* (on the host's phone the list to tap is right below) */}
        {!revealed && tll.active && (
          <p
            key={tll.active.name}
            className={`qn-pop qn-read mt-2 flex items-center justify-center gap-2 text-sm font-semibold ${SCENE_PLATE} text-yellow-700 dark:text-yellow-300`}
          >
            <Avatar color={tll.active.color} emoji={tll.active.emoji} name={tll.active.name} size="1.5em" />
            {t("play.anyTurn", { name: tll.active.name })}
          </p>
        )}
        <div
          className={`qn-scroll mx-auto mt-5 min-h-0 w-full max-w-3xl flex-1 overflow-y-auto xl:max-w-7xl ${compact && !revealed ? "hidden" : ""}`}
        >
          <div className="qn-stagger grid gap-2 sm:grid-cols-2" style={{ "--after": "0.3s" }}>
            {Array.from({ length: n }, (_, i) => {
              const f = foundMap.get(i);
              const entry = f || (full ? full[i] : null);
              const missed = revealed && !f;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-2xl border text-left transition duration-500 ${row} ${
                    f
                      ? `border-yellow-400 bg-yellow-50 dark:border-yellow-500/50 dark:bg-yellow-500/10 ${i === newest ? "qn-win" : ""}`
                      : missed
                        ? "border-stone-200 bg-white text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
                        : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900"
                  }`}
                >
                  <span
                    className={`qn-read flex h-[1.5em] w-[1.5em] shrink-0 items-center justify-center rounded-full font-pixel text-xl ${
                      f
                        ? "bg-yellow-500 text-white farm:text-stone-900 farm:dark:text-stone-950"
                        : "bg-stone-100 text-stone-500 dark:bg-stone-700 dark:text-stone-200"
                    }`}
                  >
                    <span className="text-[0.5em]">{i + 1}</span>
                  </span>
                  {entry ? (
                    <span className="qn-read min-w-0 flex-1 md:text-lg">
                      <span
                        className={`block truncate font-medium ${entry.name.length > 32 ? "text-[0.84em] leading-[1.78]" : ""}`}
                      >
                        {entry.name}
                      </span>
                      {entry.value && (
                        <span
                          className={`block truncate text-[max(0.75rem,0.6em)] text-stone-400${fitted ? " qn-extra" : ""}`}
                        >
                          {entry.value}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="min-w-0 flex-1 text-left tracking-widest text-stone-300 dark:text-stone-600">
                      · · ·
                    </span>
                  )}
                  {f?.by && <Avatar color={f.by.color} emoji={f.by.emoji} name={f.by.name} size="1.5em" />}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (type === "whoknows") {
    const wkk = whoknows || { phase: "auction" }; // (a new question; how far it is comes a moment later)
    const picked = wkk.picked || [];
    const claimed = wkk.claimed || 0;
    const pickedIdx = new Set(picked.map((p) => p.i));
    // Everything there is, once it is over. Nobody can scroll on a TV: a long list gets the room
    // of what was named, which it has in green.
    const everything = (wkk.showAll && wkk.answers) || [];
    const long = everything.length > LONG_LIST;
    const extra = fitted && everything.length > 0 ? " qn-extra" : "";
    return (
      <div className={centeredCls}>
        <Q>{q.q}</Q>
        <p className={`qn-read mt-3 text-sm ${ON_SCENE}${extra}`}>{t("play.wkTotal", { n: wkk.total || 0 })}</p>
        {wkk.phase === "auction" ? (
          <Glide className="mt-[4vh] flex flex-col items-center gap-[3vh]">
            <p
              className={`qn-arrive text-3xl font-bold ${SCENE_PLATE} text-violet-700 dark:text-violet-300 xmas:dark:text-amber-300 farm:text-[#8f3517] farm:dark:text-amber-300`}
            >
              {t("play.wkAuctionTitle")}
            </p>
            {/* the highest bid so far: it jumps with every new one */}
            {wkk.winner && (
              <div
                key={`${wkk.winnerId}-${claimed}`}
                className={`qn-pop flex items-center rounded-full border-4 border-white bg-violet-600 font-bold leading-none text-white shadow-2xl dark:border-stone-900 ${
                  compact
                    ? "gap-2 py-1 pl-1.5 pr-4 text-xl"
                    : "gap-[0.4em] py-[0.15em] pl-[0.2em] pr-[0.6em] text-[clamp(2rem,8vh,5.5rem)]"
                }`}
              >
                <Avatar
                  color={wkk.winner.color}
                  emoji={wkk.winner.emoji}
                  name={wkk.winner.name}
                  size={compact ? 32 : Math.round(window.innerHeight * 0.11)}
                  className="qn-hop"
                />
                {t("play.wkBids", { name: wkk.winner.name, n: claimed })}
              </div>
            )}
          </Glide>
        ) : (
          <>
            <div className={`qn-read mt-4 flex items-center justify-center gap-2 text-lg ${ON_SCENE}${extra}`}>
              {wkk.winner && (
                <span className="inline-flex items-center gap-2 font-semibold">
                  <Avatar color={wkk.winner.color} emoji={wkk.winner.emoji} name={wkk.winner.name} size="1.5em" />
                  {wkk.winner.name}
                </span>
              )}
              <span className="text-stone-400">·</span>
              <span className="text-stone-500 dark:text-stone-400">{t("play.wkClaimsN", { n: claimed })}</span>
              {wkk.phase === "answering" && (
                <span
                  key={wkk.secsLeft <= 5 ? wkk.secsLeft : "calm"}
                  className={`${wkk.secsLeft <= 5 ? "qn-beat" : ""} ml-1 inline-block rounded-full px-3 py-0.5 font-bold tabular-nums ${
                    wkk.secsLeft <= 5
                      ? "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300"
                      : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                  }`}
                >
                  {wkk.secsLeft <= 0 ? t("play.wkTimeUp") : t("play.wkPerAnswerLeft", { n: wkk.secsLeft })}
                </span>
              )}
            </div>
            {!long && (
              <div className={`mt-6 flex max-w-4xl flex-wrap justify-center gap-2 xl:max-w-6xl${extra}`}>
                {Array.from({ length: claimed }).map((_, si) => {
                  const p = picked[si];
                  return (
                    <div
                      key={si}
                      className={`qn-read flex h-[1.9em] min-h-9 min-w-[2.6em] items-center justify-center rounded-xl border px-[0.6em] text-lg font-semibold ${
                        p
                          ? "qn-pop border-emerald-400 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300"
                          : "border-dashed border-stone-300 bg-white/70 text-stone-500 dark:border-stone-500 dark:bg-stone-900/80 dark:text-stone-400"
                      }`}
                    >
                      {p ? p.text : si + 1}
                    </div>
                  );
                })}
              </div>
            )}
            {wkk.phase === "done" && (
              <p
                className={`mt-5 font-bold ${compact ? "text-xl" : "text-[clamp(1.5rem,3.4vh,2.25rem)]"} ${SCENE_PLATE} ${
                  wkk.result === "deliver"
                    ? "qn-pop text-emerald-600 dark:text-emerald-400"
                    : "qn-shake text-red-600 dark:text-red-400"
                }`}
              >
                {t(wkk.result === "deliver" ? "play.wkDelivered" : "play.wkBust", { n: picked.length * wkk.per })}
              </p>
            )}
            {everything.length > 0 && (
              // chips as wide as their text: the most answers on one screen, none cut short
              <div
                className={`qn-stagger mt-5 flex max-w-3xl flex-wrap justify-center gap-1.5 overflow-y-auto text-left xl:max-w-6xl ${
                  long && !compact ? "max-h-[60vh]" : "max-h-[34vh]"
                }`}
              >
                {everything.map((ans, ai) => (
                  <div
                    key={ai}
                    className={`flex max-w-full items-center gap-1.5 rounded-lg border px-3 py-1.5 ${
                      compact
                        ? "text-sm"
                        : everything.length > 24
                          ? "text-[clamp(0.875rem,1.9vh,1.5rem)]"
                          : "qn-read text-sm"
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
            <p
              key={a.active.name}
              className={`qn-pop mt-2 flex items-center gap-2 text-lg font-semibold ${SCENE_PLATE} text-pink-600 dark:text-pink-300`}
            >
              <Avatar color={a.active.color} emoji={a.active.emoji} name={a.active.name} size="1.5em" />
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
            <p className={ON_SCENE}>{t("play.anyNoGuesses")}</p>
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
