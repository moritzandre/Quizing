import { describe, expect, it } from "vitest";
import { resultText } from "./farewell.js";
import { dragLink, onCanvas } from "./intoObs.js";

describe("the end of a show", () => {
  const game = {
    quiz: { title: "Friday Night" },
    players: [
      { name: "Mara", score: 40 },
      { name: "Chat", score: 75 },
      { name: "Jonas", score: 40 },
    ],
  };
  const viewers = [
    { name: "owl_77", points: 120, place: 1, hidden: false },
    { name: "rude_one", points: 110, place: 2, hidden: true },
    { name: "zugvogel", points: 90, place: 3, hidden: false },
    { name: "lurker", points: 0, place: 4, hidden: false },
  ];

  it("can be copied, with the viewers only if somebody asks for them", () => {
    expect(resultText(game, [], { best: "Best" })).toBe("Friday Night\n1. Chat: 75\n2. Mara: 40\n2. Jonas: 40");
    // whoever was hidden stays hidden, and whoever has no points isn't among the best
    expect(resultText(game, viewers, { best: "Best in the chat" })).toMatch(
      /Jonas: 40\n\nBest in the chat\n1\. owl_77: 120\n3\. zugvogel: 90$/,
    );
    expect(resultText(null, viewers, { best: "Best" })).toBe("Best\n1. owl_77: 120\n3. zugvogel: 90");
    expect(resultText(null, [], { best: "Best" })).toBe("");
  });

  it("calls for nobody when it is posted somewhere", () => {
    const loud = { ...game, players: [{ name: "@everyone", score: 5 }] };
    const best = [{ name: "@here", points: 3, place: 1, hidden: false }];
    expect(resultText(loud, best, { best: "Best" })).toBe(
      "Friday Night\n1. @\u2060everyone: 5\n\nBest\n1. @\u2060here: 3",
    );
  });

  it("has no result as long as nobody has a point", () => {
    const begun = { ...game, players: game.players.map((one) => ({ ...one, score: 0 })) };
    expect(resultText(begun, [], { best: "Best" })).toBe("");
    // (points can be lost, too)
    const lost = { ...begun, players: [...begun.players, { name: "Kim", score: -20 }] };
    expect(resultText(lost, [], { best: "Best" })).toMatch(/\n1\. Mara: 0\n.*\n.*\n4\. Kim: -20$/);
  });
});

describe("the picture in OBS", () => {
  it("brings its name along, in front of what is secret, and fills the canvas", () => {
    const link = "https://quiz.example/app/#/live/KEY";
    expect(dragLink(link, { width: 1920, height: 1080 })).toBe("https://quiz.example/app/?layer-name=Quiz#/live/KEY");
    // (upright, it lies on a canvas of its own, or beside something else)
    expect(dragLink(link, { width: 1080, height: 1920 })).toBe(
      "https://quiz.example/app/?layer-name=Quiz&layer-width=1080&layer-height=1920#/live/KEY",
    );
  });

  it("tells where a camera goes, on any canvas", () => {
    const box = { x: 60, y: 796, w: 432, h: 244 };
    expect(onCanvas(box, 1080)).toEqual(box);
    expect(onCanvas(box, 720)).toEqual({ x: 40, y: 531, w: 288, h: 163 });
    expect(onCanvas({ x: 24, y: 936, w: 508, h: 332 }, 1280, 1920)).toEqual({ x: 16, y: 624, w: 339, h: 221 });
  });
});
