import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { openChat } from "./chatLink.js";

/* A Twitch of our own: greets, lets people into chats, knows a channel that doesn't exist and one that is suspended. */
let sockets = [];
class FakeTwitch {
  greeting = [":tmi.twitch.tv CAP * ACK :twitch.tv/tags twitch.tv/commands", ":tmi.twitch.tv 001 x :Welcome, GLHF!"];
  awake = true;
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    sockets.push(this);
    setTimeout(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      this.onopen?.();
    }, 10);
  }
  send(line) {
    if (this.readyState !== 1) throw new Error("not open");
    this.sent.push(line);
    if (!this.awake) return;
    if (line.startsWith("NICK")) this.say(...this.greeting);
    if (line.startsWith("PING")) this.say(":tmi.twitch.tv PONG tmi.twitch.tv :still-there");
    if (line.startsWith("JOIN"))
      for (const c of line.slice(5).split(",")) {
        if (c === "#nobody") continue;
        else if (c === "#gone")
          this.say(
            `@msg-id=msg_channel_suspended :tmi.twitch.tv NOTICE ${c} :This channel does not exist or has been suspended.`,
          );
        else
          this.say(
            `@emote-only=0;followers-only=10;r9k=0;room-id=${c.length};slow=0;subs-only=0 :tmi.twitch.tv ROOMSTATE ${c}`,
          );
      }
  }
  say(...lines) {
    setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: `${lines.join("\r\n")}\r\n` }), 10);
  }
  close(code) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.code = code;
    setTimeout(() => this.onclose?.({ code }), 1);
  }
}

const every = (ms, act) => {
  const timer = setInterval(() => act(ms), ms);
  return () => clearInterval(timer);
};
let chat, messages, removed, raids, channels, links;
const open = (logins, Socket = FakeTwitch) => {
  chat = openChat(
    logins,
    {
      message: (m) => messages.push(m),
      removed: (r) => removed.push(r),
      raid: (login, r) => raids.push([login, r]),
      channel: (login, c) => channels.push([login, c]),
      link: (s) => links.push(s),
    },
    { Socket, every, random: () => 0.5 },
  );
};
const pass = (ms) => vi.advanceTimersByTimeAsync(ms);
const line = ({ id = "m1", key = id, room = "5", home = room, user = "7", text = "B" } = {}) =>
  `@badges=;display-name=Cara;id=${id};room-id=${room};source-id=${key};source-room-id=${home};tmi-sent-ts=5;user-id=${user} :cara!cara@cara.tmi.twitch.tv PRIVMSG #anna :${text}`;

beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  messages = [];
  removed = [];
  raids = [];
  channels = [];
  links = [];
});
afterEach(() => {
  chat?.close();
  vi.useRealTimers();
});

