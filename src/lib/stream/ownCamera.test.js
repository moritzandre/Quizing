import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOwnCamera } from "./ownCamera.js";

/** Everything that is under way gets the time it needs. */
const pass = (ms = 100) => vi.advanceTimersByTimeAsync(ms);
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const BRIO = "Logitech BRIO (046d:085e)";
const OBS = "OBS Virtual Camera";

/**
 * A guest's desk: cameras, a browser that may be asked for them, and VDO.Ninja's page in its frame.
 * @param {object} [how] `asks` = the browser asks them, and `answer` says what they say, `names` = it says how the cameras
 *   are called before that, `kept` = what they have said yes to before this page was there, `reloaded` = it has only been
 *   loaded again
 */
function desk(how = {}) {
  const { cameras = [BRIO, OBS], asks = false, names = true, kept = null, reloaded = true, single, media = true } = how;
  const plugged = cameras.map((label, i) => ({ id: `ours${i}`, label, busy: false }));
  const lit = new Set(); // cameras whose light is on
  const permission = Object.assign(new EventTarget(), { state: "granted" });
  const told = [];
  let known = names;
  const box = Object.assign(new EventTarget(), {
    async enumerateDevices() {
      const all = plugged.map(({ id, label }) => ({ kind: "videoinput", deviceId: id, label }));
      return known ? all : all.slice(0, 1).map((one) => ({ ...one, deviceId: "", label: "" }));
    },
    async getUserMedia({ video, audio }) {
      expect(audio).toBeUndefined();
      if (asks)
        await new Promise(
          (yes, no) => (me.answer = (ok) => (ok ? yes() : no(new DOMException("", "NotAllowedError")))),
        );
      known = true;
      const wanted = video.deviceId?.exact;
      const one = wanted ? plugged.find(({ id }) => id === wanted) : plugged[0];
      if (!one) throw new DOMException("", wanted ? "OverconstrainedError" : "NotFoundError");
      if (one.busy) throw new DOMException("", "NotReadableError");
      lit.add(one.label);
      const track = { label: one.label, getSettings: () => ({ deviceId: one.id }), stop: () => lit.delete(one.label) };
      return { getTracks: () => [track], getVideoTracks: () => [track] };
    },
  });
  const camera = createOwnCamera({
    media: media ? box : undefined,
    permission: () => Promise.resolve(permission),
    kept: { read: () => me.kept, write: (value) => (me.kept = value) },
    reloaded: () => reloaded,
    tell: (message) => told.push(message),
    single,
  });
  const me = {
    camera,
    plugged,
    lit,
    told,
    kept,
    get now() {
      return camera.get();
    },
    /** What their page says when all goes well. */
    async ninja() {
      camera.hear({ action: "seeding", value: true });
      camera.hear({ action: "local-camera-event" });
      camera.hear({ action: "hss-connection", value: "connected" });
      await pass(1600);
    },
    async onAir(cam = "Mira1") {
      camera.want(cam);
      camera.look();
      await pass();
      camera.show();
      await me.ninja();
    },
    change: () => box.dispatchEvent(new Event("devicechange")),
    hideNames: () => (known = false),
    /** What the browser's own switch for the camera says. */
    allow: (state) =>
      permission.dispatchEvent(Object.assign(new Event("change"), Object.assign(permission, { state }))),
  };
  camera.subscribe(() => {});
  return me;
}

