/* ====================================================================
   SPECTRUM — what is to be heard in a piece of music at a given second
   --------------------------------------------------------------------
   Framework-free. The song stages dance to the real notes: `listen` takes
   the samples of a song (a low sample rate will do) and answers for any
   second how loud every band is and whether a new note has just begun.
   Where nobody gets to see the samples (YouTube, Spotify, a server that
   doesn't share), `pretend` makes up a tune in the same shape.
   ==================================================================== */

/** How many bands there are, from the deepest to the highest. */
export const BANDS = 12;
/** What the samples should come in: enough for every melody, and quickly decoded. */
export const RATE = 8000;

const N = 512; // samples that are looked at together: 64 ms
const LOWEST = 90; // Hz
const HIGHEST = 3700;
const BEFORE = 0.05; // a note is new when it wasn't there this many seconds ago
const RANGE = 30; // dB between silence and full

/** Fast Fourier transform, in place. */
function transform(re, im) {
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const step = (-2 * Math.PI) / len;
    for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(step * k);
      const wi = Math.sin(step * k);
      for (let a = k; a < N; a += len) {
        const b = a + len / 2;
        const r = re[b] * wr - im[b] * wi;
        const i = re[b] * wi + im[b] * wr;
        re[b] = re[a] - r;
        im[b] = im[a] - i;
        re[a] += r;
        im[a] += i;
      }
    }
  }
}

const HILL = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));

/**
 * @param {Float32Array} samples One channel of the music.
 * @param {number} rate Samples per second.
 * @returns {(t: number) => {levels: Float32Array, hit: number}} For second `t`: the loudness of
 *   every band and how strongly a new note has just begun, all between 0 and 1. The answer is
 *   overwritten by the next question.
 */
export function listen(samples, rate) {
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  // the bands are spaced like notes: every one covers the same interval
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => (LOWEST * (HIGHEST / LOWEST) ** (i / BANDS) * N) / rate);
  // a quiet recording should dance just as well as a loud one
  let sum = 0;
  let loudest = 0;
  const block = Math.max(1, Math.round(rate / 8));
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i];
    if ((i + 1) % block && i + 1 < samples.length) continue;
    loudest = Math.max(loudest, Math.sqrt(sum / block));
    sum = 0;
  }
  const full = (loudest || 1) * N * 0.3;

  const look = (t, out) => {
    const from = Math.round(t * rate) - N / 2;
    for (let i = 0; i < N; i++) {
      re[i] = (samples[from + i] || 0) * HILL[i];
      im[i] = 0;
    }
    transform(re, im);
    for (let b = 0; b < BANDS; b++) {
      const last = Math.max(Math.floor(edges[b]) + 1, Math.ceil(edges[b + 1]));
      let peak = 0;
      for (let k = Math.max(1, Math.floor(edges[b])); k < last && k < N / 2; k++)
        peak = Math.max(peak, re[k] * re[k] + im[k] * im[k]);
      // high notes carry less power, and still sound just as loud
      const db = 10 * Math.log10(peak / (full * full) + 1e-9) + b * 0.9;
      out[b] = Math.max(0, Math.min(1, 1 + db / RANGE));
    }
    return out;
  };

  const levels = new Float32Array(BANDS);
  const earlier = new Float32Array(BANDS);
  const answer = { levels, hit: 0 };
  return (t) => {
    look(t, levels);
    look(t - BEFORE, earlier);
    let rise = 0;
    for (let b = 0; b < BANDS; b++) rise += Math.max(0, levels[b] - earlier[b]);
    answer.hit = Math.min(1, rise / 3);
    return answer;
  };
}

const TUNE = [3, 5, 4, 7, 5, 8, 6, 4, 3, 6, 5, 9, 7, 5, 6, 4];

/**
 * A made-up tune for music that nobody can look into, in the shape of what `listen` returns.
 * @param {number} t Seconds.
 */
export function pretend(t) {
  const beat = Math.max(0, t) * 3.7; // eighth notes at 111 beats per minute
  const n = Math.floor(beat);
  const since = (beat - n) / 3.7;
  const note = TUNE[n % TUNE.length];
  const levels = Float32Array.from({ length: BANDS }, (_, b) => {
    const drum = b < 3 && n % 4 === 0 ? 0.85 - b * 0.12 : 0;
    const melody = 0.95 - Math.abs(b - note) * 0.24;
    const pad = 0.3 + 0.14 * Math.sin(t * 1.3 + b * 1.1);
    return Math.max(0, Math.min(1, Math.max(pad, Math.max(drum, melody) * Math.exp(-since * 5))));
  });
  return { levels, hit: since < 0.05 && t > 0 ? (n % 4 === 0 ? 0.9 : 0.6) : 0 };
}
