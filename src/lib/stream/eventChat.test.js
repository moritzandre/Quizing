import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { eventMessage, openEventChat } from "./eventChat.js";
import { chatMessage, raidIn, readLine } from "./irc.js";

/* A Twitch of our own: a connection that reports what happens, and an account that may ask for it. */
const NUMBERS = { anna: "5", ben_live: "9", dora: "4", foe: "13" };
let sockets, notes, greeted;
class FakeEvents {
  awake = true;
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    sockets.push(this);
    const session = { id: `s${sockets.length}`, keepalive_timeout_seconds: 30 };
    this.wanted = url.includes("?id="); // (whoever is moved brings along what they want)
    setTimeout(() => {
      this.readyState ||= 1;
      if (!greeted) return;
      this.note("session_welcome", { session });
      setTimeout(() => this.wanted || this.close(4003), 12_400); // Twitch hangs up on whoever wants nothing from it
    }, 10);
    this.pulse = setInterval(() => this.awake && greeted && this.note("session_keepalive", {}), 30_000);
  }
  note(kind, payload, type) {
    const metadata = { message_id: `n${++notes}`, message_type: kind, subscription_type: type };
    this.hear({ metadata, payload });
  }
  hear(note) {
    setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: JSON.stringify(note) }), 10);
  }
  send() {
    throw new Error("4001: nobody may say anything here");
  }
  close(code) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    clearInterval(this.pulse);
    setTimeout(() => this.onclose?.({ code }), 1);
  }
}

let account, answer, asked, clock;
const fine = (...data) => ({ ok: true, status: 200, data });
const no = (status, reason) => ({ ok: false, status, reason, message: "" });
/** What Twitch says when it is in a good mood; a test can put its own `answer` in front. */
const usual = (method, path, query, body) => {
  if (path === "/users")
    return fine(...query.login.filter((l) => NUMBERS[l]).map((login) => ({ id: NUMBERS[login], login })));
  if (path === "/chat/settings")
    return fine({
      broadcaster_id: query.broadcaster_id,
      emote_mode: false,
      follower_mode: true,
      follower_mode_duration: 10,
      slow_mode: false,
      slow_mode_wait_time: null,
      subscriber_mode: false,
      unique_chat_mode: false,
    });
  if (method === "DELETE") return fine();
  if (body.condition.broadcaster_user_id === NUMBERS.foe) return no(403, "unavailable");
  sockets[body.transport.session_id.slice(1) - 1].wanted = true;
  return fine({ id: `${body.condition.broadcaster_user_id}/${body.type}` });
};
function fakeAccount() {
  let who = { id: "1", login: "host", name: "Host" };
  const listeners = new Set();
  return {
    listeners,
    get: () => ({ who }),
    may: ([scope]) => !!who && scope === "user:read:chat",
    subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    become: (next) => ((who = next), listeners.forEach((listener) => listener({ who }))),
    check: vi.fn(),
    helix: async (method, path, query, body) => {
      asked.push({ method, path, query, body, at: clock });
      return answer?.(method, path, query, body) || usual(method, path, query, body);
    },
  };
}
/** All requests for notes: ["5 message", …], and only those for messages, which are what enters a chat. */
const wanted = () =>
  asked
    .filter((a) => a.method === "POST")
    .map(({ body }) => `${body.condition.broadcaster_user_id} ${body.type.slice(13)}`);
const entries = () => asked.filter(({ body }) => body?.type === "channel.chat.message");

const every = (ms, act) => {
  const timer = setInterval(() => act(ms), ms);
  return () => clearInterval(timer);
};
let chat, messages, removed, raids, channels, links;
/** `heard` = what happens as soon as something is told. */
const open = (logins, heard) => {
  const into = (list) => (news) => (list.push(news), heard?.());
  chat = openEventChat(
    logins,
    {
      message: into(messages),
      removed: into(removed),
      raid: (login, r) => into(raids)([login, r]),
      channel: (login, c) => into(channels)([login, c]),
      link: into(links),
    },
    { account, Socket: FakeEvents, every, random: () => 0.5 },
  );
};
const pass = async (ms) => {
  for (let i = 0; i < ms; i += 100) {
    await vi.advanceTimersByTimeAsync(Math.min(100, ms - i));
    clock += 100;
  }
};
const written = ({ id = "m1", source, room = "5", text = "B", ...more } = {}) => ({
  broadcaster_user_id: room,
  chatter_user_id: "7",
  chatter_user_login: "cara",
  chatter_user_name: "Cara",
  message_id: id,
  message: { text, fragments: [{ type: "text", text }] },
  badges: [],
  source_broadcaster_user_id: source ? "5" : null,
  source_message_id: source ?? null,
  source_badges: source ? [] : null,
  ...more,
});
const say = (event, socket = sockets.at(-1)) => socket.note("notification", { event }, "channel.chat.message");
const states = () => channels.map(([login, c]) => [login, c.state]);