describe("before they are on air", () => {
  it("nobody asks for a camera, and nothing of VDO.Ninja is loaded, just because the host wants it", async () => {
    const mira = desk({ asks: true });
    mira.camera.want("Mira1");
    await pass(5000);
    expect(mira.answer).toBeUndefined();
    expect(mira.now).toMatchObject({ at: "off", frame: null, live: false });
  });

  it("they see themselves, and nobody else does", async () => {
    const mira = desk({ asks: true });
    mira.camera.want("Mira1");
    mira.camera.look();
    await pass();
    expect(mira.now.at).toBe("asking");
    mira.answer(true);
    await pass();
    expect(mira.now).toMatchObject({ at: "looking", one: { name: "Logitech BRIO" }, live: false, frame: null });
    expect(mira.now.list).toHaveLength(2);
    expect(mira.kept).toBeNull();
  });

  it("another camera is only a look, too, and the first one goes off", async () => {
    const mira = desk();
    mira.camera.want("Mira1");
    mira.camera.look();
    await pass();
    mira.camera.change(mira.now.list[1]);
    await pass();
    expect(mira.now).toMatchObject({ at: "looking", one: { label: OBS }, frame: null });
    expect([...mira.lit]).toEqual([OBS]);
  });

  it("whoever closes the dialog before the browser has got its answer isn't filmed", async () => {
    const mira = desk({ asks: true });
    mira.camera.want("Mira1");
    mira.camera.look();
    await pass();
    mira.camera.off();
    mira.answer(true);
    await pass();
    expect(mira.now.at).toBe("off");
    expect(mira.lit.size).toBe(0);
  });

  it("they read what is wrong, and it works as soon as it can", async () => {
    const refused = desk({ asks: true });
    refused.camera.look();
    await pass();
    refused.answer(false);
    await pass();
    expect(refused.now).toMatchObject({ at: "stuck", why: "refused" });

    const busy = desk();
    busy.plugged[0].busy = true; // (their own OBS has it)
    busy.camera.look();
    await pass();
    expect(busy.now).toMatchObject({ at: "stuck", why: "busy", list: [{ label: BRIO }, { label: OBS }] });
    busy.camera.change(busy.now.list[1]);
    await pass();
    expect(busy.now).toMatchObject({ at: "looking", why: null, one: { label: OBS } });

    const none = desk({ cameras: [] });
    none.camera.look();
    await pass();
    expect(none.now).toMatchObject({ at: "stuck", why: "none" });
    none.plugged.push({ id: "new", label: BRIO });
    none.change();
    await pass(1100);
    expect(none.now).toMatchObject({ at: "looking", one: { label: BRIO } });

    const insecure = desk({ media: false });
    insecure.camera.look();
    await pass();
    expect(insecure.now).toMatchObject({ at: "stuck", why: "insecure" });
  });
});

