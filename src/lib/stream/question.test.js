import { describe, expect, it } from "vitest";
import { openQuestion, questionFor, toBePut } from "./question.js";

const CITIES = { q: "Which one lies on the Rhine?", options: ["Berlin", "Munich", "Cologne"], correct: 2, points: 10 };
const choice = { type: "choice", questions: [CITIES] };
const typed = { type: "typeit", questions: [{ q: "Capital of France?", answer: "Paris", points: 10 }] };
const buzzer = { type: "classic", questions: [{ q: "Who sang that?", a: "Queen", points: 40 }] };

let n = 0;
const says = (user, text) => ({ user, name: user, text, words: text, key: `k${++n}` });

/**
 * A question on a table where somebody else turns the clock. Nothing but `delays` says who is asked: a stream that is
 * 6 seconds behind votes from 4 s until 20.4 s, if it has 12 s for that.
 */
function table(round, { delays = { mia: 6 }, key = "g/0-0", clock = { now: 1_000_000 }, ...what } = {}) {
  const gone = new Set();
  const start = clock.now;
  const put = toBePut(key, { round, q: round.questions[0], qi: 0, points: 10, ...what }, !!what.byShare);
  const chats = Object.entries(delays).map(([login, delay]) => ({ login, delay }));
  const how = { isGone: (login) => gone.has(login), now: () => clock.now };
  const at = {
    one: openQuestion(put, chats, how),
    gone,
    /** So many seconds after the question was put. */
    time(secs) {
      clock.now = start + secs * 1000;
      at.one.settle();
      return at.one;
    },
    /** Everybody says something: "anna:B ben:A". */
    vote(all, login = "mia", newcomer = false, raider = false) {
      for (const [user, text] of all.split(" ").map((one) => one.split(":"))) {
        const message = says(user, text.replaceAll("_", " "));
        const value = at.one.read(message);
        if (at.one.isVote(login, value)) at.one.take(message, login, { value, newcomer, raider });
      }
    },
    /** The page is loaded again, and that takes so many seconds. */
    reload(secs = 0) {
      const saved = JSON.parse(JSON.stringify(at.one.dump()));
      clock.now += secs * 1000;
      at.one = openQuestion(saved.put, [], { ...how, saved });
      return at.one;
    },
  };
  return at;
}

