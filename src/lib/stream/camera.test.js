import { describe, expect, it } from "vitest";
import {
  QUIET,
  camerasOf,
  findCamera,
  foundByName,
  getsThrough,
  heard,
  reasonOf,
  senderUrl,
  viewerUrl,
  watched,
} from "./camera.js";

/** What a browser says about its devices. */
const devices = (...labels) => labels.map((label, i) => ({ kind: "videoinput", deviceId: `id${i}`, label }));
/** An address, taken to pieces. */
const read = (url) => {
  const { origin, pathname, search, hash } = new URL(url);
  return { at: origin + pathname + search, says: new URLSearchParams(hash.slice(1)) };
};

describe("the addresses of their page", () => {
  it("their server never gets to know the id, or how a camera is called", () => {
    expect(read(senderUrl("Mira1", "Logitech BRIO (046d:085e)")).at).toBe("https://vdo.ninja/");
    expect(read(viewerUrl("Mira1")).at).toBe("https://vdo.ninja/");
  });

  it("a guest sends their camera and nothing else", () => {
    const { says } = read(senderUrl("Mira1", "Logitech BRIO (046d:085e)"));
    expect(says.get("push")).toBe("Mira1");
    expect(says.get("videodevice")).toBe("logitech_brio_046d_085e_");
    expect(says.get("audiodevice")).toBe("0"); // no sound
    expect(says.get("view")).toBe(""); // nobody else to be seen
    expect(says.has("cleanoutput")).toBe(false); // (it would hide that somebody else has the id)
  });

  it("the picture gets it without a sound", () => {
    const { says } = read(viewerUrl("Mira1"));
    expect(says.get("view")).toBe("Mira1");
    expect(says.has("noaudio")).toBe(true);
  });

  it("nobody finds out where the others are at home, and nobody but VDO.Ninja hears of the connection", () => {
    for (const url of [senderUrl("Mira1", "Cam"), viewerUrl("Mira1")]) {
      expect(read(url).says.has("relay")).toBe(true);
      expect(read(url).says.get("stun")).toBe("false"); // (it would ask Google and Cloudflare)
      expect(read(url).says.get("qos")).toBe("0");
    }
  });

  it("no guest gets to know what the scenes in the host's OBS are called", () => {
    expect(read(viewerUrl("Mira1")).says.has("obsoff")).toBe(true);
  });

  it("nothing can be slipped in", () => {
    const { says } = read(senderUrl("a&room=x", "Cam&director=1#&push=other"));
    expect(says.get("push")).toBe("a&room=x");
    expect(says.has("room") || says.has("director")).toBe(false);
    expect(read(viewerUrl("a&room=x#")).says.get("view")).toBe("a&room=x#");
  });
});

describe("which cameras there are", () => {
  it("everybody can read their names, and tell two of a kind apart", () => {
    const list = camerasOf([
      { kind: "audioinput", deviceId: "mic", label: "Microphone" },
      ...devices("Logitech BRIO (046d:085e)", "Logitech BRIO (046d:085e)", "OBS Virtual Camera"),
    ]);
    expect(list.map(({ name, no }) => [name, no])).toEqual([
      ["Logitech BRIO", 0],
      ["Logitech BRIO", 1],
      ["OBS Virtual Camera", 0],
    ]);
  });

  it("a phone's only say where they look", () => {
    const list = camerasOf(devices("camera2 1, facing front", "camera2 0, facing back", "camera2 2, facing back"));
    expect(list.map(({ side, no }) => [side, no])).toEqual([
      ["front", 0],
      ["back", 0],
      ["back", 1],
    ]);
  });

  it("nonsense is none", () => {
    for (const junk of [undefined, null, "x", {}]) expect(camerasOf(junk)).toEqual([]);
    expect(camerasOf([null, 7, {}, { kind: "videoinput" }])).toMatchObject([{ id: "", label: "", name: "" }]);
  });

  it("a camera is found again: by its id, or by its name and which one of those it was", () => {
    const list = camerasOf(devices("BRIO", "BRIO", "OBS Virtual Camera"));
    expect(findCamera(list, { id: "id1", label: "BRIO", nth: 0 })).toBe(list[1]);
    expect(findCamera(list, { id: "other today", label: "BRIO", nth: 1 })).toBe(list[1]);
    expect(findCamera(list, { label: "OBS Virtual Camera", nth: 0 })).toBe(list[2]);
    expect(findCamera(list, { id: "gone", label: "BRIO", nth: 2 })).toBeNull();
    expect(findCamera(list, { id: "gone", label: "BRIO 2", nth: 0 })).toBeNull();
  });

  it("we know when their page could open another one", () => {
    const list = camerasOf(devices("BRIO 2", "BRIO", "BRIO", "OBS Virtual Camera", "Камера", "カメラ"));
    expect(list.map((one) => foundByName(list, one))).toEqual([true, false, false, true, false, false]);
  });
});

