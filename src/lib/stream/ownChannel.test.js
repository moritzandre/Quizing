import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { adNews, openChannel } from "./ownChannel.js";

/* What Twitch answers, one answer per question; everything it was asked is kept, with the second it came in. */
let asked, answers, who, channel, begin;
const fine = (...data) => ({ ok: true, status: 200, data });
const REASONS = { 400: "failed", 401: "scope", 403: "unavailable", 404: "failed", 429: "limit" };
const no = (status) => ({ ok: false, status, reason: REASONS[status], message: "" });
const helix = async (method, path, query, body) => {
  if (!who) return { ok: false, status: 401, reason: "gone", message: "" };
  asked.push({ to: `${method} ${path}`, query, body, at: Math.round((Date.now() - begin) / 1000) });
  return answers.length ? answers.shift() : fine();
};
const every = (ms, act) => {
  const timer = setInterval(() => act(ms), ms);
  return () => clearInterval(timer);
};
/** The answer to something that may take a while. */
const inTime = async (promise, ms = 1000) => {
  await vi.advanceTimersByTimeAsync(ms);
  return Promise.race([promise, Promise.resolve("still waiting")]);
};
const sent = { is_sent: true, message_id: "m", drop_reason: null };
const unnamed = (n) => `Player ${n}`;
let kept; // what is left of a page that is loaded anew
const memory = { read: () => kept, write: (news) => (kept = JSON.parse(JSON.stringify({ ...kept, ...news }))) };
const load = () => (channel = openChannel({ get: () => ({ who }), helix, memory }, { every, unnamed }));

beforeEach(() => {
  vi.useFakeTimers();
  [asked, answers, who, begin, kept] = [[], [], { id: "1" }, Date.now(), null];
  load();
});
afterEach(() => vi.useRealTimers());

describe("a message", () => {
  it("goes into the host's own chat, and says who writes", async () => {
    answers = [fine(sent), fine()];
    expect(await channel.say(" Round 2\nof 6 ")).toEqual({ ok: true });
    expect(await channel.announce("The end")).toEqual({ ok: true });
    expect(asked).toEqual([
      {
        to: "POST /chat/messages",
        query: {},
        body: { broadcaster_id: "1", sender_id: "1", message: "[Quiz-Bot] Round 2 of 6" },
        at: 0,
      },
      {
        to: "POST /chat/announcements",
        query: { broadcaster_id: "1", moderator_id: "1" },
        body: { message: "[Quiz-Bot] The end" },
        at: 0,
      },
    ]);
  });

  it("isn't sent if Twitch has dropped it, even though it says 200", async () => {
    answers = [fine({ is_sent: false, drop_reason: { code: "automod_held", message: "…" } })];
    expect(await channel.say("Hello")).toEqual({ ok: false, reason: "dropped", why: "automod_held" });
    answers = [fine()];
    expect(await inTime(channel.say("Hello"), 2000)).toEqual({ ok: false, reason: "dropped", why: "" });
  });

  it("is worth reading even if it can't be pinned", async () => {
    answers = [no(400), fine(sent)];
    expect(await channel.say("Hello", { pin: true })).toEqual({ ok: true });
    expect(asked.map(({ body }) => body.pin)).toEqual([true, undefined]);
  });

  it("waits for the one before, but nobody waits for long", async () => {
    answers = Array(20).fill(fine(sent));
    const all = Array.from({ length: 10 }, () => channel.say("Hello"));
    const loud = Promise.all([channel.announce("One"), channel.announce("Two")]);
    await vi.advanceTimersByTimeAsync(30_000);
    const results = await Promise.all(all);
    expect(results.map((r) => r.reason ?? "sent")).toEqual([...Array(7).fill("sent"), ...Array(3).fill("limit")]);
    const times = asked.filter(({ to }) => to === "POST /chat/messages").map(({ at }) => at);
    expect(times).toHaveLength(7);
    times.slice(1).forEach((at, i) => expect(at - times[i]).toBeGreaterThanOrEqual(1));
    expect(await loud).toEqual([{ ok: true }, { ok: true }]);
    const [one, two] = asked.filter(({ to }) => to.endsWith("announcements")).map(({ at }) => at);
    expect(two - one).toBeGreaterThanOrEqual(2);
  });

  it("isn't sent without words, nor without anybody who is logged in", async () => {
    expect(await channel.say("  ")).toEqual({ ok: false, reason: "failed" });
    who = null;
    expect(await channel.say("Hello")).toEqual({ ok: false, reason: "gone" });
    expect(await channel.announce("Hello")).toEqual({ ok: false, reason: "gone" });
    expect(await channel.nextAd()).toEqual({ ok: false, reason: "gone" });
    expect(asked).toEqual([]);
  });
});

