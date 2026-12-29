/* ====================================================================
   PAD FOR A SHOW — what a streamer who plays along answers with
   --------------------------------------------------------------------
   The same questions as on a phone (Pad.jsx), for somebody who has ten
   windows open, reads their own chat and may be live with this very page:
     · one line on top says in colour, sign and words how things stand,
       always in the same place;
     · a key for everything (padKeys.js), and "click here" while they go to
       another window;
     · `hideMine`: what was picked is nowhere to be seen, neither on the
       screen nor in the page, only while the eye is held down. Otherwise
       the viewers would copy it.
   ==================================================================== */

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Check, Eye, EyeOff, Hourglass, Loader2, Mic, MousePointerClick, X, Zap } from "lucide-react";
import "../../i18n/show/seat.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { writeNumber } from "../../lib/guess.js";
import LeafletMap from "../LeafletMap.jsx";
import NumberField from "../NumberField.jsx";
import Swap from "../Swap.jsx";
import { BigBuzzer, FirstBadge } from "../kit.jsx";
import { Avatar, Button, FOCUS, cardCls, inputCls } from "../ui.jsx";
import { useAnswer } from "../useAnswer.js";
import Shrink from "./Shrink.jsx";
import StatusLine, { Key } from "./StatusLine.jsx";
import { HAND_ICONS } from "./handIcons.js";
import { LETTERS, TAP, focusOf, keyAct } from "./padKeys.js";
import { useDesk, useFront } from "./useFront.js";

/** So long (ms) a press of the buzzer may be under way; then it is lost, and can be pressed again. */
const PRESSED = 4000;

/** An eye to hold: `look(true)` while it is pressed, with a finger, the mouse or a key. */
function Peek({ look, label }) {
  const key = (yes) => (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    look(yes);
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        look(true);
      }}
      onLostPointerCapture={(e) => e.currentTarget.blur()} // (or the space bar would press it later on)
      onKeyDown={key(true)}
      onKeyUp={key(false)}
      onBlur={() => look(false)}
      onContextMenu={(e) => e.preventDefault()} // (a long press is meant like that here)
      className={`qn-pop -mr-1 flex size-11 shrink-0 touch-none select-none items-center justify-center rounded-xl bg-stone-200 text-stone-700 transition hover:bg-stone-300 active:scale-90 dark:bg-stone-700 dark:text-stone-50 dark:hover:bg-stone-600 ${FOCUS}`}
    >
      <Eye size={22} />
    </button>
  );
}

/**
 * @param {object} props What Pad.jsx takes, and besides `signs`, `keys`, `hideMine` and `idle`.
 * @param {?object} props.state What the host says to everybody who answers (lib/roomState.js); null = not heard yet.
 * @param {string} props.deviceId
 * @param {{id?: string, name: string, color?: string, emoji?: string}} props.me
 * @param {{buzz: Function, sendPin: Function, sendAnswer: Function}} props.on
 * @param {?{dark: boolean, early: boolean}} [props.buzzer] What useOpening.js says about ours: it takes nothing right now,
 *   and that is because we were too early.
 * @param {boolean} [props.late] What was said last is still on its way to the host.
 * @param {boolean} [props.known] The host has an answer of ours. (This page may have been loaded again since then, and
 *   doesn't know any more what it was.)
 * @param {?string[]} [props.signs] What stands in front of the options everywhere; null = letters.
 * @param {boolean} [props.keys] It listens to the keyboard. What it takes, nobody else on the page hears about.
 * @param {boolean} [props.hideMine] What was picked is only shown while the eye is held down.
 * @param {boolean} [props.open] false = there is nothing to answer here yet, whatever the host asks.
 * @param {boolean} [props.still] Something else is in front of it for a while: it looks as it did, but doesn't listen.
 * @param {boolean} [props.trial] The buzzer is only tried out, before the game.
 * @param {string} [props.id] The name of what is there while nothing is asked: a new one flies in.
 * @param {?{mood: string, icon: ?React.ElementType, text: string, more?: string}} [props.idle] What the line on top
 *   says then (see StatusLine.jsx).
 * @param {string} [props.className]
 * @param {import("react").ReactNode} [props.children] What is there while nothing is asked.
 */
