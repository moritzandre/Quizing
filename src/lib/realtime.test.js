import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BROKERS, enterRoom, openRoom, roomTopics } from "./realtime.js";

/* The public brokers, as bad as they can be: messages get lost or come late, machines are deaf,
   connections break off (then the broker says the client's last word), and nothing is stored. */
const { net } = vi.hoisted(() => ({ net: {} }));
vi.mock("mqtt", () => ({
  default: {
    connect(url, options) {
      const handlers = {};
      const emit = (name, ...args) => (handlers[name] || []).forEach((fn) => fn(...args));
      const deliver = (topic, text) => {
        if (net.lose?.(url, topic, text)) return;
        const to = net.clients.filter((c) => c.url === url && c.connected && !c.deaf && c.topics.includes(topic));
        const arrive = () => to.forEach((c) => c.connected && c.emit("message", topic, text, { retain: false }));
        if (net.delay[url]) setTimeout(arrive, net.delay[url]);
        else arrive();
      };
      const gone = () => {
        const was = client.connected;
        client.connected = false;
        if (was && options.will) deliver(options.will.topic, options.will.payload);
      };
      const client = {
        url,
        emit,
        connected: false,
        topics: [],
        said: [],
        on: (name, fn) => (handlers[name] ||= []).push(fn),
        subscribe(topics, _opts, done) {
          client.topics = topics;
          setTimeout(() => done(null), 5);
        },
        publish(topic, text) {
          if (!client.connected) return;
          client.said.push([topic.split("/").pop(), text]);
          if (!client.mute) deliver(topic, text);
        },
        end(force) {
          client.ended = true;
          if (force) gone();
          client.connected = false;
        },
        cut() {
          gone();
          emit("close");
        },
      };
      net.clients.push(client);
      setTimeout(() => {
        if (client.ended) return;
        if (net.down.has(url)) return client.cut();
        net.meet?.(client);
        client.connected = true;
        emit("connect");
      }, 5);
      return client;
    },
  },
}));

const [FIRST, SECOND] = BROKERS.map((b) => b.url);
const CODE = "TEST";
const topics = roomTopics(CODE);
const settle = (ms = 100) => vi.advanceTimersByTimeAsync(ms);

async function host() {
  const got = [];
  const status = [];
  const room = openRoom({ code: CODE, onMessage: (msg) => got.push(msg), onStatus: (s) => status.push(s) });
  await settle();
  return { ...room, got, status, ways: net.clients.slice(-2) };
}
async function guest(listen = ["state", "live"]) {
  const got = [];
  const status = [];
  const room = enterRoom({
    code: CODE,
    listen,
    onMessage: (channel, content) => got.push([channel, content]),
    onStatus: (s) => status.push(s),
  });
  await settle();
  return { ...room, got, status, ways: net.clients.slice(-2) };
}
/** How often a client has said something on a channel. */
const times = (client, channel) => client.said.filter(([name]) => name === channel).length;

