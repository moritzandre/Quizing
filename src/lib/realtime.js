/* ====================================================================
   REALTIME ROOM TRANSPORT
   --------------------------------------------------------------------
   Thin wrapper over MQTT-over-WebSocket against a free public broker, so
   players' phones can reach the host screen with no backend of our own.
   Framework-free (no React). The topics of a room are listed at roomTopics.
   A short random room code in the topic is the only privacy boundary —
   fine for a living-room game, not for anything sensitive. mqtt is loaded
   dynamically so it stays out of the initial bundle until a room opens.

   Two things the broker does not do for us (both measured 12/2026):
   - It drops messages from a connection that sends too fast, so everything
     goes out through the paced outbox.
   - It does not always hand "retained" messages to later subscribers (for
     minutes none arrived, soon after all did). So whoever connects says
     hello, and the host repeats its latest topics.
   ==================================================================== */

import { createOutbox } from "./outbox.js";

/** Public broker (WSS). No account; uptime/privacy are best-effort. */
export const BROKER_URL = "wss://broker.emqx.io:8084/mqtt";
const TOPIC_ROOT = "quiznight";

/** What a newly connected phone or TV sends to be told the current state. */
const HELLO = '{"type":"hello"}';

/**
 * Topics for a room code.
 * - state:   host → phones (lean lobby/question phase; retained)
 * - up:      phones → host (join / buzz / pin / answer / leave)
 * - present: host → TV (heavy per-question display payload; retained)
 * - live:    host → TV (light frequently-changing state: reveal/step/standings; retained)
 * - host:    host → host-remote ONLY (host-only reveal aids the TV must never see,
 *            e.g. the full Who-Knows-More answer list; retained). The presenter (TV)
 *            view never subscribes to this, so present/live stay leak-free.
 */
export function roomTopics(code) {
  return {
    state: `${TOPIC_ROOT}/${code}/state`,
    up: `${TOPIC_ROOT}/${code}/up`,
    present: `${TOPIC_ROOT}/${code}/present`,
    live: `${TOPIC_ROOT}/${code}/live`,
    host: `${TOPIC_ROOT}/${code}/host`,
  };
}

/** Generate a short, unambiguous room code (no 0/O/1/I/L). */
export function newRoomCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/**
 * Connect to the broker and subscribe to topics. JSON messages are delivered
 * to onMessage(topic, obj); connection lifecycle to onStatus(status).
 *
 * publish(topic, obj, { retain, key }): a retained topic always ends on its latest
 * content, updates in between may be skipped, and it is repeated for late joiners.
 * Other messages all arrive in order, except that one with a `key` replaces a
 * waiting one with the same key.
 * @returns {{ topics: object, publish: Function, clearRetained: Function, close: Function }}
 */
export function connectRoom({ code, subscribe = [], onMessage, onStatus, will }) {
  const topics = roomTopics(code);
  const clientId = `qn_${code}_${Math.random().toString(36).slice(2, 10)}`;
  let client = null;
  let closed = false;
  const latest = new Map(); // retained topic -> what we say there right now
  const heard = new Map(); // topic -> what we heard there last
  const outbox = createOutbox(({ topic, payload, retain }) => {
    try {
      client.publish(topic, payload, { qos: 0, retain });
    } catch {
      /* transient — ignore */
    }
  });
  const repeatLatest = () => {
    for (const [topic, payload] of latest) outbox.add({ topic, payload, retain: true }, topic);
  };
  const report = (status) => {
    if (!closed) onStatus?.(status);
  };

  import("mqtt")
    .then(({ default: mqtt }) => {
      if (closed) return;
      client = mqtt.connect(BROKER_URL, {
        clientId,
        clean: true,
        connectTimeout: 8000,
        reconnectPeriod: 3000,
        keepalive: 30,
        // The broker publishes this on an ungraceful disconnect (tab closed/crash),
        // so a stranded retained state self-heals to "cleared".
        ...(will ? { will: { topic: will.topic, payload: will.payload ?? "", qos: 0, retain: true } } : {}),
      });
      client.on("connect", () => {
        if (closed) return;
        report("connected");
        if (subscribe.length)
          client.subscribe(subscribe, { qos: 0 }, () => {
            // Everyone but the host (who listens to `up`) asks for the current state.
            if (!subscribe.includes(topics.up))
              outbox.add({ topic: topics.up, payload: HELLO, retain: false }, "hello");
          });
        // After a dropped connection nobody knows what got through, and the broker has
        // published the will: say everything again.
        repeatLatest();
        outbox.open();
      });
      client.on("close", () => {
        outbox.pause();
        if (closed) client.end(true); // lost while saying goodbye: don't reconnect
      });
      client.on("reconnect", () => report("connecting"));
      client.on("offline", () => report("offline"));
      client.on("error", () => report("error"));
      client.on("message", (topic, payload) => {
        if (closed) return;
        const text = payload.toString();
        if (topic === topics.up) {
          if (text === HELLO) return repeatLatest();
        } else {
          if (heard.get(topic) === text) return; // repeated because someone else asked
          heard.set(topic, text);
        }
        if (!text) return onMessage?.(topic, null); // empty body = cleared retained message (reset signal)
        let obj;
        try {
          obj = JSON.parse(text);
        } catch {
          return; // ignore non-JSON
        }
        onMessage?.(topic, obj);
      });
    })
    .catch(() => report("error"));

  return {
    topics,
    publish(topic, obj, { retain = false, key } = {}) {
      const payload = JSON.stringify(obj);
      if (retain) latest.set(topic, payload);
      outbox.add({ topic, payload, retain }, retain ? topic : key);
    },
    clearRetained(topic) {
      latest.delete(topic);
      outbox.add({ topic, payload: "", retain: true }, topic);
    },
    close() {
      closed = true;
      try {
        // What is still waiting (clearing the room's topics) goes out first.
        if (client?.connected) outbox.drain(() => client.end());
        else client?.end(true);
      } catch {
        /* already closed */
      }
    },
  };
}