describe("a question for a chat", () => {
  it("can be answered for as long as a viewer sees time on the clock", () => {
    const { one, time, vote } = table(choice);
    time(3);
    vote("hasty:C"); // (nobody can have seen it yet)
    time(5);
    vote("anna:C ben:A");
    expect(one.look("mia")).toMatchObject({ voters: 2, value: null, counts: null });
    expect(time(12).clock).toEqual({ secs: 12, left: 0, run: false });
    expect(one.left).toBe(8400);
    time(20);
    vote("cleo:C");
    expect(time(20.4).ready).toMatchObject({ answers: { "chat:mia": 2 }, voters: { "chat:mia": 3 } });
    expect(one.left).toBe(0);
    vote("dora:C ben:C anna:B"); // too late for a new one, and to change one's mind
    expect(one).toMatchObject({ late: 1, ready: { answers: { "chat:mia": 2 }, right: { "chat:mia": 2 / 3 } } });
  });

  it("isn't open once more if somebody sets the computer's clock back", () => {
    const { one, time, vote } = table(choice);
    time(6);
    vote("anna:C");
    time(20.4);
    time(10);
    vote("ben:C");
    one.end(true);
    one.pay({ credit() {}, takeBack() {} });
    expect(one.paid.map(({ user }) => user)).toEqual(["anna"]);
  });

  it("waits for the slowest chat, but not for one that can't be heard", () => {
    const { one, time, vote, gone } = table(choice, { delays: { mia: 2, tom: 10 } });
    time(7);
    vote("a:C");
    vote("x:B", "tom");
    expect(time(15).look("mia").left).toBe(0);
    expect(one).toMatchObject({ ready: null, left: 11_000 });
    gone.add("tom");
    expect(time(15.2).ready.answers).toEqual({ "chat:mia": 2 }); // (that isn't the same as a wrong answer)
    gone.delete("tom");
    expect(time(15.5)).toMatchObject({ ready: null, left: 10_500 });
    expect(time(26).ready.answers).toEqual({ "chat:mia": 2, "chat:tom": 1 });
  });

  it("says at once when a chat can't be heard any more, and when it can, also at the buzzer", () => {
    for (const round of [choice, buzzer]) {
      const { one, time, gone } = table(round, { delays: { mia: 2, tom: 10 } });
      time(7);
      expect(one.settle()).toBe(false);
      gone.add("tom");
      expect([one.settle(), one.settle()]).toEqual([true, false]);
      expect([one.look("mia").gone, one.look("tom").gone]).toEqual([false, true]);
      gone.delete("tom");
      expect(one.settle()).toBe(true);
      expect(one.look("tom").gone).toBe(false);
    }
  });

  it("is over at once when the host doesn't want to wait", () => {
    const { one, time, vote } = table(choice);
    time(6);
    vote("a:C");
    one.close();
    expect(one).toMatchObject({ left: 0, clock: { left: 0, run: false }, ready: { answers: { "chat:mia": 2 } } });
  });

  it("forgets whoever has to go, also if their chat is done already, but changes nothing once the answer is out", () => {
    const { one, time, vote } = table(choice, { delays: { mia: 2, tom: 10 } });
    time(7);
    vote("a:C b:C c:A d:A e:A");
    time(15); // (Tom's viewers still have some time)
    vote("f:C");
    expect(one.late).toBe(1);
    for (const user of ["c", "d", "f"]) one.remove({ user });
    expect(time(26)).toMatchObject({ late: 0, ready: { answers: { "chat:mia": 2 }, voters: { "chat:mia": 3 } } });
    one.remove({ user: "a" });
    one.remove({ user: "b" });
    expect(time(26.25).ready).toMatchObject({ answers: { "chat:mia": 0 }, voters: { "chat:mia": 1 } });
    one.end(true);
    one.remove({ user: "e" });
    expect(time(27).ready).toMatchObject({ answers: { "chat:mia": 0 }, voters: { "chat:mia": 1 } });
  });

  it("stands still while a card lies over the picture", () => {
    const { one, time, vote } = table(choice);
    one.cover(true);
    time(60);
    expect(one).toMatchObject({ left: 20_400, clock: { left: 12, run: false } });
    one.cover(false);
    expect(time(65).clock).toMatchObject({ left: 7, run: true });
    vote("a:C");
    // (some still have the question on their screens when the next card comes, and after that they are only talking)
    one.cover(true);
    time(73);
    vote("b:C");
    time(74);
    vote("c:A");
    one.cover(false);
    expect(time(89.4).ready).toMatchObject({ answers: { "chat:mia": 2 }, voters: { "chat:mia": 2 } });
  });

  it("says what a chat has said only once the answer is out", () => {
    const { one, time, vote } = table(typed);
    time(6);
    vote("a:Rome b:rome c:Paris");
    time(30);
    expect(one.look("mia")).toMatchObject({ voters: 3, value: null, share: null, right: null });
    expect(one.look("mia").top[0]).toMatchObject({ said: "Rome", votes: 2 }); // (that is for the host's side)
    one.end(true);
    // wrong words never get into the picture
    expect(one.look("mia")).toMatchObject({ voters: 3, value: null, share: 1 / 3, right: false });
    expect(one.ready.answers).toEqual({});
    one.accept("Rome");
    expect(one.look("mia")).toMatchObject({ value: "Paris", share: 1, right: true });
    expect(one.ready.answers).toEqual({ "chat:mia": "Paris" });
  });

  it("knows who was only a little too late, and who just repeats the answer", () => {
    const { one, time, vote } = table(typed);
    time(24);
    vote("a:Paris b:what_was_it");
    one.end(true);
    time(26);
    vote("c:paris");
    time(29);
    vote("d:paris e:paris");
    expect(one.late).toBe(2);
  });

  it("begins for a chat that has only just come if nobody there can have missed anything", () => {
    const { one, time, vote } = table(choice);
    time(3);
    one.join({ login: "tom", delay: 6 });
    time(5);
    one.join({ login: "kim", delay: 6 });
    vote("x:C", "tom");
    expect(one.isOpen("kim")).toBe(false);
    expect(time(21).ready.answers).toEqual({ "chat:tom": 2 });
  });

  it("pays every viewer by their own clock, and once more when something else turns out to be right", () => {
    const { one, time, vote } = table(typed);
    const paid = new Map();
    const add = (sign) => (rows) => rows.forEach((r) => paid.set(r.user, (paid.get(r.user) ?? 0) + sign * r.points));
    const viewers = { credit: add(1), takeBack: add(-1) };
    time(8);
    vote("quick:Paris wrong:Lutetia");
    time(19);
    vote("slow:Paris");
    time(24);
    one.end(true);
    one.pay(viewers);
    expect(Object.fromEntries(paid)).toEqual({ quick: 15, slow: 11 });
    one.accept("Lutetia");
    one.pay(viewers);
    expect(Object.fromEntries(paid)).toEqual({ quick: 15, slow: 11, wrong: 15 });
    one.end(false); // … or the question was nonsense
    one.pay(viewers);
    expect([...paid.values()]).toEqual([0, 0, 0]);
  });
});

