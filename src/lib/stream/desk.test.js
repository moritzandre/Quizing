import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { deskOf, openDesk } from "./desk.js";
import { EXTRAS } from "./herald.js";
import { emitCue } from "../cues.js";
import { forgetEverything } from "../forget.js";
import { translate } from "../../i18n/strings.js";
import "../../i18n/show/account.js";

const NOVA = { id: "1", login: "nova_plays", name: "Nova_Plays" };
const ALL = ["user:read:chat", ...new Set(Object.values(EXTRAS).flatMap(({ needs }) => needs))];
const t = (key, vars) => translate("en", key, vars);

/* An account as the desk sees it. What Twitch is asked for is kept, with the second it came in. */
let account, listeners, asked, answer, begin;
const fine = (...data) => ({ ok: true, status: 200, data });
const no = (status, reason) => ({ ok: false, status, reason, message: "" });
function openFake(memory) {
  let state = { who: NOVA, scopes: ALL, asking: false, trouble: null };
  listeners = new Set();
  account = {
    ready: true,
    get: () => state,
    become(news) {
      state = { ...state, ...news };
      listeners.forEach((listener) => listener(state));
    },
    subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    may: (scopes) => !!state.who && scopes.every((scope) => state.scopes.includes(scope)),
    async helix(method, path, query, body) {
      asked.push({ to: `${method} ${path}`, query, body, at: Math.round((Date.now() - begin) / 1000) });
      return answer(`${method} ${path}`, body);
    },
    memory: { read: () => memory, write: (news) => (memory = JSON.parse(JSON.stringify({ ...memory, ...news }))) },
    logIn: vi.fn(async () => ({ ok: true })),
  };
}
const every = (ms, act) => {
  const timer = setInterval(() => act(ms), ms);
  return () => clearInterval(timer);
};

let desk;
const open = (on = [], texts = {}, memory = null) => {
  openFake(memory);
  desk = openDesk(account, { every });
  desk.choose({ extras: { on, texts }, lang: "en", t });
};
const choose = (...on) => desk.choose({ extras: { on, texts: {} }, lang: "en", t });
const pass = (seconds) => vi.advanceTimersByTimeAsync(seconds * 1000);
const game = (more) => ({
  id: "g1",
  quiz: {
    title: "Friday Night",
    rounds: [{ title: "Music", type: "clip" }, { title: "", type: "choice" }, { type: "map" }],
  },
  ri: 0,
  players: [
    { id: "a", name: "Anna", score: 40, chat: "nova_plays" }, // (the host, and the chat plays along with her)
    { id: "b", name: "Ben", score: 10 },
  ],
  ...more,
});
/** What has been posted, with the second it was. */
const posted = () =>
  asked
    .filter(({ to }) => /messages|announcements/.test(to))
    .map(({ to, body, at }) => [at, `${to.slice(11)} ${body.message}${body.pin ? " (pinned)" : ""}`]);
const running = {
  id: "p1",
  title: "[Quiz-Bot] Who wins the quiz?",
  status: "ACTIVE",
  outcomes: [
    { id: "o1", title: "Anna" },
    { id: "o2", title: "Ben" },
  ],
};

beforeEach(() => {
  vi.useFakeTimers({ now: Math.floor(Date.now() / 1000) * 1000 + 500 }); // (seconds are counted, so not on the edge of one)
  [asked, begin] = [[], Date.now()];
  answer = (to) => (to === "POST /chat/messages" ? fine({ is_sent: true }) : fine());
});
afterEach(() => {
  desk?.watch(null); // (it still listens)
  vi.useRealTimers();
});