describe("on air", () => {
  it("VDO.Ninja gets the camera that they have chosen, after we have let go of it", async () => {
    const mira = desk();
    mira.camera.want("Mira1");
    mira.camera.look();
    await pass();
    mira.camera.show();
    expect(mira.lit.size).toBe(0);
    expect(mira.now).toMatchObject({ at: "starting", live: true, stream: null });
    expect(mira.now.frame.src).toMatch(/^https:\/\/vdo\.ninja\/#push=Mira1&videodevice=logitech_brio_/);
    expect(mira.kept).toEqual({ cam: "Mira1", id: "ours0", label: BRIO, nth: 0 });
    await mira.ninja();
    expect(mira.now).toMatchObject({ at: "on", why: null });
  });

  it("only when nobody else sends under this id", async () => {
    const mira = desk();
    mira.camera.want("Mira1");
    mira.camera.look();
    await pass();
    mira.camera.show();
    mira.camera.hear({ action: "local-camera-event" });
    mira.camera.hear({ action: "hss-connection", value: "connected" });
    await pass(1000);
    mira.camera.hear({ action: "alert", value: "Stream ID is already in use." });
    await pass(5000);
    expect(mira.now).toMatchObject({ at: "stuck", why: "taken", live: true });
    mira.camera.hear({ action: "seeding", value: true }); // (the other window is closed)
    await pass(1600);
    expect(mira.now).toMatchObject({ at: "on", why: null });
  });

  it("if whoever sends there stays, nothing goes on by itself any more: maybe it is their own other window", async () => {
    const mira = desk();
    await mira.onAir();
    mira.camera.hear({ action: "alert", value: "Stream ID is already in use." });
    mira.camera.hear({ action: "hungup", value: true }); // (their page has tried three times)
    expect(mira.now).toMatchObject({ at: "stuck", why: "taken", live: false, ended: true, frame: null });
    expect(mira.kept).toBeNull();
    await pass(60_000);
    expect(mira.now).toMatchObject({ at: "stuck", frame: null });
    mira.camera.retry();
    await pass();
    expect(mira.now).toMatchObject({ at: "looking", frame: null });
  });

  it("they read what is wrong with VDO.Ninja, and are on air as soon as it works", async () => {
    const says = {
      blocked: [],
      silent: [{ deviceList: [] }],
      lost: [{ action: "local-camera-event" }, { action: "hss-connection", value: "closed" }],
    };
    for (const [why, messages] of Object.entries(says)) {
      const mira = desk();
      mira.camera.want("Mira1");
      mira.camera.look();
      await pass();
      mira.camera.show();
      messages.forEach(mira.camera.hear);
      await pass(11_000);
      expect(mira.now.at).toBe("starting");
      expect(mira.told).toContainEqual({ getDeviceList: true, cib: "hello" }); // (are you there?)
      await pass(1100);
      expect(mira.now).toMatchObject({ at: "stuck", why, live: true });
      await mira.ninja();
      expect(mira.now).toMatchObject({ at: "on", why: null });
    }
  });

  it("a line that breaks doesn't matter any more, the pictures go another way", async () => {
    const mira = desk();
    await mira.onAir();
    mira.camera.hear({ action: "hss-connection", value: "closed" });
    await pass(20_000);
    expect(mira.now).toMatchObject({ at: "on", frame: { n: 1 } });
  });

  it("when their page has given up, it is loaded again after a while", async () => {
    const mira = desk();
    await mira.onAir();
    for (const [n, wait] of [2000, 10_000, 30_000, 30_000].entries()) {
      mira.camera.hear({ action: "hungup", value: true });
      expect(mira.now).toMatchObject({ at: "starting", live: true, frame: null });
      await pass(wait - 100);
      expect(mira.now.frame).toBeNull();
      await pass(200);
      expect(mira.now.frame.n).toBe(n + 2);
    }
    await mira.ninja();
    expect(mira.now.at).toBe("on");
  });

  it("the camera is pulled out: nobody looks at a frozen picture, and it goes on when it is back", async () => {
    const mira = desk();
    await mira.onAir();
    const [brio] = mira.plugged.splice(0, 1);
    mira.change();
    await pass(50);
    expect(mira.told.at(-1)).toEqual({ close: true });
    mira.camera.hear({ action: "hungup", value: true }); // (its goodbye isn't a reason to begin anew)
    await pass(60_000);
    expect(mira.now).toMatchObject({ at: "stuck", why: "gone", live: true, frame: null });
    expect(mira.lit.size).toBe(0);
    mira.plugged.push({ ...brio, id: "another port" });
    mira.change();
    await pass(1200);
    await mira.ninja();
    expect(mira.now).toMatchObject({ at: "on", one: { id: "another port" } });
  });

  it("nothing comes from the camera any more, and nobody says so: nor then", async () => {
    const mira = desk();
    await mira.onAir();
    /** So much (kbit/s) has got through to whoever is looking. */
    const sent = async (...rates) => {
      await pass(5000);
      expect(mira.told.at(-1)).toEqual({ getStats: true });
      mira.camera.hear({ stats: { outbound: rates.map((kbps) => ({ video_bitrate_kbps: kbps })) } });
    };
    for (const rates of [[800, 0], [0, 0], [0, 0], [12], [0], [], [0], [0]]) await sent(...rates);
    expect(mira.now.at).toBe("on");
    await sent(0);
    expect(mira.now).toMatchObject({ at: "stuck", why: "still", live: true, frame: { n: 1 } });
    await sent(); // (nobody is looking)
    expect(mira.now.at).toBe("stuck");
    await sent(12);
    expect(mira.now).toMatchObject({ at: "on", why: null, frame: { n: 1 } });
  });

  it("they switch it off in the browser itself: nobody looks at a frozen picture either", async () => {
    for (const state of ["denied", "prompt"]) {
      const mira = desk();
      await mira.onAir();
      mira.allow(state);
      expect(mira.told.at(-1)).toEqual({ close: true });
      await pass(60_000);
      expect(mira.now).toMatchObject({ at: "stuck", why: "refused", live: true, frame: null });
      mira.allow("granted");
      mira.camera.retry();
      await pass();
      await mira.ninja();
      expect(mira.now).toMatchObject({ at: "on", why: null });
    }
  });

  it("a browser that has to be asked again each time takes nothing away", async () => {
    const mira = desk();
    mira.camera.want("Mira1");
    mira.camera.look();
    await pass();
    mira.camera.show();
    mira.allow("prompt"); // (we have let go of it, and their page hasn't got it yet)
    await mira.ninja();
    expect(mira.now).toMatchObject({ at: "on", frame: { n: 1 } });
  });

  it("something else is plugged in, or the browser doesn't say what: nothing happens", async () => {
    const mira = desk();
    await mira.onAir();
    mira.plugged.push({ id: "phone", label: "Phone" });
    mira.change();
    await pass(3000);
    expect(mira.now).toMatchObject({ at: "on", frame: { n: 1 }, list: { length: 3 } });

    mira.hideNames(); // (Firefox does that as soon as our own page has no camera open any more)
    mira.change();
    await pass(3000);
    expect(mira.now).toMatchObject({ at: "on", frame: { n: 1 }, list: { length: 3 } });
  });
});

describe("another camera while on air", () => {
  /** What their page says when it is asked which cameras there are: the same ones under other ids. */
  const theirs = (...labels) => ({
    deviceList: [
      { kind: "audioinput", deviceId: "mic", label: "Mic" },
      ...labels.map((label, i) => ({ kind: "videoinput", deviceId: `theirs${i}`, label })),
    ],
  });

  /** They look at it, and the viewers don't. */
  async function trying(how) {
    const mira = desk(how);
    await mira.onAir();
    mira.camera.change(mira.now.list[1]);
    await pass();
    expect(mira.now).toMatchObject({ at: "on", one: mira.now.list[0], next: mira.now.list[1], frame: { n: 1 } });
    expect(mira.told).toEqual([]);
    return mira;
  }

  it("they see it before the viewers do; then the page stays, and only the camera changes", async () => {
    const mira = await trying();
    expect(mira.now.stream).not.toBeNull();
    expect([...mira.lit]).toEqual([OBS]);
    mira.camera.show();
    expect(mira.lit.size).toBe(0); // (their page wants it now)
    mira.camera.hear(theirs(OBS, BRIO));
    expect(mira.told.at(-1)).toEqual({ changeVideoDevice: 0 });
    mira.camera.hear({ action: "local-camera-event" });
    expect(mira.now).toMatchObject({ at: "on", one: { label: OBS }, next: null, stream: null });
    expect(mira.kept.label).toBe(OBS);
    await pass(10_000);
    expect(mira.now.frame.n).toBe(1);
  });

  it("whoever changes their mind, or pulls it out again, stays with the old one", async () => {
    for (const no of [(mira) => mira.camera.change(mira.now.one), (mira) => mira.plugged.pop() && mira.change()]) {
      const mira = await trying();
      no(mira);
      await pass(3000);
      expect(mira.now).toMatchObject({ at: "on", one: { label: BRIO }, next: null, stream: null, frame: { n: 1 } });
      expect(mira.lit.size).toBe(0);
      expect(mira.told).toEqual([]);
      expect(mira.kept.label).toBe(BRIO);
    }
  });

  it("not even one that doesn't work is replaced before they have seen the other one", async () => {
    const mira = desk();
    await mira.onAir();
    mira.plugged.shift();
    mira.change();
    await pass(500);
    expect(mira.now).toMatchObject({ at: "stuck", why: "gone", live: true });
    mira.camera.change(mira.now.list[0]);
    await pass(5000);
    expect(mira.now).toMatchObject({ at: "looking", one: { label: OBS }, live: false, frame: null });
    expect(mira.kept).toBeNull();
  });

  it("if it isn't to be had, the old one stays on", async () => {
    const mira = desk();
    await mira.onAir();
    mira.plugged[1].busy = true;
    mira.camera.change(mira.now.list[1]);
    await pass();
    expect(mira.now).toMatchObject({ at: "on", why: "busy", one: { label: BRIO }, next: null, frame: { n: 1 } });
    expect(mira.told).not.toContainEqual(expect.objectContaining({ changeVideoDevice: expect.anything() }));
    expect(mira.kept.label).toBe(BRIO);
  });

  it("a phone can't open two at once, so there they have to say yes unseen", async () => {
    const mira = await trying({
      cameras: ["camera2 1, facing front", "camera2 0, facing back"],
      single: () => true,
    });
    expect(mira.now.stream).toBeNull();
    expect(mira.lit.size).toBe(0);
    mira.camera.show();
    expect(mira.told.at(-1)).toMatchObject({ getDeviceList: true });
  });

  it("if nothing comes of it, we begin anew, with the one they want", async () => {
    const mira = await trying();
    mira.camera.show();
    await pass(5200);
    await pass(500);
    expect(mira.now).toMatchObject({ at: "starting", one: { label: OBS }, next: null, frame: { n: 2 } });
  });

  /** Two cameras that their page can't tell apart by the name, and they have chosen the second one. */
  async function twins() {
    const mira = desk({ cameras: [BRIO, BRIO] });
    mira.camera.want("Mira1");
    mira.camera.look();
    await pass();
    mira.camera.change(mira.now.list[1]);
    await pass();
    mira.camera.show();
    return mira;
  }

  it("of two that are called the same, it is the right one, and nobody gets to see the wrong one", async () => {
    const mira = await twins();
    mira.camera.hear({ action: "local-camera-event" }); // (it has taken the first one)
    mira.camera.hear({ action: "hss-connection", value: "connected" });
    await pass(3000);
    expect(mira.now.at).toBe("starting");
    mira.camera.hear(theirs(BRIO, BRIO));
    expect(mira.told.at(-1)).toEqual({ changeVideoDevice: 1 });
    mira.camera.hear({ action: "local-camera-event" });
    await pass(1600);
    expect(mira.now).toMatchObject({ at: "on", one: { nth: 1 } });
    expect(mira.told.filter((message) => "changeVideoDevice" in message)).toHaveLength(1);
  });

  it("if their page never opens the right one, that comes to an end, too", async () => {
    const mira = await twins();
    for (let i = 0; i < 10; i++) {
      mira.camera.hear({ action: "local-camera-event" });
      await pass(6000);
    }
    expect(mira.now).toMatchObject({ at: "stuck", why: "silent", live: true, frame: null });
  });
});

describe("the page is loaded again", () => {
  const kept = { cam: "Mira1", id: "ours1", label: OBS, nth: 0 };

  it("their camera comes back by itself: they have said yes for this show", async () => {
    const mira = desk({ kept });
    mira.camera.want(undefined); // (the host's page hasn't said anything yet)
    expect(mira.kept).toEqual(kept);
    mira.camera.want("Mira1");
    expect(mira.now).toMatchObject({ at: "starting", live: true });
    await pass();
    expect(mira.lit.size).toBe(0);
    await mira.ninja();
    expect(mira.now).toMatchObject({ at: "on", one: { label: OBS } });
  });

  it("not under an id that the host has made since, nor in a tab that was closed: they read that it is off", async () => {
    for (const [cam, reloaded] of [
      ["Mira2", true],
      ["Mira1", false],
    ]) {
      const mira = desk({ kept, reloaded });
      mira.camera.want(cam);
      await pass(3000);
      expect(mira.now).toMatchObject({ at: "off", frame: null, ended: true });
      expect(mira.kept).toBeNull();
      expect(mira.lit.size).toBe(0);
    }
  });

  it("the same camera, or none, whatever its id is today", async () => {
    const safari = desk({ kept: { ...kept, id: "of yesterday" }, names: false });
    safari.camera.want("Mira1");
    await pass();
    expect(safari.now).toMatchObject({ one: { id: "ours1", label: OBS }, frame: { n: 1 } });

    for (const names of [true, false]) {
      const without = desk({ kept, cameras: [BRIO], names });
      without.camera.want("Mira1");
      await pass();
      expect(without.now).toMatchObject({ at: "stuck", why: "gone", live: true, frame: null });
      expect(without.lit.size).toBe(0);
    }
  });

  it("their OBS has it meanwhile: they read that, and may try again", async () => {
    const mira = desk({ kept });
    mira.plugged[1].busy = true;
    mira.camera.want("Mira1");
    await pass();
    expect(mira.now).toMatchObject({ at: "stuck", why: "busy", live: true });
    mira.plugged[1].busy = false;
    mira.camera.retry();
    await pass();
    await mira.ninja();
    expect(mira.now.at).toBe("on");
  });

  it("the picture hears of it at once; and if they stay after all, it goes on", async () => {
    const mira = desk();
    await mira.onAir();
    mira.camera.goodbye();
    expect(mira.told.at(-1)).toEqual({ close: true });
    expect(mira.kept).not.toBeNull();
    mira.camera.hear({ action: "hungup", value: true });
    await pass(2100);
    await mira.ninja();
    expect(mira.now.at).toBe("on");
  });
});

describe("off", () => {
  /** Nothing is left of it. */
  async function expectOff(mira) {
    expect(mira.now).toMatchObject({ at: "off", live: false, stream: null });
    expect(mira.told.at(-1)).toEqual({ close: true });
    mira.camera.hear({ action: "hungup", value: true });
    await pass(500);
    expect(mira.now.frame).toBeNull();
    expect(mira.lit.size).toBe(0);
    await pass(60_000);
    expect(mira.now).toMatchObject({ at: "off", frame: null });
  }

  it("they have switched it off, and it stays off when the page is loaded again", async () => {
    const mira = desk();
    await mira.onAir();
    mira.camera.off();
    expect(mira.kept).toBeNull();
    await expectOff(mira);
  });

  it("the host doesn't want it any more: they know, and nothing goes on by itself when it is wanted again", async () => {
    const mira = desk();
    await mira.onAir();
    mira.camera.want(null);
    expect(mira.kept).toBeNull();
    await expectOff(mira);
    mira.camera.want("Mira2");
    await pass(3000);
    expect(mira.now).toMatchObject({ at: "off", ended: true });
    mira.camera.off(); // (that is fine with them)
    expect(mira.now.ended).toBe(false);
  });

  it("but not when somebody else has left, and the host has made new ids for all who stay", async () => {
    const mira = desk();
    await mira.onAir();
    mira.camera.want("Mira2");
    expect(mira.told.at(-1)).toEqual({ close: true });
    expect(mira.kept).toMatchObject({ cam: "Mira2", label: BRIO });
    await pass(600);
    expect(mira.now).toMatchObject({ at: "starting", live: true, ended: false });
    expect(mira.now.frame.src).toMatch(/#push=Mira2&/);
    await mira.ninja();
    expect(mira.now.at).toBe("on");

    const looks = desk(); // (and whoever hasn't said yes yet isn't taken by surprise)
    looks.camera.want("Mira1");
    looks.camera.look();
    await pass();
    looks.camera.want("Mira2");
    await pass(3000);
    expect(looks.now).toMatchObject({ at: "looking", live: false, frame: null });
  });

  it("wherever they are at that moment", async () => {
    const looks = desk();
    looks.camera.want("Mira1");
    looks.camera.look();
    await pass();
    looks.camera.want(null);
    await pass();
    expect(looks.now).toMatchObject({ at: "off", stream: null });
    expect(looks.lit.size).toBe(0);

    const waits = desk();
    await waits.onAir();
    waits.camera.hear({ action: "hungup", value: true });
    waits.camera.want(null);
    await pass(60_000);
    expect(waits.now).toMatchObject({ at: "off", frame: null });
  });

  it("they press the button again right away", async () => {
    const mira = desk();
    await mira.onAir();
    mira.camera.off();
    mira.camera.look();
    await pass(500);
    mira.camera.show();
    await pass(1000);
    expect(mira.now.frame).toMatchObject({ n: 2 }); // (the old page takes its leave, not the new one)
  });

  it("this page needs it no more, but the yes still counts", async () => {
    const mira = desk();
    await mira.onAir();
    mira.camera.stop();
    expect(mira.kept).toMatchObject({ cam: "Mira1" });
    mira.camera.want("Mira1");
    await pass(600);
    expect(mira.now).toMatchObject({ at: "starting", frame: { n: 2 } });
  });
});
