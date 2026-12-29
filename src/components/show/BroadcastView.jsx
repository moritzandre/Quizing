/* ====================================================================
   THE BROADCAST PICTURE: the page that OBS shows
   --------------------------------------------------------------------
   What there is to see is in Picture.jsx. Here is what a page needs that
   thousands are watching and nobody is looking after: its way to the host,
   what becomes of it when they are gone, and the OBS around it.

   Viewers never read that something is wrong. As long as nothing is known,
   there is only the scenery. When the host is cut off, the last question
   stays for a while, and then it looks like any other break. What the
   streamer has to know is said in plain words, but only where it can't be
   on air: this OBS is too old, the link leads nowhere (any more), or this
   isn't OBS at all.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/picture.js";
import { HOST_DEVICE, beforeStart } from "../../lib/model.js";
import { ignoreMute, playSound } from "../../lib/sound.js";
import { isUpright } from "../../lib/stream/layouts.js";
import { ticking } from "../../lib/ticker.js";
import { useEdition } from "../EditionProvider.jsx";
import { Button } from "../ui.jsx";
import { usePresenterRoom } from "../useRoom.js";
import { useTvTest } from "../useTvTest.js";
import { useWindowSize } from "../useWindowSize.js";
import HostLook from "./HostLook.jsx";
import Picture from "./Picture.jsx";
import { PATIENCE, isLoud, noteOf, sceneOf } from "./broadcast.js";
import { useLeaving } from "./picture/useLeaving.js";
import { showScene, useObs, watchScenes } from "./picture/useObs.js";
import "./picture/picture.css";

/** After so long (ms) without a word, the scenery is there alone. (It may be the wrong edition's, so not at once.) */
const SILENCE = 4000;

/** What everything is written in. */
const FONTS = ['700 1em "Baloo 2 Variable"', '1em "Press Start 2P"'];

/**
 * Are they there? They are asked for at once, while the page is still looking for the host, and again when another edition
 * has been put on: with a new style sheet, the browser fetches them once more.
 */
function useFonts(edition) {
  const [there, setThere] = useState(globalThis.document ? null : edition);
  useEffect(() => {
    let still = true;
    // (a blank would do, but that is in the files for all the other alphabets, too)
    const all = FONTS.map((font) => document.fonts.load(font, "Aa1"));
    Promise.allSettled(all).then(() => still && setThere(edition));
    return () => {
      still = false;
    };
  }, [edition]);
  return there === edition;
}

/** Has nobody heard from the host for so long that it can't be a hiccup any more? */
function useLost(alive) {
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (alive) return setLost(false);
    const since = performance.now(); // (a hidden source has hardly any timers, but a clock)
    return ticking(1000, () => setLost(performance.now() - since >= PATIENCE));
  }, [alive]);
  return lost;
}

/**
 * What the show looks like. If this page has been loaded again, it still knows what it was a moment ago: it is kept with
 * the page's entry in the history, and gone with it.
 * @returns {?{edition: string, dark: boolean, lang: string}}
 */
function useLook({ show, edition }) {
  const [before] = useState(() => window.history.state?.look ?? null);
  const { dark, lang } = show ?? {};
  useEffect(() => {
    if (lang && edition) window.history.replaceState({ look: { edition, dark, lang } }, "");
  }, [edition, dark, lang]);
  return show ? { edition, dark, lang } : before;
}

/**
 * OBS changes its scene along with the cards, if the host wants it to. Only when that happens before our eyes: a page
 * that has just been loaded, or that has lost the host, leaves everything as the streamer has it.
 * @returns {?("rights"|"scenes")} what it takes for that, and isn't there: OBS drops such an order without a word
 */
function useScenes(room) {
  const { show, present, mine } = room;
  // (what the chat is asked in between has to be seen as well)
  const covered = show && present ? !["game", "launch", "survey"].includes(sceneOf(room)) : null;
  const before = useRef(null);
  const scenes = mine === HOST_DEVICE ? show?.scenes : null; // (a guest who streams has scenes of their own)
  const wanted = useRef(scenes);
  wanted.current = scenes;
  useEffect(() => {
    const isNews = covered !== null && before.current !== null && covered !== before.current;
    before.current = covered;
    if (isNews && wanted.current) showScene(covered ? wanted.current.cover : wanted.current.game);
  }, [covered]);

  const [lacks, setLacks] = useState(null);
  const { game, cover } = scenes ?? {};
  useEffect(() => {
    const names = [game, cover].filter(Boolean);
    return names.length ? watchScenes(names, setLacks) : setLacks(null);
  }, [game, cover]);
  return lacks;
}

