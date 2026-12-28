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
   on air: this OBS is too old, or the link leads nowhere (any more).
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/picture.js";
import { HOST_DEVICE, beforeStart } from "../../lib/model.js";
import { alwaysMove } from "../../lib/still.js";
import { isUpright } from "../../lib/stream/layouts.js";
import { ticking } from "../../lib/ticker.js";
import { useEdition } from "../EditionProvider.jsx";
import { usePresenterRoom } from "../useRoom.js";
import { useWindowSize } from "../useWindowSize.js";
import HostLook from "./HostLook.jsx";
import Picture from "./Picture.jsx";
import { PATIENCE, sceneOf } from "./broadcast.js";
import { useLeaving } from "./picture/useLeaving.js";
import { showScene, useObs } from "./picture/useObs.js";
import "./picture/picture.css";

alwaysMove(); // (this file is only loaded by this very page, and before anything is drawn)

/** After so long (ms) without a word, the scenery is there alone. (It may be the wrong edition's, so not at once.) */
const SILENCE = 4000;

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
 */
function useScenes(room) {
  const { show, present, mine } = room;
  const covered = show && present ? !["game", "launch"].includes(sceneOf(room)) : null;
  const before = useRef(null);
  const scenes = mine === HOST_DEVICE ? show?.scenes : null; // (a guest who streams has scenes of their own)
  const wanted = useRef(scenes);
  wanted.current = scenes;
  useEffect(() => {
    const isNews = covered !== null && before.current !== null && covered !== before.current;
    before.current = covered;
    if (isNews && wanted.current) showScene(covered ? wanted.current.cover : wanted.current.game);
  }, [covered]);
}

/** For the streamer, in the middle of the picture. */
function Note({ id }) {
  const { t } = useI18n();
  return (
    <div className="qn-air fixed inset-0 flex items-center justify-center p-[8vw]">
      <p className="qn-arrive max-w-[24em] rounded-3xl bg-white px-[1.2em] py-[0.8em] text-center text-[max(20px,2.4vw)] leading-snug text-balance text-stone-900 shadow-2xl dark:bg-stone-900 dark:text-stone-50">
        {t(`show.picture.${id}`)}
      </p>
    </div>
  );
}

function OnAir({ code }) {
  const room = usePresenterRoom(code);
  const { show, present, live, alive, status, mine, me, tellHost } = room;
  const { inside, onAir, hidden } = useObs();
  const { w, h } = useWindowSize();
  const { edition } = useEdition();
  const look = useLook(room);
  const lost = useLost(alive);
  useScenes(room);

  // The host's lamp says how this picture is doing. (`inside` = in OBS: it may also be open in any other browser.)
  const sound = show?.sound === "picture" && !isUpright(w, h);
  useEffect(() => tellHost({ inside, onAir, hidden, sound }), [tellHost, inside, onAir, hidden, sound]);

  const [silence, setSilence] = useState(false);
  useEffect(() => {
    const id = setTimeout(setSilence, SILENCE, true);
    return () => clearTimeout(id);
  }, []);

  // The news come one after the other. The first picture is one of all of them.
  const known = !!show && !!present && (!!live || beforeStart(present.stage));
  const broken = !code || status === "error";
  const dressed = !look?.edition || look.edition === edition; // (it takes a moment to change)
  // A guest may show the show on their own stream, for as long as they are in it.
  const allowed = mine === HOST_DEVICE || !["refused", "out", "old"].includes(me.standing);
  const seen = dressed && allowed && (known || silence || broken || !!look);
  // There is a new link, and with this one nothing new arrives: for viewers it is a break, too.
  const old = mine === HOST_DEVICE && me.standing === "old";
  const pictures = useLeaving(seen ? [{ key: "picture", room, lost: lost || old }] : [], 600);

  const note = broken ? "linkBroken" : old && !onAir ? "linkOld" : null;
  return (
    <HostLook show={look} edition={look?.edition}>
      {pictures.map(({ key, leaving, ...picture }) => (
        <div key={key} data-leaving={leaving} className="qn-air-dawn">
          <Picture {...picture} />
        </div>
      ))}
      {note && <Note id={note} />}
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
