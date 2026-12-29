import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NOTICE, PATIENCE, RACE, createBuzzer, readyFor, toGoBy } from "./buzzer.js";

const HOST = { id: "host", ready: true, trip: 0, out: false };
const guest = (id, more) => ({ id, ready: "", trip: 100, out: false, ...more });

let home; // who is there
let gone; // who has a place, but isn't there
let thrownOut; // who isn't in the game any more
let first; // who got the buzzer, one after the other
let extra; // by how much more the question was worth when the last of them pressed
let onNews;
let buzzer;
const pass = (ms) => vi.advanceTimersByTime(ms);
const start = (...people) => {
  home = people;
  [gone, thrownOut, first] = [[], [], []];
  onNews = vi.fn();
  buzzer = createBuzzer({
    ...{ seats: () => home, away: () => gone, plays: (id) => !thrownOut.includes(id) },
    onFirst: ({ deviceId, more }) => (first.push(deviceId), (extra = more)),
    onChange: () => onNews(buzzer?.told),
  });
};
/** Somebody comes (back). */
const comes = (one) => {
  home = [...home, one];
  gone = gone.filter(({ id }) => id !== one.id);
  buzzer.look();
};
/** Somebody's page says that it has the question. */
const has = (id, qKey = "0-0", opened = buzzer.told.opened) => {
  home = home.map((one) => (one.id === id ? { ...one, ready: readyFor(qKey, opened) } : one));
  buzzer.look();
};
/** Put a question, and let everybody have it at once. */
const ask = (qKey = "0-0", how = { race: true }) => {
  buzzer.open(qKey, how);
  for (const { id, ready } of home) if (ready !== true) has(id, qKey);
  pass(NOTICE + 20);
};
/** The next hint is opened. (`says` = what somebody says who has it.) */
const hint = (n, worth) => buzzer.news({ hintsShown: n }, 0, worth);
const says = (n) => toGoBy({ hintsShown: n });
const press = (id, saw) => buzzer.press({ deviceId: id }, saw && { opened: buzzer.told.opened, step: says(0), ...saw });

beforeEach(() => {
  vi.useFakeTimers({ now: 1_800_000_000_000 });
});
afterEach(() => {
  buzzer.close();
  vi.useRealTimers();
});