beforeEach(() => {
  vi.useFakeTimers();
  [sockets, asked, messages, removed, raids, channels, links] = Array.from({ length: 7 }, () => []);
  [notes, clock, greeted, answer] = [0, 0, true, null];
  account = fakeAccount();
});
afterEach(() => {
  chat?.close();
  vi.useRealTimers();
});

describe("getting in", () => {
  it("asks for the messages first, then for what becomes of them, and speaks like the other reader", async () => {
    open(["anna", "ben_live"]);
    await pass(600);
    expect(sockets.map((s) => s.url)).toEqual(["wss://eventsub.wss.twitch.tv/ws?keepalive_timeout_seconds=30"]);
    expect(entries()[0].body).toEqual({
      type: "channel.chat.message",
      version: "1",
      condition: { broadcaster_user_id: "5", user_id: "1" },
      transport: { method: "websocket", session_id: "s1" },
    });
    expect(wanted().slice(0, 2)).toEqual(["5 message", "9 message"]);
    expect(wanted().filter((w) => w.startsWith("5"))).toEqual([
      "5 message",
      "5 message_delete",
      "5 clear_user_messages",
      "5 clear",
      "5 settings.update",
      "5 notification",
    ]);
    expect(links).toEqual(["connecting", "on"]);
    expect(channels).toEqual([
      ["anna", { state: "on", id: "5", emotesOnly: false, subsOnly: false, followers: 10, slow: 0, unique: false }],
      ["ben_live", expect.objectContaining({ state: "on", id: "9" })],
    ]);
  });

  it("says which channels don't exist, and where the host is banned", async () => {
    open(["anna", "nobody", "foe", "Not a name!"]);
    await pass(600);
    expect(asked[0].query).toEqual({ login: ["anna", "nobody", "foe"] }); // that name would spoil it for the others
    expect(Object.fromEntries(states())).toEqual({
      anna: "on",
      nobody: "missing",
      foe: "banned",
      "Not a name!": "missing",
    });
  });

  it("reads a chat of which nobody has said how it is set, and asks about that once more", async () => {
    const answers = [no(0, "offline"), no(503, "offline")];
    answer = (method, path) => path === "/chat/settings" && answers.shift();
    open(["anna"]);
    await pass(600);
    expect(channels).toEqual([["anna", { state: "on", id: "5" }]]);
    await pass(20_000);
    expect(channels.slice(1)).toEqual([["anna", expect.objectContaining({ state: "on", id: "5", followers: 10 })]]);
  });

  it("doesn't rush: at most eighteen chats in ten seconds, even if it has to start all over", async () => {
    answer = (method, path, query) => path === "/users" && fine(...query.login.map((login) => ({ id: login, login })));
    open(Array.from({ length: 45 }, (_, i) => `c${i}x`));
    await pass(8000);
    sockets[0].close(1006);
    await pass(60_000);
    const times = entries().map((e) => e.at);
    expect(times).toHaveLength(18 + 45);
    times.forEach((at, i) => expect((times[i + 18] ?? Infinity) - at).toBeGreaterThan(10_000));
    expect(new Set(states().filter(([, state]) => state === "on")).size).toBeGreaterThanOrEqual(45);
  });

  it("adds and drops chats on the way", async () => {
    open(["anna"]);
    chat.add("dora"); // before anybody has answered
    await pass(600);
    chat.add("nobody");
    chat.add("ben_live");
    chat.add("ben_live");
    await pass(600);
    expect(entries().map((e) => e.body.condition.broadcaster_user_id)).toEqual(["5", "4", "9"]);
    expect(states().slice(-4)).toEqual([
      ["nobody", "joining"],
      ["ben_live", "joining"],
      ["nobody", "missing"],
      ["ben_live", "on"],
    ]);

    chat.drop("dora");
    expect(asked.filter((a) => a.method === "DELETE").map((a) => a.query.id)).toHaveLength(6);
    // what still comes from there is of no interest
    say(written({ room: "4" }));
    sockets[0].note("notification", { event: { broadcaster_user_id: "4" } }, "channel.chat.clear");
    await pass(100);
    expect([messages, removed]).toEqual([[], []]);
  });

  it("hangs up when there is nothing left to read, and is back when there is", async () => {
    open(["anna", "foe"]);
    await pass(600);
    chat.drop("anna");
    expect(sockets[0].readyState).toBe(3);
    await pass(60_000);
    expect(sockets).toHaveLength(1);
    expect(links).toEqual(["connecting", "on"]);
    chat.add("dora");
    await pass(600);
    expect(states()).toContainEqual(["dora", "on"]);
    expect(links).toEqual(["connecting", "on", "connecting", "on"]);
  });

  it("takes back what comes too late: a chat that was dropped while it was being entered", async () => {
    open(["anna", "dora"]);
    answer = (method, path, query, body) => body?.condition.broadcaster_user_id === "4" && (chat.drop("dora"), null);
    await pass(600);
    expect(asked.filter((a) => a.method === "DELETE").map((a) => a.query.id)).toEqual(["4/channel.chat.message"]);
    expect(states()).toEqual([["anna", "on"]]);
  });
});

