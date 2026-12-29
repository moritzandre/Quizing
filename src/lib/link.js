/* ====================================================================
   ONE WAY INTO A ROOM
   --------------------------------------------------------------------
   A connection to one public broker (MQTT over WebSocket): dials, dials
   again when it was cut off, and sends at the pace this broker puts up
   with. What is said over it is none of its business (see roomHost.js and
   roomGuest.js): it carries texts, and bytes if the room is closed. mqtt
   is loaded dynamically, so it stays out of the initial bundle until a
   room opens. Framework-free.
   ==================================================================== */

import { createOutbox } from "./outbox.js";

/** Pauses (ms) before dialling again, for one failure after the other; the last one repeats. */
const PAUSES = [300, 1000, 2000, 4000, 8000];
/** A call that isn't through after this long (ms) is hung up. */
const PATIENCE = 9000;
/** So often (s) we give the broker a sign of life. Half as long again without one, and it hangs up. */
const KEEPALIVE = 30;

let library = null;
/** The MQTT library, loaded once for all links. */
const loadMqtt = () =>
  (library ??= import("mqtt").then(
    (module) => module.default,
    (error) => {
      library = null; // (offline: try again next time)
      throw error;
    },
  ));

/**
 * @param {object} way
 * @param {{ url: string, pace?: number, most?: number }} way.broker Its address, how many messages it
 *   takes per outbox.SPAN, and the longest message it takes (a longer one would get us thrown out).
 * @param {string} way.clientId Of two connections with the same one, the broker throws one out: it is nobody's business.
 * @param {string[]} way.topics What to listen to.
 * @param {() => { topic: string, payload: string | Uint8Array }} [way.lastWord] What the broker says for us when we are
 *   suddenly gone. (It wants to know that at every call.)
 * @param {() => void} way.onUp Connected, and listening.
 * @param {() => void} way.onDown Cut off, or not even through. It dials again by itself.
 * @param {(topic: string, payload: Uint8Array) => void} way.onMessage
 */
export function openLink({ broker, clientId, topics, lastWord, onUp, onDown, onMessage }) {
  const most = broker.most ?? Infinity;
  let client = null;
  let isUp = false;
  let closed = false;
  let failures = 0;
  let pause = null; // timer: until the next call
  let deadline = null; // timer: how long this call may take

  const outbox = createOutbox(({ topic, words }) => {
    const payload = typeof words === "function" ? words() : words;
    if (payload == null || payload.length > most) return;
    try {
      client.publish(topic, payload, { qos: 0, retain: false });
    } catch {
      /* it is being cut off right now: onDown follows */
    }
  }, broker.pace);

  /** Drop the present connection, whatever state it is in. (Its events don't count any more.) */
  const hangUp = () => {
    const old = client;
    client = null;
    isUp = false;
    outbox.shut();
    clearTimeout(deadline);
    clearTimeout(pause);
    pause = null;
    old?.end(true);
  };

  const lost = () => {
    hangUp();
    if (closed) return;
    pause = setTimeout(dial, PAUSES[Math.min(failures++, PAUSES.length - 1)]);
    onDown();
  };

  async function dial() {
    hangUp();
    let mine;
    try {
      const mqtt = await loadMqtt();
      if (closed || client) return;
      mine = client = mqtt.connect(broker.url, {
        clientId,
        clean: true,
        reconnectPeriod: 0, // we see to that ourselves
        connectTimeout: PATIENCE,
        keepalive: KEEPALIVE,
        ...(lastWord ? { will: { ...lastWord(), qos: 0, retain: false } } : {}),
      });
    } catch {
      return lost();
    }
    deadline = setTimeout(lost, PATIENCE);
    const on = (event, act) => mine.on(event, (...args) => mine === client && act(...args));
    on("connect", () =>
      mine.subscribe(topics, { qos: 0 }, (refused) => {
        if (mine !== client) return;
        if (refused) return lost();
        clearTimeout(deadline);
        failures = 0;
        isUp = true;
        outbox.open();
        onUp();
      }),
    );
    on("close", lost);
    on("error", () => {}); // (a "close" follows; without a listener it would be thrown)
    on("message", (topic, payload, packet) => {
      // What a broker has kept from earlier may belong to a game that is long over: only live words count.
      if (packet?.retain) return;
      try {
        onMessage(topic, payload);
      } catch (error) {
        // One bad message mustn't stop the others: mqtt would stay deaf until the connection breaks off.
        (globalThis.reportError ?? console.error)(error);
      }
    });
  }

  const hurry = () => {
    if (!pause) return;
    failures = 0;
    dial();
  };
  const again = () => {
    dial();
    onDown();
  };

  dial();

  return {
    get up() {
      return isUp;
    },
    /** How many calls in a row have failed. */
    get failures() {
      return failures;
    },
    /**
     * Say something, if the line is up. With a `key` it replaces a waiting message with the same key.
     * @param {string} topic
     * @param {string | (() => ?Uint8Array)} words A text, or what seals one: that is done when it is its turn, because the
     *   keys may have changed by then. (null = it can't be said now.)
     * @param {string} [key]
     * @param {boolean} [first] It overtakes whatever else is waiting.
     */
    send(topic, words, key, first) {
      const fits = typeof words === "function" || words.length <= most;
      if (isUp && fits) outbox.add({ topic, words }, key, first);
    },
    /** Call now, if it is only waiting to do so: something may have changed since the last failure. */
    hurry,
    /** This line leads nowhere: hang up and call again (and maybe reach another of the broker's machines). */
    again,
    /**
     * The device was asleep for so long (ms). After a while the broker has hung up, and it can take half a minute until
     * the browser notices.
     */
    wake: (ms) => (ms > KEEPALIVE * 1500 ? again() : hurry()),
    /** Say what is still waiting, then goodbye (or else the broker would say our last word). */
    close() {
      closed = true;
      if (isUp) outbox.drain(() => client?.end());
      else hangUp();
    },
  };
}