export default function ShowPad(props) {
  const { state, deviceId, me, on, buzzer = null, late = false, signs, keys = false, hideMine = false } = props;
  const { known = false, open = true, still = false, trial = false } = props;
  const { id = "idle", idle = null, className = "", children } = props;
  const { t, lang } = useI18n();
  const front = useFront();
  const desk = useDesk();
  const hand = keys && desk; // somebody has their hands on a keyboard
  const mine = useAnswer({ state, deviceId, me, on });
  const { phase, qKey, asked, options, turn, faster, ours, myPin, answer, answerSent, edit, pick } = mine;

  const box = useRef(null);
  const field = useRef(null); // where the keys belong at this question
  const lineId = useId();
  const [peek, setPeek] = useState(false);
  const [veiled, setVeiled] = useState(false); // what is being typed is covered as well
  const [held, setHeld] = useState(false); // the space bar is down
  const [pressed, setPressed] = useState(false); // our buzz is under way
  const [no, setNo] = useState(false); // a key has arrived that can't do anything right now

  const ask = open && phase !== "idle" ? `${phase}-${qKey}-${asked}` : null;
  const buzzing = phase === "buzz";
  const forgotten = known && !mine.begun; // what we have answered
  const sent = forgotten || (phase === "map" ? mine.pinSent : answerSent);
  const hidden = forgotten || (hideMine && sent && !peek);
  const value = phase === "text" ? String(answer ?? "").trim() || null : phase === "slider" ? (answer ?? 50) : answer;

  /* ---- what can be done ---- */
  const buzz = () => {
    if (pressed) return; // (a click comes after its own touch)
    if (mine.buzz()) setPressed(true);
    else setNo(true);
  };
  const dark = !!buzzer?.dark && !pressed;
  useEffect(() => {
    if (!pressed) return;
    const lost = setTimeout(() => setPressed(false), PRESSED);
    return () => clearTimeout(lost);
  }, [pressed]);
  useEffect(() => setPressed(false), [turn, ask]);

  const send = () => {
    if (value == null || sent) return;
    pick(value);
    field.current?.blur(); // (the next space is no part of it any more, and a phone puts its keyboard away)
  };
  const choose = (at) => {
    pick(at);
    if (!hideMine) return;
    // All options at once, so that nobody sees which one it was.
    const all = box.current?.querySelector("[data-options]");
    all?.animate([{ transform: "scale(0.975)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
  };
  /** Into the field; what has been sent already is opened once more. */
  const goType = () => {
    if (hidden) flushSync(() => edit(answer));
    field.current?.focus();
    if (sent) field.current?.select?.();
  };

  /* ---- the keys ---- */
  const tapped = useRef(null); // a letter that is down: { code, at, since, ask }
  const taken = useRef(null); // the key that is ours until it is let go
  const listen = useRef(null);
  listen.current = {
    keydown(e) {
      if (!ask || still || document.querySelector('[aria-modal="true"]')) return;
      const focus = focusOf(document.activeElement);
      const now = { phase, turn, count: options.length, signs, sent, focus };
      const { act, at, tap } = keyAct(e, now) ?? {};
      if (!act) return;
      e.stopPropagation(); // (the host's page has keys of its own)
      if (act === "type") return goType();
      e.preventDefault();
      taken.current = e.code;
      if (act === "buzz") {
        setHeld(true);
        buzz();
      } else if (act === "send") send();
      else if (act === "no") setNo(true);
      else if (act === "pick" && tap) tapped.current = { code: e.code, at, ask, since: performance.now() };
      else if (act === "pick") choose(at);
    },
    keyup(e) {
      setHeld(false);
      const letter = tapped.current;
      tapped.current = null;
      if (letter?.code === e.code && letter.ask === ask && performance.now() - letter.since < TAP) choose(letter.at);
      // (a button that has the focus would take the space bar for a click now)
      if (taken.current === e.code) e.preventDefault();
      taken.current = null;
    },
    blur() {
      setHeld(false);
      tapped.current = null;
    },
  };
  useEffect(() => {
    if (!keys) return;
    const hear = (e) => (e.type !== "blur" || e.target === window) && listen.current[e.type](e);
    const types = ["keydown", "keyup", "blur"];
    for (const type of types) window.addEventListener(type, hear, true);
    return () => types.forEach((type) => window.removeEventListener(type, hear, true));
  }, [keys]);

  // At a computer, whoever is asked to type can type right away. (On a phone, the keyboard would cover everything.)
  // Not before the last answer has been put away: until then, there may be no field.
  const typing = ["number", "text", "slider"].includes(phase);
  useEffect(() => {
    if (ask && typing && hand && !still && !sent) field.current?.focus({ preventScroll: true });
  }, [ask, typing, hand, still, sent]);

  /* ---- how things stand, in one line ---- */
  const list = signs || LETTERS;
  const away = hand && !front && (!ask || (buzzing ? turn === "free" : !sent));
  /** What to do with these hands, if there is anything to be said about it. */
  const how = () => {
    if (phase === "map") return t("show.seat.tapMap");
    if (!hand) return "";
    if (phase === "slider") return t("show.seat.slideKeys");
    if (typing) return t("show.seat.typeKeys");
    const n = Math.min(options.length, 9);
    if (n < 2) return "";
    return /[A-Z]/.test(list[0])
      ? t("show.seat.keysBoth", { a: list[0], b: list[n - 1], n })
      : t("show.seat.keysOnly", { n });
  };
  const news = () => {
    if (away)
      return {
        mood: "now",
        icon: MousePointerClick,
        text: t(!ask || buzzing ? "show.seat.away.buzz" : "show.seat.away.keys"),
      };
    if (!ask) return idle;
    const says = (mood, icon, text, more) => ({
      mood,
      icon,
      text: t(`show.seat.${text}`),
      more: more && t(`show.seat.${more}`),
    });
    if (buzzing && turn === "mine") return says("now", Mic, "mine", "mineWhy");
    if (buzzing && ours) return says("good", Check, "ownChat", "ownChatWhy");
    if (buzzing && turn === "theirs")
      return {
        ...says("calm", Hourglass, "somebody", "theirsWhy"),
        ...(faster ? { text: t("show.seat.theirs", { name: faster.name }) } : {}),
      };
    if (buzzing && turn === "out") return says("stop", X, "out", mine.retry ? "outAgain" : "outWhy");
    if (trial) return says("go", Zap, hand ? "pressKey" : "pressTap", "trialWhy");
    if (buzzing && pressed) return says("wait", Loader2, "pressed", "pressedWhy");
    if (buzzing && dark)
      return buzzer.early ? says("stop", Hourglass, "early", "earlyWhy") : says("wait", Hourglass, "dark", "darkWhy");
    if (buzzing) return says("go", Zap, "free", hand ? "freeKey" : "freeTap");
    if (sent && late) return says("wait", Loader2, "late", "lateWhy");
    if (sent) return says("good", Check, "in", "inWhy");
    return {
      ...says("go", mine.quick ? Zap : HAND_ICONS[phase], phase),
      more: [mine.quick && t("show.seat.quick"), how()].filter(Boolean).join(" "),
    };
  };

  /* ---- something to write, and to send ---- */
  const veil = veiled && hideMine ? { WebkitTextSecurity: "disc" } : undefined;
  /** As many dots whatever it was: a short answer looks like a long one. */
  const covered = (
    <p
      aria-hidden
      className="flex h-14 items-center justify-center rounded-xl bg-stone-100 text-xl tracking-[0.4em] text-stone-400 dark:bg-stone-800 dark:text-stone-500"
    >
      ●●●●●
    </p>
  );
  /** Where the window is low and there is room beside it, the button stands there. */
  const beside = "mt-3 w-full px-6 py-3.5 text-base short:@lg:mt-0 short:@lg:h-14 short:@lg:w-auto short:@lg:shrink-0";
  const card = (content) => (
    <form
      className={`${cardCls} my-auto p-4 short:@lg:flex short:@lg:items-start short:@lg:gap-3 short:@lg:p-3`}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div className="min-w-0 flex-1">{content}</div>
      {hidden ? (
        <Button type="button" variant="outline" className={beside} onClick={goType}>
          {t("show.seat.change")}
        </Button>
      ) : (
        <Button type="submit" variant="accent" className={beside} disabled={value == null || sent}>
          {sent && <Check size={18} />}
          {t(sent ? "show.seat.isIn" : "show.seat.send")}
          {hand && !sent && <Key className="h-6 px-2 text-[9px]">Enter</Key>}
        </Button>
      )}
    </form>
  );
  /** `reads` = how the page understands it, in a line below; null = the field has such a line of its own. */
  const written = (input, reads = "") =>
    card(
      <>
        <div className={`relative [&_input]:h-14 ${veil && !hidden ? "[&_p]:invisible" : ""}`}>
          {hidden ? covered : input}
          {hideMine && !sent && (
            <button
              type="button"
              aria-pressed={veiled}
              aria-label={t("show.seat.veil")}
              title={t("show.seat.veil")}
              onMouseDown={(e) => e.preventDefault()} // (the cursor stays where it is)
              onClick={() => setVeiled(!veiled)}
              className={`absolute right-1.5 top-1.5 flex size-11 items-center justify-center rounded-lg text-stone-400 transition hover:text-stone-700 active:scale-90 dark:hover:text-stone-200 ${FOCUS}`}
            >
              {veiled ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          )}
        </div>
        {(hidden || reads != null) && (
          <p className="mt-1.5 h-6 text-center font-semibold tabular-nums text-stone-600 dark:text-stone-300">
            {!hidden && !veil && reads}
          </p>
        )}
      </>,
    );
  const writing = {
    ref: field,
    "aria-labelledby": lineId,
    className: `${inputCls} h-14 px-12 text-center text-2xl font-bold`,
    style: veil,
  };

  /* ---- what the question asks for ---- */
  const middle = "m-auto flex w-full flex-col items-center justify-center py-2";
  // (What flies around a buzzer may reach further than the pad. Then it ends there; nothing is to be scrolled.)
  const whole = "-mx-2 flex min-h-0 flex-1 flex-col items-center justify-center overflow-clip px-2 py-2";
  const turns = {
    mine: () => (
      <div className={whole}>
        <Shrink>
          <FirstBadge />
        </Shrink>
      </div>
    ),
    theirs: () => (
      <div className={middle}>
        {faster && (
          <div className="qn-float">
            <Avatar color={faster.color} emoji={faster.emoji} name={faster.name} size={112} className="qn-hop" />
          </div>
        )}
      </div>
    ),
    out: () => (
      <div className={middle}>
        <div className="qn-shake relative w-fit">
          <Avatar color={me.color} emoji={me.emoji} name={me.name} size={112} className="opacity-60 grayscale" />
          <span className="absolute -bottom-2 -right-3 rounded-full border-4 border-white bg-red-600 p-1.5 text-white dark:border-stone-900">
            <X size={28} strokeWidth={4} />
          </span>
        </div>
      </div>
    ),
    free: () => (
      <div className={whole}>
        <Shrink className="qn-buzzer">
          {/* (what counts is when they touch it, and not when they let go) */}
          <div
            onPointerDown={(e) => e.button === 0 && buzz()}
            className={`flex w-full transition ease-spring ${dark ? "opacity-60 grayscale" : ""} ${held ? "scale-90 duration-75" : "duration-300"}`}
          >
            <BigBuzzer color={me.color} label={t("show.seat.buzz")} onClick={buzz} />
          </div>
        </Shrink>
        {hand && (
          <Key down={held} className="mt-2 h-10 w-48 shrink-0 text-[11px] short:hidden">
            {t("show.seat.space")}
          </Key>
        )}
      </div>
    ),
  };
  const asks = {
    buzz: () => turns[turn](),
    choice: () => (
      <div
        data-options
        role="group"
        aria-labelledby={lineId}
        // (as high as they like to be; where there is less room, they move closer together before anybody has to scroll)
        className={`my-auto grid min-h-0 shrink grid-cols-1 py-1 ${options.length > 4 ? "auto-rows-[minmax(min-content,3rem)] gap-2" : "auto-rows-[minmax(min-content,4rem)] gap-2.5"} ${options.length > 1 ? "@xl:grid-cols-2" : ""}`}
      >
        {options.map((option, i) => {
          const picked = !hidden && answer === i;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={hideMine ? undefined : picked}
              onClick={(e) => {
                choose(i);
                if (hand) e.currentTarget.blur(); // (the ring around it would tell as well)
              }}
              className={`flex w-full items-center gap-3 rounded-2xl border-2 text-left font-semibold leading-snug transition duration-300 ease-spring ${FOCUS} ${
                options.length > 4 ? "px-2.5 py-0.5 text-base" : "px-3.5 py-1 text-lg"
              } ${hideMine ? "" : "active:scale-95"} ${
                picked
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950 dark:text-indigo-100"
                  : "border-stone-200 bg-white text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              }`}
            >
              <Key on={picked} className={`shrink-0 text-sm ${options.length > 4 ? "size-9" : "size-10"}`}>
                {list[i] ?? i + 1}
              </Key>
              <span className="min-w-0 flex-1 break-words text-pretty">{option}</span>
              {picked && <Check size={22} className="qn-pop shrink-0" />}
            </button>
          );
        })}
      </div>
    ),
    number: () =>
      written(
        // (without a keyboard, it needs the key for the minus that some phones lack)
        <NumberField value={answer} onChange={edit} phone={!hand} placeholder="0" {...writing} />,
        hand ? answer != null && `= ${writeNumber(answer, lang)}` : null,
      ),
    text: () =>
      written(
        <input
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="…"
          value={answer ?? ""}
          onChange={(e) => edit(e.target.value)}
          {...writing}
        />,
      ),
    slider: () =>
      card(
        <>
          <div className="mb-3 flex items-start justify-between gap-4 text-sm font-semibold leading-snug text-stone-700 wrap-anywhere dark:text-stone-200">
            <span className="min-w-0 flex-1 text-pretty text-left">{options[0] || ""}</span>
            <span className="min-w-0 flex-1 text-pretty text-right">{options[1] || ""}</span>
          </div>
          {hidden ? (
            covered
          ) : (
            <div className="h-14">
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                aria-labelledby={lineId}
                className={`block h-6 w-full rounded-full accent-violet-500 ${FOCUS}`}
                value={value}
                onChange={(e) => edit(+e.target.value)}
                ref={field}
              />
              <p className="text-center text-3xl font-bold leading-8 tabular-nums text-violet-600 dark:text-violet-400">
                {value}
              </p>
            </div>
          )}
        </>,
      ),
    map: () => (
      <div className="min-h-56 flex-1 pt-1">
        <LeafletMap
          key={`${qKey}-${asked}`}
          answer={myPin && !hidden ? { lat: myPin.lat, lng: myPin.lng, label: me.name } : undefined}
          onPick={mine.placePin}
          tileLayer={mine.mapTile}
          className="h-full w-full"
        />
      </div>
    ),
  };

  const shown = ask && asks[phase];
  return (
    <div ref={box} className={`@container flex min-h-0 flex-1 flex-col gap-2.5 ${className}`}>
      <StatusLine
        {...news()}
        id={lineId}
        shake={no}
        onShaken={() => setNo(false)}
        onClick={away ? () => typing && field.current?.focus() : undefined}
      >
        {shown && !buzzing && hideMine && sent && !forgotten && <Peek look={setPeek} label={t("show.seat.hold")} />}
      </StatusLine>
      <Swap
        id={shown ? `${ask}-${turn}` : id}
        className="qn-scroll -mx-2 flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-2 pb-1"
      >
        {shown ? shown() : children}
      </Swap>
    </div>
  );
}
