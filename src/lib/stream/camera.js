/* ====================================================================
   A GUEST'S CAMERA, BY WAY OF VDO.NINJA
   --------------------------------------------------------------------
   Browsers can send a camera straight to each other, but somebody has to
   introduce them. This app has no server that could, so VDO.Ninja does it:
   its page is in a small frame on the guest's side and sends, and in another
   one in the picture and shows what comes. Both go by the id that the host's
   door has made up for this guest. Here is what both sides have to know about
   that page: its address, and what it says to the page around it.

   Its documentation is at https://docs.vdo.ninja. What it doesn't say (read
   in the page's own code and tried, December 2026):
   - Whatever stands behind the # of an address works like everything behind
     the ?, but isn't sent along when a browser asks for the page.
   - It doesn't say a word when it isn't allowed to use a camera, or when some
     other program has it. So our own page has to look first.
   - Somebody else who sends under the same id comes as an `alert`, about a
     second after everything had seemed to be fine.
   - When it is just taken away, the other side takes eleven seconds to notice.
     After `{close: true}` it knows at once.
   - `view-connection` is no picture yet. That is there when its shape is known
     (`aspect-ratio`).
   - After every new connection, the picture is tiny for 15 to 20 seconds.
   - Its two pages first ask Google and Cloudflare how they are to be reached
     from outside (STUN), even if they are to use nothing but the server in
     between. With `stun=false` they ask nobody but VDO.Ninja.
   - Nor does it say that nothing comes from the camera any more, and the
     viewers look at a frozen picture. But it knows how much it has sent to
     each of them lately (`{getStats: true}`): not even a picture in which
     nothing moves makes that nothing at all.
   - The page that shows a camera tells the page that sends it what goes on in
     the OBS it is in: the names of all scenes, which one is on, whether it is
     recording. With `obsoff` it keeps that to itself.

   Framework-free.
   ==================================================================== */

/** Where it lives. Nobody else's messages are listened to. */
export const NINJA = "https://vdo.ninja";

/**
 * Both sides want a server in between, or everybody in the show could find out where the others are at home (each side
 * only hides itself). Nobody but VDO.Ninja has to know about it, and nobody needs a report about how good it was.
 */
const BOTH = "relay&stun=false&qos=0";
/** Only the camera: no sound, nobody else to be seen, and no question when the page is closed. */
const SENDS = `webcam&audiodevice=0&autostart&view&easyexit&${BOTH}`;
/**
 * What all pictures together may cost a guest who streams as well (kbit/s, at a computer and on a phone). There is one
 * for the host's stream and one for every guest who has it in their own OBS, and each of them gets a camera of its own.
 */
const LIMIT = "limittotalbitrate=2500,1500";
/** We have buttons of our own. */
const PLAIN =
  "hidemenu&nosettings&nohangupbutton&novideobutton&nomicbutton&nospeakerbutton&chatbutton=0&hidetranslate&nomirror";
/**
 * In the picture it is small and silent (the voices come from their call), nothing lies on top of it, and what goes on in
 * this OBS is nobody's business.
 */
const SHOWS = `solo&noaudio&cleanoutput&transparent&videobitrate=800&obsoff&${BOTH}`;

/** What is left of a camera's name when their page compares it with others. */
const plain = (label) => label.replace(/\W+/g, "_").toLowerCase();

/**
 * The page that sends a camera, for the frame on the guest's side.
 * @param {string} cam the id from `show.cast`
 * @param {string} label the camera, as this browser calls it
 */
export const senderUrl = (cam, label) =>
  `${NINJA}/#push=${encodeURIComponent(cam)}&videodevice=${plain(label)}&${SENDS}&${LIMIT}&${PLAIN}`;

/**
 * The page that shows it, for the frame in the picture.
 * @param {string} cam
 */
export const viewerUrl = (cam) => `${NINJA}/#view=${encodeURIComponent(cam)}&${SHOWS}`;

/* ---- which cameras there are ---- */

/** Which one of its kind the one at `i` is, beginning with 0. */
const before = (list, i, kind) => list.slice(0, i).filter((one) => kind(one) === kind(list[i])).length;

/**
 * The cameras among all devices of a browser.
 * @param {MediaDeviceInfo[]} devices what `enumerateDevices` has said, or their page to `{getDeviceList: true}`
 * @returns {{id: string, label: string, nth: number, name: string, side: ?("front"|"back"), no: number}[]} `label` = as
 *   the browser calls it (nothing until somebody has allowed a camera), `nth` = which one of those with that label;
 *   `name` = for people, `side` = for a phone's: where it looks, `no` = which one of those that look the same in a list
 */