describe("a clip", () => {
  const made = fine({ id: "Slug", edit_url: "https://www.twitch.tv/host/clip/Slug" });
  const ready = fine({ id: "Slug", url: "https://clips.twitch.tv/Slug" });

  it("is there when Twitch has made it, and pressing twice doesn't make two", async () => {
    answers = [made, fine(), fine(), ready];
    const [first, second] = [channel.makeClip("The finale"), channel.makeClip("The finale")];
    await vi.advanceTimersByTimeAsync(20_000);
    const clip = { ok: true, url: "https://clips.twitch.tv/Slug", edit: "https://www.twitch.tv/host/clip/Slug" };
    expect(await Promise.all([first, second])).toEqual([clip, clip]);
    expect(asked[0].query).toEqual({ broadcaster_id: "1", duration: 45, title: "The finale" });
    expect(asked.map(({ to, at }) => [to, at])).toEqual([
      ["POST /clips", 0],
      ["GET /clips", 5],
      ["GET /clips", 10],
      ["GET /clips", 15],
    ]);
  });

  it("does without its title if that is the problem", async () => {
    answers = [no(400), made, ready];
    expect(await inTime(channel.makeClip("Rude"), 6000)).toMatchObject({ ok: true });
    expect(asked[1].query).toEqual({ broadcaster_id: "1", duration: 45 });
  });

  it.each([
    ["the channel isn't live", [no(404)], "notLive"],
    ["clips are switched off", [no(403)], "unavailable"],
    ["nothing has come of it within a minute", [made], "failed"],
  ])("says so when %s", async (_, given, reason) => {
    answers = given;
    expect(await inTime(channel.makeClip(), 65_000)).toEqual({ ok: false, reason });
  });

  it("leads nowhere but to Twitch", async () => {
    answers = [fine({ id: "x", edit_url: "javascript:alert(1)" }), fine({ url: "https://twitch.tv.example/x" })];
    expect(await inTime(channel.makeClip(), 6000)).toEqual({ ok: true, url: "", edit: "" });
  });
});

describe("the next ad break", () => {
  it.each([
    [
      { next_ad_at: 1_800_000_000, last_ad_at: 1_799_996_400, duration: 90 },
      { at: 1_800_000_000_000, last: 1_799_996_400_000, seconds: 90 },
    ],
    [
      { next_ad_at: "2027-01-15T08:00:00Z", last_ad_at: "2027-01-15T07:00:00Z", duration: "60" },
      { at: 1_800_000_000_000, last: 1_799_996_400_000, seconds: 60 },
    ],
    [
      { next_ad_at: 0, last_ad_at: 0, duration: 0 },
      { at: null, last: null, seconds: 0 },
    ],
    [
      { next_ad_at: "", last_ad_at: "" },
      { at: null, last: null, seconds: 0 },
    ],
    [undefined, { at: null, last: null, seconds: 0 }],
  ])("is read out of %j", async (data, expected) => {
    answers = [fine(...(data ? [data] : []))];
    expect(await channel.nextAd()).toEqual({ ok: true, ...expected });
  });

  it("isn't known everywhere", async () => {
    answers = [no(400), no(403)];
    for (let i = 0; i < 2; i++) expect(await channel.nextAd()).toEqual({ ok: false, reason: "unavailable" });
  });

  const MIN = 60_000;
  it.each([
    ["none are planned", { at: null, last: null, seconds: 0 }, "none", 0],
    ["the last ones are over", { at: null, last: 98 * MIN, seconds: 90 }, "none", 0],
    ["they come much later", { at: 130 * MIN, last: 70 * MIN, seconds: 90 }, "later", 30],
    ["they come so soon that nothing long should begin", { at: 104.4 * MIN, last: null, seconds: 90 }, "soon", 4],
    ["they are about to begin", { at: 100 * MIN + 1, last: null, seconds: 90 }, "soon", 1],
    ["they should have begun, and nobody has asked since", { at: 99 * MIN, last: null, seconds: 90 }, "now", 0],
    ["they run", { at: 160 * MIN, last: 99 * MIN, seconds: 90 }, "now", 0],
    ["they should be over, and nobody has asked since", { at: 98 * MIN, last: null, seconds: 90 }, "none", 0],
  ])("can be put into words when %s", (_, ad, is, minutes) => {
    expect(adNews(ad, 100 * MIN)).toEqual({ is, minutes });
  });
});

