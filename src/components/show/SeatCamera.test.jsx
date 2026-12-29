/* A guest's camera, drawn in every state it can be in: what they read, and what the frame with VDO.Ninja's page may do.
   (What happens when is tried in lib/stream/ownCamera.test.js.) */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "../../i18n/I18nProvider.jsx";
import { LANGS } from "../../i18n/strings.js";
import { camerasOf, senderUrl } from "../../lib/stream/camera.js";
import CameraLine from "./CameraLine.jsx";
import CameraNote from "./CameraNote.jsx";
import CameraSign from "./CameraSign.jsx";
import SeatCamera from "./SeatCamera.jsx";

const WHYS = ["refused", "system", "none", "busy", "insecure", "gone", "silent", "blocked", "lost", "taken"];
const cameras = (...labels) => camerasOf(labels.map((label, i) => ({ kind: "videoinput", deviceId: `c${i}`, label })));
const LIST = cameras("Logitech BRIO (046d:085e)", "OBS Virtual Camera");

/** What useSeatCamera returns. */
const OFF = {
  ...{ cam: "Mira1", at: "off", why: null, live: false, list: [], one: null, next: null, stream: null, frame: null },
  ...{ wanted: true, open: false, ended: false, frameRef: null },
  ...{ look() {}, close() {}, off() {}, change() {}, retry() {}, show() {} },
};
const LOOKING = { ...OFF, at: "looking", open: true, list: LIST, one: LIST[0], stream: {} };
const ON = { ...OFF, at: "on", live: true, list: LIST, one: LIST[0], frame: { n: 1, src: senderUrl("Mira1", "BRIO") } };

const draw = (camera, { lang = "en", asks = false, scene = "lobby" } = {}) =>
  renderToStaticMarkup(
    <I18nProvider lang={lang}>
      <CameraLine camera={camera} />
      <CameraSign camera={camera} />
      <CameraNote camera={camera} scene={scene} />
      <SeatCamera camera={camera} asks={asks} />
    </I18nProvider>,
  );
/** Only what can be read. */
const words = (html) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const frameIn = (html) => /<iframe[^>]*>/.exec(html)?.[0];
const overlayIn = (html) => /<div[^>]*class="fixed inset-0[^>]*>/.exec(html)?.[0];

