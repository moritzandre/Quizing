/* ====================================================================
   A SURVEY ON ITS WAY
   --------------------------------------------------------------------
   What goes on by itself while a chat is asked: the clock runs, answers
   come in, and once a second the picture for the audience hears how things
   stand. What was said is in lib/stream/survey.js, what the host does about
   it in SurveyDialog.jsx.

   A chat sees everything some seconds late. So the picture says thank you
   as soon as its clock is at 0, but answers count for a while longer.
   ==================================================================== */

import { useEffect, useReducer, useRef, useState } from "react";
import { loadNameFilter, ownWords } from "../../lib/stream/names.js";
import { openSurvey } from "../../lib/stream/survey.js";
import { ticking } from "../../lib/ticker.js";

/** However many write at once, the host's page is only drawn anew every so many ms. */
const TICK = 250;
/** So long (s) the audience is thanked. */
const THANKS = 8;

/**
 * @param {object} show
 * @param {(fn: (message: object) => void) => () => void} show.listen Hands `fn` every message of the chat (`openChat`'s
 *   `message`); returns what ends that.
 * @param {(fn: (what: object) => void) => () => void} show.removed The same for what a moderator takes back.
 * @param {(question: ?string, now?: {seconds: number, left: number, people: number}) => void} show.onAsk What the
 *   picture is to show: the question and how things stand, once a second; null = nothing more.
 * @param {string} [show.words] The host's own list of words that nobody is to see anywhere (their real name, their town).
 * @param {number} [show.late] For so many seconds after the end, answers still come in.
 */
export function useSurvey({ listen, removed, onAsk, words = "", late = 10 }) {
  const [unwanted, setUnwanted] = useState(null);
  const [run, setRun] = useState(null); // { question, seconds, late, survey, clock }: the one that is asked, or tidied up
  const [step, setStep] = useState("ask");
  const [left, setLeft] = useState(0);
  const [, redraw] = useReducer((n) => n + 1, 0);
  const tell = useRef(onAsk);
  useEffect(() => {
    tell.current = onAsk;
  });

  useEffect(() => {
    let gone = false;
    loadNameFilter().then((filter) => !gone && setUnwanted(() => filter));
    return () => (gone = true);
  }, []);

  useEffect(() => {
    if (!run) return;
    const { survey, clock } = run;
    const stops = [
      listen((message) => {
        if (survey.take(message, clock.now)) clock.news = true;
      }),
      removed((what) => {
        survey.remove(what);
        redraw();
      }),
    ];
    return () => stops.forEach((stop) => stop());
  }, [run, listen, removed]);

  useEffect(() => {
    if (!run) return;
    const { question, seconds, survey, clock } = run;
    let told = null; // how long it was over when the picture last heard of it
    const tick = (passed) => {
      clock.now += passed;
      const over = Math.floor((clock.now - clock.ends) / 1000); // (less than 0 until it is)
      const now = { seconds, left: Math.max(0, -over), people: survey.people };
      if (over !== told && over < THANKS) tell.current(question, now);
      if (over >= THANKS && told < THANKS) tell.current(null);
      told = over;
      setLeft(now.left);
      if (clock.news) redraw();
      clock.news = false;
      if (over >= run.late) {
        survey.close();
        setStep("tidy");
      }
      if (over >= Math.max(run.late, THANKS)) stop();
    };
    const stop = ticking(TICK, tick);
    tick(0);
    return () => {
      stop();
      if (told < THANKS) tell.current(null);
    };
  }, [run]);

  return {
    /** From now on it can be asked: the filter for rude words is there. */
    ready: unwanted !== null,
    /** ask → live → tidy */
    step,
    /** What was asked, and how it is going; `survey` is `openSurvey`'s. */
    question: run?.question,
    seconds: run?.seconds,
    survey: run?.survey ?? null,
    left,

    start(question, seconds) {
      const secret = ownWords(words, { inside: 7 }); // (or "Jan" would cost the board all its Januaries)
      const survey = openSurvey({ question, seconds, late, unwanted, secret });
      setRun({ question, seconds, late, survey, clock: { now: 0, ends: seconds * 1000, news: false } });
      setLeft(seconds);
      setStep("live");
    },
    /** That's enough, whatever the clock says. */
    finish() {
      run.clock.ends = Math.min(run.clock.ends, run.clock.now);
      run.survey.close();
      setStep("tidy");
    },
    /** Do something to the answers: `edit((survey) => survey.undo())`. */
    edit(change) {
      change(run.survey);
      redraw();
    },
    /** From the beginning: whatever has been said is forgotten. */
    again() {
      setRun(null);
      setStep("ask");
    },
  };
}
