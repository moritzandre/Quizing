import { describe, it, expect } from "vitest";
import { foreignMedia, withoutMedia } from "./rights.js";
import { normalizeQuiz, deepClone } from "../model.js";
import { FARM_QUIZZES } from "../../data/farmQuiz.js";
import { SAMPLE_QUIZ } from "../../data/sampleQuiz.js";
import { XMAS_QUIZZES } from "../../data/xmasQuiz.js";

const HOME = "https://quiz.example/app/#/studio";
const YT = "https://www.youtube.com/watch?v=abcdefghijk";
const SP = "https://open.spotify.com/track/abc123";
const quiz = (...rounds) => normalizeQuiz({ id: "q", title: "T", rounds });
const found = (q) => foreignMedia(q, HOME).map((m) => [m.key, m.kind, m.from, m.risky]);

describe("foreignMedia", () => {
  it("finds clips wherever they can be", () => {
    const q = quiz(
      { type: "classic", questions: [{ q: "?", a: "!" }] },
      { type: "video", questions: [{ url: YT }, { url: "" }, { url: "https://cdn.example/a.mp3" }] },
      { type: "clip", questions: [{ url: SP, start: 0, end: 20 }] },
      {
        type: "hints",
        questions: [{ answer: "x", hints: ["text", { type: "audio", url: "https://a.example/b.ogg" }] }],
      },
      { type: "connect", questions: [{ answer: "x", clues: [{ type: "video", url: "https://a.example/b.mp4" }] }] },
      {
        type: "jeopardy",
        categories: [
          { name: "A", questions: [{ clue: "a" }] },
          { name: "B", questions: [{ clue: "b" }, { clue: "c", media: { type: "audio", url: SP } }] },
        ],
      },
    );
    expect(found(q)).toEqual([
      ["1//0/url", "youtube", "youtube.com", true],
      ["1//2/url", "sound", "cdn.example", true],
      ["2//0/url", "spotify", "spotify.com", true],
      ["3//0/1", "sound", "a.example", true],
      ["4//0/0", "video", "a.example", true],
      ["5/1/1/media", "spotify", "spotify.com", true],
    ]);
  });

  it("mentions pictures and street views, but doesn't call them risky", () => {
    const q = quiz(
      { type: "image", questions: [{ url: "https://pics.example/a.jpg" }] },
      { type: "morph", questions: [{ url: "https://pics.example/b.jpg" }] },
      { type: "fusion", questions: [{ urlA: "https://pics.example/c.jpg", urlB: "data:image/png;base64,AAAA" }] },
      { type: "map", questions: [{ q: "Where?", lat: 1, lng: 2, street: "123456" }] },
    );
    expect(found(q)).toEqual([
      ["0//0/url", "picture", "pics.example", false],
      ["1//0/url", "picture", "pics.example", false],
      ["2//0/urlA", "picture", "pics.example", false],
      ["3//0/street", "street", "mapillary.com", false],
    ]);
  });

  it("has nothing to say about the app's own files, nor about uploads", () => {
    const q = quiz(
      { type: "video", questions: [{ url: "./xmas/carol.wav" }, { url: "https://quiz.example/app/xmas/carol.wav" }] },
      { type: "image", questions: [{ url: "xmas/globe.png" }, { url: "data:image/png;base64,AAAA" }, { url: "" }] },
    );
    expect(found(q)).toEqual([]);
    // a clip that was uploaded is mentioned: whoever has it may have bought it, which is no licence to stream it
    const upload = quiz({ type: "video", questions: [{ url: "data:audio/mp3;base64,AAAA" }] });
    expect(found(upload)).toEqual([["0//0/url", "sound", "", false]]);
  });

  it("finds nothing risky in the editions' own quizzes, which play their own songs", () => {
    for (const q of [XMAS_QUIZZES, FARM_QUIZZES].flatMap(Object.values))
      expect(foreignMedia(normalizeQuiz(q), HOME).filter((m) => m.risky)).toEqual([]);
  });
});

describe("withoutMedia", () => {
  it("leaves the quiz as it is if there is nothing to take out", () => {
    const q = normalizeQuiz(SAMPLE_QUIZ);
    expect(withoutMedia(q, [])).toBe(q);
  });

  it("takes out clips with their questions, and rounds that are empty then", () => {
    const q = quiz(
      { type: "classic", title: "Text", questions: [{ q: "?", a: "!" }] },
      { type: "video", title: "Only clips", questions: [{ url: YT }, { url: SP }] },
      { type: "video", title: "One is left", questions: [{ url: YT }, { url: "xmas/carol.wav", a: "carol" }] },
    );
    const before = deepClone(q);
    const out = withoutMedia(
      q,
      foreignMedia(q, HOME).map((m) => m.key),
    );
    expect(out.rounds.map((r) => [r.title, r.questions.length])).toEqual([
      ["Text", 1],
      ["One is left", 1],
    ]);
    expect(out.rounds[1].questions[0].a).toBe("carol");
    expect(q).toEqual(before); // the quiz itself stays complete
    expect(foreignMedia(out, HOME)).toEqual([]);
  });

  it("keeps a question that has enough left to ask", () => {
    const q = quiz(
      { type: "hints", questions: [{ answer: "x", hints: ["old", { type: "audio", url: SP }, "easy"] }] },
      { type: "connect", questions: [{ answer: "x", clues: [{ type: "audio", url: SP }, ""] }] },
      {
        type: "jeopardy",
        categories: [
          {
            name: "Mixed",
            questions: [
              { clue: "Who sings this?", points: 100, media: { type: "video", url: YT } },
              { clue: "", points: 200, media: { type: "audio", url: SP } },
              { clue: "just words", points: 300 },
            ],
          },
          { name: "Songs", questions: [{ clue: "", media: { type: "audio", url: SP } }] },
        ],
      },
      {
        type: "map",
        questions: [
          { q: "Where?", lat: 1, lng: 2, street: "123" },
          { q: "", street: "456" },
        ],
      },
    );
    const out = withoutMedia(
      q,
      foreignMedia(q, HOME).map((m) => m.key),
    );
    expect(out.rounds.map((r) => r.type)).toEqual(["hints", "jeopardy", "map"]);
    expect(out.rounds[0].questions[0].hints).toEqual(["old", "easy"]);
    expect(out.rounds[1].categories.map((c) => [c.name, c.questions.map((x) => [x.clue, x.media, x.points])])).toEqual([
      ["Mixed", [["just words", null, 300]]],
    ]);
    expect(out.rounds[2].questions.map((x) => [x.q, x.street])).toEqual([["Where?", ""]]);
    // what comes out is a quiz like any other
    expect(normalizeQuiz(out)).toEqual(out);
  });

  it("takes out only what it is told to", () => {
    const q = quiz({
      type: "video",
      questions: [
        { url: YT, a: "one" },
        { url: YT, a: "two" },
      ],
    });
    expect(withoutMedia(q, ["0//1/url"]).rounds[0].questions.map((x) => x.a)).toEqual(["one"]);
    expect(withoutMedia(q, ["7//0/url", "nonsense"]).rounds[0].questions).toHaveLength(2);
  });
});
