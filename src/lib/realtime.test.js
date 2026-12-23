import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectRoom, roomTopics } from "./realtime.js";

/* A tiny broker that behaves like the real one on a bad day: retained messages are accepted
   but not handed to later subscribers. A lost connection publishes the client's will. */
const { broker } = vi.hoisted(() => ({ broker: { clients: [] } }));
vi.mock("mqtt", () => ({
  default: {
    connect(_url, options) {
      const handlers = {};
      const emit = (name, ...args) => (handlers[name] || []).forEach((fn) => fn(...args));
      const deliver = (topic, text) =>
        broker.clients
          .filter((c) => c.connected && c.topics.includes(topic))
          .forEach((c) => c.emit("message", topic, text));
      const client = {
        connected: false,
        topics: [],
        emit,
        on: (name, fn) => (handlers[name] ||= []).push(fn),
        subscribe(topics, _opts, done) {
          client.topics = topics;
          setTimeout(() => done?.(null), 5);
        },
        publish: (topic, text) => client.connected && deliver(topic, text),
        end() {
          client.connected = false;
          client.ended = true;
        },
        up() {
          client.connected = true;
          emit("connect");
        },
        drop() {
          client.connected = false;
          if (options.will) deliver(options.will.topic, options.will.payload);
          emit("close");
        },
      };
      broker.clients.push(client);
      setTimeout(() => client.up(), 5);
      return client;
    },
  },
}));

const CODE = "TEST";
const topics = roomTopics(CODE);
const settle = (ms = 100) => vi.advanceTimersByTimeAsync(ms);

/** The host side: listens to `up`, says things on the retained topics. */
async function openHost() {
  const got = [];
  const conn = connectRoom({
    code: CODE,
    subscribe: [topics.up],
    will: { topic: topics.state, payload: "" },
    onMessage: (topic, msg) => got.push(msg),
  });
  await settle();
  return { conn, got, client: broker.clients.at(-1) };
}
/** A phone or TV: listens to state and live. */
async function openViewer() {
  const got = [];
  const conn = connectRoom({
    code: CODE,
    subscribe: [topics.state, topics.live],
    onMessage: (topic, msg) => got.push([topic, msg]),
  });
  await settle();
  return { conn, got, client: broker.clients.at(-1) };
}

describe("connectRoom", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    broker.clients.length = 0;
    await import("mqtt"); // so the transport's own import resolves within a few ticks
  });
  afterEach(() => vi.useRealTimers());

  it("tells a late viewer the current state, even when the broker does not", async () => {
    const host = await openHost();
    host.conn.publish(topics.state, { phase: "map" }, { retain: true });
    host.conn.publish(topics.live, { step: 2 }, { retain: true });
    await settle();
    const tv = await openViewer();
    expect(tv.got).toEqual([
      [topics.state, { phase: "map" }],
      [topics.live, { step: 2 }],
    ]);
    expect(host.got).toEqual([]); // the hello stays inside the transport
  });

  it("does not disturb the others when somebody new asks", async () => {
    const host = await openHost();
    const phone = await openViewer();
    host.conn.publish(topics.state, { phase: "buzz" }, { retain: true });
    await settle();
    await openViewer();
    expect(phone.got).toEqual([[topics.state, { phase: "buzz" }]]);
  });

  it("restores everything after the host's connection was lost", async () => {
    const host = await openHost();
    const tv = await openViewer();
    host.conn.publish(topics.state, { phase: "buzz" }, { retain: true });
    host.conn.publish(topics.live, { step: 1 }, { retain: true });
    await settle();
    host.client.drop();
    host.conn.publish(topics.live, { step: 2 }, { retain: true });
    await settle();
    expect(tv.got.at(-1)).toEqual([topics.state, null]); // the will: host gone
    host.client.up();
    await settle();
    const back = tv.got.slice(-2); // in any order
    expect(back).toContainEqual([topics.state, { phase: "buzz" }]);
    expect(back).toContainEqual([topics.live, { step: 2 }]);
  });

  it("clears the room before closing, and is silent afterwards", async () => {
    const host = await openHost();
    const tv = await openViewer();
    host.conn.publish(topics.state, { phase: "buzz" }, { retain: true });
    await settle();
    host.conn.clearRetained(topics.state);
    host.conn.close();
    await settle();
    expect(tv.got.at(-1)).toEqual([topics.state, null]);
    expect(host.client.ended).toBe(true);
    const before = tv.got.length;
    await openViewer(); // asks, but nobody answers any more
    expect(tv.got).toHaveLength(before);
  });

  it("delivers identical commands every time (two equal taps are two taps)", async () => {
    const host = await openHost();
    const remote = await openViewer();
    remote.conn.publish(topics.up, { type: "ctrl", action: "hint" });
    remote.conn.publish(topics.up, { type: "ctrl", action: "hint" });
    await settle();
    expect(host.got).toHaveLength(2);
  });
});
