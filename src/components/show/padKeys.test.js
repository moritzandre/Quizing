import { describe, expect, it } from "vitest";
import { focusOf, keyAct } from "./padKeys.js";

const pad = { phase: "idle", turn: "free", count: 0, signs: null, filled: true, sent: false, focus: "page" };
const at = (more) => (press) => keyAct(press, { ...pad, ...more });
const digit = (n) => ({ code: `Digit${n}`, key: String(n) });
const letter = (key) => ({ code: `Key${key.toUpperCase()}`, key });
const SPACE = { code: "Space", key: " " };
const ENTER = { code: "Enter", key: "Enter" };
const BACK = { code: "Backspace", key: "Backspace" };
const RIGHT = { code: "ArrowRight", key: "ArrowRight" };

describe("the space bar", () => {
  it("is the buzzer, and says so when somebody else has it", () => {
    expect(at({ phase: "buzz" })(SPACE)).toEqual({ act: "buzz" });
    expect(at({ phase: "buzz", turn: "theirs" })(SPACE)).toEqual({ act: "no" });
    expect(at({ phase: "buzz", turn: "out" })(SPACE)).toEqual({ act: "no" });
  });

  it("buzzes once, however long it is held, and has nothing to do for whoever has the buzzer", () => {
    expect(at({ phase: "buzz" })({ ...SPACE, repeat: true })).toEqual({ act: "none" });
    expect(at({ phase: "buzz", turn: "mine" })(SPACE)).toEqual({ act: "none" });
  });

  it("counts while they hold another key to talk", () => {
    for (const talk of ["ctrlKey", "altKey"])
      expect(at({ phase: "buzz" })({ ...SPACE, [talk]: true }), talk).toEqual({ act: "buzz" });
  });

  it("still is the buzzer after somebody has clicked on a button, but not while they type", () => {
    expect(at({ phase: "buzz", focus: "button" })(SPACE)).toEqual({ act: "buzz" });
    expect(at({ phase: "buzz", focus: "field" })(SPACE)).toBe(null);
  });

  it("is nobody's business while there is nothing to buzz for", () => {
    for (const phase of ["idle", "choice", "number", "text", "slider", "map"]) expect(at({ phase })(SPACE)).toBe(null);
  });
});

describe("the options", () => {
  it("go by figures, on any keyboard and on its number pad", () => {
    const press = at({ phase: "choice", count: 4 });
    expect(press(digit(1))).toEqual({ act: "pick", at: 0, tap: false });
    expect(press({ code: "Digit4", key: "'" })).toMatchObject({ act: "pick", at: 3 }); // (a French one)
    expect(press({ code: "Numpad2", key: "2" })).toMatchObject({ act: "pick", at: 1 });
    expect(press(digit(5))).toEqual({ act: "no" });
    expect(press(digit(0))).toBe(null);
  });

  it("go by letters as well where letters stand in front of them, but only when these are tapped", () => {
    const signs = ["A", "B", "C"];
    expect(at({ phase: "choice", count: 3, signs })(letter("c"))).toEqual({ act: "pick", at: 2, tap: true });
    expect(at({ phase: "choice", count: 3, signs })(letter("C"))).toMatchObject({ act: "pick", at: 2 });
    expect(at({ phase: "choice", count: 3 })(letter("b"))).toMatchObject({ act: "pick", at: 1 });
    // "1 2 3" is what everybody sees: then a letter means nothing
    expect(at({ phase: "choice", count: 3, signs: ["1", "2", "3"] })(letter("b"))).toBe(null);
    expect(at({ phase: "choice", count: 3, signs })(letter("x"))).toBe(null);
  });

  it("aren't picked again and again by a key that is held, nor by a shortcut of the browser", () => {
    expect(at({ phase: "choice", count: 3 })({ ...letter("c"), repeat: true })).toEqual({ act: "none" });
    expect(at({ phase: "choice", count: 3 })({ ...letter("c"), ctrlKey: true })).toBe(null);
    // (whoever holds that key to talk sees that the figure hasn't counted, and the browser can go to its second tab)
    expect(at({ phase: "choice", count: 3 })({ ...digit(2), ctrlKey: true })).toEqual({ act: "no", shared: true });
  });
});