/** Does somebody sit in front of this very page? In a picture that only goes on to viewers, nobody touches anything. */
function useTouched() {
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    const once = new AbortController();
    const on = () => {
      setTouched(true);
      once.abort();
    };
    for (const what of ["pointermove", "pointerdown", "keydown"])
      window.addEventListener(what, on, { signal: once.signal });
    return () => once.abort();
  }, []);
  return touched;
}

/** Loaded anew, as a page like any other: this one is made for OBS. */
function toStudio() {
  window.history.replaceState(null, "", `${window.location.pathname}#/studio`);
  window.location.reload();
}

/** For the streamer, in the middle of the picture. `way` = with a way back from here. */
function Note({ id, way, leaving }) {
  const { t } = useI18n();
  return (
    <div
      data-leaving={leaving}
      className="qn-air qn-air-dawn fixed inset-0 flex items-center justify-center p-[8vw] text-[max(20px,2.4vw)]"
    >
      <div className="qn-arrive flex max-w-[24em] flex-col items-center gap-[0.7em] rounded-3xl bg-white px-[1.2em] py-[0.8em] text-center leading-snug text-balance text-stone-900 shadow-2xl dark:bg-stone-900 dark:text-stone-50">
        <p>{t(`show.picture.${id}`)}</p>
        {way && (
          <Button onClick={toStudio} className="mb-[0.3em] px-[1.2em] py-[0.5em] text-[0.8em]">
            {t("show.picture.toStudio")}
          </Button>
        )}
      </div>
    </div>
  );
}

function OnAir({ code }) {
  const room = usePresenterRoom(code);
  const { show, present, live, alive, status, mine, me, tellHost } = room;
  const { inside, onAir } = useObs();
  const { w, h } = useWindowSize();
  const { edition } = useEdition();
  const look = useLook(room);
  const lost = useLost(alive);
  const lacks = useScenes(room);

  // The host's lamp says how this picture is doing. (`inside` = in OBS: it may also be open in any other browser.)
  const upright = isUpright(w, h);
  const sound = isLoud(room, upright);
  useEffect(() => tellHost({ inside, onAir, upright, sound, lacks }), [tellHost, inside, onAir, upright, sound, lacks]);
  useTvTest(room, () => {
    if (!sound) return;
    ignoreMute(); // (that switch is for the host's own page)
    playSound("reveal");
  });

  const [silence, setSilence] = useState(false);
  useEffect(() => {
    const id = setTimeout(setSilence, SILENCE, true);
    return () => clearTimeout(id);
  }, []);

  // The news come one after the other, and so do the letters. There is only the scenery until all of them are there, or
  // the first words would be wrong for a moment, and then jump.
  const fonts = useFonts(edition);
  const known = (fonts || silence) && !!show && !!present && (!!live || beforeStart(present.stage));
  const broken = !code || status === "error";
  const dressed = !look?.edition || look.edition === edition; // (it takes a moment to change)
  // A guest may show the show on their own stream, for as long as they are in it.
  const allowed = mine === HOST_DEVICE || !["refused", "out", "old"].includes(me.standing);
  const seen = dressed && allowed && (silence || broken || !!look);
  // There is a new link, and with this one nothing new arrives: for viewers it is a break, too.
  const old = mine === HOST_DEVICE && me.standing === "old";
  const told = known ? room : { ...room, show: null };
  const pictures = useLeaving(seen ? [{ key: "picture", room: told, lost: lost || old }] : [], 600);

  // Somebody has opened the link in a browser, or has let go of it over an address bar.
  const touched = useTouched();
  const note = noteOf({ broken, old, inside, onAir, empty: silence && allowed && !look, touched });
  const way = !inside && (note === "linkBroken" || (note === "waiting" && mine === HOST_DEVICE));
  const notes = useLeaving(note ? [{ key: note, way }] : [], 600);
  return (
    <HostLook show={look} edition={look?.edition}>
      {pictures.map(({ key, leaving, ...picture }) => (
        <div key={key} data-leaving={leaving} className="qn-air-dawn">
          <Picture {...picture} />
        </div>
      ))}
      {notes.map(({ key, ...more }) => (
        <Note key={key} id={key} {...more} />
      ))}
    </HostLook>
  );
}

/** For a browser that knows little of what this app is made with. */
function OldObs() {
  const { t } = useI18n();
  return (
    <p
      style={{
        position: "absolute",
        left: 0,
        top: "42%",
        width: "100%",
        margin: 0,
        textAlign: "center",
        font: "bold 48px sans-serif",
        color: "#fff",
        background: "#1c1917",
        lineHeight: "120px",
      }}
    >
      {t("show.picture.oldObs")}
    </p>
  );
}

/** @param {{code: ?string}} props the key out of the address; null = the link has lost it */
export default function BroadcastView({ code }) {
  return useObs().old ? <OldObs /> : <OnAir code={code} />;
}