describe("a raid in the middle of a question", () => {
  it("is known from the moment it comes until the next question, in that chat alone", () => {
    const at = table(typed, { delays: { mia: 6, tom: 6 } });
    expect([at.one.raidedAt("mia"), at.one.raidRule("mia")]).toEqual([null, null]);
    at.time(8).raid("mia");
    at.time(9).raid("mia"); // (another one, right behind the first)
    expect([at.one.raidedAt("mia"), at.one.raidRule("mia")]).toEqual([1_008_000, "right"]);
    expect(at.one.raidRule("tom")).toBe(null);
    expect(at.reload(3).raidedAt("mia")).toBe(1_008_000);
    at.one.end(true); // (now it says why only so few of them were counted)
    expect(at.one.raidRule("mia")).toBe("right");
  });

  it("is nothing to speak of once the time of that chat is up", () => {
    const { one, time } = table(choice, { delays: { mia: 2, tom: 10 } });
    time(15).raid("mia"); // (Tom's viewers still have some)
    expect(one.raidRule("mia")).toBe(null);
    one.raid("nobody");
    expect(one.raidRule("nobody")).toBe(null);
  });

  it("doesn't count anybody who can only be right by chance, or isn't asked for what is right", () => {
    const rule = (round) => {
      const { time } = table(round);
      time(8).raid("mia");
      return time(8).raidRule("mia");
    };
    const number = { type: "number", questions: [{ q: "How many?", answer: 42, points: 10 }] };
    expect([typed, choice, number, buzzer].map(rule)).toEqual(["right", "none", "none", "none"]);
  });

  it("gives nothing away as long as the question is open", () => {
    const { one, time, vote } = table(typed);
    time(8);
    vote("anna:Paris ben:Rome");
    one.raid("mia");
    vote("r1:TOM_ARMY r2:Madrid r3:paris", "mia", true, true);
    // (if somebody's word didn't count here, everybody could see that it is wrong)
    expect(one.look("mia").voters).toBe(5);
    one.end(true);
    expect(one.look("mia")).toMatchObject({ voters: 3, share: 2 / 3, value: "Paris" });
    expect(one.ready).toMatchObject({ voters: { "chat:mia": 3 }, right: { "chat:mia": 2 / 3 } });
  });

  it("doesn't make a big chat of a small one", () => {
    const { one, time, vote } = table(typed);
    time(8);
    vote("anna:Paris ben:Rome");
    one.raid("mia");
    vote("r1:Madrid r2:Madrid r3:Madrid r4:Paris", "mia", true, true);
    time(30);
    one.end(true);
    expect(one.turnout("mia", true)).toEqual({ many: 2, sure: true });
  });
});

