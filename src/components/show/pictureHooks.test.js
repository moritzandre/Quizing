/* What happens in the picture by itself, while no news arrive: with a made-up clock, and with the real React. */

import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { using } from "../noPage.js";
import { roomAt } from "./picture/testRoom.js";
import { useLeaving } from "./picture/useLeaving.js";
import { LENGTH, useMoment } from "./picture/useMoment.js";
import { useLinger } from "./picture/useLinger.js";
import { useNewPlace } from "./picture/useNewPlace.js";
import { useSaying } from "./picture/useSaying.js";
import { useSteps } from "./picture/useSteps.js";

beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance", "Date"] }));
afterEach(() => vi.useRealTimers());

/** A hook that is given `start`, and later something else. */
async function trying(hook, start) {
  let set;
  const page = await using(() => {
    const [given, setGiven] = useState(start);
    set = setGiven;
    return hook(given);
  });
  return {
    page,
    wait: (ms) => page.act(() => vi.advanceTimersByTime(ms)),
    give: (next) => page.act(() => set(next)),
  };
}

describe("what the chat's line says", () => {
  const line = (...ids) => ({ mood: "news", says: ids.map((id) => ({ id })) });
  const saying = async (start) => {
    const it = await trying(({ line, about }) => useSaying(line, about).said.id, { line: start, about: "q1" });
    return { ...it, news: (more) => it.give((was) => ({ ...was, ...more })) };
  };

  it("gives each thing its time once, whatever joins", async () => {
    const { page, wait, news } = await saying(line("right", "more"));
    expect(page.now).toBe("right");
    await wait(2000);
    await news({ line: line("right", "first", "more") });
    await wait(2000);
    await news({ line: line("right", "first", "late", "more") });
    expect(page.now).toBe("right");
    await wait(1010);
    expect(page.now).toBe("first");
    await wait(5010);
    expect(page.now).toBe("late");
    await wait(5010);
    expect(page.now).toBe("more");
    await wait(4900);
    expect(page.now).toBe("more");
    await wait(110);
    expect(page.now).toBe("right");
    await wait(5010);
    expect(page.now).toBe("first");
    await page.leave();
  });

  it("makes room for news at once", async () => {
    const { page, wait, news } = await saying(line("right", "more"));
    await wait(5010);
    expect(page.now).toBe("more");
    await wait(700);
    await news({ line: line("right", "first", "more") });
    expect(page.now).toBe("more");
    await wait(810);
    expect(page.now).toBe("first");
    await wait(5010);
    expect(page.now).toBe("right");
    await wait(5010);
    expect(page.now).toBe("first");
    await wait(5010);
    expect(page.now).toBe("more");
    await page.leave();
  });

  it("starts anew with the next question, and copes with what is gone", async () => {
    const { page, wait, news } = await saying(line("right", "first", "more"));
    await wait(5010);
    expect(page.now).toBe("first");
    await news({ line: line("right", "more"), about: "q2" });
    expect(page.now).toBe("right");
    await wait(5010);
    expect(page.now).toBe("more");
    await news({ line: line("right", "best") });
    expect(page.now).toBe("right");
    await wait(5010);
    expect(page.now).toBe("best");
    await page.leave();
  });

  it("is quiet for a moment before it says so, and then takes its time", async () => {
    const { page, wait, news } = await saying({ mood: "ask", says: [{ id: "type" }] });
    await news({ line: { mood: "quiet", says: [{ id: "more" }, { id: "best" }] } });
    expect(page.now).toBe("type");
    await wait(360);
    expect(page.now).toBe("more");
    await wait(4800);
    expect(page.now).toBe("more");
    await wait(300);
    expect(page.now).toBe("best");
    await page.leave();
  });
});

