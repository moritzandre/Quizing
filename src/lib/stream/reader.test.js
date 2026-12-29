import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { openReader } from "./reader.js";

/* Two readers of our own: they do what they are told, and a test says what happens to them. */
let lines;
const reader = (kind) => (logins, on, how) => {
  const line = {
    kind,
    on,
    how,
    chats: new Set(logins),
    open: true,
    add: (login) => (line.chats.add(login), on.channel(login, { state: "joining" })),
    drop: (login) => line.chats.delete(login),
    close: () => (line.open = false),
  };
  lines.push(line);
  on.link("connecting"); // both say so before anybody has got them
  return line;
};
const last = (kind) => lines.findLast((line) => line.kind === kind);
const plain = () => last("plain");
const signed = () => last("signed");
/** Who is reading what right now. */
const reading = () => lines.filter(({ open }) => open).map(({ kind, chats }) => `${kind}: ${[...chats].join(", ")}`);
/** It is connected, and in all its chats. `but` = in some of them things are different. */
const getIn = (line, but = {}) => {
  line.on.link("on");
  for (const login of line.chats) line.on.channel(login, { state: but[login] ?? "on" });
};

const HOST = { id: "1" };
let who, listeners, chat, news, heard;
const account = {
  get: () => ({ who }),
  may: ([scope]) => !!who && scope === "user:read:chat",
  subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
};
const become = (next) => ((who = next), listeners.forEach((listener) => listener({ who })));
const every = (ms, act) => {
  const timer = setInterval(() => act(ms), ms);
  return () => clearInterval(timer);
};
const open = (...logins) => {
  chat = openReader(
    logins,
    {
      message: ({ key }) => heard.push(key),
      removed: ({ user }) => heard.push(`without ${user}`),
      raid: (login, { name }) => heard.push(`${name} at ${login}`),
      channel: (login, { state }) => news.push(`${login} ${state}`),
      link: (state) => news.push(state),
    },
    { account, anonymous: reader("plain"), official: reader("signed"), every, Socket: "a socket" },
  );
};
const pass = (seconds) => vi.advanceTimersByTime(seconds * 1000);
/** What has been told since the last time. */
const told = () => news.splice(0);

beforeEach(() => {
  vi.useFakeTimers();
  [lines, news, heard, listeners, who] = [[], [], [], new Set(), null];
});
afterEach(() => vi.useRealTimers());

describe("whichever way works", () => {
  it("does without the account as long as nobody has logged in", () => {
    open("anna", "ben");
    getIn(plain());
    expect(told()).toEqual(["connecting", "on", "anna on", "ben on"]);
    plain().on.message({ key: "m1" });
    plain().on.removed({ user: "7" });
    expect(heard).toEqual(["m1", "without 7"]);
    plain().on.link("refused"); // Twitch has shut that door: that has to be said
    pass(60);
    expect(told()).toEqual(["refused"]);
    expect(reading()).toEqual(["plain: anna, ben"]);
    expect(plain().how).toEqual({ every, Socket: "a socket" });
  });

  it("tells of a raid, with the account as well as without it", () => {
    open("anna");
    plain().on.raid("anna", { name: "Tom" });
    become(HOST);
    signed().on.raid("anna", { name: "Eva" });
    expect(heard).toEqual(["Tom at anna", "Eva at anna"]);
  });

  it("only uses the account if somebody is logged in from the start", () => {
    who = HOST;
    open("anna", "ben");
    getIn(signed());
    pass(60);
    expect(told()).toEqual(["connecting", "on", "anna on", "ben on"]);
    expect(lines).toHaveLength(1);
    expect(signed().how).toEqual({ account, every, Socket: "a socket" });
  });

  it("changes over in the middle of a show, and nobody notices", () => {
    open("anna", "ben");
    getIn(plain());
    told();
    become(HOST);
    signed().on.link("on");
    signed().on.channel("anna", { state: "on" });
    for (const key of ["m1", "m2"]) for (const line of lines) line.on.message({ key });
    expect(heard).toEqual(["m1", "m2"]);
    pass(60);
    expect(reading()).toEqual(["plain: anna, ben", "signed: anna, ben"]); // not in every chat yet
    signed().on.channel("ben", { state: "on" });
    pass(2);
    expect(reading()).toHaveLength(2); // something may still be on its way
    pass(3);
    expect(reading()).toEqual(["signed: anna, ben"]);
    expect(told()).toEqual([]);
  });

  it("reads a chat in which the host is banned without the account", () => {
    who = HOST;
    open("anna", "foe");
    getIn(signed(), { foe: "banned" });
    expect(reading()).toEqual(["signed: anna, foe", "plain: foe"]);
    expect(told()).toEqual(["connecting", "on", "anna on"]);
    getIn(plain());
    plain().on.link("lost"); // the other chats are still being read
    expect(told()).toEqual(["foe on", "foe joining"]);
    chat.drop("foe");
    expect(reading()).toEqual(["signed: anna"]);
  });

  it("goes on without the account when the log-in is over, and with the next one", () => {
    who = HOST;
    open("anna");
    getIn(signed());
    told();
    become(null);
    signed().close();
    signed().on.link("refused");
    expect(reading()).toEqual(["plain: anna"]);
    getIn(plain());
    expect(told()).toEqual(["connecting", "anna joining", "on", "anna on"]);
    become(HOST);
    expect(reading()).toEqual(["plain: anna", "signed: anna"]);
  });

  it("starts again for somebody else, but doesn't knock twice for the same person", () => {
    who = HOST;
    open("anna");
    const refuse = () => (signed().close(), signed().on.link("refused"));
    who = { id: "2" };
    refuse();
    expect(reading()).toEqual(["signed: anna"]);
    refuse(); // it doesn't work here at all
    become(who);
    pass(60);
    expect(reading()).toEqual(["plain: anna"]);
    expect(lines).toHaveLength(3);
  });

  it("gets help when the account's reader has been away for a while, and only for as long as that", () => {
    who = HOST;
    open("anna");
    getIn(signed());
    signed().on.link("lost");
    pass(5);
    expect(reading()).toEqual(["signed: anna"]); // it is usually back within a second or two
    pass(5);
    expect(reading()).toEqual(["signed: anna", "plain: anna"]);
    getIn(plain());
    expect(told()).toEqual([
      ...["connecting", "on", "anna on"],
      ...["lost", "connecting", "anna joining"],
      ...["on", "anna on"],
    ]);
    getIn(signed());
    pass(5);
    expect(reading()).toEqual(["signed: anna"]);
    expect(told()).toEqual([]);
  });

  it("adds and drops chats wherever they are read, and leaves nothing behind", () => {
    open("anna");
    become(HOST);
    told();
    chat.add("dora");
    chat.add("dora");
    expect(reading()).toEqual(["plain: anna, dora", "signed: anna, dora"]);
    expect(told()).toEqual(["dora joining"]);
    chat.drop("anna");
    chat.drop("nobody");
    expect(reading()).toEqual(["plain: dora", "signed: dora"]);
    chat.close();
    chat.add("ben");
    become(null);
    pass(60);
    expect(reading()).toEqual([]);
    expect([listeners.size, vi.getTimerCount()]).toEqual([0, 0]);
    expect(told()).toEqual([]);
  });
});
