/* ====================================================================
   A GUEST'S OWN CAMERA, from "let me have a look" to "off"
   --------------------------------------------------------------------
   First this page opens the camera itself, for nobody but the guest. They
   see themselves, choose another one if it is the wrong one, and if there is
   trouble we can say what it is: VDO.Ninja's page keeps quiet about that.
   Only when they say "show me" does that page get the camera instead of us.
   It is the same while they are on air: they look at another camera first,
   and until they have said yes to it, the viewers go on seeing the old one.

   What they have said yes to is this camera, for this show. So it comes back
   by itself after the page has been loaded again, and it moves along when the
   host's door gives them another id. But no other camera ever takes its place
   by itself, and after they have been away they are asked anew.

   This decides what is to happen. What it takes for that (the browser's
   cameras, the frame with their page in it) is handed in, so every case can
   be tried without any of it. Framework-free.
   ==================================================================== */

import { after, ticking } from "../ticker.js";
import { QUIET, camerasOf, findCamera, foundByName, getsThrough, heard, reasonOf, senderUrl } from "./camera.js";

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
/** While on air, we ask every so often (ms) whether anything gets through to the viewers. */
const PULSE = 5000;
/** If nothing did so many times in a row, nothing comes from the camera any more. */
const STILL = 3;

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
 * @property {?("refused"|"system"|"none"|"busy"|"insecure"|"gone"|"still"|"silent"|"blocked"|"lost"|"taken")} why
 *   `reasonOf`, or "insecure" = the browser gives a camera to safe addresses only, "gone" = it has been pulled out, "still"
 *   = nothing comes from it any more; and with VDO.Ninja: "silent" = it doesn't get the camera, "blocked" = its page can't
 *   be loaded, "lost" = it doesn't reach its server, "taken" = somebody else sends under this id. While on air: why another
 *   camera couldn't be had.
 * @property {boolean} live they want to be seen, whether that works at the moment or not
 * @property {boolean} ended they were to be seen, and aren't any more, though they haven't switched it off themselves.
 *   It stays like that until they do something about it.
 * @property {One[]} list all that can be chosen
 * @property {?One} one the chosen one
 * @property {?One} next while on air: another one that they are looking at
 * @property {?MediaStream} stream what they see and nobody else does: of `one` before they are on air, then of `next`
 * @property {?{n: number, src: string}} frame their page. As long as `n` stays the same it must stay in the document,
 *   and in its place there.
 */

/**
 * @param {object} means
 * @param {?MediaDevices} means.media `navigator.mediaDevices`; there is none on an address that isn't safe
 * @param {() => ?Promise<PermissionStatus>} [means.permission] whether the browser lets us use a camera
 * @param {{read: () => any, write: (value: any) => void}} means.kept where it is remembered that they have said yes
 *   (lib/memory.js)
 * @param {() => boolean} means.reloaded this page has just been loaded again, and they never left it: only then does what
 *   is remembered still count
 * @param {(message: object) => void} means.tell say something to their page
 * @param {() => boolean} [means.single] this device can only open one camera at a time
 * @returns what `useStore` needs (`get` gives an OwnCamera), and what can be done with it
 */