describe("a room", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    Object.assign(net, { clients: [], down: new Set(), delay: {}, lose: null, meet: null });
    await import("mqtt"); // so the transport's own import resolves within a few ticks
  });
  afterEach(() => vi.useRealTimers());

  it("tells a late guest how things stand, once, although it comes over two ways", async () => {
    const h = await host();
    h.say("state", { phase: "map" });
    h.say("live", { step: 2 });
    await settle();
    const tv = await guest();
    expect(tv.got).toHaveLength(2); // in any order
    expect(tv.got).toContainEqual(["state", { phase: "map" }]);
    expect(tv.got).toContainEqual(["live", { step: 2 }]);
    expect(h.got).toEqual([]); // that it asked stays between the two sides
  });

  it("disturbs nobody when somebody new comes, or when nothing changes", async () => {
    const h = await host();
    const phone = await guest();
    h.say("state", { phase: "buzz" });
    await settle();
    await guest();
    h.say("state", { phase: "buzz" });
    await settle(60000);
    expect(phone.got).toEqual([["state", { phase: "buzz" }]]);
  });

  it("passes on what isn't said for a channel as nothing", async () => {
    const h = await host();
    const remote = await guest(["host"]);
    h.say("host", { answers: ["a"] });
    await settle();
    h.say("host", null);
    await settle();
    expect(remote.got).toEqual([
      ["host", { answers: ["a"] }],
      ["host", null],
    ]);
  });

  it("counts every tap once, and two equal taps twice", async () => {
    const h = await host();
    const remote = await guest();
    remote.say({ type: "ctrl", action: "hint" });
    remote.say({ type: "ctrl", action: "hint" });
    await settle(30000);
    expect(h.got).toEqual([
      { type: "ctrl", action: "hint" },
      { type: "ctrl", action: "hint" },
    ]);
  });

  describe("when one of the brokers lets us down", () => {
    it("doesn't matter if it is unreachable", async () => {
      net.down.add(FIRST);
      const h = await host();
      const phone = await guest();
      h.say("state", { phase: "buzz" });
      phone.say({ type: "buzz" });
      await settle();
      expect(phone.got).toEqual([["state", { phase: "buzz" }]]);
      expect(h.got).toEqual([{ type: "buzz" }]);
      expect([h.status.at(-1), phone.status.at(-1)]).toEqual(["connected", "connected"]);
    });

    it("doesn't matter if some of its machines are deaf", async () => {
      net.meet = (client) => (client.deaf = client.url === SECOND);
      const h = await host();
      const phone = await guest();
      h.say("state", { phase: "buzz" });
      phone.say({ type: "buzz" });
      await settle();
      expect(phone.got).toEqual([["state", { phase: "buzz" }]]);
      expect(h.got).toEqual([{ type: "buzz" }]);
    });

    it("nobody notices when the host is cut off from it", async () => {
      const h = await host();
      const phone = await guest();
      h.say("state", { phase: "buzz" });
      await settle();
      h.ways[0].cut(); // the broker says that the host is gone
      await settle(20000);
      expect(phone.got).toEqual([["state", { phase: "buzz" }]]);
      expect(h.status).toEqual(["connected"]);
    });

    it("what comes late over the slower one doesn't bring back the past", async () => {
      net.delay[SECOND] = 400;
      const h = await host();
      const tv = await guest();
      await settle(1000);
      for (const step of [1, 2, 3]) {
        h.say("live", { step });
        await settle(150);
      }
      await settle(1000);
      expect(tv.got.map(([, live]) => live.step)).toEqual([1, 2, 3]);
    });
  });

  it("dials again until it hears the host, if chance has led it to a deaf machine everywhere", async () => {
    const h = await host();
    h.say("state", { phase: "buzz" });
    let calls = 0;
    net.meet = (client) => (client.deaf = ++calls <= 3);
    const phone = await guest();
    await settle(3000);
    expect(phone.got).toEqual([]);
    await settle(15000);
    expect(phone.got).toEqual([["state", { phase: "buzz" }]]);
    const dialled = net.clients.length;
    await settle(120000);
    expect(net.clients).toHaveLength(dialled); // all is well now
  });

  it("dials again if the host never hears it", async () => {
    const h = await host();
    let calls = 0;
    net.meet = (client) => (client.mute = ++calls <= 2);
    const phone = await guest();
    h.say("state", { phase: "choice" });
    phone.say({ type: "answer", value: 2 });
    await settle(10000);
    expect(h.got).toEqual([{ type: "answer", value: 2 }]);
  });

  it("fetches what got lost, as soon as the heartbeat shows it", async () => {
    const h = await host();
    const tv = await guest();
    h.say("live", { step: 1 });
    await settle();
    net.lose = (_url, topic) => topic === topics.live;
    h.say("live", { step: 2 });
    await settle();
    net.lose = null;
    expect(tv.got.at(-1)).toEqual(["live", { step: 1 }]);
    await settle(8000);
    expect(tv.got.at(-1)).toEqual(["live", { step: 2 }]);
    expect(tv.got).toHaveLength(2);
  });

  describe("taps that get lost", () => {
    const answers = (h) => h.got.map((msg) => msg.value);

    it("are sent again until they are confirmed", async () => {
      const h = await host();
      const phone = await guest();
      h.say("state", { phase: "choice" });
      net.lose = (_url, topic) => topic === topics.up;
      phone.say({ type: "answer", value: 1 }, { key: "answer" });
      await settle(1000);
      net.lose = null;
      await settle(1000);
      expect(answers(h)).toEqual([1]);
      await settle(30000);
      expect(answers(h)).toEqual([1]); // even if a confirmation gets lost, it counts once
    });

    it("count once if only the confirmation was lost", async () => {
      const h = await host();
      const phone = await guest();
      net.lose = (_url, topic) => topic === topics.beat;
      phone.say({ type: "answer", value: 1 });
      await settle(7000);
      net.lose = null;
      await settle(7000);
      expect(answers(h)).toEqual([1]);
    });

    it("don't come back if they were replaced by then", async () => {
      const h = await host();
      const phone = await guest();
      net.lose = (_url, topic) => topic === topics.up;
      phone.say({ type: "answer", value: 1 }, { key: "answer" });
      await settle(500);
      net.lose = null;
      phone.say({ type: "answer", value: 2 }, { key: "answer" });
      await settle(20000);
      expect(answers(h)).toEqual([2]);
    });

    it("are forgotten when it is too late for them", async () => {
      const h = await host();
      const phone = await guest();
      phone.ways.forEach((way) => net.down.add(way.url));
      phone.ways.forEach((way) => way.cut());
      phone.say({ type: "buzz" }, { life: 4000 });
      phone.say({ type: "answer", value: 7 });
      await settle(6000);
      net.down.clear();
      await settle(12000);
      expect(h.got).toEqual([{ type: "answer", value: 7 }]);
    });

    it("say so when they have arrived, but not before", async () => {
      const h = await host();
      const phone = await guest();
      let arrived = 0;
      net.lose = (_url, topic) => topic === topics.up;
      phone.say({ type: "answer", value: 1 }, { key: "answer", life: 600_000, onArrived: () => arrived++ });
      await settle(60_000);
      expect([h.got, arrived]).toEqual([[], 0]);
      net.lose = null;
      await settle(3000);
      expect([answers(h), arrived]).toEqual([[1], 1]);
      await settle(20_000);
      expect(arrived).toBe(1);
    });
  });

  it("is back at once when the network is, however long that has taken", async () => {
    const page = new EventTarget();
    vi.stubGlobal("addEventListener", page.addEventListener.bind(page));
    vi.stubGlobal("removeEventListener", page.removeEventListener.bind(page));
    const h = await host();
    h.say("state", { phase: "buzz" });
    const phone = await guest();
    const calls = () => net.clients.length;
    phone.ways.forEach((way) => net.down.add(way.url));
    phone.ways.forEach((way) => way.cut());
    await settle(60_000);
    expect(phone.status.at(-1)).toBe("error");
    // between two of its attempts, …
    const before = calls();
    while (calls() === before) await settle(50);
    await settle(1000);
    net.down.clear();
    expect(phone.status.at(-1)).toBe("error");
    page.dispatchEvent(new Event("online"));
    await settle(50); // … and it doesn't wait for the next one
    expect(phone.status.at(-1)).toBe("connected");
    phone.close();
    h.close();
    await settle();
    const last = calls();
    page.dispatchEvent(new Event("online"));
    await settle(1000);
    expect(calls()).toBe(last);
    vi.unstubAllGlobals();
  });

  it("holds on to the screen for a moment when the host is gone, and shows everything when it is back", async () => {
    const h = await host();
    const tv = await guest();
    h.say("state", { phase: "buzz" });
    h.say("live", { step: 1 });
    await settle();
    h.ways.forEach((way) => net.down.add(way.url));
    h.ways.forEach((way) => way.cut());
    await settle(1500);
    expect(tv.got).toHaveLength(2);
    await settle(3000);
    expect(tv.got.at(-1)).toEqual(["state", null]);
    h.say("live", { step: 2 });
    net.down.clear();
    await settle(20000);
    const back = tv.got.slice(-2); // in any order
    expect(back).toContainEqual(["state", { phase: "buzz" }]);
    expect(back).toContainEqual(["live", { step: 2 }]);
  });

  it("tells everybody at once when it closes, and is silent afterwards", async () => {
    net.delay[SECOND] = 300;
    const h = await host();
    const tv = await guest();
    await settle(1000);
    h.say("state", { phase: "buzz" });
    await settle(50);
    h.close();
    await settle(50);
    expect(tv.got).toEqual([
      ["state", { phase: "buzz" }],
      ["state", null],
    ]);
    expect(h.ways.every((way) => way.ended)).toBe(true);
    await guest(); // asks, but nobody answers any more
    await settle(5000);
    expect(tv.got).toHaveLength(2); // (nor does the slower broker bring it back)
  });

  it("leaves nobody behind who enters and leaves at once", async () => {
    enterRoom({ code: CODE, listen: ["state"] }).close();
    await settle(5000);
    expect(net.clients.filter((client) => client.connected)).toEqual([]);
  });

  describe("pictures", () => {
    const picture = (bytes) => ({ url: "x".repeat(bytes) });

    it("go one way by themselves, and the other only if somebody can't get them otherwise", async () => {
      const h = await host();
      const [first, second] = h.ways;
      const tv = await guest(["present"]);
      net.meet = (client) => (client.deaf = client.url === FIRST);
      const poor = await guest(["present"]);
      h.say("present", picture(300_000));
      await settle(1000);
      expect(tv.got).toHaveLength(1);
      expect([times(first, "present"), times(second, "present")]).toEqual([1, 0]);
      expect(poor.got).toHaveLength(0);
      await settle(9000);
      expect(poor.got).toHaveLength(1);
      expect(times(second, "present")).toBe(1);
      await settle(60000);
      expect(times(first, "present") + times(second, "present")).toBeLessThanOrEqual(3);
    });

    it("never go where they would get us thrown out", async () => {
      net.down.add(FIRST);
      const h = await host();
      const tv = await guest(["present"]);
      h.say("present", picture(1_200_000));
      await settle(60000);
      expect(times(h.ways[1], "present")).toBe(0);
      expect(tv.status.at(-1)).toBe("connected");
    });
  });

  describe("with older versions of the app, which only know the second broker", () => {
    it("tells an old phone everything when it says hello", async () => {
      const h = await host();
      h.say("state", { phase: "buzz" });
      const { default: mqtt } = await import("mqtt");
      const phone = mqtt.connect(SECOND, {});
      const got = [];
      phone.on("message", (_topic, text) => got.push(text && JSON.parse(text)));
      phone.on("connect", () =>
        phone.subscribe([topics.state], {}, () => phone.publish(topics.up, '{"type":"hello"}')),
      );
      await settle();
      expect(got.at(-1)).toMatchObject({ phase: "buzz" });
      phone.publish(topics.up, '{"type":"buzz","deviceId":"d1"}');
      await settle();
      expect(h.got).toEqual([{ type: "buzz", deviceId: "d1" }]);
      h.close();
      await settle();
      expect(got.at(-1)).toBe("");
    });

    it("gets along with an old host, which has no heartbeat", async () => {
      const { default: mqtt } = await import("mqtt");
      const old = mqtt.connect(SECOND, { will: { topic: topics.state, payload: "" } });
      const taps = [];
      const repeat = () => old.publish(topics.state, '{"phase":"buzz"}');
      old.on("message", (_topic, text) => (text === '{"type":"hello"}' ? repeat() : taps.push(JSON.parse(text).type)));
      old.on("connect", () => old.subscribe([topics.up], {}, () => {}));
      await settle();
      const phone = await guest();
      await settle(4000);
      expect(phone.got).toEqual([["state", { phase: "buzz" }]]);
      let arrived = false;
      phone.say({ type: "answer" }, { onArrived: () => (arrived = true) });
      expect(arrived).toBe(true); // (it will never say so)
      const dialled = net.clients.length;
      await settle(120000);
      expect(taps.filter((type) => type === "answer")).toHaveLength(1);
      expect(net.clients).toHaveLength(dialled); // its silence is no reason to worry
      old.cut();
      await settle(5000);
      expect(phone.got.at(-1)).toEqual(["state", null]);
    });
  });
});