describe("when it can't work", () => {
  it("says so once, and never says anything again", async () => {
    account.become(null);
    open(["anna"]);
    expect(links).toEqual(["connecting"]); // (whoever has called doesn't even know `chat` yet)
    await pass(60_000);
    expect(links).toEqual(["connecting", "refused"]);
    expect([sockets, asked]).toEqual([[], []]);
    open(["anna"]);
    chat.close(); // nobody wants to know any more
    await pass(1000);
    expect(links).toEqual(["connecting", "refused", "connecting"]);
  });

  it.each([
    ["the host logs out", () => account.become(null)],
    ["somebody else logs in", () => account.become({ id: "2" })],
    [
      "the host takes the permission back",
      () =>
        sockets[0].note("revocation", {
          subscription: { type: "channel.chat.message", status: "authorization_revoked", condition: {} },
        }),
    ],
  ])("ends when %s", async (_, act) => {
    open(["anna", "ben_live"]);
    await pass(600);
    act();
    await pass(100);
    expect(links).toEqual(["connecting", "on", "refused"]);
    expect(sockets[0].readyState).toBe(3);
    expect(account.listeners.size).toBe(0);
    await pass(60_000);
    expect(links).toHaveLength(3);
  });

  it("is patient with a Twitch that has hiccups, but not for ever", async () => {
    let hiccups = 2;
    answer = () => hiccups-- > 0 && no(0, "offline");
    open(["anna"]);
    await pass(20_000);
    expect(states().at(-1)).toEqual(["anna", "on"]);
    chat.close();

    [links, sockets, asked] = [[], [], []];
    answer = (method) => method === "POST" && no(429, "limit"); // (too many pages have it open, say)
    open(["anna"]);
    await pass(200_000);
    expect(links.filter((link) => link === "refused")).toEqual([links.at(-1)]);
    expect(entries()).toHaveLength(5); // (although Twitch has greeted us time and again)
  });

  it("gives up on a server that never greets", async () => {
    greeted = false;
    open(["anna"]);
    await pass(180_000);
    expect(links.slice(0, 3)).toEqual(["connecting", "lost", "connecting"]);
    expect(links.at(-1)).toBe("refused");
    expect(sockets).toHaveLength(5);
  });
});