export function camerasOf(devices) {
  const list = (Array.isArray(devices) ? devices : [])
    .filter((one) => one?.kind === "videoinput")
    .map((one) => {
      const label = String(one.label ?? "");
      return {
        id: String(one.deviceId ?? ""),
        label,
        name: label.replace(/\s*\([\da-f]{4}:[\da-f]{4}\)$/i, "").trim(),
        side: /\bfacing (front|back)\b/.exec(label)?.[1] ?? null, // (Android: "camera2 1, facing front")
      };
    });
  return list.map((one, i) => ({
    ...one,
    nth: before(list, i, ({ label }) => label),
    no: before(list, i, ({ side, name }) => side ?? name),
  }));
}

/**
 * The same camera in another list: a later one, or the one of their page, where the ids are others.
 * @param {ReturnType<typeof camerasOf>} list
 * @param {{id?: string, label: string, nth: number}} one
 */
export const findCamera = (list, { id, label, nth }) =>
  list.find((other) => id && other.id === id) ??
  list.find((other) => other.label === label && other.nth === nth) ??
  null;

/**
 * Does their page open this camera when it gets to know the name? It takes one whose name begins like that, and which one
 * that is, nobody knows if there are several: it has an order of its own. (Of a name in Cyrillic or Japanese, nothing is
 * left at all.)
 * @param {ReturnType<typeof camerasOf>} list
 * @param {{label: string}} one from this list
 */
export const foundByName = (list, one) =>
  list.filter(({ label }) => plain(label).startsWith(plain(one.label))).length === 1;

/**
 * Why there is no picture of a camera.
 * @param {unknown} error what `getUserMedia` has thrown
 * @returns {"refused"|"system"|"none"|"busy"} `system` = this computer doesn't let the browser use it
 */
export function reasonOf(error) {
  const { name = "", message = "" } = error ?? {};
  if (/denied by system/i.test(message)) return "system";
  if (name === "NotAllowedError" || name === "SecurityError") return "refused";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "none";
  return "busy"; // (NotReadableError in most browsers, AbortError in some)
}

/* ---- what their page says ---- */

/** `was` with the news in it, or simply `was` if they aren't any. */
const withNews = (was, news) => (Object.keys(news).some((key) => news[key] !== was[key]) ? { ...was, ...news } : was);

/** A page that sends and hasn't said anything yet. */
export const QUIET = { there: false, open: false, line: false, taken: false, over: false };

const NEWS = {
  "local-camera-event": () => ({ open: true }),
  "hss-connection": (value) => ({ line: value === "connected" || value === "reconnected" }),
  seeding: () => ({ taken: false }), // (it tries once more)
  alert: (value) => (/already in use/i.test(value) ? { taken: true } : null),
  hungup: () => ({ over: true }),
};

/**
 * What we know of the page that sends, after one more message.
 * @param {typeof QUIET} was `there` = it could be loaded, `open` = it has the camera, `line` = it gets through to its
 *   server, `taken` = somebody else sends under this id, `over` = it has stopped
 * @param {{action?: string, value?: unknown}} message
 * @returns {typeof QUIET} the same one if there is nothing new
 */
export const heard = (was, { action, value }) =>
  withNews(was, { there: true, ...(Object.hasOwn(NEWS, action) && NEWS[action](value)) });

/**
 * Are pictures on their way to anybody?
 * @param {unknown} stats what the page that sends answers to `{getStats: true}`
 * @returns {?boolean} null = nobody is looking, or it doesn't say
 */
export function getsThrough(stats) {
  const rates = Object.values(stats?.outbound ?? {}).map((line) => line?.video_bitrate_kbps);
  const known = rates.filter(Number.isFinite);
  return known.length ? known.some((rate) => rate > 0) : null;
}

/**
 * What we know of the page that shows a camera, after one more message.
 * @param {{[line: string]: {picture: boolean, covered: boolean}}} was every line on which something comes in; after a
 *   guest has loaded their page anew there may be two for a while
 * @param {{action?: string, value?: unknown, UUID?: string}} message
 * @returns {typeof was} the same one if there is nothing new
 */
export function watched(was, { action, value, UUID: line }) {
  if (action === "view-connection") {
    if (!!value === !!was[line]) return was;
    if (value) return { ...was, [line]: { picture: false, covered: false } };
    return Object.fromEntries(Object.entries(was).filter(([other]) => other !== line));
  }
  const news = { "aspect-ratio": { picture: true }, "remote-video-mute-state": { covered: !!value } }[action];
  if (!news || !was[line]) return was; // (even a line that is gone says something about its picture once more)
  return withNews(was, { [line]: withNews(was[line], news) });
}
