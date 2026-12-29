/* ====================================================================
   THE OBS AROUND A PAGE
   --------------------------------------------------------------------
   OBS shows the broadcast picture in a browser of its own, and that browser
   says a little about OBS in `window.obsstudio`: is a stream running, is this
   source on air, and, if the streamer has allowed it, which scenes there are.
   In an ordinary browser there is nothing of the kind, and the picture is a
   page like any other.

   What OBS's documentation doesn't say (tried with OBS 32.2 and 33.0):
   - Whoever isn't allowed to ask gets null, and an order that isn't allowed is
     dropped without a word.
   - `setCurrentScene` never answers. It has worked when `obsSceneChanged` comes.
   - Scenes and sources share their names. An order for a scene that is called
     like a source does nothing.
   - When a scene gets another name, nobody hears of it.
   - In a dock everything is there, but nothing ever answers.
   - At its start nobody tells a page whether it is on air, only when that
     changes.

   Framework-free.
   ==================================================================== */

/** An older Chromium doesn't know the CSS this app is made with (OBS 30 has 103, 31 has 127, 33 has 150). */
const OLDEST = 111;
/** "Advanced access to OBS": what it takes to change the scene. Nobody is asked for more, that could end a stream. */
const MAY_SWITCH = 4;
/** How long (ms) an answer may take. */
const PATIENCE = 1500;
/** So often (ms) we have a look whether changing the scene would work. */
const LOOK = 5000;

/**
 * Which browser this is.
 * @param {string} agent `navigator.userAgent`
 * @returns {{version: ?string, old: boolean}} `version` = OBS's, null outside of it; `old` = the picture can't be
 *   shown in here
 */
export function aboutBrowser(agent) {
  const chromium = Number(/Chrome\/(\d+)/.exec(agent)?.[1] ?? OLDEST);
  return { version: /\bOBS\/([\d.]+)/.exec(agent)?.[1] ?? null, old: chromium < OLDEST };
}

/**
 * How OBS is doing, for `useStore`. It is only listened to as long as somebody is subscribed.
 * @param {Window} [win]
 * @returns {{get: () => {inside: boolean, version: ?string, old: boolean, hidden: boolean, onAir: boolean},
 *   subscribe: (changed: () => void) => () => void, showScene: (name: string) => Promise<boolean>,
 *   watchScenes: (names: string[], tell: (lacks: ?string) => void) => () => void}}
 *   `inside` = this page is in OBS, `hidden` = nobody can see it, not even in the preview, `onAir` = a stream is running,
 *   and this page is in its picture
 */
export function watchObs(win = window) {
  const { obsstudio: obs, document: doc } = win;
  let now = {
    inside: !!obs,
    ...aboutBrowser(win.navigator.userAgent),
    hidden: doc.hidden,
    onAir: false,
  };
  let streaming = false;
  let active = null; // null = OBS hasn't said so yet, but what is hidden isn't on air
  const listeners = new Set();

  const look = () => {
    const { hidden } = doc;
    const onAir = streaming && (active ?? !hidden);
    if (hidden === now.hidden && onAir === now.onAir) return;
    now = { ...now, hidden, onAir };
    listeners.forEach((tell) => tell());
  };
  const streams = (yes) => () => {
    streaming = yes;
    look();
  };
  const events = {
    obsStreamingStarted: streams(true),
    obsStreamingStopped: streams(false),
    obsSourceActiveChanged(e) {
      active = !!e.detail?.active;
      look();
    },
  };

  /** What OBS answers; null if it doesn't. */
  const ask = (name) =>
    new Promise((done) => {
      if (typeof obs?.[name] !== "function") return done(null);
      win.setTimeout(done, PATIENCE, null);
      obs[name](done);
    });

  function begin() {
    for (const [kind, act] of Object.entries(events)) win.addEventListener(kind, act);
    doc.addEventListener("visibilitychange", look);
    look();
    ask("getStatus").then((status) => {
      if (status) streams(!!status.streaming)();
    });
  }
  function end() {
    for (const [kind, act] of Object.entries(events)) win.removeEventListener(kind, act);
    doc.removeEventListener("visibilitychange", look);
  }

  return {
    get: () => now,
    subscribe(changed) {
      if (!listeners.size) begin();
      listeners.add(changed);
      return () => {
        if (listeners.delete(changed) && !listeners.size) end();
      };
    },
    /**
     * Change OBS to another scene, if the streamer has allowed this page to do so.
     * @returns {Promise<boolean>} false = it isn't allowed, there is no such scene, or it hasn't worked
     */
    async showScene(name) {
      if (!name || !((await ask("getControlLevel")) >= MAY_SWITCH)) return false;
      if (!((await ask("getScenes")) ?? []).includes(name)) return false;
      if ((await ask("getCurrentScene"))?.name === name) return true;
      return new Promise((done) => {
        const over = (yes) => {
          win.removeEventListener("obsSceneChanged", heard);
          done(yes);
        };
        const heard = (e) => e.detail?.name === name && over(true);
        win.addEventListener("obsSceneChanged", heard);
        win.setTimeout(over, PATIENCE, false);
        obs.setCurrentScene(name);
      });
    },
    /**
     * Would it work with these scenes? `tell` hears every few seconds what is missing: the "rights" that only the
     * streamer can give, one of the "scenes", or null = nothing. As long as OBS says nothing about it, neither do we.
     * @returns {() => void} enough of it
     */
    watchScenes(names, tell) {
      let on = true;
      const look = async () => {
        const level = await ask("getControlLevel");
        const there = level >= MAY_SWITCH ? await ask("getScenes") : [];
        if (!on || level === null || !there) return;
        tell(level < MAY_SWITCH ? "rights" : names.every((name) => there.includes(name)) ? null : "scenes");
      };
      const id = win.setInterval(look, LOOK);
      look();
      return () => {
        on = false;
        win.clearInterval(id);
      };
    },
  };
}