describe("cameras", () => {
  const UP = [1000, 60];
  const DOWN = [280, 0];
  const steps = (start) =>
    trying((wanted) => {
      const { done, leaving } = useSteps(wanted, UP, DOWN);
      return `${done}${leaving ? " leaving" : ""}`;
    }, start);

  it("open step by step, and close the other way round", async () => {
    const { page, wait, give } = await steps(null);
    await wait(5000);
    expect(page.now).toBe("0");
    await give("a");
    await wait(990);
    expect(page.now).toBe("0");
    await wait(10);
    expect(page.now).toBe("1");
    await wait(60);
    expect(page.now).toBe("2");
    await wait(5000);
    expect(page.now).toBe("2");
    await give(null);
    expect(page.now).toBe("2 leaving");
    await wait(1);
    expect(page.now).toBe("1 leaving");
    await wait(270);
    expect(page.now).toBe("1 leaving");
    await wait(10);
    expect(page.now).toBe("0");
    await wait(5000);
    expect(page.now).toBe("0");
    await page.leave();
  });

  it("close before they are somewhere else, and open again without anybody's help", async () => {
    const { page, wait, give } = await steps("a");
    await wait(1000);
    await wait(60);
    expect(page.now).toBe("2");
    await give("b");
    expect(page.now).toBe("2 leaving");
    await wait(1);
    await wait(280);
    expect(page.now).toBe("0");
    await wait(1000);
    expect(page.now).toBe("1");
    await wait(60);
    expect(page.now).toBe("2");
    await page.leave();
  });

  it("wait again when something moves before they are open, and turn around on the way", async () => {
    const { page, wait, give } = await steps("a");
    await wait(900);
    await give("b");
    await wait(900);
    expect(page.now).toBe("0");
    await wait(100);
    expect(page.now).toBe("1");
    await give("c");
    expect(page.now).toBe("1 leaving");
    await give("b");
    expect(page.now).toBe("1");
    await wait(60);
    expect(page.now).toBe("2");
    await page.leave();
  });
});

describe("a guest's word that it is their camera", () => {
  const word = (on) => trying((yes) => useLinger(yes, 3000), on);

  it("isn't taken for granted, not even for a moment", async () => {
    const { page, wait, give } = await word(false);
    expect(page.now).toBe(false);
    await wait(2900);
    expect(page.now).toBe(false);
    await give(true);
    expect(page.now).toBe(true);
    await page.leave();
  });

  it("still counts while the host's page is loaded again, and no longer than that", async () => {
    const { page, wait, give } = await word(true);
    await give(false);
    await wait(2900);
    expect(page.now).toBe(true);
    await give(true);
    await wait(9000);
    expect(page.now).toBe(true);
    await give(false);
    await wait(2990);
    expect(page.now).toBe(true);
    await wait(10);
    expect(page.now).toBe(false);
    await page.leave();
  });
});

describe("the stage", () => {
  const WIDE = { x: 96, y: 132, w: 1728, h: 588 };
  const placed = async () => {
    const animate = vi.fn();
    const it = await trying((box) => {
      const stage = useNewPlace(box);
      stage.it.current = { animate };
      return stage;
    }, WIDE);
    expect(it.page.now.away).toBe(true);
    await it.wait(180);
    expect(it.page.now).toMatchObject({ box: WIDE, away: false });
    return { ...it, animate };
  };

  it("glides to its new place when there is less height for it", async () => {
    const { page, give, animate } = await placed();
    const low = { ...WIDE, h: 512 };
    await give(low);
    expect(page.now).toMatchObject({ box: low, away: false });
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.calls[0][0]).toEqual([{ transform: "translateY(38px)" }, { transform: "none" }]);
    await give({ ...low }); // (the same place once more is no news)
    expect(animate).toHaveBeenCalledTimes(1);
    await page.leave();
  });

  it("goes for a moment when its lines break anew, and nobody sees them do that", async () => {
    const { page, wait, give, animate } = await placed();
    const narrow = { ...WIDE, w: 1176, h: 712 };
    await give(narrow);
    expect(page.now).toMatchObject({ box: WIDE, away: true });
    await wait(200);
    expect(page.now).toMatchObject({ box: narrow, away: true });
    await wait(180);
    expect(page.now).toMatchObject({ box: narrow, away: false });
    expect(animate).not.toHaveBeenCalled();
    await page.leave();
  });
});

