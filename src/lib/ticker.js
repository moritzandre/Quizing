/* ====================================================================
   TICKS THAT DON'T SLOW DOWN
   --------------------------------------------------------------------
   While another tab is in front (the TV page that is being cast, say),
   browsers let the timers of a page run once a second, and after five
   minutes only once a minute. Those of a worker keep their pace, so one
   does the counting. Framework-free.
   ==================================================================== */

/** After this long (ms) without a tick the computer must have been asleep, and the game with it. */
const NAP = 5000;

let source = null;
/** A worker that speaks up every `ms` milliseconds. */
function metronome(ms) {
  source ??= URL.createObjectURL(
    new Blob(["onmessage = ({ data }) => setInterval(() => postMessage(0), data);"], { type: "text/javascript" }),
  );
  const worker = new Worker(source);
  worker.postMessage(ms);
  return worker;
}

/**
 * Call `act` about every `ms` milliseconds, with the time (ms) that has passed since the last call.
 * @param {number} ms
 * @param {(passed: number) => void} act
 * @returns {() => void} Stops it.
 */
export function ticking(ms, act) {
  let last = performance.now();
  let worker = null;
  let timer = null;
  const tick = () => {
    const now = performance.now();
    const passed = Math.min(now - last, NAP);
    last = now;
    act(passed);
  };
  const byItself = () => (timer = setInterval(tick, ms));
  try {
    worker = metronome(ms);
    worker.onmessage = tick;
    worker.onerror = byItself; // (this page may not have one)
  } catch {
    byItself();
  }
  return () => {
    clearInterval(timer);
    if (!worker) return;
    worker.onmessage = worker.onerror = null;
    worker.terminate();
  };
}

/**
 * Call `act` once in `ms` milliseconds: to the millisecond while the page is in front, and hardly later when it isn't.
 * @param {number} ms
 * @param {() => void} act
 * @returns {() => void} Calls it off.
 */
export function after(ms, act) {
  const due = performance.now() + ms;
  let stop = null;
  const calledOff = () => {
    clearTimeout(timer);
    stop?.();
  };
  const now = () => {
    calledOff();
    act();
  };
  const timer = setTimeout(now, ms);
  stop = ticking(20, () => performance.now() >= due && now());
  return calledOff;
}

/**
 * Call `act` every second, with the number of seconds that are over: one, or more if it is late.
 * @param {(secs: number) => void} act
 * @returns {() => void} Stops it.
 */
export function everySecond(act) {
  let rest = 0; // what is over, but not told yet (or, if less than nothing, told too early)
  return ticking(1000, (passed) => {
    rest += passed;
    const secs = Math.round(rest / 1000);
    rest -= secs * 1000;
    if (secs) act(secs);
  });
}