describe("a chat at the buzzer", () => {
  /** Is it pressed? In a small chat one person is enough. */
  const press = (one, login = "mia", usual = 5) => one.press(login, usual)?.said ?? null;
  const by = (who, out = [], fresh = 1) => ({ by: who, out, fresh });

  it("presses with the right answer only, and only when viewers can see that it is free", () => {
    const { one, time, vote, gone } = table(buzzer);
    one.buzzer(by(null));
    time(5);
    vote("a:Abba");
    expect(press(one)).toBeNull();
    vote("b:queen");
    expect(one.press("mia", 5)).toMatchObject({ id: "chat:mia", login: "mia", said: "Queen", worth: 10, delay: 6 });
    one.buzzer(by("tom"));
    expect(press(one)).toBeNull();
    time(10);
    one.buzzer(by(null, ["tom"])); // tom was wrong
    expect(press(time(13.9))).toBeNull();
    expect(press(time(14))).toBe("Queen");
    expect(press(one, "mia", 40)).toBeNull(); // (from forty people one isn't enough)
    one.cover(true);
    expect(press(time(30))).toBeNull();
    one.cover(false);
    expect(press(time(33.9))).toBeNull(); // (that the card is gone they see late as well)
    expect(press(time(34))).toBe("Queen");
    // … if it can be heard, and hasn't been wrong itself
    one.buzzer(by(null, ["tom", "chat:mia"]));
    expect(press(one)).toBeNull();
    one.buzzer(by(null, ["tom"]));
    gone.add("mia");
    expect(press(one)).toBeNull();
  });

  it("needs more than one voice as soon as many have a go", () => {
    const { one, time, vote } = table(buzzer);
    one.buzzer(by(null));
    time(5);
    vote("a:Queen");
    vote("s:Abba t:Abba u:Abba v:Abba w:Blur x:Cher y:Dido z:Enya", "mia", true); // (strangers don't matter yet)
    expect(press(one)).toBe("Queen");
    vote("b:Abba c:Blur d:Cher e:Dido f:Enya g:Falco h:Genesis");
    expect(press(one)).toBeNull();
    vote("i:queen");
    expect(press(one)).toBe("Queen");
  });

  it("isn't taken for a parrot, and doesn't get anything for being one", () => {
    const { one, time, vote } = table(buzzer);
    one.buzzer(by(null));
    time(8);
    one.buzzer(by("tom")); // he says something aloud, which viewers can hear from 13 s on
    time(12);
    vote("a:queen");
    time(14);
    vote("b:queen c:queen");
    expect(one.voters("mia")).toBe(1);
    time(20);
    one.buzzer(by(null, ["tom"])); // … but he was wrong, so they have found it out themselves
    expect(one.voters("mia")).toBe(3);
    time(22);
    one.buzzer(by("kim", ["tom"]));
    time(28);
    vote("d:queen");
    one.end(true);
    one.buzzer(by(null, ["tom"])); // (the table tidies up)
    expect(one.voters("mia")).toBe(3);
    expect(press(time(40))).toBeNull();
  });

  it("is counted with everything that had to wait, also if nobody waits for its votes any longer", () => {
    const { one, time, vote } = table(buzzer);
    one.buzzer(by("tom"));
    time(14);
    vote("a:queen");
    one.close();
    one.buzzer(by(null, ["tom"]));
    expect(time(14.25).look("mia").voters).toBe(1);
  });

  it("gets what the question was worth on its viewers' screens", () => {
    const { one, time, vote } = table(buzzer, { points: 40 });
    one.buzzer(by(null));
    time(20);
    one.worth(30);
    expect(one.buzzer(by(null, [], 2))).toBe(true); // (a new hint)
    time(23);
    vote("a:Queen");
    expect(one.press("mia", 5)).toBeNull(); // its viewers may not see yet that there is one more
    expect(time(24).press("mia", 5).worth).toBe(40);
    expect(time(26).press("mia", 5).worth).toBe(30);
  });

  it("asks again a moment later if the buzzer wasn't free after all", () => {
    const { one, time, vote } = table(buzzer);
    one.buzzer(by(null));
    time(5);
    vote("a:Queen");
    one.pressed(one.press("mia", 5), false);
    expect(press(time(5.9))).toBeNull();
    one.pressed(time(6).press("mia", 5), true);
    expect(press(time(9))).toBeNull(); // now it has it
  });

  it("can't take it twice with the same answer", () => {
    const { one, time, vote } = table(buzzer);
    one.buzzer(by(null));
    time(5);
    vote("a:Queen");
    one.pressed(one.press("mia", 5), true);
    one.buzzer(by("chat:mia"));
    time(8);
    one.buzzer(by(null)); // the host has decided otherwise. (Nobody else is there, so nobody sits out.)
    expect(press(time(20))).toBeNull();
    expect(one.look("mia").top).toMatchObject([{ said: "Queen", right: true, struck: true }]);
    one.buzzer(by(null, ["chat:mia"]));
    expect(one.look("mia").sits).toBe(true);
  });

  it("may take it again if the host has only made the buzzer free once more", () => {
    const { one, time, vote } = table(buzzer);
    const state = (who, misses) => ({ by: who, out: [], fresh: 1, misses });
    one.buzzer(state(null, 0));
    time(5);
    vote("a:Queen");
    one.pressed(one.press("mia", 5), true);
    one.buzzer(state("chat:mia", 0));
    time(11);
    vote("b:Queen"); // (that may only be a repetition)
    expect(one.voters("mia")).toBe(1);
    one.buzzer(state(null, 0));
    expect(one.voters("mia")).toBe(2);
    expect(press(time(14.9))).toBeNull();
    one.pressed(time(15).press("mia", 5), true);
    one.buzzer(state("chat:mia", 0));
    time(18);
    one.buzzer(state(null, 1)); // this time the host has said no
    expect(press(time(30))).toBeNull();
  });
});