describe("shout-outs", () => {
  const steps = [];
  const onStep = ({ id, ok, reason, left }) => steps.push([id, ok ? "done" : reason, left.join()]);
  beforeEach(() => (steps.length = 0));

  it("come one after the other, more than two minutes apart, and nobody gets two within the hour", async () => {
    const all = channel.shoutOut(["2", "3", "1", "2", "4"], { onStep });
    const again = channel.shoutOut(["3"], { onStep }); // pressed twice
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(await Promise.all([all, again])).toEqual([{ ok: true }, { ok: true }]);
    expect(asked[0].query).toEqual({ from_broadcaster_id: "1", to_broadcaster_id: "2", moderator_id: "1" });
    expect(steps).toEqual([
      ["2", "done", "3,4"],
      ["3", "done", "4"],
      ["4", "done", ""],
    ]);
    asked.slice(1).forEach(({ at }, i) => expect(at - asked[i].at).toBeGreaterThanOrEqual(121));
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(await channel.shoutOut(["3"])).toEqual({ ok: true });
    expect(asked).toHaveLength(4);
  });

  it("stop when the channel isn't live, and can start at once when it is", async () => {
    answers = [no(400)];
    expect(await channel.shoutOut(["2", "3"], { onStep })).toEqual({ ok: false, reason: "notLive" });
    expect(steps).toEqual([["2", "notLive", "3"]]);
    expect(await channel.shoutOut(["2"], { onStep })).toEqual({ ok: true });
  });

  it("don't stop for good because whoever has asked for one has stumbled over it", async () => {
    const stumble = () => {
      throw new Error("too fast");
    };
    await expect(channel.shoutOut(["2"], { onStep: stumble })).rejects.toThrow("too fast");
    expect(await inTime(channel.shoutOut(["3"], { onStep }), 130_000)).toEqual({ ok: true });
    expect(steps).toEqual([["3", "done", ""]]);
  });

  it("try once more if the host has done one by hand", async () => {
    answers = [no(429), fine(), no(429), no(429), fine()];
    const all = channel.shoutOut(["2", "3", "4"], { onStep });
    expect(await inTime(all, 15 * 60_000)).toEqual({ ok: false, reason: "limit" });
    expect(steps).toEqual([
      ["2", "done", "3,4"],
      ["3", "limit", "4"],
      ["4", "done", ""],
    ]);
  });

  it("can be stopped halfway, and go on later without anybody waiting for longer than Twitch wants", async () => {
    const stop = new AbortController();
    const all = channel.shoutOut(["2", "3", "4"], { onStep, signal: stop.signal });
    await vi.advanceTimersByTimeAsync(60_000);
    stop.abort();
    const later = channel.shoutOut(["2", "3"], { onStep });
    await vi.advanceTimersByTimeAsync(70_000);
    expect(await Promise.all([all, later])).toEqual([{ ok: true }, { ok: true }]);
    expect(asked.map(({ query, at }) => [query.to_broadcaster_id, at])).toEqual([
      ["2", 0],
      ["3", 125],
    ]);
  });

  it("don't go on under somebody else's name", async () => {
    const all = channel.shoutOut(["2", "3"], { onStep });
    await vi.advanceTimersByTimeAsync(60_000);
    who = { id: "7" };
    expect(await inTime(all, 70_000)).toEqual({ ok: false, reason: "gone" });
    expect(asked).toHaveLength(1);
  });
});

