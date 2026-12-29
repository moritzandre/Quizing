/* ====================================================================
   A GUEST'S OWN CAMERA, from "let me have a look" to "off"
   --------------------------------------------------------------------
   First this page opens the camera itself, for nobody but the guest. They
   see themselves, choose another one if it is the wrong one, and if there is
   trouble we can say what it is: VDO.Ninja's page keeps quiet about that.
   Only when they say "show me" does that page get the camera instead of us.

   What they have said yes to is this camera, for this show. So it comes back
   by itself after the page has been loaded again, but never another camera in
   its place, and never for an id that the host has made since.

   This decides what is to happen. What it takes for that (the browser's
   cameras, the frame with their page in it) is handed in, so every case can
   be tried without any of it. Framework-free.
   ==================================================================== */

import { after } from "../ticker.js";
import { QUIET, camerasOf, findCamera, foundByName, heard, reasonOf, senderUrl } from "./camera.js";

/** On air is who hasn't been told for this long (ms) that somebody else sends under the same id. */
const SURE = 1500;
/** So long (ms) their page may take before we say what may be wrong. (Mostly it is done after one and a half seconds.) */
const PATIENCE = 12000;
/** Some time before, we ask it something, to find out whether it is there at all. */
const HELLO = 9000;
/** So long (ms) it gets to say goodbye to everybody. */
export const GOODBYE = 400;
/** So long (ms) it may take to change the camera. (Mostly it is half a second.) */
const HOP = 5000;
/** If it gives up, we begin anew after a while (ms), a longer one each time. */
const AGAIN = [2000, 10000, 30000];
/** So long (ms) a camera needs after it has been plugged in. */
const WARM_UP = 1000;

const OFF = { at: "off", why: null, live: false, next: null, stream: null };
/** Something else has been begun meanwhile. */
const LATE = { late: true };

const shut = (stream) => stream?.getTracks().forEach((track) => track.stop());

/**
 * @typedef {ReturnType<typeof camerasOf>[number]} One a camera
 * @typedef {object} OwnCamera
 * @property {?string} [cam] the id that the host's door has made for this guest: null = nobody wants their camera,
 *   undefined = we don't know yet
 * @property {"off"|"asking"|"looking"|"starting"|"on"|"stuck"} at "asking" = the browser wants to know from them whether
 *   we may, "looking" = they see themselves, and nobody else does, "starting" = they have said yes, "on" = on air,
 *   "stuck" = it doesn't work, and `why` says what is wrong
 * @property {?("refused"|"system"|"none"|"busy"|"insecure"|"gone"|"silent"|"blocked"|"lost"|"taken")} why `reasonOf`, or
 *   "insecure" = the browser gives a camera to safe addresses only, "gone" = it has been pulled out; and with VDO.Ninja:
 *   "silent" = it doesn't get the camera, "blocked" = its page can't be loaded, "lost" = it doesn't reach its server,
 *   "taken" = somebody else sends under this id. While on air: why another camera couldn't be had.
 * @property {boolean} live they want to be seen, whether that works at the moment or not
 * @property {One[]} list all that can be chosen
 * @property {?One} one the chosen one
 * @property {?One} next while on air: the one it is about to become
 * @property {?MediaStream} stream what they see of themselves until they are on air
 * @property {?{n: number, src: string}} frame their page. As long as `n` stays the same it must stay in the document,
 *   and in its place there.
 */

/**
 * @param {object} means
 * @param {?MediaDevices} means.media `navigator.mediaDevices`; there is none on an address that isn't safe
 * @param {() => ?Promise<PermissionStatus>} [means.permission] whether the browser lets us use a camera
 * @param {{read: () => any, write: (value: any) => void}} means.kept where it is remembered that they have said yes
 *   (lib/memory.js)
 * @param {(message: object) => void} means.tell say something to their page
 * @param {() => boolean} [means.single] this device can only open one camera at a time
 * @returns what `useStore` needs (`get` gives an OwnCamera), and what can be done with it
 */
