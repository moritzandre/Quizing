/* ====================================================================
   THE STAGE AS A PAGE OF ITS OWN, inside of a frame of ours
   --------------------------------------------------------------------
   At #/stage. It gets what it shows from the page around it (stageFeed.js),
   paints no scenery, takes no taps, and tells that page what happens in the
   game. Without such a page around it, it is empty.
   ==================================================================== */

import { Component, useEffect, useLayoutEffect, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { onCue } from "../../lib/cues.js";
import { beforeStart } from "../../lib/model.js";
import { alwaysMove } from "../../lib/still.js";
import Stage from "../Stage.jsx";
import { useLiveCues } from "../useLiveCues.js";
import { useStore } from "../useStore.js";
import HostLook from "./HostLook.jsx";
import { ownFeed } from "./stageFeed.js";
import "./stage.css";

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

function Shown({ feed, room, view, loud, scale }) {
  const { lang } = useI18n();
  const { present, live } = room;

  // (first of all, or the page around would miss where the journey is)
  useEffect(() => onCue(feed.cue), [feed]);
  useLiveCues(room);

  // It is there once it has been painted. Confetti falls over the whole page around, not only in here.
  useEffect(() => {
    let id = requestAnimationFrame(() => (id = requestAnimationFrame(() => feed.ready(true))));
    const count = () => feed.rain(document.querySelectorAll("body > div > .qn-confetti-piece").length);
    const sky = new MutationObserver(count);
    sky.observe(document.body, { childList: true });
    const leave = (e) => e.persisted || feed.leave();
    window.addEventListener("pagehide", leave);
    count();
    return () => {
      cancelAnimationFrame(id);
      sky.disconnect();
      window.removeEventListener("pagehide", leave);
    };
  }, [feed]);

  // Before the first round, it is all about the journey, and the page around shows that. The flight ends where the
  // round begins. (`live` may be the first to know that we are there.)
  const flying = present?.stage === "start" && (room.launching || (!!live && !beforeStart(live.stage)));
  const nothing = !present || beforeStart(present.stage);
  return (
    <div
      lang={lang}
      className="qn-present relative flex h-[100dvh] flex-col overflow-hidden px-4 py-3 text-stone-900 antialiased dark:text-stone-100"
    >
      <Net at={`${present?.stage} ${present?.qKey} ${!!live?.revealed}`}>
        <Stage
          room={room}
          view={view}
          loud={loud}
          scale={scale}
          flying={flying}
          instead={nothing ? { id: flying ? "launch" : "nothing", content: null } : null}
        />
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
  if (!now) return null;
  return (
    <HostLook show={now} edition={now.edition}>
      <Shown feed={feed} {...now} />
    </HostLook>
  );
}