describe("why there is no picture", () => {
  it("each reason needs another help", () => {
    const why = (name, message) => reasonOf(new DOMException(message, name));
    expect(why("NotAllowedError", "Permission denied")).toBe("refused");
    expect(why("NotAllowedError", "Permission denied by system")).toBe("system");
    expect(why("NotFoundError", "Requested device not found")).toBe("none");
    expect(why("OverconstrainedError", "")).toBe("none");
    expect(why("NotReadableError", "Could not start video source")).toBe("busy");
    expect(why("AbortError", "Starting videoinput failed")).toBe("busy");
    expect(reasonOf(undefined)).toBe("busy");
  });
});

describe("what the page that sends says", () => {
  const after = (...messages) => messages.reduce((was, [action, value]) => heard(was, { action, value }), QUIET);

  it("it has the camera, and it gets through", () => {
    expect(after(["seeding", true], ["local-camera-event"], ["hss-connection", "connected"])).toEqual({
      there: true,
      open: true,
      line: true,
      taken: false,
      over: false,
    });
    expect(after(["hss-connection", "connected"], ["hss-connection", "closed"]).line).toBe(false);
    expect(after(["hss-connection", "closed"], ["hss-connection", "reconnected"]).line).toBe(true);
  });

  it("somebody else sends under this id, until it tries once more", () => {
    const taken = after(["alert", "Stream ID is already in use."]);
    expect(taken.taken).toBe(true);
    expect(heard(taken, { action: "seeding", value: true }).taken).toBe(false);
    expect(after(["alert", "Something else"], ["alert", null]).taken).toBe(false);
  });

  it("it has given up", () => expect(after(["hungup", true]).over).toBe(true));

  it("nothing gets through any more, if somebody is looking at all", () => {
    const to = (...rates) =>
      getsThrough({
        inbound: {},
        outbound: Object.fromEntries(rates.map((kbps, i) => [i, { video_bitrate_kbps: kbps }])),
      });
    expect(to(800, 0)).toBe(true);
    expect(to(0, 0)).toBe(false);
    expect(to(0, undefined)).toBe(false);
    for (const nothing of [to(), to(undefined), to(NaN), to("0"), getsThrough(), getsThrough({ outbound: [null] })])
      expect(nothing).toBeNull();
  });

  it("whatever else it says is nothing new", () => {
    const was = after(["seeding", true]);
    expect(heard(was, { action: "share-link", value: "…" })).toBe(was);
    expect(heard(was, { action: "toString" })).toBe(was);
    expect(heard(was, {})).toBe(was);
  });
});

describe("what the page in the picture says", () => {
  const after = (...messages) =>
    messages.reduce((was, [action, value, UUID]) => watched(was, { action, value, UUID }), {});

  it("there is something to see once the picture has a shape, and nothing any more when the line is gone", () => {
    const line = after(["view-connection", true, "a"]);
    expect(line).toEqual({ a: { picture: false, covered: false } });
    const seen = watched(line, { action: "aspect-ratio", value: "1.777", UUID: "a" });
    expect(seen.a.picture).toBe(true);
    expect(watched(seen, { action: "view-connection", value: false, UUID: "a" })).toEqual({});
  });

  it("a guest has loaded their page anew: the old line goes, the new one stays", () => {
    const both = after(["view-connection", true, "a"], ["view-connection", true, "b"], ["aspect-ratio", "1.777", "b"]);
    const one = watched(both, { action: "view-connection", value: false, UUID: "a" });
    expect(one).toEqual({ b: { picture: true, covered: false } });
    expect(watched(one, { action: "aspect-ratio", value: "1", UUID: "a" })).toBe(one); // (it isn't there any more)
  });

  it("a phone in somebody's pocket shows nothing", () => {
    const seen = after(["view-connection", true, "a"], ["aspect-ratio", "0.56", "a"]);
    const covered = watched(seen, { action: "remote-video-mute-state", value: true, UUID: "a" });
    expect(covered.a).toEqual({ picture: true, covered: true });
    expect(watched(covered, { action: "remote-video-mute-state", value: false, UUID: "a" })).toEqual(seen);
  });

  it("nothing new is the same thing", () => {
    const was = after(["view-connection", true, "a"], ["aspect-ratio", "1.777", "a"]);
    for (const [action, value, UUID] of [
      ["view-connection", true, "a"],
      ["aspect-ratio", "1.5", "a"],
      ["remote-video-mute-state", false, "a"],
      ["view-connection", false, "b"],
      ["view-stats-updated", {}, "a"],
      [undefined, undefined, undefined],
    ])
      expect(watched(was, { action, value, UUID })).toBe(was);
  });
});
