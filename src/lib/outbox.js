/* ====================================================================
   PACED OUTBOX
   --------------------------------------------------------------------
   A public broker takes only so many messages per second from one
   connection and silently drops the rest (EMQX, measured 12/2026: the
   eleventh within a second is always lost). One quick double click by the
   host was enough to leave phones and TV stuck on the old question.

   So a room sends through this queue. It stays below the limit, and a
   message that is still waiting is replaced when a newer one with the same
   key arrives: for a screen that mirrors the game only the latest state
   counts. Framework-free; knows nothing about MQTT.
   ==================================================================== */

/** At most this many messages (unless a broker is known to take more) … */
export const LIMIT = 8;
/** … in any stretch of this many milliseconds (a little over a second, for network jitter). */
export const SPAN = 1250;

/**
 * @param {(message: any) => void} send Hands one message to the connection.
 * @param {number} [limit] How many messages the broker takes per SPAN.
 * @returns {{ add: (message: any, key?: string) => void, open: () => void, shut: () => void,
 *   drain: (done: () => void) => void }}
 */
export function createOutbox(send, limit = LIMIT) {
  const waiting = new Map(); // key -> message; a Map keeps the order of arrival
  const sentAt = []; // when the last `limit` messages left
  let isOpen = false; // nothing is taken before the connection is up
  let serial = 0;
  let timer = null;
  let whenEmpty = null;

  const pump = () => {
    clearTimeout(timer);
    timer = null;
    if (!isOpen) return;
    for (const [key, message] of waiting) {
      const now = performance.now();
      const wait = sentAt.length < limit ? 0 : sentAt[0] + SPAN - now;
      if (wait > 0) {
        timer = setTimeout(pump, Math.ceil(wait));
        return;
      }
      waiting.delete(key);
      sentAt.push(now);
      if (sentAt.length > limit) sentAt.shift();
      send(message);
    }
    const done = whenEmpty;
    whenEmpty = null;
    done?.();
  };

  return {
    /** Queue a message. With a `key` it replaces a waiting one with the same key. */
    add(message, key) {
      if (!isOpen) return;
      waiting.set(key ?? `#${++serial}`, message);
      // Everything queued in the same tick leaves together, so a burst of updates to
      // one key costs a single message.
      queueMicrotask(pump);
    },
    /** The connection is up. */
    open() {
      isOpen = true;
    },
    /** The connection is gone, and with it all that was waiting: whoever needs it says it again. */
    shut() {
      isOpen = false;
      waiting.clear();
      clearTimeout(timer);
    },
    /** Call `done` once everything that can still be sent has been sent. */
    drain(done) {
      if (!isOpen) return done();
      whenEmpty = done;
      pump();
    },
  };
}