describe("a reload in the middle of a question", () => {
  it("costs nobody their vote, and the clock goes on", () => {
    const at = table(choice, { delays: { mia: 6, tom: 10, kim: 2 }, timer: 30 });
    at.time(9);
    at.vote("a:C b:A");
    at.vote("x:B", "tom");
    at.vote("k:C", "kim");
    const before = at.one;
    const after = at.reload();
    for (const what of ["ask", "clock", "left", "since", "ready", "over"]) expect(after[what]).toEqual(before[what]);
    expect(after.look("mia")).toEqual(before.look("mia"));
    at.gone.add("kim");
    at.time(20);
    at.vote("c:C a:A");
    // two of them are done (Kim's chat couldn't be heard in the end, so it has no answer), then the page is loaded once
    // more, and everything is as it would have been
    expect(at.time(24.5).look("mia").left).toBe(0);
    at.gone.delete("kim");
    at.reload();
    at.vote("late:C");
    expect(at.time(30).ready.answers).toEqual({ "chat:mia": 0, "chat:tom": 1 });
    expect(at.one.late).toBe(1);
    at.one.end(true);
    expect(at.reload().paid).toMatchObject([{ user: "k" }, { user: "c", chat: "mia" }]); // (her vote had arrived)
    expect(at.one.look("tom")).toMatchObject({ value: 1, right: false });
  });

  it("leaves the clock standing if it stood", () => {
    const at = table(choice);
    at.time(5);
    at.one.cover(true);
    at.time(30);
    expect(at.reload().clock).toMatchObject({ left: 7, run: false });
    at.time(40);
    at.one.cover(false);
    expect(at.time(41).clock).toMatchObject({ left: 6, run: true });
  });

  it("doesn't count the time while there was no page to vote on", () => {
    const at = table(choice);
    at.time(5);
    at.vote("a:C");
    expect(at.reload(20)).toMatchObject({ ready: null, clock: { left: 7, run: true } });
    at.time(35); // (that is 15 s after the question was put, for whoever could see it)
    at.vote("b:C");
    expect(at.time(40.4).ready).toMatchObject({ voters: { "chat:mia": 2 } });
    // a card has stopped the clock already
    const covered = table(choice);
    covered.time(5).cover(true);
    covered.reload(20).cover(false);
    expect(covered.time(26).clock).toMatchObject({ left: 6 });
    // and at the buzzer everybody has long seen the question, also if nothing has been written down for a while
    const race = table(buzzer);
    race.one.buzzer({ by: null, out: [], fresh: 1 });
    race.reload(20);
    race.vote("k:Queen");
    expect(race.one.voters("mia")).toBe(1);
  });

  it("lets a chat press once more: the table has only forgotten that it had", () => {
    const at = table(buzzer);
    at.one.buzzer({ by: null, out: [], fresh: 1 });
    at.time(5);
    at.vote("a:Queen");
    at.one.pressed(at.one.press("mia", 5), true);
    at.reload();
    expect(at.one.press("mia", 5)).toBeNull();
    at.one.buzzer({ by: null, out: [], fresh: 1 });
    expect(at.one.press("mia", 5)).toMatchObject({ said: "Queen" });
  });

  it("robs nobody at the table of the buzzer: they can press once more before a chat does", () => {
    const at = table(buzzer);
    at.one.buzzer({ by: null, out: [], fresh: 1 });
    at.time(5);
    at.vote("a:Queen");
    at.one.buzzer({ by: "tom", out: [], fresh: 1 });
    at.reload();
    at.time(8).buzzer({ by: null, out: [], fresh: 1 });
    expect(at.time(11.9).press("mia", 5)).toBeNull(); // (its viewers don't see before that it is free again)
    expect(at.time(12).press("mia", 5)).toMatchObject({ said: "Queen" });
  });
});