describe("the desk", () => {
  it("does nothing by itself, and says nothing that hasn't been switched on", async () => {
    open();
    for (const moment of ["start", "round", "result", "end", "stop"]) desk.tell(moment, game());
    await pass(60);
    expect(asked).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("posts what is switched on: how to play at once, everything else when the viewers have seen it", async () => {
    open(["start", "pin", "round", "result", "end"], { end: "{winner}!" });
    desk.tell("start", game());
    await pass(25);
    desk.tell("round", game(), { behind: 4 });
    desk.tell("round", game(), { behind: 4 }); // (drawn once more)
    await pass(35);
    desk.tell("result", game(), { behind: null }); // (nobody has measured it)
    await pass(60);
    desk.tell("round", game({ ri: 1 }));
    await pass(60);
    desk.tell("result", game({ ri: 2 })); // who leads after the last round has won
    desk.tell("end", game({ ri: 2 }));
    await pass(60);
    expect(posted()).toEqual([
      [1, expect.stringMatching(/^messages \[Quiz-Bot\] We're playing “Friday Night”.* \(pinned\)$/)],
      [31, "messages [Quiz-Bot] Round 1 of 3: Music"], // (the gate opens first)
      [80, "messages [Quiz-Bot] In the lead after round 1 of 3: Anna with 40 points"], // (there is a minigame before)
      [132, "messages [Quiz-Bot] Round 2 of 3: Multiple Choice"], // (a round without a title of its own)
      [193, "messages [Quiz-Bot] Anna!"],
    ]);
    expect(vi.getTimerCount()).toBe(0); // the clock stands still when there is nothing to wait for
  });

  it("finds out by itself what happens in the game that it is handed", async () => {
    open(["start", "round", "result", "end"]);
    let leave;
    const hand = (more) => {
      leave?.(); // (React does that, every time)
      leave = desk.watch(game(more), { behind: 4 });
    };
    emitCue("fanfare"); // (nobody plays)
    hand({ stage: "start" });
    await pass(20);
    hand({ stage: "intro" });
    hand({ stage: "question" }); // (the host is quicker than the message)
    await pass(20);
    emitCue("correct");
    hand({ stage: "question", players: [...game().players, { id: "c", name: "Cleo", score: 90 }] });
    emitCue("fanfare"); // the recap begins
    await pass(30);
    hand({ stage: "intro", ri: 1 });
    await pass(30);
    hand({ stage: "end", ri: 2 });
    desk.watch(null);
    await pass(30);
    expect(posted()).toEqual([
      [1, expect.stringContaining("type your answer")],
      [26, "messages [Quiz-Bot] Round 1 of 3: Music"],
      [54, "messages [Quiz-Bot] In the lead after round 1 of 3: Cleo with 90 points"],
      [76, "messages [Quiz-Bot] Round 2 of 3: Multiple Choice"],
      [107, expect.stringContaining("First place: Anna with 40 points")],
    ]);
  });

  it("minds its own business while the host plays something else, and goes on when they are back", async () => {
    open(["result", "ads"]);
    const leave = desk.watch(game({ stage: "question" }), { behind: 0 });
    await pass(1);
    expect(desk.get().ad).not.toBe(null);
    leave();
    emitCue("fanfare"); // (a round is over in the living room)
    await pass(200);
    expect(asked.map(({ to }) => to)).toEqual(["GET /channels/ads"]);
    expect(desk.get().ad).toBe(null);
    desk.watch(game({ stage: "question" }), { behind: 0 });
    leave(); // (that was another time)
    emitCue("fanfare");
    await pass(15);
    expect(asked.slice(1).map(({ to }) => to)).toEqual(["GET /channels/ads", "POST /chat/messages"]);
  });

  it("speaks to a chat as to one that plays, alone or not, and asks nobody for answers who doesn't", async () => {
    open(["start", "result"]);
    for (const chat of [undefined, "ben_live"])
      desk.tell("start", game({ id: `with ${chat}`, players: [{ id: "a", name: "Anna", score: 0, chat }] }));
    await pass(30);
    expect(posted()).toEqual([]);
    const alone = game({ players: [{ id: "chat:nova_plays", name: "Chat", score: 60, chat: "nova_plays" }] });
    desk.tell("start", alone);
    await pass(30);
    desk.tell("result", alone, { behind: 0 });
    await pass(15);
    expect(posted()).toEqual([
      [31, expect.stringContaining("type your answer")],
      [70, "messages [Quiz-Bot] After round 1 of 3 you have 60 points"],
    ]);
  });

  it("can say it louder, but only a message can be pinned", async () => {
    open(["start", "round", "loud"]);
    desk.tell("start", game());
    await pass(30);
    desk.tell("round", game(), { behind: 0 });
    await pass(30);
    expect(posted().map(([, text]) => text.split(" ")[0])).toEqual(["announcements", "announcements"]);
    choose("start", "pin", "loud");
    desk.tell("start", game({ id: "g2" }));
    await pass(5);
    expect(posted().at(-1)[1]).toMatch(/^messages .*\(pinned\)$/);
  });

  it("holds its tongue when it is switched off, or logged out, before the moment has come", async () => {
    open(["round"]);
    desk.tell("round", game());
    choose();
    await pass(30);
    choose("round");
    desk.tell("round", game({ ri: 1 }));
    account.become({ who: null, scopes: [] });
    await pass(30);
    account.become({ who: NOVA, scopes: ALL });
    desk.tell("round", game({ ri: 2 }));
    desk.tell("stop", game({ ri: 2 }));
    await pass(30);
    expect(posted()).toEqual([]);
  });

  it("doesn't say anything twice after a reload", async () => {
    open(["round"]);
    desk.tell("round", game(), { behind: 0 });
    await pass(5);
    open(["round"], {}, account.memory.read());
    desk.tell("round", game(), { behind: 0 });
    desk.tell("round", game({ ri: 1 }), { behind: 0 });
    await pass(30);
    expect(posted()).toEqual([
      [2, "messages [Quiz-Bot] Round 1 of 3: Music"],
      [22, "messages [Quiz-Bot] Round 2 of 3: Multiple Choice"], // (the pause between two messages counts on)
    ]);
  });

  it("starts nothing when the page is loaded anew in the middle of a show", async () => {
    open();
    desk.tell("start", game());
    open(["start", "predict"], {}, account.memory.read()); // (switched on in the meantime)
    desk.tell("start", game({ ri: 1 }));
    await pass(30);
    expect(asked).toEqual([]);
    desk.tell("start", game({ id: "the next show" }));
    await pass(30);
    expect(asked.map(({ to }) => to)).toEqual(["GET /predictions", "POST /predictions", "POST /chat/messages"]);
  });

  it("leaves the real chat alone in a rehearsal", async () => {
    open(["start", "round", "end", "predict"]);
    for (const moment of ["start", "round", "end", "stop"]) desk.tell(moment, game(), { rehearsal: true, behind: 0 });
    await pass(60);
    expect(asked).toEqual([]);
    desk.tell("start", game());
    await pass(5);
    expect(posted()).toHaveLength(1); // now it counts
    // It is switched off while the final scores are still up: nobody in the chat has seen that game.
    desk.watch(game({ id: "g2", stage: "end" }), { rehearsal: true });
    desk.watch(game({ id: "g2", stage: "end" }), { rehearsal: false });
    await pass(60);
    expect(posted()).toHaveLength(1);
  });

  it("still says who has won, and settles the bets, when the show is closed right after the end", async () => {
    open(["result", "end", "predict"]);
    answer = (to) => fine(...(to === "POST /chat/messages" ? [{ is_sent: true }] : [running]));
    desk.tell("result", game());
    desk.tell("end", game({ ri: 2 }));
    await pass(2);
    desk.tell("stop", game({ ri: 2 }));
    await pass(30);
    expect(posted()).toEqual([[13, expect.stringContaining("First place: Anna with 40 points")]]);
    expect(asked.filter(({ to }) => to === "PATCH /predictions").map(({ body }) => body.status)).toEqual(["RESOLVED"]);
  });

  it("lets the viewers bet on the players, and settles it when they have seen who has won", async () => {
    open(["predict"]);
    desk.tell("start", game());
    await pass(1);
    expect(asked.at(-1)).toMatchObject({
      to: "POST /predictions",
      body: { title: "[Quiz-Bot] Who wins the quiz?", outcomes: [{ title: "Anna" }, { title: "Ben" }] },
    });
    answer = () => fine(running);
    for (let i = 0; i < 3; i++) desk.tell("end", game(), { behind: 8 });
    await pass(10); // (the winner is the last one on the podium)
    expect(asked.map(({ to }) => to)).not.toContain("PATCH /predictions");
    await pass(1);
    expect(asked.at(-1)).toMatchObject({
      to: "PATCH /predictions",
      body: { status: "RESOLVED", winning_outcome_id: "o1" },
    });
    expect(asked.filter(({ to }) => to === "PATCH /predictions")).toHaveLength(1);
  });

  it("gives the bets back when nobody has won, or when the game is gone before it is over", async () => {
    answer = () => fine(running);
    const draw = game({ stage: "end", players: game().players.map((player) => ({ ...player, score: 5 })) });
    const middle = game({ stage: "question" });
    for (const games of [[draw], [middle, null], [middle, { ...middle, id: "g2" }]]) {
      open(["predict"]);
      games.forEach((one) => desk.watch(one));
      await pass(15);
      expect(asked.pop()).toMatchObject({ to: "PATCH /predictions", body: { status: "CANCELED" } });
    }
  });

  it("settles the bets it has taken, even if they are switched off by then, or the show has become a rehearsal", async () => {
    answer = () => fine(running);
    for (const [moment, rehearsal, status] of [
      ["end", false, "RESOLVED"],
      ["stop", false, "CANCELED"],
      ["end", true, "CANCELED"], // (whoever wins a rehearsal hasn't won)
      ["stop", true, "CANCELED"],
    ]) {
      open(["predict"]);
      desk.tell("start", game());
      await pass(1);
      open([], {}, account.memory.read()); // (the page is loaded anew, on top of it)
      asked = [];
      desk.tell("start", game(), { rehearsal });
      desk.tell("result", game(), { rehearsal });
      await pass(15);
      expect(asked).toEqual([]);
      desk.tell(moment, game(), { rehearsal });
      await pass(15);
      expect(asked.pop()).toMatchObject({ to: "PATCH /predictions", body: { status } });
    }
  });

  it("doesn't leave the bets lying, whether Twitch has stumbled or the host is in a hurry", async () => {
    let now = null;
    const twitch = (to, body) => {
      const outcomes = body?.outcomes?.map(({ title }) => ({ id: `${title} in ${asked.length}`, title }));
      if (to === "POST /predictions") now = { id: `p${asked.length}`, title: body.title, status: "ACTIVE", outcomes };
      if (to === "PATCH /predictions") now = { ...now, ...body };
      return fine(...(now ? [now] : []));
    };
    answer = twitch;
    open(["predict"]);
    desk.tell("start", game());
    await pass(1);
    answer = () => no(0, "offline"); // (the network is gone, just when the show ends)
    desk.tell("end", game(), { behind: 0 });
    await pass(120);
    expect([now.status, desk.get().notes]).toEqual(["ACTIVE", { predict: "offline" }]);
    answer = twitch;
    await pass(30);
    expect(now).toMatchObject({ status: "RESOLVED", winning_outcome_id: "Anna in 2" });
    expect(desk.get().notes).toEqual({});
    expect(vi.getTimerCount()).toBe(0);

    desk.tell("start", game({ id: "g2" }));
    await pass(1);
    desk.tell("end", game({ id: "g2" }));
    await pass(5); // (that would take thirteen seconds, but the next show begins)
    asked = [];
    desk.tell("start", game({ id: "g3" }));
    await pass(1);
    expect(asked.map(({ to, body }) => [to, body?.status])).toEqual([
      ["GET /predictions", undefined],
      ["PATCH /predictions", "RESOLVED"],
      ["GET /predictions", undefined],
      ["POST /predictions", undefined],
    ]);
  });

  it("reads the chats with the account of whoever is logged in", () => {
    open();
    const official = vi.fn(() => ({ close: () => {} }));
    desk.openChat(["anna"], {}, { official, every }).close();
    expect(official.mock.calls[0]).toEqual([["anna"], expect.any(Object), { account, every }]);
  });

  it("makes a clip with the host's title, or without one", async () => {
    answer = (to) => fine(to === "GET /clips" ? { url: "https://clips.twitch.tv/x" } : { id: "x" });
    open(["clip"], { clip: "{quiz} live" });
    for (const title of ["Friday Night", ""]) {
      const clip = desk.clip(game({ quiz: { ...game().quiz, title } }));
      await pass(6);
      expect(await clip).toMatchObject({ ok: true, url: "https://clips.twitch.tv/x" });
    }
    const made = asked.filter(({ to }) => to === "POST /clips");
    expect(made.map(({ query }) => query.title)).toEqual(["Friday Night live", undefined]);
  });

  it("has the winner in the clip, however soon it is asked for, and tells how far it is", async () => {
    answer = (to) => fine(to === "GET /clips" ? { url: "https://clips.twitch.tv/x" } : { id: "x" });
    open(["clip"]);
    desk.watch(game({ stage: "end" }));
    await pass(2);
    desk.clip(game());
    desk.watch(null); // (the host has left the page)
    await pass(9);
    expect(asked).toEqual([]);
    expect(desk.get().jobs.clip).toEqual({ of: "g1", busy: true });
    await pass(8);
    expect(asked.map(({ to, at }) => [to, at])).toEqual([
      ["POST /clips", 12],
      ["GET /clips", 17],
    ]);
    expect(desk.get().jobs.clip).toEqual({ of: "g1", busy: false, url: "https://clips.twitch.tv/x", edit: "" });
    answer = () => no(404, "failed");
    expect(await desk.clip(game())).toEqual({ ok: false, reason: "notLive" });
    expect(desk.get()).toMatchObject({ jobs: { clip: null }, notes: { clip: "notLive" } });
    desk.clip(game()); // once more: what was wrong before doesn't count any longer
    expect([desk.get().jobs.clip.busy, desk.get().notes]).toEqual([true, {}]);
  });

  it("makes one for whoever has asked for it, and tells nobody else what has become of it", async () => {
    answer = (to) => fine(...(to === "GET /clips" ? [] : [{ id: "x" }]));
    open(["clip"]);
    desk.subscribe(desk.get); // (a page looks at it)
    desk.clip(game());
    await pass(7);
    account.become({ who: null, scopes: [] });
    account.become({ who: { id: "2", login: "somebody", name: "Somebody" }, scopes: ALL });
    await pass(10);
    desk.clip(game()); // (that is another channel)
    expect(asked.filter(({ to }) => to === "POST /clips").map(({ query }) => query.broadcaster_id)).toEqual(["1", "2"]);
    account.become({ who: NOVA });
    await pass(100);
    expect(desk.get()).toMatchObject({ notes: {}, jobs: { clip: null } });
  });

  describe("shouts out the guests by the names of their channels", () => {
    const left = () => desk.get().jobs.shout?.left;
    const shouted = () =>
      asked.filter(({ to }) => to.endsWith("shoutouts")).map(({ query }) => query.to_broadcaster_id);
    beforeEach(() => {
      open(["shout"]);
      const numbers = { cara_live: "8", dora_live: "7", ben_live: "9" };
      const users = Object.entries(numbers).map(([login, id]) => ({ login, id }));
      answer = (to) => fine(...(to === "GET /users" ? users : []));
      desk.watch(game({ stage: "end" }));
    });

    it("in the order it is given, and everybody can see who is still to come", async () => {
      const seen = [];
      desk.subscribe(() => seen.push(left()?.join()));
      desk.clip(game());
      const all = desk.shoutOut(["ben_live", "nova_plays", "nobody", "cara_live"]);
      expect(desk.get().jobs.clip).toEqual({ of: "g1", busy: true }); // (one doesn't get in the way of the other)
      await pass(1);
      expect(left()).toEqual(["cara_live"]);
      await pass(130);
      expect(await all).toEqual({ ok: true });
      expect(shouted()).toEqual(["9", "8"]);
      expect(desk.get().jobs.shout).toEqual({ of: "g1", busy: false });
      expect([...new Set(seen)]).toEqual([undefined, "ben_live,nobody,cara_live", "cara_live"]);
    });

    it("until it is told to stop, and once more from there", async () => {
      desk.shoutOut(["ben_live", "cara_live", "dora_live"]);
      await pass(30);
      desk.stopShouts();
      expect(desk.get().jobs.shout).toBe(null);
      await pass(130);
      expect([shouted(), desk.get().jobs.shout]).toEqual([["9"], null]);
      desk.shoutOut(["ben_live", "cara_live"]);
      await pass(1);
      expect(shouted()).toEqual(["9", "8"]); // (ben_live has had one)
      expect(desk.get().jobs.shout).toEqual({ of: "g1", busy: false });
    });

    it("until the host disconnects, whoever connects after that", async () => {
      desk.subscribe(desk.get); // (a page looks at it)
      for (const who of [NOVA, { id: "2", login: "somebody", name: "Somebody" }]) {
        desk.shoutOut(["ben_live", "cara_live", "dora_live"]);
        await pass(130);
        account.become({ who: null, scopes: [] });
        account.become({ who, scopes: ALL });
        await pass(260);
        expect(desk.get()).toMatchObject({ notes: {}, jobs: { shout: null } });
      }
      expect(shouted()).toEqual(["9", "8", "7"]);
    });

    it("in one line, also if somebody starts them twice", async () => {
      desk.shoutOut(["ben_live", "cara_live"]);
      await pass(1);
      desk.shoutOut(["ben_live", "cara_live", "dora_live"]);
      await pass(130);
      expect([shouted(), left()]).toEqual([["9", "8"], ["dora_live"]]);
    });

    it("and says so if none of them can be found, or if Twitch doesn't answer", async () => {
      expect(await desk.shoutOut(["nobody"])).toEqual({ ok: false, reason: "failed" });
      expect(desk.get()).toMatchObject({ jobs: { shout: null }, notes: { shout: "failed" } });
      answer = () => no(0, "offline");
      expect(await desk.shoutOut(["ben_live"])).toEqual({ ok: false, reason: "offline" });
      expect(desk.get().notes).toEqual({ shout: "offline" });
    });
  });

  it("knows when ads come, as long as a show is being played and the host wants to know", async () => {
    open();
    const at = Math.ceil(begin / 1000) + 90;
    answer = () => fine({ next_ad_at: at, duration: 60 });
    desk.watch(game({ stage: "start" }));
    await pass(10);
    expect(asked).toEqual([]);
    choose("ads");
    await pass(5);
    expect(desk.get().ad).toEqual({ at: at * 1000, last: null, seconds: 60 });
    await pass(140);
    // once a minute, and as soon as the ads should have begun
    expect(asked.map(({ to, at }) => [to, at])).toEqual([15, 75, 100].map((at) => ["GET /channels/ads", at]));
    answer = () => no(0, "offline");
    await pass(5);
    expect(desk.get()).toMatchObject({ ad: { seconds: 60 }, notes: { ads: "offline" } }); // (what is known still counts)
    choose();
    await pass(5);
    expect(desk.get().ad).toBe(null);
    choose("ads");
    desk.watch(game({ stage: "question" }), { rehearsal: true });
    await pass(120);
    expect(asked).toHaveLength(4);
    answer = () => fine({ next_ad_at: at + 3600, duration: 60 });
    desk.watch(game({ stage: "question" }));
    await pass(1);
    expect(desk.get().ad).toMatchObject({ at: (at + 3600) * 1000 });
    desk.watch(null);
    expect(desk.get().ad).toBe(null);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("what a page gets to see", () => {
  it("is the same until something changes, and then it is told", async () => {
    open(["round"]);
    const news = vi.fn();
    const stop = desk.subscribe(news);
    const before = desk.get();
    choose("round");
    expect(desk.get()).toBe(before);
    expect(news).not.toHaveBeenCalled();
    choose("round", "end");
    account.become({ asking: true });
    expect(desk.get()).toEqual({ ...before, extras: { on: ["round", "end"], texts: {} }, asking: true });
    expect(news).toHaveBeenCalledTimes(2);
    stop();
    expect(listeners.size).toBe(0); // (an account that nobody listens to doesn't outlive the page)
  });

  it("includes what went wrong while nobody pressed anything, until it works again or somebody else logs in", async () => {
    open(["round", "predict"]);
    answer = (to) => (to === "GET /predictions" ? no(403, "unavailable") : fine({ is_sent: false }));
    desk.tell("start", game());
    desk.tell("round", game(), { behind: 0 });
    await pass(5);
    expect(desk.get().notes).toEqual({ predict: "unavailable", round: "dropped" });
    answer = () => fine({ is_sent: true });
    desk.tell("round", game({ ri: 1 }), { behind: 0 });
    await pass(30);
    expect(desk.get().notes).toEqual({ predict: "unavailable" });
    desk.shoutOut(["ben_live"]);
    account.become({ who: { ...NOVA, name: "Nova" } });
    expect(desk.get()).toMatchObject({ notes: { predict: "unavailable" }, jobs: { shout: { busy: true } } });
    account.become({ who: { id: "2", login: "somebody", name: "Somebody" } });
    expect(desk.get()).toMatchObject({ notes: {}, jobs: { shout: null } });
  });

  it("knows what this channel hasn't got", async () => {
    open();
    answer = () => no(400, "failed");
    expect(await Promise.all(["ads", "predict", "start"].map(desk.tryOut))).toEqual([false, false, true]);
    expect(desk.get().notes).toEqual({ ads: "unavailable", predict: "unavailable" });
    answer = () => no(0, "offline"); // nobody has answered: that doesn't mean no
    expect(await desk.tryOut("ads")).toBe(true);
    expect(desk.get().notes.ads).toBe("offline");
    answer = () => fine();
    await desk.tryOut("ads");
    expect(desk.get().notes).toEqual({ predict: "unavailable" });
  });

  it("asks for what is switched on, and for what is to be", () => {
    open(["round"]);
    desk.logIn();
    desk.logIn({ extra: "clip" });
    desk.logIn({ other: true });
    expect(account.logIn.mock.calls).toEqual([
      [{ scopes: ["user:write:chat"], other: undefined }],
      [{ scopes: ["user:write:chat", "clips:edit"], other: undefined }],
      [{ scopes: ["user:write:chat"], other: true }],
    ]);
    expect([desk.may("clip"), desk.can("clip"), desk.can("round")]).toEqual([true, false, true]);
  });

  it("is one and the same wherever it is asked for", () => {
    expect(deskOf()).toBe(deskOf());
    expect(deskOf().ready).toBe(false); // (this site has no application at Twitch)
  });

  it("logs out when everything on this device is deleted, and doesn't wait for Twitch", async () => {
    const left = { access: "a", refresh: "r", who: NOVA, scopes: ALL, luggage: null, at: Date.now() };
    const shelf = new Map([["quiznight.twitch", JSON.stringify(left)]]);
    vi.stubGlobal("sessionStorage", {
      getItem: (key) => shelf.get(key) ?? null,
      removeItem: (key) => shelf.delete(key),
    });
    vi.stubGlobal("addEventListener", () => {});
    vi.stubGlobal("fetch", (url) => new Promise(() => asked.push(new URL(url).pathname))); // (nobody answers)
    try {
      const mine = deskOf("quiz");
      expect(mine.get().who).toEqual(NOVA);
      await forgetEverything();
      expect(mine.get().who).toBe(null);
      expect(asked).toEqual(["/oauth2/validate", "/oauth2/revoke"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
