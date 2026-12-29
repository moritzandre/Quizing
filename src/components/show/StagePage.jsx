/* ====================================================================
   THE STAGE AS A PAGE OF ITS OWN, inside of a frame of ours
   --------------------------------------------------------------------
   At #/stage. It gets what it shows from the page around it (stageFeed.js),
   paints no scenery, takes no taps, and tells that page what happens in the
   game. Without such a page around it, it is empty.
   ==================================================================== */

import { Component, Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { onCue } from "../../lib/cues.js";
import { beforeStart } from "../../lib/model.js";
import { alwaysMove } from "../../lib/still.js";
import { useEdition } from "../EditionProvider.jsx";
import { useLiveCues } from "../useLiveCues.js";
import { useStore } from "../useStore.js";
import HostLook from "./HostLook.jsx";
import { newsFor, nowOf } from "./onStage.js";
import { ownFeed } from "./stageFeed.js";
import { useAlarm } from "./useRunOut.js";
import "../../i18n/show/stage.js";
import "./stage.css";

/** What is drawn for whom … */
const VIEWS = {
  seat: lazy(() => import("./SeatStage.jsx")),
  picture: lazy(() => import("./big/BigStage.jsx")),
};
/** … and in which sizes. */
const LOOK = { seat: "qn-present qn-seat px-4 py-3", picture: "qn-picture p-2" };

/** Nobody in the audience should ever read an error. What can't be drawn is left out until something else comes. */
class Net extends Component {
  state = { torn: false };
  static getDerivedStateFromError = () => ({ torn: true });
  componentDidUpdate(before) {
    if (this.state.torn && before.at !== this.props.at) this.setState({ torn: false });
  }
  render() {
    return this.state.torn ? null : this.props.children;
  }
}

/** Tells the page around that there is something to see, once it has been painted. */
function Ready({ feed }) {
  useEffect(() => {
    let id = requestAnimationFrame(() => (id = requestAnimationFrame(() => feed.ready(true))));
    return () => cancelAnimationFrame(id);
  }, [feed]);
}

function Shown({ feed, room, view, loud, scale, covered, edition }) {
  const { lang } = useI18n();
  const dressed = useEdition().edition === edition; // (it takes a moment to change)
  const { present, live } = room;

  // First of all, or the page around would miss where the journey is. (useLiveCues knows of a winner as soon as the game is
  // over. But who that is only turns out on the podium, which says so itself.)
  useEffect(() => onCue((kind, detail) => (kind !== "win" || detail) && feed.cue(kind, detail)), [feed]);
  useLiveCues(room);
  useAlarm(nowOf(room)?.clock ?? null);

  // Confetti falls over the whole page around, not only in here.
  useEffect(() => {
    const count = () => feed.rain(document.querySelectorAll("body > div > .qn-confetti-piece").length);
    const sky = new MutationObserver(count);
    sky.observe(document.body, { childList: true });
    const leave = (e) => e.persisted || feed.leave();
    window.addEventListener("pagehide", leave);
    count();
    return () => {
      sky.disconnect();
      window.removeEventListener("pagehide", leave);
    };
  }, [feed]);

  // Before the first round, it is all about the journey, and the page around shows that. The flight ends where the
  // round begins. (`live` may be the first to know that we are there.)
  const flying = present?.stage === "start" && (room.launching || (!!live && !beforeStart(live.stage)));
  const nothing = !present || beforeStart(present.stage);
  const news = useRef(null);
  news.current = newsFor(news.current, room);
  const Drawn = VIEWS[view];
  return (
    <div
      lang={lang}
      data-page
      className={`relative flex h-[100dvh] flex-col overflow-hidden text-stone-900 antialiased dark:text-stone-100 ${LOOK[view]}`}
    >
      <Net at={`${present?.stage} ${present?.qKey} ${!!live?.revealed}`}>
        <Suspense fallback={null}>
          <Drawn
            room={{ ...room, live: news.current }}
            loud={loud}
            scale={scale}
            covered={covered}
            on={view === "seat" ? feed : null} // (nobody waits for a picture)
            flying={flying}
            instead={nothing ? { id: flying ? "launch" : "nothing", content: null } : null}
          />
          {dressed && <Ready feed={feed} />}
        </Suspense>
      </Net>
    </div>
  );
}

export default function StagePage() {
  const [feed] = useState(() => {
    const own = ownFeed();
    // (before anything is drawn in here, since it would start as a still picture)
    if (own?.get().view === "picture") alwaysMove();
    return own;
  });
  const now = useStore(feed);
  useLayoutEffect(() => {
    const page = document.documentElement;
    page.classList.add("qn-stage");
    page.style.colorScheme = "normal"; // see StageFrame.jsx
  }, []);
  // For viewers, it is the size on the screen that counts: there, one rem is 16 pixels, however much larger the frame is
  // drawn than it is.
  const rem = now?.view === "picture" ? `${16 / now.scale}px` : "";
  useLayoutEffect(() => {
    document.documentElement.style.fontSize = rem;
  }, [rem]);
  if (!now) return null;
  return (
    <HostLook show={now} edition={now.edition}>
      <Shown feed={feed} {...now} />
    </HostLook>
  );
}