describe("listening", () => {
  beforeEach(async () => {
    open(["anna", "ben_live"]);
    await pass(600);
  });

  it("tells of a message exactly what the other reader tells", () => {
    const text = "🎉 Kappa B  😀 LUL 😀";
    const pieces = [
      ["text", "🎉 "],
      ["emote", "Kappa"],
      ["text", " B  😀 "],
      ["emote", "LUL"],
      ["text", " 😀"],
    ].map(([type, piece]) => ({ type, text: piece }));
    const tags = "display-name=Cara;id=m2;room-id=9;user-id=7;emotes=25:2-6/425618:13-15";
    const from = ":cara!cara@cara.tmi.twitch.tv PRIVMSG #anna";
    const copy = "badges=vip/1;source-badges=subscriber/12,moderator/1;source-id=m1;source-room-id=5";
    const event = { id: "m2", room: "9", message: { text, fragments: pieces } };
    const badge = (badge) => ({ set_id: badge.split("/")[0], id: badge.split("/")[1], info: "" });
    const alike = (line, more) =>
      expect(eventMessage(written({ ...event, ...more }))).toEqual(chatMessage(readLine(`@${line}`)));

    alike(`${tags};badges=vip/1 ${from} :${text}`, { badges: [badge("vip/1")] });
    // a copy from another chat, by somebody who is a moderator there
    alike(`${tags};${copy} ${from} :${text}`, {
      badges: [badge("vip/1")],
      source: "m1",
      source_badges: ["subscriber/12", "moderator/1"].map(badge),
    });
    // "/me b", an answer to somebody, what a bot says, and what this app has written itself
    for (const [line, sent] of [
      ["\u0001ACTION b\u0001", { text: "\u0001ACTION b\u0001", fragments: [{ type: "text", text: "b" }] }],
      [
        "@Anna b",
        {
          text: "@Anna b",
          fragments: [
            { type: "mention", text: "@Anna" },
            { type: "text", text: " b" },
          ],
        },
      ],
      ["[Quiz-Bot] Round 2", { text: "[Quiz-Bot] Round 2" }],
    ])
      alike(`display-name=Cara;id=m2;room-id=9;user-id=7;badges=bot-badge/1 ${from} :${line}`, {
        badges: [badge("bot-badge/1")],
        message: sent,
      });
    expect(eventMessage(written({ text: "[Quiz-Bot] Round 2" })).bot).toBe(true);
  });

  it("passes on every message once, however often and in however many chats it comes", async () => {
    say(written({ id: "m1" }));
    say(written({ id: "m2", source: "m1", room: "9" }));
    const twice = { message_id: "same", message_type: "notification", subscription_type: "channel.chat.message" };
    for (let i = 0; i < 2; i++)
      sockets[0].hear({ metadata: twice, payload: { event: written({ id: "m3", text: "C" }) } });
    sockets[0].hear("no note at all");
    await pass(100);
    expect(messages.map((m) => [m.key, m.home, m.text])).toEqual([
      ["m1", "5", "B"],
      ["m3", "5", "C"],
    ]);
  });

  it("hears what moderators take back: a person, a message (by the id of any copy), a whole chat", async () => {
    const note = (type, event) => sockets[0].note("notification", { event }, `channel.chat.${type}`);
    say(written({ id: "m1" }));
    say(written({ id: "m2", source: "m1", room: "9" }));
    note("clear_user_messages", { broadcaster_user_id: "5", target_user_id: "7" });
    note("message_delete", { broadcaster_user_id: "9", target_user_id: "7", message_id: "m2" });
    // (Twitch may say the same thing twice, and by then somebody may have written again)
    const twice = { message_id: "same", message_type: "notification", subscription_type: "channel.chat.clear" };
    for (let i = 0; i < 2; i++) sockets[0].hear({ metadata: twice, payload: { event: { broadcaster_user_id: "5" } } });
    await pass(100);
    expect(removed).toEqual([{ user: "7" }, { key: "m1" }, { channel: "anna" }]);
  });

  it("tells of a raid exactly what the other reader tells, and of none that has gone to a chat next door", async () => {
    const tom = { user_id: "77", user_login: "tom_live", user_name: "Tom", viewer_count: 214, profile_image_url: "" };
    const none = { raid: null, shared_chat_raid: null, source_broadcaster_user_id: null };
    for (const event of [
      { notice_type: "raid", raid: tom },
      { notice_type: "sub", sub: { sub_tier: "1000" } },
      { notice_type: "unraid", unraid: {} },
      { notice_type: "shared_chat_raid", shared_chat_raid: tom, source_broadcaster_user_id: "9" },
      { notice_type: "raid", raid: {} },
    ])
      sockets[0].note(
        "notification",
        { event: { broadcaster_user_id: "5", chatter_user_id: "77", ...none, ...event } },
        "channel.chat.notification",
      );
    await pass(100);
    const line =
      "@msg-id=raid;msg-param-displayName=Tom;msg-param-login=tom_live;msg-param-viewerCount=214;room-id=5;user-id=77";
    expect(raids).toEqual([["anna", raidIn(readLine(`${line} :tmi.twitch.tv USERNOTICE #anna`))]]);
    expect(raids[0][1]).toEqual({ user: "77", login: "tom_live", name: "Tom", many: 214 });
  });

  it("follows the settings of a chat, and hears when the host is banned in one", async () => {
    const set = { broadcaster_user_id: "5", emote_mode: true, slow_mode: true, slow_mode_wait_time_seconds: 30 };
    for (const more of [{ follower_mode: false }, { follower_mode: true, follower_mode_duration_minutes: 10 }])
      sockets[0].note("notification", { event: { ...set, ...more } }, "channel.chat_settings.update");
    await pass(100);
    const now = { state: "on", id: "5", emotesOnly: true, subsOnly: false, slow: 30, unique: false };
    expect(channels.slice(-2)).toEqual([
      ["anna", { ...now, followers: -1 }],
      ["anna", { ...now, followers: 10 }],
    ]);
    const subscription = { status: "chat_user_banned", condition: { broadcaster_user_id: "9", user_id: "1" } };
    for (const type of ["channel.chat.message", "channel.chat.clear"])
      sockets[0].note("revocation", { subscription: { ...subscription, type } });
    await pass(100);
    expect(states().slice(-2)).toEqual([
      ["anna", "on"],
      ["ben_live", "banned"],
    ]);
    expect(links).toEqual(["connecting", "on"]);
  });
});