describe("a question", () => {
  it("opens for everybody at the same moment, as soon as all of them have it", () => {
    start(guest("mia"), guest("tom"), HOST);
    buzzer.open("0-0", { race: true });
    expect(buzzer).toMatchObject({ covered: true, seen: null, told: { opened: expect.any(String), opens: null } });
    has("mia");
    pass(1000);
    expect(buzzer.told.opens).toBe(null);
    has("tom", "0-0", "another opening");
    has("tom", "0-1");
    expect(buzzer.told.opens).toBe(null);
    has("tom");
    const { opens } = buzzer.told;
    expect(opens).toBe(Date.now() + NOTICE);
    expect(press("mia", { ms: 0 })).toBe(false);
    pass(NOTICE - 20);
    expect(buzzer).toMatchObject({ covered: true, seen: null });
    pass(40);
    expect(buzzer).toMatchObject({ covered: false, seen: "0-0", told: { opens } });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("is there at once when nobody plays from home, and the first message wins", () => {
    start();
    buzzer.open("0-0", { race: true });
    expect(buzzer).toMatchObject({ covered: false, seen: "0-0", told: {} });
    expect([press("chat:kim"), press("host", {}), first]).toEqual([true, false, ["chat:kim"]]);
    expect(vi.getTimerCount()).toBe(0);
  });

  describe("doesn't keep everybody waiting for one of them", () => {
    /** Mia has it after a tenth of a second, and somebody else `late` (ms, or never). How long do they wait for it? */
    const wait = (qKey, id, late) => {
      buzzer.open(qKey, { race: true });
      const from = Date.now();
      setTimeout(() => has("mia", qKey), 100);
      if (late) setTimeout(() => has(id, qKey), late);
      while (buzzer.told.opens == null) pass(20);
      const waited = Date.now() - from;
      pass(4000);
      return waited;
    };
    const about = (ms) => expect.closeTo(ms, -2);

    it("whose page says nothing: three seconds, twice, and then not any more until it has one in time", () => {
      start(guest("mia"), guest("mute"));
      expect(wait("0-0", "mute")).toEqual(about(PATIENCE));
      // (that the buzzer opens again is no question of its own, and whoever has it by then is too late)
      buzzer.open("0-0", { race: true });
      has("mute", "0-0");
      pass(NOTICE + 20);
      expect(wait("0-1", "mute")).toEqual(about(PATIENCE));
      expect(wait("0-2", "mute")).toEqual(about(100));
      expect(wait("0-3", "mute", 300)).toEqual(about(100));
      expect(wait("0-4", "mute")).toEqual(about(PATIENCE));
    });

    it("who is always the last by far: twice, and then for a second at most, until they are in time again", () => {
      start(guest("mia"), guest("slow"), HOST);
      expect(["0-0", "0-1", "0-2", "0-3"].map((qKey) => wait(qKey, "slow", 2700))).toEqual([2700, 2700, 1100, 1100].map(about)); // prettier-ignore
      expect([wait("0-4", "slow", 900), wait("0-5", "slow", 2700)]).toEqual([900, 2700].map(about));
      // (whoever has only fallen silent isn't waited for at all: they may be gone)
      expect([wait("0-6", "slow"), wait("0-7", "slow")]).toEqual([PATIENCE, 100].map(about));
      // (and nobody is late who is on their own)
      start(guest("slow"));
      for (const qKey of ["0-0", "0-1", "0-2"]) expect(wait(qKey, "slow", 2700)).toEqual(about(2700));
    });
  });

  it("doesn't wait for somebody who has gone, and nothing is held up by whoever comes in the middle", () => {
    start(guest("mia"), guest("tom"));
    buzzer.open("0-0", { race: true });
    has("mia");
    pass(500);
    home = home.filter(({ id }) => id !== "tom");
    gone = [guest("tom")];
    buzzer.look();
    expect(buzzer.told.opens).toBe(Date.now() + NOTICE);
    const { told } = buzzer;
    comes(guest("tom"));
    comes(guest("lou"));
    pass(NOTICE + 20);
    expect(buzzer).toMatchObject({ covered: false, told });
    home = [];
    buzzer.open("0-1", { race: true });
    expect(buzzer.covered).toBe(false);
  });

  it("is never covered a second time: only its buzzer stays dark until it opens again for everybody", () => {
    start(guest("mia"), HOST);
    ask();
    const before = buzzer.told;
    press("mia", { ms: 300 });
    press("host", {});
    buzzer.open("0-0", { race: true }); // (that was wrong)
    expect(buzzer).toMatchObject({ covered: true, seen: "0-0" });
    expect(buzzer.told.opened).not.toBe(before.opened);
    expect(buzzer.told.opens).toBe(Date.now() + NOTICE);
    pass(NOTICE + 20);
    expect(buzzer.covered).toBe(false);
    expect(press("mia", { opened: before.opened, ms: 300 })).toBe(false); // (sent again, but meant for before)
  });

  it("is still open for those who come back after the host's page was loaded anew, and its buzzer waits for them", () => {
    const back = (...people) => {
      start();
      gone = people;
      buzzer.open("0-0", { race: true, again: true });
      expect(buzzer).toMatchObject({ covered: people.length > 0, seen: "0-0" });
    };
    back(guest("mia"), guest("tom"));
    expect(buzzer.told).toEqual({ opened: expect.stringMatching(/./), opens: null });
    pass(300);
    comes(guest("mia"));
    pass(900);
    expect([press("mia", { ms: 1 }), buzzer.told.opens]).toEqual([false, null]);
    comes(guest("tom"));
    expect(buzzer.told.opens).toBe(Date.now() + NOTICE);
    pass(NOTICE + 20);
    expect(buzzer.covered).toBe(false);

    // (whoever has gone for good keeps nobody waiting for long)
    back(guest("mia"), guest("gone"));
    comes(guest("mia"));
    pass(PATIENCE);
    expect(buzzer.told.opens).not.toBe(null);
    pass(NOTICE);
    expect([press("mia", { ms: 1 }), first]).toEqual([true, ["mia"]]); // (nor does a race wait for them)
    ask("0-1"); // (… nor another question)
    expect(buzzer.covered).toBe(false);

    // (and somebody new in the middle of a question gives everybody the same start once more)
    back();
    comes(guest("lou"));
    expect(buzzer).toMatchObject({ covered: true, seen: "0-0", told: { opens: Date.now() + NOTICE } });
  });

  it("goes on taking answers when it is put once more, and is a new one after it was gone", () => {
    start(guest("mia"));
    ask("1-0", {});
    buzzer.open("1-0", { again: true });
    expect(buzzer).toMatchObject({ covered: false, seen: "1-0", told: {} });
    buzzer.open(null);
    expect(buzzer).toMatchObject({ covered: false, seen: null, told: {} });
    buzzer.open("1-0");
    expect(buzzer).toMatchObject({ covered: true, seen: null });
  });

  it("opens on time even if this page is too busy to notice", () => {
    start(guest("mia"));
    buzzer.open("0-0", { race: true });
    has("mia");
    vi.setSystemTime(Date.now()); // (no timer runs from here on, only the clock)
    const { now } = performance;
    vi.spyOn(performance, "now").mockImplementation(() => now.call(performance) + NOTICE + 5);
    expect(buzzer.isOpen()).toBe(true);
    expect(onNews).toHaveBeenLastCalledWith(buzzer.told);
    vi.restoreAllMocks();
  });
});

describe("at the buzzer", () => {
  it("whoever took less time is first, not whoever is nearer, and the others hear nothing until then", () => {
    start(guest("near", { trip: 10 }), guest("far", { trip: 450 }), guest("idle"));
    ask();
    pass(700);
    expect(press("near", { ms: 700 })).toBe(true);
    expect([buzzer.racing, first]).toEqual([true, []]);
    pass(65);
    expect(press("near", { ms: 1 })).toBe(false); // (one press each)
    press("far", { ms: 540 });
    expect(press("chat:kim")).toBe(false); // (none of a chat's business)
    pass(RACE);
    expect([buzzer.racing, first]).toEqual([false, ["far"]]);
    expect([press("idle", { ms: 100 }), press("chat:kim")]).toEqual([false, false]);
  });

  it("nobody waits longer than for those who can still press", () => {
    start(guest("mia"), guest("tom"), guest("sad", { out: true }), HOST);
    ask();
    pass(500);
    press("mia", { ms: 450 });
    press("host", {});
    expect(first).toEqual([]);
    press("tom", { ms: 440 });
    expect(first).toEqual(["tom"]);
  });

  it("whoever is sent away before it is decided doesn't get it, and without them the others go on", () => {
    start(guest("mia"), guest("tom"), HOST);
    ask();
    pass(500);
    press("mia", { ms: 400 });
    press("tom", { ms: 450 });
    thrownOut = ["mia"];
    pass(RACE + 20);
    expect(first).toEqual(["tom"]);

    buzzer.open("0-0", { race: true });
    pass(NOTICE + 20);
    press("tom", { ms: 0 });
    thrownOut = ["tom"];
    pass(RACE + 20);
    expect([buzzer.racing, buzzer.covered, first, vi.getTimerCount()]).toEqual([false, false, ["tom"], 0]);
    pass(500);
    press("host", {});
    pass(RACE + 20);
    expect(first).toEqual(["tom", "host"]);
  });

  it("whoever needed fewer hints is first, as long as the next one can't have been there yet, and gets what it was worth", () => {
    const race = (after) => {
      start(guest("near", { trip: 10 }), guest("far", { trip: 400 }), HOST);
      ask();
      hint(1, 30);
      pass(5000);
      hint(2, 20);
      pass(120);
      press("near", { step: says(2), ms: 110 });
      pass(after - 120);
      press("far", { step: says(1), ms: 5000 });
      hint(3, 10); // (somebody is impatient)
      pass(1000);
      return [first[0], extra];
    };
    expect(race(210)).toEqual(["far", 20]); // it was under way already when the hint came
    expect(race(610)).toEqual(["near", 10]);
  });

  it.each([
    ["", 440],
    [", even if both take a bit longer than usual", 575],
  ])("somebody far away has the time that a new hint takes to them and their press back%s", (_, later) => {
    start(guest("near", { trip: 10 }), guest("far", { trip: 480 }), HOST);
    ask();
    hint(1);
    pass(300);
    press("near", { step: says(1), ms: 290 });
    pass(later);
    press("far", { step: says(1), ms: 250 });
    pass(RACE);
    expect(first).toEqual(["far"]);
  });

  it("a hint that comes while the buzzer is about to open again is there earlier for some, but nobody gains by that", () => {
    start(guest("near", { trip: 10 }), guest("far", { trip: 480 }), HOST);
    ask();
    buzzer.open("0-0", { race: true });
    pass(330);
    hint(1); // (it gets there after 5 and 240 ms, but the buzzer opens after 70)
    pass(70 + 405);
    press("near", { step: says(1), ms: 400 });
    pass(355);
    press("far", { step: says(1), ms: 350 });
    pass(600);
    expect(first).toEqual(["far"]);
  });

  it("a clip that begins in a moment is there for everybody at once, together with the hint it belongs to", () => {
    start(guest("near", { trip: 10 }), guest("far", { trip: 480 }), HOST);
    ask();
    pass(3000);
    buzzer.news(null, 600);
    hint(1);
    pass(600 + 500);
    press("near", { step: says(1), ms: 490 });
    pass(150);
    press("far", { step: says(1), ms: 400 });
    pass(RACE);
    expect(first).toEqual(["far"]);
  });

  it("whoever presses before a clip has begun didn't hear anything of it, and is judged by when that was", () => {
    start(guest("near", { trip: 10 }), guest("far", { trip: 480 }), HOST);
    const race = (...presses) => {
      ask(`0-${first.length}`);
      pass(3000);
      buzzer.news(null, 600);
      for (const [at, id, saw] of presses) setTimeout(() => press(id, saw), at);
      pass(2000);
      return first.at(-1);
    };
    const without = { step: says(0) - 1, ms: 0 };
    expect(race([305, "near", without], [440, "far", without])).toBe("far"); // (200 ms after "play", and 300)
    expect(race([100, "host", {}], [440, "far", without])).toBe("host");
    expect(race([700, "near", { ms: 95 }], [800, "far", without])).toBe("far"); // (just before it began there)
  });

  it("a lie is worth no more than the way could explain, and nonsense counts when it arrives", () => {
    const race = (lie, at = 900) => {
      start(guest("honest"), guest("other"), HOST);
      ask();
      pass(at - 200);
      press("honest", { ms: at - 250 });
      pass(200);
      press("other", lie);
      pass(RACE);
      return first[0];
    };
    expect(race({ ms: 0 })).toBe("honest"); // 900 - 50 - 100 is more than 650
    for (const lie of [{}, { ms: "1" }, { ms: -5 }, { ms: NaN }, { ms: 1, step: -1 }, { ms: 1, step: "0" }])
      expect(race(lie)).toBe("honest");
    start(guest("honest", { trip: 0 }), guest("other", { trip: -1e9 }), guest("more", { trip: NaN }));
    ask();
    pass(500);
    press("honest", { ms: 390 });
    press("other", { step: 99, ms: 395 });
    press("more", { step: 0, ms: 399 });
    expect(first).toEqual(["honest"]);
    // (nor can they have done without a hint that has been there for a while)
    start(guest("honest"), guest("other"), HOST);
    ask();
    pass(5000);
    hint(1);
    pass(900);
    press("honest", { step: says(1), ms: 800 });
    pass(250);
    press("other", { step: says(0), ms: 0 });
    pass(RACE);
    expect(first).toEqual(["honest"]);
  });
});

/* People who live 2 to 240 ms away, with computers that take their time, and an idea of the host's clock that is a bit
   off. Every one of them presses, and we know how long they took. */
describe("over a long evening, the quickest one wins", () => {
  let seed = 7;
  const between = (a, b) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return a + ((b - a) * seed) / 4294967296;
  };
  /** A picture that clears up has a new step so often (ms). */
  const CLEARER = 480;

  it.each(["a new question", "the others may try", "a new hint", "a picture that clears up"])("%s", (how) => {
    const MANY = 120;
    const wrongBy = [];
    let nearest = 0;
    const clears = how === "a picture that clears up";
    for (let i = 0; i < MANY; i++) {
      const people = ["ann", "ben", "cem", "dan"].map((id) => ({
        ...{ id, way: between(2, 240), load: between(5, 900), think: between(300, 1500), off: between(-10, 10) },
        ...{ sees: null, late: () => between(0, 40) },
      }));
      start(...people.map(({ id, way }) => guest(id, { trip: Math.round((2 * way + between(0, 60)) / 50) * 50 })));
      let step = 0;
      /** What they had to go by (every step of the picture has to get to them), and for how long. */
      const seen = ({ think, way }) => {
        if (!clears) return { step: toGoBy({ step }), ms: Math.round(think) };
        const n = Math.max(0, Math.floor((think - way) / CLEARER));
        return { step: toGoBy({ morphProgress: n / 50 }), ms: Math.round(n ? think - way - n * CLEARER : think) };
      };
      const pressed = (one, opened) =>
        setTimeout(() => {
          const saw = { opened, ...seen(one) };
          setTimeout(() => buzzer.press({ deviceId: one.id }, saw), one.way + one.late());
        }, one.think);
      const hears = (one, { opened, opens }) => {
        if (opened && opened !== one.has) {
          one.has = opened;
          setTimeout(() => setTimeout(() => opened === buzzer.told.opened && has(one.id), one.way), one.load);
        }
        if (opens == null || one.sees === opened) return;
        one.sees = opened;
        if (how !== "a new hint") setTimeout(() => pressed(one, opened), opens - Date.now() + one.off);
      };
      onNews.mockImplementation((told) => people.forEach((one) => setTimeout(() => hears(one, told), one.way)));
      buzzer.open("0-0", { race: true, again: how === "the others may try" });
      if (clears) {
        while (buzzer.covered) pass(1);
        for (let n = 1; n <= 4; n++) setTimeout(() => buzzer.news({ morphProgress: n / 50 }), n * CLEARER);
      } else pass(1800);
      if (how === "a new hint") {
        step = 1;
        buzzer.news({ step });
        for (const one of people) setTimeout(() => pressed(one, buzzer.told.opened), one.way);
      }
      pass(8000);
      // (first is who had less to go by, and then who took less time)
      const sum = (one) => seen(one).step * 10_000 + seen(one).ms;
      const byTime = people.toSorted((a, b) => sum(a) - sum(b));
      if (first[0] !== byTime[0].id) wrongBy.push(sum(byTime[1]) - sum(byTime[0]));
      const byMessage = people.toSorted((a, b) => a.think + 2 * a.way - b.think - 2 * b.way);
      nearest += byMessage[0] !== byTime[0];
      buzzer.close();
      vi.clearAllTimers();
    }
    expect(Math.max(0, ...wrongBy)).toBeLessThan(25); // (and when not, it was a matter of a blink)
    expect(wrongBy.length).toBeLessThan(MANY * 0.03);
    expect(nearest).toBeGreaterThan(MANY * 0.1); // (the first message would have been somebody else's)
  });
});
