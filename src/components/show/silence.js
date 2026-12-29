/* ====================================================================
   SILENCE — so that the browser doesn't tell what plays
   --------------------------------------------------------------------
   While a page plays something, browsers say what it is, next to the volume
   or on a phone's lock screen. YouTube tells them the title of the song and
   gives them a picture, and in a quiz that's the answer. Of all the frames of
   a page that play something they ask the outermost one. So around YouTube's
   our own page plays something, too, and that's called "Quiz Night".

   Only for people at home who hear a clip of YouTube: nobody else loads it.
   (Seen in Chrome. A browser that goes by what can be heard isn't fooled.)
   ==================================================================== */

/** What is shorter than five seconds doesn't count as something that plays. */
const SECS = 10;
const RATE = 8000;

/** Nothing to hear, as a file: 44 bytes about it, and then one byte for every sample. */
function nothing() {
  const size = SECS * RATE;
  const file = new ArrayBuffer(44 + size);
  // "RIFF" and how much follows, "WAVE", "fmt " and its 16 bytes (samples as they are, one channel, how many of them and
  // how many bytes a second, 8 bits each), "data" and how much of it
  const about = [0x10001, RATE, RATE, 0x80001];
  new Uint32Array(file, 0, 11).set([0x46464952, 36 + size, 0x45564157, 0x20746d66, 16, ...about, 0x61746164, size]);
  new Uint8Array(file, 44).fill(128);
  return URL.createObjectURL(new Blob([file], { type: "audio/wav" }));
}

let quiet = null;

/**
 * @param {boolean} on Something plays here, or is about to, that nobody is to be told about. (To be said again when it does
 *   play: before anybody has clicked on this page, the browser lets neither of the two.) false = and now it doesn't any more
 */
export function silence(on) {
  if (!on) return void quiet?.pause();
  quiet ??= Object.assign(new Audio(nothing()), { loop: true });
  if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: "Quiz Night" });
  quiet.play().catch(() => {});
}