describe("getting in", () => {
  it("needs no account, and enters all chats at once", async () => {
    open(["anna", "ben_live"]);
    await pass(100);
    expect(sockets[0].url).toBe("wss://irc-ws.chat.twitch.tv:443");
    expect(sockets[0].sent).toEqual([
      "CAP REQ :twitch.tv/tags twitch.tv/commands",
      expect.stringMatching(/^NICK justinfan\d{5}$/),
      "JOIN #anna,#ben_live",
    ]);
    expect(links).toEqual(["connecting", "on"]);
    expect(channels).toEqual([
      ["anna", { state: "on", id: "5", emotesOnly: false, subsOnly: false, followers: 10, slow: 0, unique: false }],
      ["ben_live", expect.objectContaining({ state: "on", id: "9" })],
    ]);
  });

  it("says which channels don't exist or are suspended", async () => {
    open(["anna", "nobody", "gone"]);
    await pass(100);
    expect(channels.map(([login, c]) => [login, c.state])).toEqual([
      ["anna", "on"],
      ["gone", "suspended"],
    ]);
    await pass(9000);
    expect(channels.at(-1)).toEqual(["nobody", { state: "missing" }]);
    expect(channels.filter(([, c]) => c.state === "missing")).toHaveLength(1);
  });

  it("doesn't rush in with more than twenty chats at once", async () => {
    open(Array.from({ length: 45 }, (_, i) => `c${i}x`));
    const joined = () => sockets[0].sent.filter((l) => l.startsWith("JOIN")).map((l) => l.split(",").length);
    await pass(5000);
    expect(joined()).toEqual([20]);
    await pass(10_000);
    expect(joined()).toEqual([20, 20]);
    await pass(10_000);
    expect(joined()).toEqual([20, 20, 5]);
  });

  it("adds and drops chats on the way", async () => {
    open(["anna"]);
    chat.add("early"); // before the greeting: goes in with the others
    await pass(100);
    expect(sockets[0].sent.at(-1)).toBe("JOIN #anna,#early");
    chat.add("dora");
    chat.add("dora");
    await pass(50);
    expect(sockets[0].sent.filter((l) => l === "JOIN #dora")).toHaveLength(1);
    expect(channels.at(-1)).toEqual(["dora", expect.objectContaining({ state: "on" })]);
    chat.add("nobody");
    await pass(9000);
    expect(channels.at(-1)).toEqual(["nobody", { state: "missing" }]);
    chat.drop("dora");
    expect(sockets[0].sent.at(-1)).toBe("PART #dora");
    // what still comes from there doesn't bring it back
    const told = channels.length;
    sockets[0].say("@slow=5 :tmi.twitch.tv ROOMSTATE #dora");
    await pass(50);
    expect(channels).toHaveLength(told);
  });

  it("says so when Twitch doesn't want anybody without an account, and doesn't storm the door", async () => {
    class Shut extends FakeTwitch {
      greeting = [":tmi.twitch.tv NOTICE * :Login unsuccessful"];
    }
    open(["anna"], Shut);
    await pass(100);
    expect(links).toEqual(["connecting", "refused"]);
    await pass(60_000);
    expect(sockets.length).toBeLessThan(8); // after 1, 2, 4, 8, 16, 30 s
    expect(links.at(-1)).toMatch(/refused|connecting/);
  });
});

describe("listening", () => {
  beforeEach(async () => {
    open(["anna", "ben_live"]);
    await pass(100);
  });

  it("passes on every message once, however many chats it is in", async () => {
    sockets[0].say(
      line({ id: "m1" }),
      line({ id: "m2", key: "m1", room: "9", home: "5" }),
      line({ id: "m3", text: "C" }),
    );
    await pass(50);
    expect(messages.map((m) => [m.key, m.home, m.text])).toEqual([
      ["m1", "5", "B"],
      ["m3", "5", "C"],
    ]);
  });

  it("hears what moderators take back: a person, a message (by the id of any copy), a whole chat", async () => {
    sockets[0].say(line({ id: "m1" }), line({ id: "m2", key: "m1", room: "9", home: "5" }));
    sockets[0].say(
      "@ban-duration=350;room-id=5;target-user-id=7;tmi-sent-ts=6 :tmi.twitch.tv CLEARCHAT #anna :cara",
      "@login=cara;room-id=;target-msg-id=m2;tmi-sent-ts=6 :tmi.twitch.tv CLEARMSG #ben_live :B",
      "@room-id=5;tmi-sent-ts=6 :tmi.twitch.tv CLEARCHAT #anna",
    );
    await pass(50);
    expect(removed).toEqual([{ user: "7" }, { key: "m1" }, { channel: "anna" }]);
  });

  it("hears of a raid, in the chat that it has come into", async () => {
    const notice = (kind, room, more = "") =>
      `@${more}display-name=Tom;login=tom_live;msg-id=${kind};msg-param-displayName=Tom;msg-param-login=tom_live;msg-param-viewerCount=214;room-id=${room};user-id=77 :tmi.twitch.tv USERNOTICE #${room === "5" ? "anna" : "ben_live"}`;
    sockets[0].say(
      notice("sub", "5"),
      notice("raid", "5"),
      // (the chats of the two are joined, so everybody at Ben's hears of it as well)
      notice("sharedchatnotice", "9", "source-msg-id=raid;source-room-id=5;"),
    );
    await pass(50);
    expect(raids).toEqual([["anna", { user: "77", login: "tom_live", name: "Tom", many: 214 }]]);
    expect(messages).toEqual([]);
  });

  it("can't be told so by somebody who writes such a line into the chat", async () => {
    sockets[0].say(line({ text: ":tmi.twitch.tv CLEARCHAT #anna :ben" }), line({ id: "m9", text: "PING :x" }));
    sockets[0].say(line({ id: "m10", text: "@msg-id=raid;msg-param-login=ben :tmi.twitch.tv USERNOTICE #anna" }));
    await pass(50);
    expect([removed, raids]).toEqual([[], []]);
    expect(messages).toHaveLength(3);
    expect(sockets[0].sent.filter((l) => l.startsWith("PONG"))).toEqual([]);
  });

  it("follows the settings of a chat", async () => {
    sockets[0].say("@emote-only=1;room-id=5 :tmi.twitch.tv ROOMSTATE #anna");
    await pass(50);
    expect(channels.at(-1)).toEqual([
      "anna",
      expect.objectContaining({ state: "on", emotesOnly: true, followers: 10 }),
    ]);
  });

  it("answers when it is asked whether it is still there", async () => {
    sockets[0].say("PING :tmi.twitch.tv");
    await pass(50);
    expect(sockets[0].sent.at(-1)).toBe("PONG :tmi.twitch.tv");
  });
});