describe("what is typed", () => {
  it("ends up in the field, wherever the focus is", () => {
    expect(at({ phase: "number" })(digit(7))).toEqual({ act: "type" });
    expect(at({ phase: "number" })({ code: "Slash", key: "-" })).toEqual({ act: "type" });
    expect(at({ phase: "text", focus: "button" })(letter("é"))).toEqual({ act: "type" });
    expect(at({ phase: "text" })(BACK)).toEqual({ act: "type" });
    expect(at({ phase: "text", focus: "field" })(letter("a"))).toBe(null); // (it is there already)
    expect(at({ phase: "text" })({ code: "Tab", key: "Tab" })).toBe(null);
  });

  it("is sent with enter, once", () => {
    for (const phase of ["number", "text", "slider"]) {
      expect(at({ phase })(ENTER)).toEqual({ act: "send" });
      expect(at({ phase })({ code: "NumpadEnter", key: "Enter" })).toEqual({ act: "send" });
      expect(at({ phase, sent: true })(ENTER)).toBe(null);
      expect(at({ phase, focus: "button" })(ENTER)).toBe(null); // (that presses the button)
      // (a slider stands in the middle before anybody has touched it: that is no answer)
      expect(at({ phase, filled: false })(ENTER)).toEqual({ act: "no" });
    }
    expect(at({ phase: "choice", count: 4 })(ENTER)).toBe(null);
  });

  it("can be an arrow, for a point on a scale", () => {
    expect(at({ phase: "slider" })(RIGHT)).toEqual({ act: "type" });
    expect(at({ phase: "slider", focus: "control" })(RIGHT)).toBe(null); // (a slider moves by itself)
    expect(at({ phase: "choice", count: 4 })(RIGHT)).toBe(null);
  });

  it("isn't what somebody holds to talk: not in the field, and not once the answer is in", () => {
    const held = { ...letter("v"), repeat: true };
    for (const phase of ["number", "text"]) {
      expect(at({ phase, focus: "field" })(held)).toEqual({ act: "unsay" });
      expect(at({ phase })(held)).toBe(null);
      expect(at({ phase, sent: true })(letter("v"))).toBe(null);
      expect(at({ phase, sent: true })(BACK)).toEqual({ act: "type" }); // (this is how it is opened again)
    }
    for (const press of [digit(0), BACK, SPACE])
      expect(at({ phase: "number", focus: "field" })({ ...press, repeat: true })).toBe(null);
  });

  it("belongs to the last question as long as somebody types on", () => {
    for (const phase of ["number", "text", "slider"])
      for (const focus of ["page", "field", "control"]) {
        const press = at({ phase, focus, stale: true });
        for (const key of [letter("r"), digit(7), SPACE, BACK, RIGHT, ENTER]) {
          expect(press(key), key.code).toEqual({ act: "no" });
          expect(press({ ...key, repeat: true }), key.code).toEqual({ act: "none" });
        }
        expect(press({ code: "Tab", key: "Tab" })).toBe(null);
        expect(press({ ...letter("r"), ctrlKey: true })).toBe(null);
      }
  });
});

describe("where the keys go", () => {
  const el = (...selectors) => ({ matches: (list) => list.split(", ").some((one) => selectors.includes(one)) });
  it("is known for all that can have the focus", () => {
    expect(focusOf(null)).toBe("page");
    expect(focusOf(el("body"))).toBe("page");
    expect(focusOf(el("input"))).toBe("field");
    expect(focusOf(el("input", "input[type=range]"))).toBe("control");
    expect(focusOf(el("button"))).toBe("button");
    expect(focusOf(el("div"))).toBe("page");
  });
});