describe("staying in", () => {
  it("moves without a gap when Twitch wants it, and doesn't ask for everything again", async () => {
    open(["anna"]);
    await pass(600);
    const before = asked.length;
    const url = "wss://eventsub.wss.twitch.tv?id=x&challenge=y";
    sockets[0].note("session_reconnect", { session: { id: "s1", reconnect_url: url } });
    await pass(15);
    expect(sockets[1].url).toBe(url);
    say(written({ id: "m1" }), sockets[0]); // until the other one is in
    await pass(100);
    say(written({ id: "m1" }), sockets[1]);
    say(written({ id: "m2" }), sockets[1]);
    chat.add("dora");
    await pass(1500);
    say(written({ id: "m3" }), sockets[0]); // (it was still on its way there)
    await pass(2500);
    expect(messages.map((m) => m.key)).toEqual(["m1", "m2", "m3"]);
    expect(sockets.map((s) => s.readyState)).toEqual([3, 1]);
    expect(asked.slice(before).every((a) => a.path === "/users" || JSON.stringify(a).includes('"4"'))).toBe(true);
    expect(entries().at(-1).body.transport.session_id).toBe("s2");
    await pass(30_000);
    expect(sockets).toHaveLength(2);
  });

  it("moves on in the middle of a move, and starts all over when nobody is where it should go", async () => {
    const move = (from, id) =>
      from.note("session_reconnect", { session: { reconnect_url: `wss://eventsub.wss.twitch.tv/ws?id=${id}` } });
    open(["anna"]);
    await pass(600);
    asked = [];
    move(sockets[0], "x");
    move(sockets[0], "x"); // (Twitch may say everything twice)
    await pass(100);
    move(sockets[1], "y");
    await pass(100);
    for (const socket of sockets) say(written({ id: "m1" }), socket);
    await pass(5000);
    expect(sockets.map((s) => s.readyState)).toEqual([3, 3, 1]);
    expect(asked).toEqual([]);

    greeted = false;
    move(sockets[2], "z");
    await pass(14_000);
    say(written({ id: "m2" }), sockets[2]); // until somebody greets, the old one goes on
    await pass(100);
    greeted = true;
    await pass(6000);
    expect(messages.map((m) => m.key)).toEqual(["m1", "m2"]);
    expect(sockets.map((s) => s.readyState)).toEqual([3, 3, 3, 3, 1]);
    expect(entries().map((e) => e.body.transport.session_id)).toEqual(["s5"]);
    expect(links.at(-1)).toBe("on");
  });

  it("goes nowhere else, whoever says so", async () => {
    open(["anna"]);
    await pass(600);
    for (const reconnect_url of ["wss://evil.example/?twitch.tv/", "wss://twitch.tv:443@evil.example/", undefined]) {
      sockets.at(-1).note("session_reconnect", { session: { reconnect_url } });
      await pass(600);
      expect(sockets.at(-1).url).toBe(sockets[0].url);
      expect(states().at(-1)).toEqual(["anna", "on"]);
    }
  });

  it("asks for everything again after a break, and for the chats that are wanted by then", async () => {
    open(["anna", "ben_live"]);
    await pass(600);
    sockets[0].close(1006);
    await pass(5);
    expect(links.at(-1)).toBe("lost");
    chat.drop("anna");
    chat.add("dora");
    asked = [];
    await pass(2500);
    expect(links).toEqual(["connecting", "on", "lost", "connecting", "on"]);
    expect(entries().map((e) => e.body.condition.broadcaster_user_id)).toEqual(["4", "9"]);
    expect(entries()[0].body.transport.session_id).toBe("s2");
  });

  it("isn't confused when an answer gets lost, or comes when the connection it was for is gone", async () => {
    // 409 = Twitch had heard it all the same
    const answers = [
      no(0, "offline"),
      no(409, "failed"),
      new Promise((go) => setTimeout(go, 20_000, no(400, "failed"))),
    ];
    answer = (method, path, query, body) => body?.type === "channel.chat.message" && answers.shift();
    open(["anna"]);
    await pass(10_000);
    expect(states()).toEqual([["anna", "on"]]);
    chat.add("dora");
    await pass(600);
    sockets[0].close(1006);
    await pass(60_000);
    expect(states().slice(1)).toEqual([
      ["dora", "joining"],
      ["anna", "on"],
      ["dora", "on"],
    ]);
    expect(entries().map((e) => `${e.body.transport.session_id} ${e.body.condition.broadcaster_user_id}`)).toEqual([
      "s1 5",
      "s1 5",
      "s1 4",
      "s2 5",
      "s2 4",
    ]);
  });

  it("notices a dead line, but doesn't take a quiet chat for one", async () => {
    open(["anna"]);
    await pass(600);
    await pass(10 * 60_000);
    expect(sockets).toHaveLength(1);
    sockets[0].awake = false;
    await pass(45_000);
    expect(sockets).toHaveLength(2);
    expect(links.slice(-3)).toEqual(["lost", "connecting", "on"]);
  });

  it("never gives up on a network that was there before", async () => {
    open(["anna"]);
    await pass(600);
    greeted = false;
    sockets[0].close(1006);
    await pass(300_000);
    // the connection may be back before anybody answers
    greeted = true;
    answer = () => no(0, "offline");
    await pass(200_000);
    channels.length = 0;
    answer = null;
    await pass(60_000);
    expect(links.at(-1)).toBe("on");
    expect(states()).toEqual([["anna", "on"]]);
  });

  it("leaves nothing behind when it is closed, not even in the middle of a move", async () => {
    open(["anna"]);
    await pass(600);
    sockets[0].note("session_reconnect", { session: { reconnect_url: "wss://eventsub.wss.twitch.tv/ws?id=x" } });
    await pass(12);
    expect(sockets).toHaveLength(2);
    chat.close();
    const told = [links.length, channels.length, asked.length];
    chat.add("dora");
    await pass(120_000);
    expect(sockets.map((s) => s.readyState)).toEqual([3, 3]);
    expect([links.length, channels.length, asked.length]).toEqual(told);
    expect(account.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("falls silent at once when it is closed in the middle of a word", async () => {
    for (const nth of [2, 3, 4, 5]) {
      [sockets, links, channels, messages] = [[], [], [], []];
      const told = () => links.length + channels.length + messages.length;
      open(["nobody", "anna", "nothing"], () => told() === nth && chat.close());
      await pass(600);
      if (sockets[0]?.readyState === 1) say(written());
      await pass(60_000);
      expect(told()).toBe(nth);
      expect(sockets.filter((s) => s.readyState !== 3)).toEqual([]);
      expect(vi.getTimerCount()).toBe(0);
    }
  });
});