describe("staying in", () => {
  it("moves on without a gap when the server is about to be serviced", async () => {
    open(["anna"]);
    await pass(100);
    sockets[0].say(":tmi.twitch.tv RECONNECT");
    await pass(200);
    expect(sockets).toHaveLength(2);
    expect(sockets[1].sent.at(-1)).toBe("JOIN #anna");
    expect(sockets[0].readyState).toBe(1); // still listening
    sockets[0].say(line({ id: "m3" }), line({ id: "m4" }));
    sockets[1].say(line({ id: "m3" }));
    await pass(50);
    expect(messages.map((m) => m.key)).toEqual(["m3", "m4"]);
    await pass(3500);
    expect(sockets.map((s) => s.readyState)).toEqual([3, 1]);
    await pass(60_000);
    expect(sockets).toHaveLength(2); // nobody dials again because of the old one
  });

  it("dials again after a break, and enters the chats that are wanted by then", async () => {
    open(["anna", "ben_live"]);
    await pass(100);
    sockets[0].close(1006);
    await pass(5);
    expect(links.at(-1)).toBe("lost");
    chat.drop("anna");
    chat.add("dora");
    await pass(1500);
    expect(links).toEqual(["connecting", "on", "lost", "connecting", "on"]);
    expect(sockets[1].sent.at(-1)).toBe("JOIN #ben_live,#dora");
  });

  it("notices a dead line, but doesn't take a quiet chat for one", async () => {
    open(["anna"]);
    await pass(100);
    await pass(10 * 60_000);
    expect(sockets).toHaveLength(1);
    expect(sockets[0].sent.filter((l) => l.startsWith("PING")).length).toBeGreaterThan(5);
    sockets[0].awake = false;
    await pass(100_000);
    expect(sockets.length).toBeGreaterThan(1);
    expect(links.slice(-3)).toEqual(["lost", "connecting", "on"]);
  });

  it("doesn't stay deaf when the computer wakes up", async () => {
    open(["anna"]);
    await pass(1000);
    vi.setSystemTime(Date.now() + 600_000);
    await pass(20_000);
    expect(sockets).toHaveLength(1); // (the line has survived it)
    expect(sockets[0].sent.at(-1)).toBe("PING :still-there");
    sockets[0].awake = false;
    vi.setSystemTime(Date.now() + 600_000);
    await pass(17_000);
    expect(sockets).toHaveLength(2);
    expect(links.at(-1)).toBe("on");
  });

  it("gives up on a server that never greets", async () => {
    class Mute extends FakeTwitch {
      greeting = [""];
      awake = false;
    }
    open(["anna"], Mute);
    await pass(25_000);
    expect(links.slice(0, 2)).toEqual(["connecting", "lost"]);
  });

  it("leaves nothing behind when it is closed, not even in the middle of a move", async () => {
    open(["anna"]);
    await pass(100);
    sockets[0].say(":tmi.twitch.tv RECONNECT");
    await pass(15);
    expect(sockets).toHaveLength(2);
    chat.close();
    await pass(100);
    expect(sockets.map((s) => s.readyState)).toEqual([3, 3]);
    const told = [links.length, channels.length];
    await pass(120_000);
    expect(sockets).toHaveLength(2);
    expect([links.length, channels.length]).toEqual(told);
  });
});