describe("what goes", () => {
  it("stays for a moment as it was", async () => {
    const { page, wait, give } = await trying(
      (rooms) =>
        useLeaving(
          rooms.map((room) => ({ key: "game", room })),
          400,
        ).map(({ room, leaving }) => `${room}${leaving ? " leaving" : ""}`),
      ["round 2"],
    );
    await give(["the end"]);
    expect(page.now).toEqual(["the end"]);
    await give([]);
    expect(page.now).toEqual(["the end leaving"]);
    await wait(390);
    expect(page.now).toEqual(["the end leaving"]);
    await wait(10);
    expect(page.now).toEqual([]);
    await give(["round 1"]);
    await give([]);
    await give(["round 1"]);
    await wait(9000);
    expect(page.now).toEqual(["round 1"]); // (back before it had gone)
    await page.leave();
  });
});

describe("a big moment", () => {
  const told = (n, kind = "lead", at = "revealed:choice") =>
    roomAt(at, { votes: { moment: n ? { n, kind, chat: "chat:mara_plays" } : null } });
  const moments = async (room) => {
    const it = await trying(({ room, missed }) => useMoment(room, missed)?.n ?? null, { room, missed: false });
    return { ...it, tell: (room, missed = false) => it.give({ room, missed }) };
  };

  it("is on once, for three seconds, after the points have landed", async () => {
    const { page, wait, tell } = await moments(told(0));
    await tell(told(5));
    expect(page.now).toBe(null);
    await wait(1300);
    expect(page.now).toBe(5);
    await tell(told(5));
    await wait(LENGTH - 10);
    expect(page.now).toBe(5);
    await wait(10);
    expect(page.now).toBe(null);
    await tell(told(5));
    await wait(9000);
    expect(page.now).toBe(null);
    await page.leave();
  });

  it("isn't told again to a page that has just come in, or when nobody could see it", async () => {
    const { page, wait, tell } = await moments(told(5));
    await wait(9000);
    expect(page.now).toBe(null);
    await tell(told(6), true);
    await tell(told(6));
    await wait(9000);
    expect(page.now).toBe(null);
    await page.leave();
  });

  it("ends by itself, also when the host's side has forgotten about it", async () => {
    const { page, wait, tell } = await moments(told(0, "wins", "end"));
    await tell(told(7, "wins", "end"));
    await wait(2600);
    expect(page.now).toBe(7);
    await tell(told(0, "wins", "end"));
    expect(page.now).toBe(7);
    await wait(LENGTH);
    expect(page.now).toBe(null);
    await page.leave();
  });

  it("says that a chat has the buzzer only until the host has said yes or no", async () => {
    const buzz = (more) => ({ ...told(5, "buzzer", "chatbuzz:classic"), ...more });
    for (const judged of [buzz({ misses: 1, buzzer: null }), told(5, "buzzer", "revealed:classic")]) {
      const { page, wait, tell } = await moments(told(0, "buzzer", "ask:classic"));
      await tell(buzz({ buzzer: null })); // (the news that it has it may come a moment later)
      await wait(0);
      await tell(buzz());
      expect(page.now).toBe(5);
      await tell(judged);
      expect(page.now).toBe(null);
      await page.leave();
    }
  });

  it("is over with its question", async () => {
    const { page, wait, tell } = await moments(told(0));
    await tell(told(5));
    await wait(1300);
    expect(page.now).toBe(5);
    await tell(told(5, "lead", "ask:number"));
    expect(page.now).toBe(null);
    await page.leave();
  });
});