describe("two questions at once", () => {
  const clock = { now: 0 };
  /** The second one is put `after` seconds, and it is `secs` later now. */
  const both = (first, second, after, secs, { close = false, ...more } = {}) => {
    clock.now = 1_000_000;
    const one = table(first, { clock, key: "g/0-0", ...more });
    one.time(after);
    if (close) one.one.end(true);
    const two = table(second, { clock, key: "g/0-1", qi: 1, ...more });
    two.time(secs);
    const meant = (user, text) => questionFor(says(user, text), "mia", [one.one, two.one]).key.at(-1);
    return { one, two, meant };
  };
  const rhine = { type: "choice", questions: [{ ...CITIES, options: ["Bonn", "Kiel", "Ulm"], correct: 0 }] };
  const italy = { type: "typeit", questions: [{ q: "Capital of Italy?", answer: "Rome", points: 10 }] };

  it("give everybody the one they mean", () => {
    const { one, meant } = both(typed, italy, 14, 6);
    expect([meant("a", "Paris"), meant("a", "Rome")]).toEqual(["0", "1"]);
    // something wrong is for the older one, as long as they haven't answered that
    expect(meant("a", "Madrid")).toBe("0");
    one.vote("a:Madrid");
    expect([meant("a", "Milan"), meant("a", "Paris")]).toEqual(["1", "0"]);
  });

  it("tell letters from digits", () => {
    // (in front of the first one's options are letters)
    const now = both(choice, rhine, 14, 6);
    expect(["B", "bbb!", "2", "Kiel"].map((text) => now.meant("a", text))).toEqual(["0", "0", "1", "1"]);
    // … until most of them have the new one on their screens: then a letter is as good as a digit
    const later = (secs) => both(choice, rhine, 25, secs, { close: true }).meant("a", "B");
    expect([later(5), later(10)]).toEqual(["0", "1"]);
  });

  it("leave a question that nobody can have seen yet alone", () => {
    const { meant } = both(choice, rhine, 25, 3, { close: true });
    expect(meant("a", "2")).toBe("0");
    expect(both(typed, typed, 14, 3).meant("a", "Paris")).toBe("0"); // (also if that would be right there as well)
  });

  it("don't leave whoever has skipped one behind for the rest of the round", () => {
    const number = { type: "number", questions: [{ q: "How many?", answer: 42, points: 10 }] };
    const after = (secs) => both(number, number, 12, secs).meant("a", "30");
    expect([after(7.5), after(8)]).toEqual(["0", "1"]); // (now most of them have the second one on their screens)
  });

  it("may be three, if a chat is far behind", () => {
    clock.now = 1_000_000;
    const [one, two, three] = [choice, rhine, choice].map((round, qi) => {
      const at = table(round, { clock, key: `g/0-${qi}`, qi, delays: { mia: 25 } });
      at.time(15); // … then the next one is put
      return at;
    });
    const meant = (text) => questionFor(says("a", text), "mia", [one.one, two.one, three.one]).key.at(-1);
    expect([meant("B"), meant("2")]).toEqual(["0", "1"]);
    one.vote("a:B");
    expect(meant("C")).toBe("2");
  });
});