describe("a prediction", () => {
  const players = [
    { id: "a", name: "Anna" },
    { id: "b", name: "Ben" },
    { id: "c", name: "Ben" },
    { id: "d", name: "\u200b" },
    { id: "e", name: "\u{1F600}".repeat(20) },
  ];
  const named = ["Anna", "Ben", "Ben (2)", "Player 4", `${"\u{1F600}".repeat(12)}…`];
  const running = (titles, more) => ({
    id: "p1",
    title: "[Quiz-Bot] Who wins the quiz?",
    status: "ACTIVE",
    outcomes: titles.map((title, i) => ({ id: `o${i + 1}`, title })),
    ...more,
  });
  const open = (more) => channel.prediction.open({ show: "s1", title: "Who wins the quiz?", players, ...more });
  const resolve = (winner, more) => channel.prediction.resolve({ show: "s1", players, winner, ...more });
  const settled = () => asked.filter(({ to }) => to === "PATCH /predictions").map(({ body }) => body);

  it("is about the players, and is settled with the one who has won", async () => {
    answers = [
      fine({ id: "old", status: "RESOLVED", outcomes: [] }),
      fine(running(named)),
      fine(running(named)),
      fine(),
    ];
    expect(await open()).toEqual({ ok: true });
    expect(asked[1].body).toEqual({
      broadcaster_id: "1",
      title: "[Quiz-Bot] Who wins the quiz?",
      outcomes: named.map((title) => ({ title })),
      prediction_window: 120,
    });
    expect(await resolve("c")).toEqual({ ok: true });
    expect(settled()).toEqual([{ broadcaster_id: "1", id: "p1", status: "RESOLVED", winning_outcome_id: "o3" }]);
  });

  it("calls the players by number if Twitch doesn't like a name", async () => {
    answers = [fine(), no(400), fine(running([]))];
    expect(await open()).toEqual({ ok: true });
    expect(asked[2].body.outcomes.map(({ title }) => title)).toEqual([1, 2, 3, 4, 5].map(unnamed));
  });

  it.each([
    ["nobody has won", null],
    ["somebody has won who has come later", "f"],
  ])("gives everybody their points back when %s", async (_, winner) => {
    answers = [fine(), fine(running(named)), fine(running(named, { status: "LOCKED" })), fine()];
    await open();
    expect(await resolve(winner)).toEqual({ ok: true });
    expect(settled()).toEqual([{ broadcaster_id: "1", id: "p1", status: "CANCELED" }]);
  });

  it("is found again after the page has been loaded anew, whoever has left since, or has another name now", async () => {
    answers = [fine(), fine(running(named)), fine(running(named)), fine()];
    await open();
    load();
    const later = [
      { id: "c", name: "Benjamin" },
      { id: "f", name: "Late" },
    ];
    expect(await resolve("c", { players: later })).toEqual({ ok: true });
    expect(settled()).toEqual([{ broadcaster_id: "1", id: "p1", status: "RESOLVED", winning_outcome_id: "o3" }]);
  });

  it("is found by the names in it when nothing else is left, because the host has had to log in once more", async () => {
    for (const titles of [named, [1, 2, 3, 4, 5].map(unnamed)]) {
      answers = [fine(running(titles)), fine()];
      expect(await resolve("b", { players: [...players, { id: "f", name: "Late" }] })).toEqual({ ok: true });
      expect(settled().pop()).toMatchObject({ status: "RESOLVED", winning_outcome_id: "o2" });
    }
  });

  it("is never settled with the winner of another show, but given back when that one begins", async () => {
    answers = [fine(), fine(running(named)), fine(running(named)), fine(), fine(running(named, { id: "p2" }))];
    await open();
    expect(await open({ show: "s2" })).toEqual({ ok: true }); // (the first one has ended without Twitch hearing of it)
    expect(settled()).toEqual([{ broadcaster_id: "1", id: "p1", status: "CANCELED" }]);
    expect(asked.at(-1).to).toBe("POST /predictions");
    answers = [fine(running(named, { id: "p2" })), fine(running(named, { id: "p2" })), fine()];
    expect(await resolve("a")).toEqual({ ok: true }); // (its end gets through after all, too late)
    expect(await resolve("b", { show: "s2" })).toEqual({ ok: true });
    expect(settled().slice(1)).toMatchObject([{ id: "p2", status: "RESOLVED", winning_outcome_id: "o2" }]);
  });

  it("isn't mistaken for one that the host has started by hand, not even if it is about the same players", async () => {
    for (const theirs of [
      running(["Yes", "No"], { title: "A leek?" }),
      running(named, { title: "Who comes last?" }),
      { ...running([]), title: undefined, outcomes: undefined },
    ]) {
      answers = [fine(theirs), fine(theirs), fine(theirs)];
      expect(await open()).toEqual({ ok: false, reason: "busy" });
      expect(await resolve("a")).toEqual({ ok: true });
      expect(await channel.prediction.cancel({ show: "s1", players })).toEqual({ ok: true });
    }
    expect(settled()).toEqual([]);
  });

  it("isn't there for everybody", async () => {
    answers = [no(400), no(403), fine(), no(400), no(400)];
    expect(await channel.prediction.look()).toEqual({ ok: false, reason: "unavailable" });
    expect(await open()).toEqual({ ok: false, reason: "unavailable" });
    expect(await open()).toEqual({ ok: false, reason: "unavailable" });
    asked = [];
    for (const some of [players.slice(0, 1), [...players, ...players, players[0]]])
      expect(await open({ players: some })).toEqual({ ok: false, reason: "players" });
    expect(asked).toEqual([]);
  });

  it("is opened once, however often somebody presses", async () => {
    answers = [fine(), fine(running(named)), fine(running(named))];
    expect(await Promise.all([open(), open()])).toEqual([{ ok: true }, { ok: true }]);
    expect(asked.map(({ to }) => to)).toEqual(["GET /predictions", "POST /predictions", "GET /predictions"]);
  });
});