export function createOwnCamera({ media, permission, kept, tell, single = () => false }) {
  const listeners = new Set();
  let now = { cam: undefined, ...OFF, list: [], one: null, frame: null };
  const set = (news) => {
    now = { ...now, ...news };
    listeners.forEach((changed) => changed());
  };

  let turn = 0; // whatever has been begun in an earlier one comes too late
  let frames = 0;
  let fails = 0; // how often their page has given up, one after the other
  let said = null; // by their page (`heard`); null = we don't listen, because it is to go
  let hop = null; // on the way to another camera while on air

  const clocks = {};
  const cancel = (...names) => names.forEach((name) => (clocks[name] = clocks[name]?.()));
  const later = (name, ms, act) => {
    cancel(name);
    clocks[name] = after(ms, act);
  };
  const calm = () => cancel("sure", "hello", "patience", "again", "hop");

  const remember = ({ id, label, nth }) => kept.write({ cam: now.cam, id, label, nth });

  /* ---- the cameras of this device ---- */

  /** Until somebody has allowed a camera, browsers only say that there are some: then they have no ids or no names. */
  const cameras = async () => camerasOf(await media.enumerateDevices());

  /** Open one ourselves: this one, or whichever the browser thinks best. */
  async function open(one, mine) {
    if (!media?.getUserMedia) return { why: "insecure", list: [] };
    const which = one ? { deviceId: { exact: one.id } } : { facingMode: "user" };
    let stream = null;
    let why = null;
    try {
      stream = await media.getUserMedia({ video: { ...which, width: { ideal: 1280 }, height: { ideal: 720 } } });
    } catch (error) {
      why = reasonOf(error);
    }
    const list = (await cameras().catch(() => [])).filter(({ id }) => id);
    if (mine !== turn) {
      shut(stream);
      return LATE;
    }
    if (!stream) return { why, list };
    const [track] = stream.getVideoTracks();
    const [same] = camerasOf([{ kind: "videoinput", deviceId: track.getSettings().deviceId, label: track.label }]);
    return { stream, list, one: findCamera(list, same) ?? same };
  }

  /** Open exactly the one they have chosen before, which may have another id today. No other one is ever a stand-in. */
  async function reach(one, mine) {
    const list = await cameras().catch(() => []);
    if (mine !== turn) return LATE;
    const known = findCamera(list, one);
    if (!known && list.some(({ label }) => label)) return { why: "gone", list };
    const got = await open(known, mine);
    if (known || !got.stream) return got;
    const same = findCamera(got.list, one);
    if (same && same === got.one) return got;
    shut(got.stream);
    return same ? open(same, mine) : { why: "gone", list: got.list };
  }

  /* ---- for nobody but themselves ---- */

  async function look(one = now.one) {
    const mine = ++turn;
    shut(now.stream);
    set({ at: now.at === "looking" ? "looking" : "asking", why: null, stream: null, one });
    let got = await open(one, mine);
    if (got.why === "none" && one) got = await open(null, mine);
    if (got.late) return;
    set({ at: got.stream ? "looking" : "stuck", ...got });
  }

  /* ---- on air ---- */

  /** Their page gets the camera. */
  function load() {
    cancel("gone");
    said = QUIET;
    hop = null;
    set({ frame: { n: ++frames, src: senderUrl(now.cam, now.one.label) } });
    later("hello", HELLO, () => tell({ getDeviceList: true, cib: "hello" }));
    later("patience", PATIENCE, () => {
      const why = said.open ? "lost" : said.there ? "silent" : "blocked";
      if (now.at === "starting") set({ at: "stuck", why });
    });
  }

  /** Their page goes, once it has said goodbye. */
  const close = () =>
    new Promise((done) => {
      said = null;
      if (!now.frame) return done();
      tell({ close: true });
      later("gone", GOODBYE, () => {
        set({ frame: null });
        done();
      });
    });

  /** From the beginning: is the camera to be had? Then their page may have it. */
  async function start() {
    const mine = ++turn;
    calm();
    set({ ...OFF, at: "starting", live: true });
    await close(); // (or it would still have the camera)
    if (mine !== turn) return;
    const got = await reach(now.one, mine);
    if (got.late) return;
    if (!got.stream) return set({ at: "stuck", ...got });
    shut(got.stream);
    set({ list: got.list, one: got.one });
    remember(got.one);
    load();
  }

  function show() {
    if (now.at !== "looking" || !now.stream) return;
    shut(now.stream);
    fails = 0;
    set({ at: "starting", live: true, stream: null });
    remember(now.one);
    load();
  }

  /** Their page is to open another camera. */
  function hopTo(one) {
    hop = { one, told: false };
    tell({ getDeviceList: true, cib: "hop" }); // (it knows them by other ids, and maybe in another order)
    later("hop", HOP, () => {
      set({ one });
      start();
    });
  }
  /** It has opened one. */
  function landed() {
    if (hop?.told) {
      cancel("hop");
      set({ one: hop.one, next: null });
      remember(hop.one);
      hop = null;
    } else if (!hop && !foundByName(now.list, now.one)) hopTo(now.one); // (it was its twin)
  }

  async function change(one) {
    if (!now.live) return look(one);
    if (now.at !== "on") {
      set({ one });
      return start();
    }
    const mine = ++turn;
    set({ next: one, why: null });
    if (!single()) {
      // (once their page has let go of the old one, there would be no way back)
      const got = await open(one, mine);
      if (got.late) return;
      if (!got.stream) return set({ next: null, why: got.why });
      shut(got.stream);
    }
    hopTo(one);
  }

  /** Something from their page, and only from there. */
  function hear(message) {
    if (!said) return;
    const before = said;
    said = heard(said, message);
    if (Array.isArray(message.deviceList) && hop && !hop.told) {
      const theirs = camerasOf(message.deviceList);
      const at = theirs.indexOf(findCamera(theirs, { label: hop.one.label, nth: hop.one.nth }));
      hop.told = at >= 0;
      if (hop.told) tell({ changeVideoDevice: at });
    }
    if (message.action === "local-camera-event") landed();
    if (said === before) return;
    if (said.over) {
      calm();
      said = null;
      set({ frame: null, next: null, ...(now.at === "on" && { at: "starting" }) });
      later("again", AGAIN[Math.min(fails++, AGAIN.length - 1)], load);
    } else if (said.taken) {
      cancel("sure");
      set({ at: "stuck", why: "taken" });
    } else if (now.at !== "on") {
      // (once on air, it doesn't matter any more whether it reaches its server: the pictures go another way)
      cancel("sure");
      if (said.open && said.line)
        later("sure", SURE, () => {
          cancel("hello", "patience");
          fails = 0;
          set({ at: "on", why: null });
        });
    }
  }

  /* ---- it is taken away ---- */

  /** Nobody is to look at a frozen picture: their page wouldn't say that it has lost its camera. */
  function lose(why) {
    turn++;
    calm();
    shut(now.stream);
    close();
    set({ at: "stuck", why, next: null, stream: null });
  }

  /**
   * They have told the browser that we may not use it any more. It may also have forgotten that we may (`prompt`), which
   * takes the camera away from whoever is using it. But some browsers say that as well when we have only let go of it.
   */
  function forbidden({ target: { state } }) {
    if (now.at !== "off" && (state === "denied" || (state === "prompt" && now.at === "on"))) lose("refused");
  }

  /** Something has been plugged in, or pulled out. */
  async function plugged() {
    if (now.at === "off") return;
    const mine = turn;
    const list = await cameras().catch(() => null);
    if (mine !== turn || !list?.every(({ id, label }) => id && label)) return;
    set({ list });
    if (now.why === "none" ? list.length : now.why === "gone" && findCamera(list, now.one))
      return later("again", WARM_UP, retry);
    if (now.at !== "stuck" && now.one && !list.some(({ id }) => id === now.one.id)) lose("gone");
  }

  let allowed = null;
  /** Both of it is only listened to as long as somebody listens to us. */
  function listen(on) {
    const how = on ? "addEventListener" : "removeEventListener";
    media?.[how]?.("devicechange", plugged);
    allowed ??= Promise.resolve(permission?.()).catch(() => null); // (some browsers don't know this question)
    allowed.then((status) => status?.[how]("change", forbidden));
  }

  /** Everything off, at once. */
  function end() {
    turn++;
    calm();
    shut(now.stream);
    close();
    set(OFF);
  }

  const retry = () => (now.live ? start() : look());

  return {
    get: () => now,
    subscribe(changed) {
      if (!listeners.size) listen(true);
      listeners.add(changed);
      return () => {
        if (listeners.delete(changed) && !listeners.size) listen(false);
      };
    },
    /**
     * Whose camera is wanted. With another id than before everything is off, unless they have said yes to that one.
     * @param {?string} [cam] see OwnCamera
     */
    want(cam) {
      if (cam === undefined || cam === now.cam) return;
      if (now.cam !== undefined) end();
      const yes = kept.read();
      set({ cam });
      if (!cam || yes?.cam !== cam || typeof yes.label !== "string") return kept.write(null);
      set({ one: { id: String(yes.id), label: yes.label, nth: yes.nth } });
      start();
    },
    /** Let them see themselves. */
    look: () => look(),
    /** Yes, show me. */
    show,
    /** Another camera. @param {One} one from the list */
    change,
    /** Once more, after something has gone wrong. */
    retry,
    /** No more of it. */
    off() {
      kept.write(null);
      end();
    },
    hear,
    /** This page is about to be closed or loaded again: nobody is to look at a frozen picture until then. */
    goodbye: () => now.frame && tell({ close: true }),
    /** This page needs no camera any more; what they have said yes to still counts. */
    stop() {
      end();
      set({ cam: undefined });
    },
  };
}
