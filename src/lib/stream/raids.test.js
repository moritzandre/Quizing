import { describe, expect, it } from "vitest";
import { createRaids } from "./raids.js";

/** Two chats, and a clock that somebody else turns. */
function evening(how) {
  const clock = { now: 1_800_000_000_000 };
  const raids = createRaids({ now: () => clock.now, ...how });
  return {
    raids,
    clock,
    come: (name, chat = "mia", many = 214) =>
      raids.come(chat, { user: `id-${name}`, login: name.toLowerCase(), name, many }),
    /** @returns {boolean} is there something new to be seen? */
    pass(secs) {
      clock.now += secs * 1000;
      return raids.settle();
    },
  };
}

describe("a raid", () => {
  it("is news for two minutes, in the chat that it has come into", () => {
    const { raids, come, pass } = evening();
    expect(raids.look("mia")).toBe(null);
    expect(come("Tom")).toBe(true);
    expect(raids.look("mia")).toEqual({ name: "Tom", many: 214, greeting: "may" });
    expect(raids.look("ole")).toBe(null);
    pass(119);
    expect(raids.look("mia")).not.toBe(null);
    pass(1);
    expect(raids.look("mia")).toBe(null);
  });

  it("counts once, also if two connections tell of it. An hour later it is another one", () => {
    const { raids, come, pass } = evening();
    expect([come("Tom"), come("Tom"), come("Tom", "ole")]).toEqual([true, false, true]);
    pass(3600);
    expect(come("Tom", "mia", 90)).toBe(true);
    expect(raids.look("mia")).toMatchObject({ many: 90 });
  });

  it("may come after another one: then the panel speaks of the last", () => {
    const { raids, come, pass } = evening();
    come("Tom");
    raids.greet("mia");
    pass(5);
    come("Eva", "mia", 1);
    expect(raids.look("mia")).toEqual({ name: "Eva", many: 1, greeting: "may" });
    expect(raids.greeted).toEqual([{ channel: "mia", name: "Tom" }]); // (his viewers may finish reading that)
  });

  it("is greeted for ten seconds, once, and only if somebody says so", () => {
    const { raids, come, pass } = evening();
    raids.greet("mia"); // (nobody is there)
    come("Tom");
    pass(3);
    expect(raids.greeted).toEqual([]);
    raids.greet("mia");
    expect(raids.greeted).toEqual([{ channel: "mia", name: "Tom" }]);
    expect(raids.look("mia").greeting).toBe("now");
    pass(9);
    raids.greet("mia"); // (pressed twice)
    pass(1);
    expect([raids.greeted, raids.look("mia").greeting]).toEqual([[], "done"]);
    raids.greet("mia");
    expect(raids.greeted).toEqual([]);
  });

  it("isn't greeted if its name couldn't be that of a viewer in the picture", () => {
    const words = ["troll"];
    const { raids, come } = evening({ unwanted: (name) => words.some((word) => name.toLowerCase().includes(word)) });
    come("TrollKing");
    expect(raids.look("mia")).toMatchObject({ name: "TrollKing", greeting: "no" });
    raids.greet("mia");
    expect(raids.greeted).toEqual([]);
    // … also if the host only finds that out when it is there
    come("Tom", "ole");
    raids.greet("ole");
    words.push("tom");
    expect([raids.greeted, raids.look("ole").greeting]).toEqual([[], "no"]);
  });

  it("has a name in any case: letters that nobody can see are none", () => {
    const { raids, come } = evening();
    raids.come("mia", { user: "1", login: "tom_live", name: "\u200b\u202e", many: 3 });
    expect(raids.look("mia").name).toBe("tom_live");
    come("x".repeat(80), "ole");
    expect(raids.look("ole").name.length).toBeLessThan(30);
  });

  it("is forgotten along with whoever has brought it, and with everything else", () => {
    const { raids, come } = evening();
    come("Tom");
    raids.greet("mia");
    come("Eva", "ole");
    raids.forget("id-Tom");
    expect([raids.look("mia"), raids.greeted, raids.look("ole")?.name]).toEqual([null, [], "Eva"]);
    raids.clear();
    expect(raids.look("ole")).toBe(null);
  });

  it("says when there is something else to be seen, and doesn't otherwise", () => {
    const { raids, come, clock, pass } = evening();
    expect(pass(1)).toBe(false);
    come("Tom");
    expect([pass(0), pass(30)]).toEqual([true, false]);
    raids.greet("mia");
    expect([pass(1), pass(8), pass(1), pass(1)]).toEqual([true, false, true, false]);
    expect([pass(78), pass(1)]).toEqual([false, true]); // (two minutes)
    // somebody puts the computer's clock back by an hour: nothing stays there for that long
    come("Eva");
    pass(0);
    clock.now -= 3600_000;
    expect(raids.settle()).toBe(true);
    expect(raids.look("mia")).toBe(null);
  });
});