export function createOwnCamera({ media, permission, kept, reloaded, tell, single = () => false }) {
  const listeners = new Set();
  let now = { cam: undefined, ...OFF, ended: false, list: [], one: null, frame: null };
  const set = (news) => {
    now = { ...now, ...news };
    listeners.forEach((changed) => changed());
  };

  let turn = 0; // whatever has been begun in an earlier one comes too late
  let frames = 0;
  let fails = 0; // how often their page has given up, one after the other
  let said = null; // by their page (`heard`); null = we don't listen, because it is to go
  let hop = null; // it is to open another camera than it has: "asked" = which ones there are, "told" = which one
  let still = 0; // how often nothing has got through, one after the other

  const clocks = {};
  const cancel = (...names) => names.forEach((name) => (clocks[name] = clocks[name]?.()));
  const later = (name, ms, act) => {
    cancel(name);
    clocks[name] = after(ms, act);
  };
  const calm = () => cancel("sure", "hello", "patience", "again", "hop", "pulse");

  const remember = ({ id, label, nth }) => kept.write({ cam: now.cam, id, label, nth });

  /** It doesn't work, and this is what is wrong. */
  const stuck = (why, more) => {
    shut(now.stream);
    set({ at: "stuck", why, next: null, stream: null, ...more });
  };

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

  /** Whatever they have said yes to before doesn't count for what they see now. */
  async function look(one = now.one) {
    const mine = ++turn;
    calm();
    kept.write(null);
    shut(now.stream);
    set({ ...OFF, at: now.at === "looking" ? "looking" : "asking", one });
    await close(); // (it may be the one that their page has)
    if (mine !== turn) return;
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
      if (now.at === "starting") stuck(said.open ? "lost" : said.there ? "silent" : "blocked");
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
    shut(now.stream);
    set({ ...OFF, at: "starting", live: true, ended: false });
    await close(); // (or it would still have the camera)
    if (mine !== turn) return;
    const got = await reach(now.one, mine);
    if (got.late) return;
    if (!got.stream) return stuck(got.why, { list: got.list });
    shut(got.stream);
    set({ list: got.list, one: got.one });
    remember(got.one);
    load();
  }

  /** Yes: the viewers may see what they see. */
  function show() {
    const { at, stream, one, next } = now;
    if (at === "looking" && stream) {
      shut(stream);
      fails = 0;
      set({ at: "starting", live: true, ended: false, stream: null });
      remember(one);
      load();
    } else if (at === "on" && next && (stream || single())) {
      shut(stream);
      set({ one: next, next: null, stream: null });
      remember(next);
      hopTo();
    }
  }

  /** Their page is to open the chosen camera instead of the one it has. */
  function hopTo() {
    cancel("sure");
    hop = "asked";
    tell({ getDeviceList: true, cib: "hop" }); // (it knows them by other ids, and maybe in another order)
    later("hop", HOP, () => {
      if (fails++ < AGAIN.length) start();
      else lose("silent");
    });
  }
  /** It has opened one. */
  function landed() {
    if (hop === "told") {
      cancel("hop");
      hop = null;
    } else if (!hop && now.at !== "on" && !foundByName(now.list, now.one)) hopTo(); // (it may be another one)
  }
  /** They are on air once it has the right camera and gets through, and nobody else is there already. */
  function settle() {
    cancel("sure");
    // (after that it doesn't matter any more whether it reaches its server: the pictures go another way)
    if (now.at === "on" || !said.open || !said.line || hop) return;
    later("sure", SURE, () => {
      cancel("hello", "patience", "pulse");
      fails = still = 0;
      set({ at: "on", why: null });
      clocks.pulse = ticking(PULSE, () => tell({ getStats: true }));
    });
  }
  /** Nobody is to look at a frozen picture for long; but as soon as the next one comes, it goes on. */
  function beat(through) {
    still = through === false ? still + 1 : 0;
    if (now.at === "on" && !now.next && still >= STILL) stuck("still");
    else if (through && now.at === "stuck" && now.why === "still") set({ at: "on", why: null });
  }

  /** Another camera. They always see it before anybody else does. */
  async function change(one) {
    if (now.at !== "on") return look(one);
    const mine = ++turn;
    const other = one.id !== now.one.id;
    shut(now.stream);
    set({ next: other ? one : null, stream: null, why: null });
    if (!other || single()) return;
    const got = await open(one, mine);
    if (!got.late) set(got.stream ? { stream: got.stream } : { next: null, why: got.why });
  }

  /** Something from their page, and only from there. */
  function hear(message) {
    if (!said) return;
    if (message.stats) return beat(getsThrough(message.stats));
    const before = said;
    said = heard(said, message);
    if (Array.isArray(message.deviceList) && hop === "asked") {
      const theirs = camerasOf(message.deviceList);
      const at = theirs.indexOf(findCamera(theirs, { label: now.one.label, nth: now.one.nth }));
      if (at >= 0) {
        hop = "told";
        tell({ changeVideoDevice: at });
      }
    }
    if (message.action === "local-camera-event") landed();
    else if (said === before) return;
    if (said.over) {
      const { taken } = said; // (it has tried three times: whoever sends there stays)
      calm();
      said = null;
      if (taken) {
        kept.write(null);
        return stuck("taken", { frame: null, live: false, ended: true });
      }
      shut(now.stream);
      set({ frame: null, next: null, stream: null, ...(now.at === "on" && { at: "starting" }) });
      later("again", AGAIN[Math.min(fails++, AGAIN.length - 1)], load);
    } else if (said.taken) {
      cancel("sure");
      stuck("taken");
    } else settle();
  }

  /* ---- it is taken away ---- */

  /** Nobody is to look at a frozen picture: their page wouldn't say that it has lost its camera. */
  function lose(why) {
    turn++;
    calm();
    close();
    stuck(why);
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
    const away = (one) => one && !list.some(({ id }) => id === one.id);
    if (now.at === "stuck") {
      if (now.why === "none" ? list.length : now.why === "gone" && findCamera(list, now.one))
        later("again", WARM_UP, retry);
    } else if (away(now.one)) lose("gone");
    else if (away(now.next)) {
      shut(now.stream);
      set({ next: null, stream: null, why: "gone" });
    }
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
     * Whose camera is wanted.
     * @param {?string} [cam] see OwnCamera
     */
    want(cam) {
      if (cam === undefined || cam === now.cam) return;
      const { cam: was, live } = now;
      set({ cam });
      const yes = kept.read();
      if (was && cam) {
        // Somebody has left the table, and the ids that they knew count no more. What this one has said yes to does.
        if (live) {
          remember(now.one);
          start();
        }
      } else if (cam && yes?.cam === cam && typeof yes.label === "string" && reloaded()) {
        set({ one: { id: String(yes.id), label: yes.label, nth: yes.nth } });
        start();
      } else {
        kept.write(null);
        if (!cam) end();
        if (live || yes) set({ ended: true });
      }
    },
    /** Let them see themselves. */
    look: () => look(),
    /** Yes, show me; or while on air: yes, take this one. */
    show,
    /** Another camera; while on air also the old one again. @param {One} one from the list */
    change,
    /** Once more, after something has gone wrong. */
    retry,
    /** No more of it. */
    off() {
      kept.write(null);
      end();
      set({ ended: false });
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