describe("a guest's camera", () => {
  it("is nobody's business as long as the host doesn't get the cameras this way", () => {
    expect(draw({ ...OFF, wanted: false })).toBe("");
  });

  it("nothing of VDO.Ninja is loaded before they have said yes, and what they say yes to is beside the button", () => {
    for (const camera of [OFF, { ...LOOKING, at: "asking", stream: null }, LOOKING]) {
      const html = draw(camera);
      expect(html).not.toContain("<iframe");
      expect(html).not.toContain("vdo.ninja");
    }
    const [line, dialog] = [draw(OFF), draw({ ...LOOKING, wanted: true })];
    expect(words(line)).toMatch(
      /all the viewers see you.*servers of VDO\.Ninja, without sound.*16.*Switch on the camera/,
    );
    expect(words(dialog)).toMatch(/Only you see this.*VDO\.Ninja, without sound.*16.*Show me in the show/);
    for (const html of [line, dialog])
      expect(html).toMatch(/<a href="#\/privacy\/others" target="_blank" rel="noopener"/); // (they stay in the show)
  });

  it("the frame gets the camera and nothing else, and doesn't get to know where it is", () => {
    const frame = frameIn(draw(ON));
    expect(frame).toMatch(/ allow="camera"/);
    expect(frame).toMatch(/ referrerPolicy="no-referrer"/i);
    expect(frame).toMatch(/audiodevice=0/);
    expect(frame).toMatch(/&amp;relay&amp;/);
  });

  it("the frame stays when the dialog is closed, and then nothing in there can be seen, pressed or focused", () => {
    const [open, closed] = [draw({ ...ON, open: true }), draw(ON)];
    for (const html of [open, closed]) expect(frameIn(html)).toMatch(/ inert=""/);
    expect(overlayIn(open)).not.toMatch(/ inert|invisible/);
    expect(open).toMatch(/role="dialog" aria-modal="true"/);
    expect(overlayIn(closed)).toMatch(/ inert=""/);
    expect(overlayIn(closed)).toMatch(/ invisible /);
    expect(closed).not.toContain("aria-modal"); // (as long as there is a dialog, the pad ignores all keys)
  });

  it("only if VDO.Ninja doesn't get the camera there may be something to press in the frame", () => {
    const stuck = { ...ON, at: "stuck", open: true };
    expect(frameIn(draw({ ...stuck, why: "silent" }))).not.toContain(" inert");
    for (const why of ["lost", "taken"]) expect(frameIn(draw({ ...stuck, why }))).toContain(" inert");
  });

  it("they read what is wrong and what helps, whatever it is", () => {
    for (const lang of LANGS)
      for (const why of WHYS)
        for (const live of [false, true]) {
          const text = words(draw({ ...ON, at: "stuck", why, live, open: true }, { lang }));
          expect(text, why).not.toMatch(/show\.\w|common\.\w|undefined/);
          expect(/Try again|Noch mal versuchen/.test(text), why).toBe(why !== "insecure"); // (it wouldn't help)
          expect(/quiz goes on|Quiz geht ganz normal weiter/.test(text), why).toBe(live);
        }
    // whoever streams has their camera in OBS already, so that is where most of them get stuck
    expect(words(draw({ ...LOOKING, at: "stuck", why: "busy", stream: null }))).toMatch(
      /This camera is taken.*your own OBS.*Start Virtual Camera.*OBS Virtual Camera.*Windows 11/,
    );
    expect(words(draw({ ...ON, why: "busy", open: true }))).toMatch(/still see you through the old one.*your own OBS/);
  });

  it("they choose it by its name, and a phone's by where it looks", () => {
    const pick = (camera) => words(/<select.*<\/select>/.exec(draw(camera))?.[0] ?? "").trim();
    expect(pick(LOOKING)).toBe("Logitech BRIO OBS Virtual Camera");
    expect(pick({ ...LOOKING, one: null })).toMatch(/^Pick one/); // (it is another one that doesn't work)
    const phone = cameras("camera2 1, facing front", "camera2 0, facing back", "camera2 2, facing back");
    expect(pick({ ...LOOKING, list: phone, one: phone[0] })).toBe("Front camera Back camera Back camera (2)");
    expect(pick({ ...LOOKING, list: cameras("", "") })).toMatch(/Camera 1 Camera 2/);
  });

  it("a glance says that they are on air, wherever they look", () => {
    const signs = {
      on: "Your camera is on",
      starting: "Your camera is just starting",
      stuck: "Your camera doesn&#x27;t work",
    };
    for (const [at, says] of Object.entries(signs)) expect(draw({ ...ON, at })).toContain(`aria-label="${says}`);
    expect(draw(OFF)).not.toContain('role="img"');
  });

  it("they read what they don't expect: what has happened to it, and that they aren't to be seen any more", () => {
    const note = (camera, scene) => words(/<p role="status"[^>]*>.*?<\/p>/.exec(draw(camera, { scene }))?.[0] ?? "");
    expect(note(ON, "pause")).toMatch(/Your camera is on.*Switch off/); // (their own place isn't there)
    expect(note({ ...ON, at: "stuck", why: "gone" }, "table")).toMatch(/doesn&#x27;t work right now.*Have a look/);
    const over = { ...OFF, ended: true };
    expect(note({ ...over, wanted: false }, "thanks")).toMatch(/Your camera is off $/);
    expect(note(over, "table")).toMatch(/Your camera is off.*Switch on/); // (the host wants it once more)
    expect(note(over, "lobby")).toBe(""); // (there the line about it stands on the page itself)
    expect(note({ ...over, open: true }, "table")).toBe("");
    expect(note(ON, "flight")).toBe("");
  });

  it("while they are on air, they see another camera first, and have to say yes to it", () => {
    const trying = { ...ON, open: true, next: LIST[1] };
    const desk = draw({ ...trying, stream: {} });
    expect(words(desk)).toMatch(/Only you see this.*OBS Virtual Camera.*still see you through the old one/);
    expect(desk.indexOf("<video")).toBeGreaterThan(desk.indexOf("<iframe")); // (it lies on top of what the viewers see)
    const buttons = (html) => [...html.matchAll(/<button(?=[^>]*px-4)([^>]*)>(.*?)<\/button>/g)];
    const [no, yes, ...more] = buttons(desk);
    expect(words(no[2] + yes[2])).toMatch(/Never mind.*Take this one/);
    expect(more).toEqual([]);
    expect(yes[1]).not.toContain(' disabled=""');
    expect(buttons(draw(trying))[1][1]).toContain(' disabled=""'); // (it isn't there yet)
  });

  it("no question opens behind the dialog without a word", () => {
    expect(words(draw({ ...LOOKING }, { asks: true }))).toMatch(/A question is open!.*Go to it/);
    expect(words(draw({ ...LOOKING }))).not.toContain("question");
  });
});
