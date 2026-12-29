import { describe, it, expect } from "vitest";
import { EDITIONS } from "./edition.js";
import {
  ytId,
  mediaSource,
  normalizeQuiz,
  normalizeGame,
  nextNonEmpty,
  countQuestions,
  moveItem,
  spotOf,
  haversineKm,
  morphValue,
  morphValueAt,
  hintValue,
  crowdWinners,
  matchTyped,
  letterTiles,
  letterGaps,
  shuffleLetters,
  spectrumScore,
  speedPoints,
  speedCounts,
  placePoints,
  scoreAnswers,
  answerRows,
  roundRules,
  isBuzzRace,
  beforeStart,
  admitPhones,
  withoutPlayer,
  auctionOf,
  momentOf,
  fmtClock,
  batchAnswerText,
  BATCHABLE_TYPES,
  clipLadderActive,
  clipEnd,
  clipValues,
  onlyHeard,
  openCards,
  isClip,
  rankStandings,
  leadersOf,
  summarizeGame,
  aggregateLeaderboard,
  normalizeProfile,
  normalizeResults,
  summarizeResults,
  summarizeForProfile,
  normalizeLeaderboard,
  buildResultRow,
  makeHint,
  hintHasContent,
  buildPresentQ,
  buildLive,
  buildHostAux,
  normalizeHostAux,
  normalizePhoneScores,
  normalizePresent,
  normalizeLive,
  recapStory,
  RECAP_VARIANTS,
  pickRecapVariant,
  jeopardyBoard,
  boardDone,
  summarizeGamesFromResults,
  mapillaryEmbedUrl,
  roundsFromImport,
  questionsFromImport,
  normText,
  otherNames,
  makeAnyChar,
  normalizeAnyChar,
  matchAnyEntity,
  gradeAnythingle,
  anyAllGreen,
  isAnyTarget,
  anyTurnOrder,
  ANYTHINGLE_TRAITS,
  ANY_QUOTE_AFTER,
  ANY_COLORS_AFTER,
  ROUND_TYPES,
  makeQuestion,
} from "./model.js";
import { ANYTHINGLE_DB, findAnyChar } from "../data/anythingle.js";

const ID = "dQw4w9WgXcQ";

describe("ytId", () => {
  it("extracts the ID from a standard watch URL", () => {
    expect(ytId(`https://www.youtube.com/watch?v=${ID}`)).toBe(ID);
  });

  it("extracts the ID from a watch URL with extra query params", () => {
    expect(ytId(`https://www.youtube.com/watch?v=${ID}&t=42s`)).toBe(ID);
  });

  it("extracts the ID from a youtu.be short link", () => {
    expect(ytId(`https://youtu.be/${ID}`)).toBe(ID);
  });

  it("extracts the ID from an embed URL", () => {
    expect(ytId(`https://www.youtube.com/embed/${ID}`)).toBe(ID);
  });

  it("extracts the ID from a shorts URL", () => {
    expect(ytId(`https://www.youtube.com/shorts/${ID}`)).toBe(ID);
  });

  it("accepts a raw 11-character ID (with surrounding whitespace)", () => {
    expect(ytId(ID)).toBe(ID);
    expect(ytId(`  ${ID}  `)).toBe(ID);
  });

  it("returns null for non-YouTube input", () => {
    expect(ytId("")).toBe(null);
    expect(ytId()).toBe(null);
    expect(ytId("not a url")).toBe(null);
    expect(ytId("https://example.com/watch")).toBe(null);
    expect(ytId("tooShort")).toBe(null);
    expect(ytId("definitelyMoreThanElevenChars")).toBe(null);
  });
});

describe("mediaSource", () => {
  it("detects YouTube (and a bare id) last", () => {
    expect(mediaSource(`https://youtu.be/${ID}`)).toEqual({ kind: "youtube", id: ID });
    expect(mediaSource(ID)).toEqual({ kind: "youtube", id: ID });
  });

  it("detects a Spotify track from a share URL (and strips the ?si query)", () => {
    const m = mediaSource("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc123");
    expect(m).toMatchObject({ kind: "spotify", spType: "track", id: "4cOdK2wGLETKBW3PvgPWqT" });
    expect(m.uri).toBe("spotify:track:4cOdK2wGLETKBW3PvgPWqT");
    expect(m.embedUrl).toBe("https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT");
  });

  it("detects a localized Spotify URL, a spotify: URI, and an episode", () => {
    expect(mediaSource("https://open.spotify.com/intl-de/track/4cOdK2wGLETKBW3PvgPWqT")).toMatchObject({
      kind: "spotify",
      spType: "track",
      id: "4cOdK2wGLETKBW3PvgPWqT",
    });
    expect(mediaSource("spotify:track:4cOdK2wGLETKBW3PvgPWqT")).toMatchObject({
      kind: "spotify",
      id: "4cOdK2wGLETKBW3PvgPWqT",
    });
    expect(mediaSource("https://open.spotify.com/episode/512ojhOuo1ktJprKbVcKyQ")).toMatchObject({
      kind: "spotify",
      spType: "episode",
    });
  });

  it("detects direct audio/video files by extension (incl. a trailing query)", () => {
    expect(mediaSource("https://cdn.example.com/song.mp3")).toEqual({
      kind: "file",
      url: "https://cdn.example.com/song.mp3",
      media: "audio",
    });
    expect(mediaSource("https://cdn.example.com/clip.mp4?token=xyz")).toMatchObject({ kind: "file", media: "video" });
    expect(mediaSource("https://cdn.example.com/a.webm")).toMatchObject({ kind: "file", media: "video" });
    expect(mediaSource("data:audio/mpeg;base64,AAAA")).toMatchObject({ kind: "file", media: "audio" });
  });

  it("returns null for empty or unrecognized input", () => {
    expect(mediaSource("")).toBe(null);
    expect(mediaSource()).toBe(null);
    expect(mediaSource("https://example.com/page.html")).toBe(null);
  });
});

describe("normalizeQuiz", () => {
  const validQuiz = {
    id: "qz1",
    title: "Test Quiz",
    sample: false,
    rounds: [
      {
        id: "r1",
        type: "classic",
        title: "C",
        timer: null,
        reveal: "each",
        questions: [{ id: "q1", q: "Q?", a: "A", points: 10 }],
      },
      {
        id: "r2",
        type: "jeopardy",
        title: "J",
        timer: 30,
        categories: [
          { id: "c1", name: "Cat", questions: [{ id: "j1", clue: "Clue", media: null, answer: "Ans", points: 100 }] },
        ],
      },
      {
        id: "r3",
        type: "hints",
        title: "H",
        timer: null,
        reveal: "each",
        questions: [
          {
            id: "h1",
            answer: "X",
            hints: [
              "a text hint",
              { type: "image", url: "https://e.com/p.jpg" },
              { type: "map", lat: 1, lng: 2, name: "n" },
            ],
            points: 30,
            minPoints: 10,
          },
        ],
      },
      {
        id: "r4",
        type: "video",
        title: "V",
        timer: null,
        reveal: "each",
        questions: [
          {
            id: "v1",
            url: `https://youtu.be/${ID}`,
            q: "Q",
            a: "A",
            points: 10,
            audioOnly: true,
            reverse: false,
            start: 5,
            end: 20,
          },
        ],
      },
      {
        id: "r6",
        type: "image",
        title: "I",
        timer: null,
        reveal: "each",
        questions: [{ id: "i1", url: "https://example.com/cat.jpg", q: "Q", a: "A", points: 10 }],
      },
      {
        id: "r7",
        type: "morph",
        title: "Mo",
        timer: null,
        reveal: "each",
        questions: [
          {
            id: "mo1",
            url: "https://example.com/x.jpg",
            a: "A",
            points: 30,
            effect: "pixelate",
            steps: 5,
            minPoints: 1,
          },
        ],
      },
      {
        id: "r8",
        type: "fusion",
        title: "Fu",
        timer: null,
        reveal: "each",
        questions: [
          {
            id: "fu1",
            urlA: "https://e.com/a.jpg",
            urlB: "https://e.com/b.jpg",
            a: "A + B",
            points: 40,
            steps: 4,
            minPoints: 1,
          },
        ],
      },
      {
        id: "r9",
        type: "choice",
        title: "MC",
        timer: null,
        reveal: "each",
        questions: [{ id: "mc1", q: "Q?", options: ["A", "B", "C", "D"], correct: 2, points: 10 }],
      },
      {
        id: "r10",
        type: "number",
        title: "Num",
        timer: null,
        reveal: "each",
        questions: [{ id: "nu1", q: "How many?", answer: 42, unit: "kg", points: 10 }],
      },
      {
        id: "r5",
        type: "map",
        title: "M",
        timer: null,
        reveal: "each",
        questions: [
          {
            id: "m1",
            q: "Where?",
            name: "Spot",
            lat: 1.5,
            lng: -2.25,
            points: 10,
            tileLayer: "satellite",
            phoneTileLayer: "map",
            street: "",
          },
        ],
      },
    ],
  };

  it("round-trips a valid quiz unchanged", () => {
    expect(normalizeQuiz(validQuiz)).toEqual(validQuiz);
  });

  it("rejects garbage input", () => {
    expect(normalizeQuiz(null)).toBe(null);
    expect(normalizeQuiz(undefined)).toBe(null);
    expect(normalizeQuiz(42)).toBe(null);
    expect(normalizeQuiz("quiz")).toBe(null);
    expect(normalizeQuiz({})).toBe(null);
    expect(normalizeQuiz({ rounds: "nope" })).toBe(null);
  });

  it("drops rounds with unknown or missing types", () => {
    const q = normalizeQuiz({ rounds: [{ type: "bogus", questions: [] }, null, { questions: [] }] });
    expect(q.rounds).toEqual([]);
  });

  it("fills in defaults for missing fields", () => {
    const q = normalizeQuiz({ rounds: [{ type: "classic", questions: [{}] }] });
    expect(q.title).toBe("Untitled quiz");
    expect(q.sample).toBe(false);
    expect(q.id).toBeTruthy();
    expect(q.rounds[0].timer).toBe(null);
    const item = q.rounds[0].questions[0];
    expect(item.id).toBeTruthy();
    expect(item).toMatchObject({ q: "", a: "", points: 10 });
  });

  it("coerces corrupt question fields", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "classic", questions: [{ q: ["7"], a: null, points: "abc" }] },
        { type: "hints", questions: [{ answer: "X", hints: "not-an-array" }] },
        { type: "map", questions: [{ q: "W?", lat: "12.5", lng: "" }] },
        { type: "jeopardy", categories: [{ name: [3], questions: [{ clue: "C", points: NaN }] }] },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ q: "", a: "", points: 10 });
    expect(q.rounds[1].questions[0].hints).toEqual([""]);
    expect(q.rounds[2].questions[0]).toMatchObject({ lat: null, lng: null, points: 10 }); // (half a place is none)
    expect(q.rounds[3].categories[0].name).toBe("");
    expect(q.rounds[3].categories[0].questions[0].points).toBe(100);
  });

  it("normalizes a connect round: typed clues + the connection answer", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "connect",
          questions: [
            {
              answer: "All red",
              clues: ["Apple", { type: "image", url: "x.png" }, { type: "audio", url: "a.mp3", start: "2" }],
            },
            { answer: "X", clues: "not-an-array" },
          ],
        },
      ],
    });
    const r = q.rounds[0];
    expect(r.type).toBe("connect");
    expect(r.questions[0].answer).toBe("All red");
    expect(r.questions[0].clues).toEqual([
      "Apple",
      { type: "image", url: "x.png" },
      { type: "audio", url: "a.mp3", start: 2, end: null },
    ]);
    expect(r.questions[1].clues).toEqual([""]); // junk clues → [""]
  });

  it("normalizes new fields: timer, audioOnly, image type", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "video", timer: "45", questions: [{ url: "x", audioOnly: "yes" }] },
        { type: "image", questions: [{ url: 9, q: null }] },
        { type: "classic", timer: "not-a-number", questions: [] },
      ],
    });
    expect(q.rounds[0].timer).toBe(45);
    expect(q.rounds[0].questions[0].audioOnly).toBe(true);
    expect(q.rounds[1].questions[0]).toMatchObject({ url: "", q: "", a: "", points: 10 });
    expect(q.rounds[2].timer).toBe(null);
  });

  it("normalizes morph rounds: effect whitelist + steps clamp + defaults", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "morph", questions: [{ url: "u", a: "A", effect: "bogus", steps: 99 }] },
        { type: "morph", questions: [{}] },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ url: "u", a: "A", effect: "blur", steps: 8 });
    expect(q.rounds[1].questions[0]).toMatchObject({ effect: "blur", steps: 4, points: 30 });
  });

  it("normalizes fusion rounds with defaults", () => {
    const q = normalizeQuiz({ rounds: [{ type: "fusion", questions: [{ urlA: "a", urlB: "b", a: "X+Y" }] }] });
    expect(q.rounds[0].questions[0]).toMatchObject({ urlA: "a", urlB: "b", a: "X+Y", points: 40, steps: 4 });
  });

  it("normalizes video rounds: trim window + defaults, and carries no clip-ladder steps", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "video", questions: [{ url: "u", a: "A", start: 10, end: 40, steps: 5 }] },
        { type: "video", questions: [{}] },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ url: "u", a: "A", start: 10, end: 40 });
    expect(q.rounds[0].questions[0].steps).toBeUndefined(); // plain video has no ladder
    expect(q.rounds[1].questions[0]).toMatchObject({
      audioOnly: false,
      reverse: false,
      points: 10,
      start: null,
      end: null,
    });
  });

  it("normalizes clip rounds: trim window + clip-ladder steps clamp (min 1) + defaults", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "clip", questions: [{ url: "u", a: "A", start: 10, end: 40, steps: 99 }] },
        { type: "clip", questions: [{ url: "u", a: "A", steps: 0 }] },
        { type: "clip", questions: [{}] },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ url: "u", a: "A", start: 10, end: 40, steps: 8 }); // clamped to 8
    expect(q.rounds[1].questions[0].steps).toBe(1); // a ladder needs at least one extension
    expect(q.rounds[2].questions[0]).toMatchObject({ steps: 4, audioOnly: false, points: 10 }); // defaults
  });

  it("normalizes choice rounds: clamps correct, coerces options, defaults", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "choice", questions: [{ q: "Q", options: ["a", {}, "c"], correct: 9 }] },
        { type: "choice", questions: [{}] },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ q: "Q", options: ["a", "", "c"], correct: 2, points: 10 });
    expect(q.rounds[1].questions[0]).toMatchObject({ options: ["", "", "", ""], correct: 0, points: 10 });
  });

  it("caps choice options at 6 (the UI only labels A–F) and clamps correct into range", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "choice", questions: [{ q: "Q", options: ["a", "b", "c", "d", "e", "f", "g", "h"], correct: 7 }] },
      ],
    });
    expect(q.rounds[0].questions[0].options).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(q.rounds[0].questions[0].correct).toBe(5); // clamped to options.length - 1
  });

  it("normalizes true/false + higher/lower rounds: correct coerced to 0|1, optional note", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "truefalse", questions: [{ q: "Statement", correct: 1, points: 20, note: "fact" }, { correct: 5 }] },
        { type: "higherlower", questions: [{ q: "Higher?", correct: 0 }, {}] },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ q: "Statement", correct: 1, points: 20, note: "fact" });
    expect(q.rounds[0].questions[1]).toMatchObject({ correct: 0, points: 10, note: "" }); // non-0/1 -> 0
    expect(q.rounds[1].questions[0]).toMatchObject({ q: "Higher?", correct: 0, points: 10 });
    expect(q.rounds[1].questions[1]).toMatchObject({ correct: 0, points: 10 });
  });

  it("normalizes jeopardy clue media: typed attachments kept, text/junk dropped", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "jeopardy",
          categories: [
            {
              name: "Cat",
              questions: [
                { clue: "C1", answer: "A1", points: 100, media: { type: "image", url: "https://e.com/p.jpg" } },
                {
                  clue: "C2",
                  answer: "A2",
                  points: 200,
                  media: { type: "audio", url: "https://e.com/a.mp3", start: 5, end: 20 },
                },
                { clue: "C3", answer: "A3", points: 300, media: { type: "text", text: "not media" } },
                { clue: "C4", answer: "A4", points: 400, media: "junk" },
                { clue: "C5", answer: "A5", points: 500 },
              ],
            },
          ],
        },
      ],
    });
    const qs = q.rounds[0].categories[0].questions;
    expect(qs[0].media).toEqual({ type: "image", url: "https://e.com/p.jpg" });
    expect(qs[1].media).toEqual({ type: "audio", url: "https://e.com/a.mp3", start: 5, end: 20 });
    expect(qs[2].media).toBe(null); // text is not clue media — the clue field IS the text
    expect(qs[3].media).toBe(null);
    expect(qs[4].media).toBe(null);
  });

  it("jeopardy present carries the clue media but never the answer", () => {
    const game = normalizeGame({
      quiz: {
        rounds: [
          {
            type: "jeopardy",
            categories: [
              {
                name: "Cat",
                questions: [
                  { clue: "C", answer: "SecretAns", points: 100, media: { type: "image", url: "https://e.com/p.jpg" } },
                ],
              },
            ],
          },
        ],
      },
      players: [{ id: "p1", name: "A", score: 0 }],
      stage: "question",
      ri: 0,
      qi: 0,
      tile: { ci: 0, qi: 0 },
    });
    const present = buildPresentQ(game);
    expect(present.q.media).toEqual({ type: "image", url: "https://e.com/p.jpg" });
    expect(JSON.stringify(present)).not.toContain("SecretAns");
  });

  it("normalizes the round reveal mode: 'end' kept for batchable types, forced 'each' otherwise", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "classic", reveal: "end", questions: [{ q: "Q", a: "A" }] },
        { type: "choice", questions: [{ q: "Q", options: ["a", "b"], correct: 0 }] },
        { type: "whoknows", reveal: "end", questions: [{ q: "Q", answers: ["x"] }] },
        { type: "classic", reveal: "bogus", questions: [{ q: "Q", a: "A" }] },
      ],
    });
    expect(q.rounds[0].reveal).toBe("end");
    expect(q.rounds[1].reveal).toBe("each"); // default
    expect(q.rounds[2].reveal).toBe("each"); // whoknows can't batch
    expect(q.rounds[3].reveal).toBe("each"); // junk coerced
    expect(BATCHABLE_TYPES).not.toContain("jeopardy");
    expect(BATCHABLE_TYPES).not.toContain("whoknows");
    expect(BATCHABLE_TYPES).not.toContain("anythingle");
  });

  it("normalizes crowdsays rounds: coerces options, defaults mode/points, caps at 6", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "crowdsays",
          questions: [{ q: "Pizza topping?", options: ["a", 7, "c"], mode: "minority", points: 15 }],
        },
        { type: "crowdsays", questions: [{ mode: "bogus" }] },
        { type: "crowdsays", questions: [{ options: ["a", "b", "c", "d", "e", "f", "g"] }] },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({
      q: "Pizza topping?",
      options: ["a", "7", "c"],
      mode: "minority",
      points: 15,
    });
    expect(q.rounds[1].questions[0]).toMatchObject({ options: ["", "", "", ""], mode: "majority", points: 10 });
    expect(q.rounds[2].questions[0].options).toEqual(["a", "b", "c", "d", "e", "f"]); // capped at 6
  });

  it("a number is an answer like any other (an AI writes a year without quotes)", () => {
    const questions = [
      ["classic", { q: 1, a: 1989 }, { q: "1", a: "1989" }],
      ["choice", { q: "?", options: [1984, 1986, "1988"] }, { options: ["1984", "1986", "1988"] }],
      ["typeit", { q: "?", answer: 4711, accept: [4712] }, { answer: "4711", accept: ["4712"] }],
      ["hints", { answer: 7, hints: [3, "+", { type: "text", text: 4 }] }, { answer: "7", hints: ["3", "+", "4"] }],
      ["toplist", { q: "?", entries: [{ name: 300, value: 2006 }] }, { entries: [{ name: "300", value: "2006" }] }],
      ["whoknows", { q: "?", answers: [2, 3, NaN, null] }, { answers: ["2", "3"] }],
    ];
    for (const [type, given, wanted] of questions)
      expect(normalizeQuiz({ rounds: [{ type, questions: [given] }] }).rounds[0].questions[0], type).toMatchObject(
        wanted,
      );
    const board = { type: "jeopardy", categories: [{ name: 1990, questions: [{ clue: 1, answer: 2, points: 10 }] }] };
    expect(normalizeQuiz({ rounds: [board] }).rounds[0].categories[0]).toMatchObject({
      name: "1990",
      questions: [{ clue: "1", answer: "2" }],
    });
  });

  it("normalizes typeit rounds: coerces answer, drops blank accepts, caps at 12", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "typeit",
          questions: [
            { q: "Capital of Australia?", answer: "Canberra", accept: ["Canbera", "", "  ", 42], points: 15 },
            {},
          ],
        },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({
      q: "Capital of Australia?",
      answer: "Canberra",
      accept: ["Canbera", "42"],
      points: 15,
    });
    expect(q.rounds[0].questions[1]).toMatchObject({ q: "", answer: "", accept: [], points: 10 });
  });

  it("normalizes spectrum rounds: clamps target 0–100 and band 1–50, defaults", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "spectrum",
          questions: [
            { q: "Q", left: "Cold", right: "Hot", target: 140, band: 99, points: 20 },
            { q: "Q2", target: -5, band: 0 },
            {},
          ],
        },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ left: "Cold", right: "Hot", target: 100, band: 50, points: 20 });
    expect(q.rounds[0].questions[1]).toMatchObject({ target: 0, band: 1 });
    expect(q.rounds[0].questions[2]).toMatchObject({ left: "", right: "", target: 50, band: 15, points: 10 });
  });

  it("presentQ never leaks a spectrum target; revealData carries it", () => {
    const game = normalizeGame({
      quiz: {
        rounds: [
          { type: "spectrum", questions: [{ q: "Q", left: "L", right: "R", target: 73, band: 12, points: 10 }] },
        ],
      },
      players: [{ id: "p1", name: "A", score: 0 }],
      stage: "question",
      ri: 0,
      qi: 0,
    });
    const present = buildPresentQ(game);
    expect(JSON.stringify(present)).not.toContain("73");
    expect(present.q).toMatchObject({ left: "L", right: "R" });
    const revealed = buildLive(
      { ...game, revealed: true },
      { spectrumGuesses: [{ value: 70, color: "#fff", label: "A" }] },
    );
    expect(revealed.reveal).toMatchObject({ target: 73, band: 12 });
    expect(revealed.reveal.marks).toEqual([{ value: 70, color: "#fff", label: "A" }]);
  });

  it("presentQ never leaks a typeit answer; revealData carries it", () => {
    const game = normalizeGame({
      quiz: { rounds: [{ type: "typeit", questions: [{ q: "Q", answer: "Secret", accept: ["Sekret"], points: 10 }] }] },
      players: [{ id: "p1", name: "A", score: 0 }],
      stage: "question",
      ri: 0,
      qi: 0,
    });
    const present = buildPresentQ(game);
    expect(JSON.stringify(present)).not.toContain("Secret");
    const revealed = buildLive({ ...game, revealed: true }, {});
    expect(revealed.reveal).toMatchObject({ answer: "Secret" });
  });

  it("normalizes number rounds: numeric answer or null", () => {
    const q = normalizeQuiz({
      rounds: [{ type: "number", questions: [{ q: "How many?", answer: "42", unit: "kg" }, { answer: "" }] }],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ q: "How many?", answer: 42, unit: "kg", points: 10 });
    expect(q.rounds[0].questions[1].answer).toBe(null);
  });

  it("normalizes who-knows rounds: stringifies answers, drops blanks, coerces ordered", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "whoknows",
          questions: [
            { q: "Border countries", answers: ["France", "", "  ", 42, "Poland"], ordered: 1 },
            { answers: "nope" },
          ],
        },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({
      q: "Border countries",
      answers: ["France", "42", "Poland"],
      ordered: true,
    });
    expect(q.rounds[0].questions[1]).toMatchObject({ q: "", answers: [], ordered: false });
  });

  it("normalizes typed media hints; keeps text hints as strings; coerces junk", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "hints",
          questions: [
            {
              answer: "Z",
              hints: [
                "plain",
                { type: "image", url: 5 },
                { type: "map", lat: "1.5", lng: "x", name: 9 },
                { type: "bogus", text: "t" },
                true,
              ],
            },
          ],
        },
      ],
    });
    const hints = q.rounds[0].questions[0].hints;
    expect(hints[0]).toBe("plain");
    expect(hints[1]).toEqual({ type: "image", url: "" });
    expect(hints[2]).toEqual({ type: "map", lat: null, lng: null, name: "" });
    expect(hints[3]).toBe("t"); // unknown type → text → str(h.text)
    expect(hints[4]).toBe(""); // neither a text nor an object
  });

  it("normalizes video trim (start/end) and map tileLayer with safe defaults", () => {
    const q = normalizeQuiz({
      rounds: [
        { type: "video", questions: [{ url: "u", start: "5", end: "abc" }, {}] },
        {
          type: "map",
          questions: [
            { q: "W?", tileLayer: "satellite", phoneTileLayer: "satellite" },
            { q: "W2?", tileLayer: "hack", phoneTileLayer: "hack" },
            {},
          ],
        },
      ],
    });
    expect(q.rounds[0].questions[0]).toMatchObject({ start: 5, end: null });
    expect(q.rounds[0].questions[1]).toMatchObject({ start: null, end: null });
    expect(q.rounds[1].questions[0]).toMatchObject({ tileLayer: "satellite", phoneTileLayer: "satellite" });
    expect(q.rounds[1].questions[1]).toMatchObject({ tileLayer: "map", phoneTileLayer: "map" }); // unknown → map
    expect(q.rounds[1].questions[2]).toMatchObject({ tileLayer: "map", phoneTileLayer: "map" }); // missing → map
  });

  it("builds a Mapillary embed URL from a share link, embed link, raw id, or nothing", () => {
    expect(mapillaryEmbedUrl("")).toBe(null);
    expect(mapillaryEmbedUrl("   ")).toBe(null);
    expect(mapillaryEmbedUrl("https://www.mapillary.com/app/?pKey=123&focus=photo")).toBe(
      "https://www.mapillary.com/embed?image_key=123&style=photo",
    );
    expect(mapillaryEmbedUrl("https://www.mapillary.com/embed?image_key=abc-DEF_9")).toBe(
      "https://www.mapillary.com/embed?image_key=abc-DEF_9&style=photo",
    );
    expect(mapillaryEmbedUrl("rawId123")).toBe("https://www.mapillary.com/embed?image_key=rawId123&style=photo");
    expect(mapillaryEmbedUrl("a totally unrelated phrase")).toBe(null);
    // a param ending in "id" must not be mistaken for the real key
    expect(mapillaryEmbedUrl("https://m/?someid=999&pKey=REAL")).toBe(
      "https://www.mapillary.com/embed?image_key=REAL&style=photo",
    );
  });

  it("keeps an audio/video hint trim window; image hints carry no trim", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "hints",
          questions: [
            {
              answer: "Z",
              hints: [
                { type: "audio", url: "a", start: "3", end: 9 },
                { type: "image", url: "i" },
              ],
            },
          ],
        },
      ],
    });
    const hints = q.rounds[0].questions[0].hints;
    expect(hints[0]).toEqual({ type: "audio", url: "a", start: 3, end: 9 });
    expect(hints[1]).toEqual({ type: "image", url: "i" });
  });
});

describe("makeHint / hintHasContent", () => {
  it("makeHint returns a string for text, objects for media", () => {
    expect(makeHint("text")).toBe("");
    expect(makeHint("image")).toEqual({ type: "image", url: "" });
    expect(makeHint("map")).toEqual({ type: "map", lat: null, lng: null, name: "" });
  });

  it("hintHasContent recognises filled text, media, and map hints", () => {
    expect(hintHasContent("hi")).toBe(true);
    expect(hintHasContent("   ")).toBe(false);
    expect(hintHasContent({ type: "image", url: "u" })).toBe(true);
    expect(hintHasContent({ type: "image", url: "" })).toBe(false);
    expect(hintHasContent({ type: "map", lat: 1, lng: 2 })).toBe(true);
    expect(hintHasContent({ type: "map", lat: null, lng: 2 })).toBe(false);
    expect(hintHasContent(null)).toBe(false);
  });
});

describe("a place on a map", () => {
  it("is one that somebody could have clicked", () => {
    expect(spotOf({ lat: 52.5, lng: "13.4", more: 1 })).toEqual({ lat: 52.5, lng: 13.4 });
    expect(spotOf({ lat: 10, lng: 190 })).toEqual({ lat: 10, lng: 190 }); // (once around the world)
    for (const no of [null, {}, "52,13", { lat: "x", lng: 2 }, { lat: 91, lng: 0 }, { lat: 0, lng: 1e9 }, { lat: 1 }])
      expect(spotOf(no)).toBe(null);
  });

  it("can't be so far away that a map never gets there: not in a quiz, a saved game, or a message", () => {
    const FAR = { lat: 48, lng: 1e300 };
    const none = { lat: null, lng: null };
    const quiz = normalizeQuiz({
      rounds: [
        { type: "map", questions: [{ q: "Where?", ...FAR }] },
        { type: "hints", questions: [{ answer: "Z", hints: [{ type: "map", ...FAR }] }] },
        { type: "jeopardy", categories: [{ name: "C", questions: [{ clue: "C", media: { type: "map", ...FAR } }] }] },
      ],
    });
    expect(quiz.rounds[0].questions[0]).toMatchObject(none);
    expect(quiz.rounds[1].questions[0].hints[0]).toMatchObject(none);
    expect(quiz.rounds[2].categories[0].questions[0].media).toMatchObject(none);
    const players = [{ id: "a", name: "A", score: 0 }];
    const game = normalizeGame({ quiz, players, guesses: { a: FAR }, batch: { 0: { pins: { a: FAR } } } });
    expect([game.guesses, game.batch[0].pins]).toEqual([{}, {}]);
    const { reveal } = normalizeLive({
      reveal: { answer: { ...FAR, name: "There" }, guesses: [FAR, { lat: 1, lng: 2 }] },
    });
    expect(reveal.answer).toEqual({ ...none, name: "There" });
    expect(reveal.guesses).toEqual([{ lat: 1, lng: 2, color: null, label: "" }]);
  });
});

describe("normalizeGame", () => {
  const baseQuiz = { rounds: [{ type: "classic", questions: [{ id: "q1", q: "Q", a: "A", points: 10 }] }] };

  it("keeps valid per-player map guesses", () => {
    const g = normalizeGame({
      quiz: baseQuiz,
      players: [{ id: "p1", name: "A", score: 0 }],
      guesses: { p1: { lat: 10, lng: 20 } },
    });
    expect(g.guesses).toEqual({ p1: { lat: 10, lng: 20 } });
  });

  it("drops malformed guesses and defaults to an empty object", () => {
    const g = normalizeGame({
      quiz: baseQuiz,
      players: [{ id: "p1", name: "A", score: 0 }],
      guesses: { p1: { lat: "x", lng: 20 }, p2: null, p3: { lat: 5, lng: 6 } },
    });
    expect(g.guesses).toEqual({ p3: { lat: 5, lng: 6 } });
    const g2 = normalizeGame({ quiz: baseQuiz, players: [{ id: "p1", name: "A", score: 0 }] });
    expect(g2.guesses).toEqual({});
  });

  it("rejects games without a valid quiz or players", () => {
    expect(normalizeGame(null)).toBe(null);
    expect(normalizeGame({ quiz: baseQuiz, players: [] })).toBe(null);
    expect(normalizeGame({ quiz: { rounds: "no" }, players: [{ id: "p1" }] })).toBe(null);
  });

  it("falls a tile-less jeopardy question back to the board (corrupt-save coherence)", () => {
    const jeopQuiz = {
      rounds: [{ type: "jeopardy", categories: [{ name: "C", questions: [{ clue: "x", answer: "y", points: 100 }] }] }],
    };
    const players = [{ id: "p1", name: "A", score: 0 }];
    // stage "question" with no tile would crash the render → reset to board.
    expect(normalizeGame({ quiz: jeopQuiz, players, ri: 0, stage: "question", tile: null }).stage).toBe("board");
    // a coherent tile is preserved.
    const ok = normalizeGame({ quiz: jeopQuiz, players, ri: 0, stage: "question", tile: { ci: 0, qi: 0 } });
    expect(ok.stage).toBe("question");
    expect(ok.tile).toEqual({ ci: 0, qi: 0 });
  });

  it("normalizes team mode: deviceIds array + members; migrates single deviceId", () => {
    const g = normalizeGame({
      quiz: baseQuiz,
      mode: "teams",
      players: [
        { id: "t1", name: "Reds", deviceIds: ["d1", "d2"], members: [{ name: "Ann" }, { name: "Bo" }] },
        { id: "p2", name: "Solo", deviceId: "d3" },
      ],
    });
    expect(g.mode).toBe("teams");
    expect(g.players[0].deviceIds).toEqual(["d1", "d2"]);
    expect(g.players[0].members).toEqual([{ name: "Ann" }, { name: "Bo" }]);
    expect(g.players[1].deviceIds).toEqual(["d3"]); // migrated from deviceId
  });

  it("defaults mode to solo", () => {
    const g = normalizeGame({ quiz: baseQuiz, players: [{ id: "p1", name: "A", score: 0 }] });
    expect(g.mode).toBe("solo");
  });

  describe("the auction of a Who Knows More question", () => {
    const question = (id) => ({ id, q: "?", answers: ["x", "y", "z"], points: 1 });
    const quiz = { rounds: [{ type: "whoknows", questions: [question("w1"), question("w2")] }] };
    const players = ["a", "b"].map((id) => ({ id, name: id, score: 0 }));
    const load = (whoknows) => normalizeGame({ quiz, players, stage: "question", whoknows });
    const sold = {
      qKey: "0-0",
      phase: "answering",
      winnerId: "b",
      claimed: 3,
      picked: [2, 0],
      result: "",
      showAll: false,
    };
    const fresh = { phase: "auction", winnerId: null, claimed: 1, picked: [], result: "", showAll: false };

    it("survives a reload, so that nobody is paid twice", () => {
      expect(load(sold).whoknows).toEqual(sold);
      const done = { ...sold, phase: "done", picked: [2, 0, 5], result: "deliver", showAll: true };
      expect(load(done).whoknows).toEqual(done);
      expect(auctionOf(load(done))).toEqual(done);
    });

    it("is another one with the next question, and a new one in an old save", () => {
      expect(auctionOf({ ...load(sold), qi: 1 })).toEqual({ ...fresh, qKey: "0-1" });
      expect(load(undefined).whoknows).toBe(null);
      expect(auctionOf(load(undefined))).toEqual({ ...fresh, qKey: "0-0" });
    });

    it("copes with junk", () => {
      const junk = { ...sold, phase: "?", claimed: "many", picked: [1, 1, -1, "2", 0.5], result: 7, showAll: 1 };
      expect(load(junk).whoknows).toEqual({ ...sold, phase: "auction", claimed: 1, picked: [1], showAll: true });
      expect(load({ ...sold, winnerId: "x" }).whoknows).toBe(null); // nobody is left who could name anything
      for (const bad of [null, "junk", 5, []]) expect(load(bad).whoknows).toBe(null);
    });
  });
});

describe("admitPhones (whoever comes late plays along)", () => {
  const solo = {
    mode: "solo",
    players: [
      { id: "d1", name: "Mia", score: 40, color: "#f00", deviceIds: ["d1"] },
      { id: "p2", name: "Lea", score: 20, color: "#0f0" },
    ],
    roundStartScores: { d1: 30, p2: 20 },
  };
  const mia = { d1: { name: "Mia" } };

  it("changes nothing as long as everybody is where they belong", () => {
    expect(admitPhones(solo, mia)).toBe(solo);
    expect(admitPhones(solo, {})).toBe(solo);
    expect(admitPhones(solo, null)).toBe(solo);
  });

  it("a new name is a new player who starts at zero, in this round's recap as well", () => {
    const ben = { name: "Ben", color: "#00f", emoji: "ghost", profileId: "u7", teamId: null };
    const game = admitPhones(solo, { ...mia, d3: ben }, () => ({ color: "#123", emoji: "cat" }));
    expect(game.players[2]).toEqual({
      id: "d3",
      name: "Ben",
      score: 0,
      color: "#00f",
      emoji: "ghost",
      profileId: "u7",
      deviceIds: ["d3"],
    });
    expect(game.roundStartScores).toEqual({ d1: 30, p2: 20, d3: 0 });
    expect(solo.players).toHaveLength(2);
    expect(admitPhones(solo, { d3: { name: "Ben" } }, (i) => ({ color: `c${i}` })).players[2].color).toBe("c2");
  });

  it("a known name is the same person: with another phone, or with one at last", () => {
    const game = admitPhones(solo, { ...mia, d8: { name: "mia ", color: "#fff" }, d9: { name: "LEA", color: "#00f" } });
    expect(game.players).toEqual([
      { id: "d1", name: "Mia", score: 40, color: "#f00", deviceIds: ["d1", "d8"] },
      { id: "p2", name: "Lea", score: 20, color: "#00f", deviceIds: ["d9"] },
    ]);
  });

  it("two people of the same name are two players, each with their own phone", () => {
    const bens = [1, 2].map((n) => ({ id: `d${n}`, name: "Ben", score: n, deviceIds: [`d${n}`] }));
    const game = { ...solo, players: bens };
    const ben = { name: "Ben" };
    expect(admitPhones(game, { d1: ben, d2: ben })).toBe(game);
    expect(admitPhones(game, { d2: ben })).toBe(game);
    // Another phone belongs to the one who has lost theirs …
    expect(admitPhones(game, { d1: ben, d3: ben }).players.map((p) => p.deviceIds)).toEqual([["d1"], ["d2", "d3"]]);
    // … or else it is a second one.
    const both = { d1: ben, d2: ben, d3: ben };
    expect(admitPhones(game, both).players.map((p) => p.deviceIds)).toEqual([["d1", "d3"], ["d2"]]);
  });

  it("joining again under another name: the player goes along, a shared one stays", () => {
    expect(admitPhones(solo, { d1: { name: "Maja" } }).players[0]).toMatchObject({ id: "d1", name: "Maja", score: 40 });
    const shared = { ...solo, players: [{ ...solo.players[0], deviceIds: ["d1", "d8"] }] };
    const game = admitPhones(shared, { ...mia, d8: { name: "Mia 2" } });
    expect(game.players.map((p) => [p.name, p.score, p.deviceIds])).toEqual([
      ["Mia", 40, ["d1"]],
      ["Mia 2", 0, ["d8"]],
    ]);
  });

  it("in team mode it is the team that counts, and without one nobody gets in", () => {
    const teams = {
      mode: "teams",
      players: [
        { id: "t1", name: "Elche", score: 10, deviceIds: ["d1"], members: [{ name: "Mia" }] },
        { id: "t2", name: "Wichtel", score: 5 },
      ],
      roundStartScores: {},
    };
    const phones = { d1: { name: "Mia", teamId: "t1" } };
    expect(
      admitPhones(teams, { ...phones, d2: { name: "Ben", teamId: null }, d3: { name: "Tom", teamId: "t9" } }),
    ).toBe(teams);
    const game = admitPhones(teams, { ...phones, d2: { name: "Ben", teamId: "t2" } });
    expect(game.players[1]).toMatchObject({ score: 5, deviceIds: ["d2"], members: [{ name: "Ben" }] });
    const moved = admitPhones(teams, { d1: { name: "Mia", teamId: "t2" } });
    expect(moved.players.map((p) => [p.deviceIds, p.members])).toEqual([
      [[], []],
      [["d1"], [{ name: "Mia" }]],
    ]);
  });
});

describe("withoutPlayer (somebody has gone home)", () => {
  const game = {
    players: ["a", "b", "c"].map((id) => ({ id, name: id.toUpperCase(), score: 10 })),
    awarded: { a: 10 },
    anythingle: null,
    toplist: { order: ["b", "c", "a"], turn: 1, found: [] },
  };

  it("takes the player out and leaves everything else as it is", () => {
    const left = withoutPlayer(game, "a");
    expect(left.players.map((p) => p.id)).toEqual(["b", "c"]);
    expect(left.players[0]).toBe(game.players[1]);
    expect(left).toMatchObject({ awarded: { a: 10 }, anythingle: null });
    expect(game.players).toHaveLength(3);
  });

  it("whoever is on stays on, wherever in the row somebody leaves", () => {
    expect(withoutPlayer(game, "b").toplist).toEqual({ order: ["c", "a"], turn: 0, found: [] });
    expect(withoutPlayer(game, "a").toplist).toEqual({ order: ["b", "c"], turn: 1, found: [] });
    // the turn counts on and on, so it may be past the end of the row
    expect(withoutPlayer({ ...game, toplist: { order: ["b", "c", "a"], turn: 7 } }, "b").toplist.turn).toBe(0);
  });

  it("if it is their turn, it is the next one's", () => {
    expect(withoutPlayer(game, "c").toplist).toEqual({ order: ["b", "a"], turn: 1, found: [] });
    const last = { ...game, toplist: null, anythingle: { order: ["b", "c", "a"], turn: 2, guesses: [] } };
    expect(withoutPlayer(last, "a").anythingle).toEqual({ order: ["b", "c"], turn: 0, guesses: [] });
  });

  it("copes with somebody who isn't in the row, and with the last one", () => {
    expect(withoutPlayer(game, "x").toplist).toBe(game.toplist);
    expect(withoutPlayer({ ...game, toplist: { order: ["a"], turn: 3 } }, "a").toplist).toEqual({ order: [], turn: 0 });
  });

  it("what they have won at an auction is up for sale again, unless it is over", () => {
    const whoknows = { phase: "answering", winnerId: "b", picked: [1] };
    expect(withoutPlayer({ ...game, whoknows }, "a").whoknows).toBe(whoknows);
    expect(withoutPlayer({ ...game, whoknows }, "b").whoknows).toBe(null);
    const over = { ...whoknows, phase: "done" };
    expect(withoutPlayer({ ...game, whoknows: over }, "b").whoknows).toEqual({ ...over, winnerId: null });
  });
});

describe("nextNonEmpty", () => {
  const quiz = {
    rounds: [
      { type: "classic", questions: [] },
      { type: "jeopardy", categories: [{ questions: [] }] },
      { type: "classic", questions: [{ id: "a" }] },
      { type: "jeopardy", categories: [{ questions: [{ id: "b" }] }] },
    ],
  };

  it("finds the first round with content from the given index", () => {
    expect(nextNonEmpty(quiz, 0)).toBe(2);
    expect(nextNonEmpty(quiz, 3)).toBe(3);
  });

  it("returns -1 when no round with content remains", () => {
    expect(nextNonEmpty(quiz, 4)).toBe(-1);
    expect(nextNonEmpty({ rounds: [] }, 0)).toBe(-1);
    expect(nextNonEmpty({ rounds: [{ type: "classic", questions: [] }] }, 0)).toBe(-1);
  });

  it("treats a jeopardy round with at least one clue as non-empty", () => {
    expect(nextNonEmpty(quiz, 3)).toBe(3);
  });
});

describe("countQuestions", () => {
  it("counts plain and jeopardy questions across all rounds", () => {
    const quiz = {
      rounds: [
        { type: "classic", questions: [{ id: "a" }, { id: "b" }] },
        { type: "jeopardy", categories: [{ questions: [{ id: "c" }, { id: "d" }] }, { questions: [{ id: "e" }] }] },
        { type: "hints", questions: [{ id: "f" }] },
      ],
    };
    expect(countQuestions(quiz)).toBe(6);
  });

  it("returns 0 for an empty quiz", () => {
    expect(countQuestions({ rounds: [] })).toBe(0);
    expect(countQuestions({ rounds: [{ type: "jeopardy", categories: [] }] })).toBe(0);
  });
});

describe("moveItem", () => {
  it("moves an element forward without mutating the source", () => {
    const src = ["a", "b", "c", "d"];
    expect(moveItem(src, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(src).toEqual(["a", "b", "c", "d"]);
  });

  it("moves an element backward", () => {
    expect(moveItem(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("is a no-op when from === to", () => {
    expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "b", "c"]);
  });
});

describe("haversineKm", () => {
  it("returns 0 for identical points", () => {
    expect(haversineKm(48.8566, 2.3522, 48.8566, 2.3522)).toBe(0);
  });

  it("approximates the Paris–London distance (~344 km)", () => {
    const d = haversineKm(48.8566, 2.3522, 51.5074, -0.1278);
    expect(d).toBeGreaterThan(330);
    expect(d).toBeLessThan(360);
  });

  it("is symmetric", () => {
    const a = haversineKm(-33.87, 151.21, 35.68, 139.69);
    const b = haversineKm(35.68, 139.69, -33.87, 151.21);
    expect(Math.abs(a - b)).toBeLessThan(1e-6);
  });
});

describe("morphValue", () => {
  it("is full value when fully morphed and declines per demorph step", () => {
    expect(morphValue(30, 4, 0)).toBe(30);
    expect(morphValue(30, 4, 4)).toBe(6); // floor = points/(steps+1)
    const seq = [0, 1, 2, 3, 4].map((s) => morphValue(30, 4, s));
    for (let i = 1; i < seq.length; i++) expect(seq[i]).toBeLessThanOrEqual(seq[i - 1]);
  });

  it("never drops below 1", () => {
    expect(morphValue(2, 8, 8)).toBeGreaterThanOrEqual(1);
  });

  it("honors an author-set minimum floor", () => {
    expect(morphValue(30, 4, 0, 10)).toBe(30); // full at step 0
    expect(morphValue(30, 4, 4, 10)).toBe(10); // floor raised from 6 to 10
    expect(morphValue(30, 4, 4, 1)).toBe(6); // floor below natural end → no effect
  });
});

describe("morphValueAt (continuous demorph)", () => {
  it("is full value at progress 0 and decays to a floor of 1 at progress 1", () => {
    expect(morphValueAt(30, 0)).toBe(30);
    expect(morphValueAt(30, 0.5)).toBe(15);
    expect(morphValueAt(30, 1)).toBe(1); // floored
  });
  it("clamps out-of-range progress and never drops below 1", () => {
    expect(morphValueAt(30, -1)).toBe(30);
    expect(morphValueAt(30, 2)).toBe(1);
    expect(morphValueAt(2, 0.99)).toBeGreaterThanOrEqual(1);
  });
  it("decays to the author-set floor at progress 1", () => {
    expect(morphValueAt(30, 1, 10)).toBe(10);
    expect(morphValueAt(30, 0, 10)).toBe(30);
  });
});

describe("hintValue (hint/connect ladder)", () => {
  it("is full at the first clue and reaches minPoints at the last", () => {
    expect(hintValue(50, 10, 1, 5)).toBe(50); // only first clue
    expect(hintValue(50, 10, 5, 5)).toBe(10); // all clues → floor
    const seq = [1, 2, 3, 4, 5].map((s) => hintValue(50, 10, s, 5));
    for (let i = 1; i < seq.length; i++) expect(seq[i]).toBeLessThanOrEqual(seq[i - 1]);
  });
  it("reproduces the old count×10 ladder with the default points/min", () => {
    // 3 clues, points=30 (=3×10), min=10 → 30, 20, 10
    expect([1, 2, 3].map((s) => hintValue(30, 10, s, 3))).toEqual([30, 20, 10]);
  });
  it("single clue → just the base value", () => {
    expect(hintValue(40, 10, 1, 1)).toBe(40);
  });
});

describe("crowdWinners (Crowd Says)", () => {
  it("majority → every option tied for the most votes", () => {
    expect(crowdWinners([3, 1, 0], "majority")).toEqual([0]);
    expect(crowdWinners([2, 2, 1], "majority")).toEqual([0, 1]); // tie → both win
  });
  it("minority → the fewest but still non-zero votes", () => {
    expect(crowdWinners([3, 1, 5], "minority")).toEqual([1]);
    expect(crowdWinners([2, 2, 0], "minority")).toEqual([0, 1]); // 0-vote option ignored
  });
  it("poll → nobody wins (no scoring)", () => {
    expect(crowdWinners([5, 1], "poll")).toEqual([]);
  });
  it("no votes cast → empty", () => {
    expect(crowdWinners([0, 0, 0], "majority")).toEqual([]);
    expect(crowdWinners([], "minority")).toEqual([]);
  });
  it("coerces junk counts to 0", () => {
    expect(crowdWinners([null, "2", undefined], "majority")).toEqual([1]);
  });
});

describe("otherNames (what else counts, for whoever judges)", () => {
  it("leaves out what the name says anyway", () => {
    expect(otherNames({ name: "Patrick Mahomes", aliases: ["Mahomes", "P. Mahomes II", ""] })).toEqual([
      "P. Mahomes II",
    ]);
    expect(otherNames({ name: "Salami", aliases: ["Slami", "SALAMI"] })).toEqual(["Slami"]);
  });
  it("copes with entries that have none", () => {
    expect(otherNames({ name: "Salami" })).toEqual([]);
    expect(otherNames(null)).toEqual([]);
  });
});

describe("matchTyped (Type It grading)", () => {
  it("matches the canonical answer ignoring case, accents, punctuation, whitespace", () => {
    expect(matchTyped("canberra", "Canberra")).toBe(true);
    expect(matchTyped("  CANBERRA ", "Canberra")).toBe(true);
    expect(matchTyped("Zurich", "Zürich")).toBe(true); // diacritics stripped both sides
    expect(matchTyped("Wrong", "Canberra")).toBe(false);
  });
  it("matches any accepted alternative", () => {
    expect(matchTyped("Canbera", "Canberra", ["Canbera", "Canbrra"])).toBe(true);
    expect(matchTyped("nope", "Canberra", ["Canbera"])).toBe(false);
  });
  it("a blank / missing guess never matches (even an empty answer)", () => {
    expect(matchTyped("", "Canberra")).toBe(false);
    expect(matchTyped(undefined, "Canberra")).toBe(false);
    expect(matchTyped("", "")).toBe(false);
  });
  it("tolerates junk accept lists", () => {
    expect(matchTyped("x", "y", null)).toBe(false);
    expect(matchTyped("x", "y", "nope")).toBe(false);
  });
  it("doesn't mind what a phone's keyboard makes of it", () => {
    expect(matchTyped("Santa’s Sleigh.", "Santa's sleigh")).toBe(true); // iPhones bend apostrophes
    expect(matchTyped("Candy-Cane ", "candy cane")).toBe(true);
    expect(matchTyped("Weihnachts Mann!", "Weihnachtsmann")).toBe(true);
    expect(matchTyped("Nussstrasse", "Nussstraße")).toBe(true);
    expect(matchTyped("Weihnachtsbaeume", "Weihnachtsbäume")).toBe(true);
    expect(matchTyped("Weihnachtsbaume", "Weihnachtsbäume")).toBe(true);
    expect(matchTyped("„Last Christmas“", "Last Christmas")).toBe(true);
  });
  it("keeps apart what means something else", () => {
    expect(matchTyped("15", "1,5")).toBe(false);
    expect(matchTyped("1.5", "1,5")).toBe(true);
    expect(matchTyped("C#", "C++")).toBe(false);
    expect(matchTyped("Baum", "Bäume")).toBe(false);
    expect(matchTyped("?", "Fragezeichen", ["?"])).toBe(true);
    expect(matchTyped("...", "Punkt")).toBe(false);
  });
});

describe("letter tiles (word puzzles)", () => {
  const spell = ({ tiles, words }) => words.map((w) => w.map((i) => tiles[i]).join("")).join(" ");

  it("lays out what is given, without its punctuation", () => {
    const puzzle = letterTiles("Wann nachts heim?");
    expect(spell(puzzle)).toBe("WANN NACHTS HEIM");
    expect(puzzle.tiles).toHaveLength(14);
    expect(puzzle.solved).toBe(false);
  });

  it("spells the answer with the same tiles once it may be seen", () => {
    const puzzle = letterTiles("Wann nachts heim?", "Weihnachtsmann");
    expect(spell(puzzle)).toBe("WEIHNACHTSMANN");
    expect(puzzle.solved).toBe(true);
    expect(puzzle.words.flat().sort((a, b) => a - b)).toEqual(puzzle.tiles.map((_, i) => i));
    expect(spell(letterTiles("CYAN DANCE", "Candy cane"))).toBe("CANDY CANE");
    expect(spell(letterTiles("Paß", "Spaß"))).toBe("PASS"); // one is missing
    expect(spell(letterTiles("aßp", "Paß"))).toBe("PASS");
  });

  it("leaves the tiles alone if they don't make up the answer", () => {
    for (const answer of ["Rentiere", "Rentie", "Hirsch", "", null, undefined, 7]) {
      const puzzle = letterTiles("TERRINE", answer);
      expect(spell(puzzle)).toBe("TERRINE");
      expect(puzzle.solved).toBe(false);
    }
    expect(letterTiles(null, "x")).toEqual({ tiles: [], words: [], solved: false });
  });

  it("says which letters are missing and which are too many", () => {
    expect(letterGaps("TERRINE", "Rentier")).toEqual({ missing: [], extra: [] });
    expect(letterGaps("TERRASSE", "Rentier")).toEqual({ missing: ["N", "I"], extra: ["A", "S", "S"] });
    expect(letterGaps("", "Eis")).toEqual({ missing: ["E", "I", "S"], extra: [] });
  });

  it("shuffles an answer into words of the same length", () => {
    const mixed = shuffleLetters("Candy cane");
    expect(mixed).toMatch(/^[A-Z]{5} [A-Z]{4}$/);
    expect(mixed).not.toBe("CANDY CANE");
    expect(letterTiles(mixed, "Candy cane").solved).toBe(true);
    expect(shuffleLetters("A")).toBe("A"); // nothing to shuffle, and no endless loop
    expect(shuffleLetters("")).toBe("");
  });

  it("travels with the question, and only where there is one", () => {
    const quiz = normalizeQuiz({
      rounds: [
        {
          type: "typeit",
          questions: [
            { q: "?", answer: "Rentier", letters: "TERRINE" },
            { q: "?", answer: "x" },
          ],
        },
      ],
    });
    const [puzzle, plain] = quiz.rounds[0].questions;
    expect(puzzle.letters).toBe("TERRINE");
    expect(plain).not.toHaveProperty("letters"); // (older quizzes stay byte for byte what they are)
    const game = { stage: "question", ri: 0, qi: 0, quiz, players: [] };
    expect(normalizePresent(buildPresentQ(game)).q.letters).toBe("TERRINE");
    expect(normalizePresent(buildPresentQ({ ...game, qi: 1 })).q).not.toHaveProperty("letters");
    expect(JSON.stringify(buildPresentQ(game))).not.toContain("Rentier");
  });
});

describe("toplist (Tenable board)", () => {
  const tlQuiz = {
    rounds: [
      {
        type: "toplist",
        questions: [
          {
            q: "Top 3 longest rivers",
            points: 15,
            entries: [
              { name: "Nile", aliases: ["The Nile", "", "  "], value: 6650 },
              { name: "Amazon", aliases: [], value: "6400 km" },
              { name: "Yangtze", aliases: [], value: "6300 km" },
            ],
          },
        ],
      },
    ],
  };
  const players = [
    { id: "p1", name: "Ann", score: 0 },
    { id: "p2", name: "Bob", score: 0 },
  ];
  const tlGame = (over = {}) =>
    normalizeGame({
      quiz: tlQuiz,
      players,
      stage: "question",
      ri: 0,
      qi: 0,
      toplist: { qKey: "0-0", order: ["p1", "p2"], turn: 1, found: [{ i: 0, by: "p1" }, { i: 0, by: "p2" }, { i: 2 }] },
      ...over,
    });

  it("normalizes entries: caps at 15, cleans aliases, coerces numeric values", () => {
    const q = normalizeQuiz(tlQuiz).rounds[0].questions[0];
    expect(q.entries).toHaveLength(3);
    expect(q.entries[0]).toEqual({ name: "Nile", aliases: ["The Nile"], value: "6650" });
    expect(q.points).toBe(15);
    const many = normalizeQuiz({
      rounds: [
        {
          type: "toplist",
          questions: [{ q: "Q", entries: Array.from({ length: 20 }, (_, i) => ({ name: `E${i}` })) }],
        },
      ],
    });
    expect(many.rounds[0].questions[0].entries).toHaveLength(15);
  });

  it("normalizeGame round-trips the board state, dedupes found slots, drops unknown ids", () => {
    const g = tlGame();
    expect(g.toplist.order).toEqual(["p1", "p2"]);
    expect(g.toplist.turn).toBe(1);
    expect(g.toplist.found).toEqual([
      { i: 0, by: "p1" },
      { i: 2, by: null },
    ]); // duplicate slot 0 dropped; missing `by` → null
    expect(normalizeGame({ quiz: tlQuiz, players }).toplist).toBe(null); // old saves
  });

  it("present carries only the prompt + slot count — never the entries", () => {
    const present = buildPresentQ(tlGame());
    expect(present.q).toMatchObject({ q: "Top 3 longest rivers", count: 3, points: 15 });
    expect(JSON.stringify(present)).not.toContain("Nile");
    expect(JSON.stringify(present)).not.toContain("Amazon");
    const p = normalizePresent(present);
    expect(p.q.count).toBe(3); // survives the untrusted-payload validator
  });

  it("live carries only FOUND slots (+ whose turn); reveal carries the full list", () => {
    const live = buildLive(tlGame());
    expect(live.toplist.active?.name).toBe("Bob"); // turn 1 of [p1, p2]
    expect(live.toplist.found).toEqual([
      { i: 0, name: "Nile", value: "6650", by: { name: "Ann", color: null, emoji: null } },
      { i: 2, name: "Yangtze", value: "6300 km", by: null },
    ]);
    expect(JSON.stringify(live)).not.toContain("Amazon"); // unfound entry never leaks
    const nl = normalizeLive(live);
    expect(nl.toplist.found).toHaveLength(2);
    expect(nl.toplist.found[0].name).toBe("Nile");
    // reveal: the full ranked list arrives only once the host ends the board
    const revealed = buildLive(tlGame({ revealed: true }));
    expect(revealed.reveal.entries.map((e) => e.name)).toEqual(["Nile", "Amazon", "Yangtze"]);
    expect(normalizeLive(revealed).reveal.entries).toHaveLength(3);
  });

  it("hostAux carries the full board for the host remote (never the TV)", () => {
    const aux = buildHostAux(tlGame());
    expect(aux.toplist.entries.map((e) => e.name)).toEqual(["Nile", "Amazon", "Yangtze"]);
    expect(normalizeHostAux(aux).toplist.entries).toHaveLength(3);
  });
});

describe("spectrumScore (Spectrum bands)", () => {
  it("full points inside the bullseye band, tapering outward, zero far away", () => {
    expect(spectrumScore(50, 50, 10, 15)).toBe(10); // dead-on
    expect(spectrumScore(64, 50, 10, 15)).toBe(10); // within band
    expect(spectrumScore(75, 50, 10, 15)).toBe(6); // within 2×band → 60%
    expect(spectrumScore(88, 50, 10, 15)).toBe(3); // within 3×band → 30%
    expect(spectrumScore(97, 50, 10, 15)).toBe(0); // beyond 3×band
  });
  it("is symmetric around the target", () => {
    expect(spectrumScore(30, 50, 10, 15)).toBe(spectrumScore(70, 50, 10, 15));
  });
  it("a non-finite / missing guess scores 0", () => {
    expect(spectrumScore(undefined, 50, 10, 15)).toBe(0);
    expect(spectrumScore(NaN, 50, 10, 15)).toBe(0);
    expect(spectrumScore("", 50, 10, 15)).toBe(0);
  });
  it("clamps a junk band to at least 1", () => {
    expect(spectrumScore(50, 50, 10, 0)).toBe(10); // dead-on always full
    expect(spectrumScore(54, 50, 10, 0)).toBe(0); // band→1, so 54 is 4 away → beyond 3×1
  });
});

describe("speedPoints (a quick right answer earns extra)", () => {
  it("pays half as much again at first, then less and less, but never below the points", () => {
    expect(speedPoints(10, 0, 20)).toBe(15);
    expect(speedPoints(10, 2000, 20)).toBe(15); // reading time
    expect(speedPoints(10, 11000, 20)).toBe(13);
    expect(speedPoints(10, 20000, 20)).toBe(10);
    expect(speedPoints(10, 999999, 20)).toBe(10); // answered after the timer
    const all = Array.from({ length: 30 }, (_, s) => speedPoints(20, s * 1000, 25));
    expect(all).toEqual([...all].sort((a, b) => b - a));
  });
  it("a longer timer leaves more time for the bonus; without one it takes twenty seconds", () => {
    expect(speedPoints(10, 15000, 60)).toBeGreaterThan(speedPoints(10, 15000, 20));
    expect(speedPoints(10, 15000, null)).toBe(speedPoints(10, 15000, 20));
    expect(speedPoints(10, 1000, 1)).toBe(15); // shorter than the reading time
  });
  it("an unknown time earns no bonus", () => {
    expect(speedPoints(10, undefined, 20)).toBe(10);
    expect(speedPoints(undefined, NaN)).toBe(10);
  });
  it("counts where everybody answers at once, unless the round is flat or a pub quiz", () => {
    expect(speedCounts({ type: "choice" })).toBe(true);
    expect(speedCounts({ type: "typeit", reveal: "each" })).toBe(true);
    expect(speedCounts({ type: "choice", reveal: "end" })).toBe(false);
    expect(speedCounts({ type: "truefalse", flat: true })).toBe(false);
    expect(speedCounts({ type: "classic" })).toBe(false);
    expect(speedCounts(undefined)).toBe(false);
  });
});

describe("placePoints (guesses are paid by place)", () => {
  const guesses = (...offs) => offs.map((off, i) => ({ id: "abcdefgh"[i], off }));
  it("pays the better half, three at the most", () => {
    expect(placePoints(guesses(5, 1, 9, 3, 7, 2), 20)).toEqual({ b: 20, f: 10, d: 5 });
    expect(placePoints(guesses(5, 1, 9), 20)).toEqual({ b: 20, a: 10 });
    expect(placePoints(guesses(5, 1), 20)).toEqual({ b: 20 });
    expect(placePoints(guesses(5), 20)).toEqual({ a: 20 });
    expect(placePoints([], 20)).toEqual({});
  });
  it("goes by how many play along, not by how many guessed", () => {
    expect(placePoints(guesses(5, 1), 20, { players: 6 })).toEqual({ b: 20, a: 10 });
  });
  it("equally close is the same place, and the one after it stays empty", () => {
    expect(placePoints(guesses(2, 2, 3, 4, 5, 6), 20)).toEqual({ a: 20, b: 20, c: 5 });
    expect(placePoints(guesses(1, 2, 2, 2, 5, 6), 20)).toEqual({ a: 20, b: 10, c: 10, d: 10 });
  });
  it("a flat round only pays the closest", () => {
    expect(placePoints(guesses(5, 1, 9, 3), 20, { flat: true })).toEqual({ b: 20 });
  });
  it("leaves out whoever didn't guess and never rounds down to nothing", () => {
    expect(placePoints([{ id: "a", off: NaN }, { id: "b", off: 4 }, null], 20, { players: 3 })).toEqual({ b: 20 });
    expect(placePoints(guesses(1, 2, 3, 4, 5, 6), 1)).toEqual({ a: 1, b: 1, c: 1 });
  });
});

describe("scoreAnswers (what everybody's answer is worth)", () => {
  const ids = ["a", "b", "c", "d"];
  const quiz = (type, q, extra = {}) => {
    const round = normalizeQuiz({ rounds: [{ type, questions: [q], ...extra }] }).rounds[0];
    return [round, round.questions[0]];
  };
  const score = (type, q, given, extra) => scoreAnswers(...quiz(type, q, extra), { ids, ...given });

  it("a tapped option: right is right, and quick is more", () => {
    const q = { q: "?", options: ["x", "y", "z"], correct: 1, points: 10 };
    const given = { answers: { a: 1, b: 1, c: 0 }, took: { a: 1000, b: 11000, c: 500 } };
    expect(score("choice", q, given, { timer: 20 })).toEqual({ a: 15, b: 13 });
    expect(score("choice", q, given, { timer: 20, flat: true })).toEqual({ a: 10, b: 10 });
    expect(score("choice", q, given, { timer: 20, reveal: "end" })).toEqual({ a: 10, b: 10 });
    expect(score("choice", q, { answers: { a: 1 } })).toEqual({ a: 10 }); // nobody knows how long it took
    expect(score("truefalse", { q: "?", correct: 0, points: 4 }, { answers: { a: 0, b: 1 }, took: { a: 0 } })).toEqual({
      a: 6,
    });
  });
  it("a typed answer scores in every accepted spelling", () => {
    const q = { q: "?", answer: "Père Noël", accept: ["Weihnachtsmann"], points: 10 };
    const answers = { a: "pere noel", b: "weihnachtsmann ", c: "Osterhase", d: "" };
    expect(score("typeit", q, { answers })).toEqual({ a: 10, b: 10 });
  });
  it("guesses and pins are paid by place, and a blank one is no guess", () => {
    const answers = { a: 90, b: 111, c: "", d: null };
    expect(score("number", { q: "?", answer: 100, points: 20 }, { answers })).toEqual({ a: 20, b: 10 });
    expect(score("number", { q: "?", answer: 100, points: 20 }, { answers }, { flat: true })).toEqual({ a: 20 });
    expect(score("number", { q: "?", answer: null, points: 20 }, { answers })).toEqual({});
    const pins = { a: { lat: 40, lng: 9 }, b: { lat: 48, lng: 11 }, c: { lat: 49, lng: 11 } };
    expect(score("map", { q: "?", lat: 48, lng: 11, points: 20 }, { pins })).toEqual({ b: 20, c: 10 });
    expect(score("map", { q: "?", lat: null, lng: null, points: 20 }, { pins })).toEqual({});
  });
  it("equally far away is the same place, with decimals, too", () => {
    const close = (answer, a, b) => score("number", { q: "?", answer, points: 20 }, { answers: { a, b } });
    expect(close(3.5, 3.4, 3.6)).toEqual({ a: 20, b: 20 });
    expect(close(64.6, 64.5, 64.7)).toEqual({ a: 20, b: 20 });
    expect(close(0.3, 0.1, 0.5)).toEqual({ a: 20, b: 20 });
    expect(close(3.5, 3.4, 3.601)).toEqual({ a: 20, b: 10 });
  });
  it("the crowd and the spectrum score as before", () => {
    const vote = { q: "?", options: ["x", "y"], points: 10 };
    const answers = { a: 0, b: 0, c: 1 };
    expect(score("crowdsays", { ...vote, mode: "majority" }, { answers })).toEqual({ a: 10, b: 10 });
    expect(score("crowdsays", { ...vote, mode: "minority" }, { answers })).toEqual({ c: 10 });
    expect(score("crowdsays", { ...vote, mode: "poll" }, { answers })).toEqual({});
    const scale = { q: "?", left: "l", right: "r", target: 50, band: 10, points: 10 };
    expect(score("spectrum", scale, { answers: { a: 55, b: 65, c: 99, d: "" } })).toEqual({ a: 10, b: 6 });
  });
  it("in a pub quiz the buzzer rounds are typed too; otherwise the host scores them", () => {
    const q = { q: "?", a: "Rudolph", points: 10 };
    expect(score("classic", q, { answers: { a: "rudolph" } }, { reveal: "end" })).toEqual({ a: 10 });
    expect(score("classic", q, { answers: { a: "rudolph" } })).toEqual({});
    expect(scoreAnswers({ type: "choice" }, undefined, { ids })).toEqual({});
  });
  it("a question worth nothing gives nothing", () => {
    expect(score("number", { q: "?", answer: 1, points: 0 }, { answers: { a: 1 } })).toEqual({});
    expect(score("choice", { q: "?", options: ["x"], correct: 0, points: 0 }, { answers: { a: 0 } })).toEqual({});
  });
});

describe("answerRows (who answered what, and what it earned)", () => {
  const ids = ["a", "b", "c", "d"];
  it("the best first: by points, then by how close, then by how quick", () => {
    const number = { type: "number", timer: null };
    const answers = { a: 90, b: 101, c: 300, d: "" };
    expect(answerRows(number, { answer: 100 }, { ids, answers, awarded: { a: 10, b: 20 } })).toEqual([
      { id: "b", pts: 20, said: 101, off: 1, ms: null },
      { id: "a", pts: 10, said: 90, off: 10, ms: null },
      { id: "c", pts: 0, said: 300, off: 200, ms: null },
    ]);
    const choice = { type: "choice", timer: 20 };
    const taps = { answers: { a: 0, b: 1, c: 1 }, took: { a: 900, b: 5000, c: 3000 }, awarded: {} };
    expect(answerRows(choice, { correct: 1 }, { ids, ...taps }).map((r) => [r.id, r.ms])).toEqual([
      ["a", 900],
      ["c", 3000],
      ["b", 5000],
    ]);
    expect(answerRows({ ...choice, flat: true }, { correct: 1 }, { ids, ...taps })[0].ms).toBeNull();
  });
  it("on a map it's the distance that tells, never the coordinates", () => {
    const pins = { a: { lat: 48, lng: 11 }, b: { lat: 50, lng: 11 } };
    const [first, second] = answerRows({ type: "map" }, { lat: 48, lng: 11 }, { ids, pins, awarded: { a: 20 } });
    expect(first).toEqual({ id: "a", pts: 20, said: "", off: 0, ms: null });
    expect(Math.round(second.off)).toBe(222);
  });
  it("lists whoever the host gave points, and is empty where the buzzer decides", () => {
    expect(answerRows({ type: "typeit" }, { answer: "x" }, { ids, awarded: { d: 5 } })).toEqual([
      { id: "d", pts: 5, said: "", off: null, ms: null },
    ]);
    expect(answerRows({ type: "classic", reveal: "each" }, {}, { ids, answers: { a: "x" } })).toEqual([]);
  });
});

describe("roundRules (what the intro says about time and points)", () => {
  const keys = (round) => roundRules(round).map((r) => r.key);
  it("names what matters in this round", () => {
    expect(roundRules({ type: "choice", timer: 25 })).toEqual([
      { key: "perQuestion", n: 25 },
      { key: "speed", n: 50 },
    ]);
    expect(keys({ type: "choice", timer: null, flat: true })).toEqual([]);
    expect(keys({ type: "number", timer: 45 })).toEqual(["perQuestion", "places"]);
    expect(keys({ type: "map", flat: true })).toEqual(["closest"]);
    expect(keys({ type: "morph" })).toEqual(["ladder", "sitOut"]);
    expect(keys({ type: "classic", timer: 30 })).toEqual(["perQuestion", "passOn"]);
    expect(keys({ type: "clip", reveal: "end" })).toEqual(["batch"]);
    expect(roundRules({ type: "whoknows", timer: null })).toEqual([{ key: "perAnswer", n: 20 }]);
  });
  it("knows where the players race for the buzzer", () => {
    const races = ROUND_TYPES.filter((type) => isBuzzRace({ type }));
    expect(races.sort()).toEqual(
      ["classic", "clip", "connect", "fusion", "hints", "image", "jeopardy", "morph", "video"].sort(),
    );
    expect(isBuzzRace({ type: "hints", reveal: "end" })).toBe(false); // everybody types an answer
    expect(isBuzzRace(undefined)).toBe(false);
  });
  it("reaches the TV with the intro, and only what is known", () => {
    const game = { stage: "intro", ri: 0, quiz: { rounds: [{ type: "typeit", timer: 30, questions: [] }] } };
    const sent = buildPresentQ(game);
    expect(normalizePresent(sent).rules).toEqual(roundRules(game.quiz.rounds[0]));
    expect(normalizePresent({ rules: [{ key: "<b>" }, null, { key: "speed", n: "x" }] }).rules).toEqual([
      { key: "speed", n: 0 },
    ]);
    expect(normalizePresent({ rules: "junk" }).rules).toEqual([]);
  });
  it("a round is only stored as flat where that means something", () => {
    const flat = (type, value) => normalizeQuiz({ rounds: [{ type, flat: value, questions: [] }] }).rounds[0].flat;
    expect(flat("choice", true)).toBe(true);
    expect(flat("map", true)).toBe(true);
    expect(flat("choice", "yes")).toBeUndefined();
    expect(flat("classic", true)).toBeUndefined();
    expect("flat" in normalizeQuiz({ rounds: [{ type: "choice", questions: [] }] }).rounds[0]).toBe(false);
  });
});

describe("pub-quiz batch state (normalizeGame + buildLive)", () => {
  const batchedQuiz = {
    rounds: [{ type: "choice", reveal: "end", questions: [{ q: "Q1", options: ["a", "b"], correct: 0 }] }],
  };
  const players = [{ id: "p1", name: "A", score: 0 }];

  it("round-trips batch answers/pins and the reviewing flag", () => {
    const g = normalizeGame({
      quiz: batchedQuiz,
      players,
      stage: "question",
      ri: 0,
      qi: 0,
      reviewing: true,
      batch: { 0: { answers: { p1: 1 }, pins: { p1: { lat: 1, lng: 2 } } } },
    });
    expect(g.reviewing).toBe(true);
    expect(g.batch["0"].answers).toEqual({ p1: 1 });
    expect(g.batch["0"].pins).toEqual({ p1: { lat: 1, lng: 2 } });
  });

  it("drops junk batch entries and forces reviewing off on a non-batched round", () => {
    const g = normalizeGame({
      quiz: { rounds: [{ type: "choice", questions: [{ q: "Q", options: ["a", "b"], correct: 0 }] }] },
      players,
      stage: "question",
      reviewing: true, // but the round is reveal:"each"
      batch: {
        "not-an-index": { answers: { p1: 1 } },
        0: "junk",
        1: { answers: { p1: true }, pins: { p1: { lat: "x" } } },
      },
    });
    expect(g.reviewing).toBe(false);
    expect(g.batch["not-an-index"]).toBeUndefined();
    expect(g.batch["0"]).toBeUndefined();
    expect(g.batch["1"]).toEqual({ answers: {}, pins: {} }); // boolean + bad pin dropped
  });

  it("old saves default to no batch state", () => {
    const g = normalizeGame({ quiz: batchedQuiz, players });
    expect(g.batch).toEqual({});
    expect(g.reviewing).toBe(false);
  });

  it("buildLive carries the review flag (validated by normalizeLive)", () => {
    const g = normalizeGame({ quiz: batchedQuiz, players, stage: "question", reviewing: true });
    const live = buildLive(g, { review: true });
    expect(live.review).toBe(true);
    expect(normalizeLive(live).review).toBe(true);
    expect(normalizeLive(buildLive(g, {})).review).toBe(false);
  });
});

describe("batchAnswerText (pub-quiz free-text grading target)", () => {
  it("uses `answer` for the ladder types and `a` for the rest", () => {
    expect(batchAnswerText("hints", { answer: "X", a: "wrong" })).toBe("X");
    expect(batchAnswerText("connect", { answer: "Link" })).toBe("Link");
    expect(batchAnswerText("classic", { a: "A" })).toBe("A");
    expect(batchAnswerText("image", { a: "Cat" })).toBe("Cat");
    expect(batchAnswerText("video", { a: "Song" })).toBe("Song");
    expect(batchAnswerText("classic", {})).toBe("");
    expect(batchAnswerText("classic", null)).toBe("");
  });
});

describe("clip ladder (video/audio)", () => {
  it("is active only with steps>0 and a real trim window", () => {
    expect(clipLadderActive({ steps: 2, start: 10, end: 40 })).toBe(true);
    expect(clipLadderActive({ steps: 0, start: 10, end: 40 })).toBe(false); // no ladder
    expect(clipLadderActive({ steps: 2, start: 10, end: 10 })).toBe(false); // empty window
    expect(clipLadderActive({ steps: 2, start: 10 })).toBe(false); // no end
    expect(clipLadderActive({ steps: "2", start: 0, end: 30 })).toBe(true); // coerces
    expect(clipLadderActive(null)).toBe(false);
  });

  it("grows the out-point progressively — short first slice, bigger later jumps", () => {
    const q = { steps: 2, start: 0, end: 30 }; // power-2 curve over a 30s window
    expect(clipEnd(q, 0)).toBeCloseTo(30 * (1 / 3) ** 2); // ~3.3s — short first reveal
    expect(clipEnd(q, 1)).toBeCloseTo(30 * (2 / 3) ** 2); // ~13.3s
    expect(clipEnd(q, 2)).toBeCloseTo(30); // final step = the whole window
    expect(clipEnd(q, 99)).toBeCloseTo(30); // clamps to the full window
    // each extension reveals MORE than the previous one
    expect(clipEnd(q, 2) - clipEnd(q, 1)).toBeGreaterThan(clipEnd(q, 1) - clipEnd(q, 0));
  });

  it("honors a non-zero start offset", () => {
    const q = { steps: 1, start: 60, end: 120 }; // 60s window
    expect(clipEnd(q, 0)).toBeCloseTo(60 + 60 * (1 / 2) ** 2); // 75
    expect(clipEnd(q, 1)).toBeCloseTo(120);
  });

  it("returns the plain end (or null) when the ladder is inactive", () => {
    expect(clipEnd({ steps: 0, start: 5, end: 25 }, 0)).toBe(25);
    expect(clipEnd({ steps: 2, start: 5 }, 0)).toBe(null);
  });

  it("knows what every part of it is worth", () => {
    expect(clipValues({ steps: 4, start: 0, end: 20, points: 25, minPoints: 5 })).toEqual([25, 20, 15, 10, 5]);
    expect(clipValues({ steps: 2, start: 0, end: 20, points: 30, minPoints: 15 })).toEqual([30, 20, 15]); // the floor
    expect(clipValues({ steps: 0, start: 0, end: 20, points: 25 })).toBe(null);
    expect(clipValues(null)).toBe(null);
  });
});

describe("onlyHeard (a clip without a picture)", () => {
  it("is true for audio files, Spotify, and films of which only the sound is wanted", () => {
    expect(onlyHeard({ url: "https://x.test/song.mp3" })).toBe(true);
    expect(onlyHeard({ url: "https://open.spotify.com/track/abc123" })).toBe(true);
    expect(onlyHeard({ url: `https://youtu.be/${ID}`, audioOnly: true })).toBe(true);
  });

  it("is false for everything that can be seen", () => {
    expect(onlyHeard({ url: `https://youtu.be/${ID}` })).toBe(false);
    expect(onlyHeard({ url: "https://x.test/film.mp4", audioOnly: false })).toBe(false);
    expect(onlyHeard(null)).toBe(false);
  });
});

describe("openCards (hints, clues and media that lie open)", () => {
  const hints = ["one", "", { type: "audio", url: "a.mp3" }, { type: "image", url: "" }, "two"];

  it("counts only those with something on them", () => {
    expect(openCards("hints", { hints }, 2)).toEqual(["one", { type: "audio", url: "a.mp3" }]);
    expect(openCards("connect", { clues: hints }, Infinity)).toHaveLength(3);
    expect(openCards("hints", { hints }, 0)).toEqual(["one"]); // the first is always there
  });

  it("shows the medium of a jeopardy clue, and nothing in any other round", () => {
    const media = { type: "video", url: "v.mp4" };
    expect(openCards("jeopardy", { media }, 1)).toEqual([media]);
    expect(openCards("jeopardy", { media: { type: "image", url: "" } }, 1)).toEqual([]);
    expect(openCards("classic", { media, hints }, 3)).toEqual([]);
    expect(openCards("hints", { hints: "nonsense" }, 3)).toEqual([]);
    expect(openCards(undefined, undefined, 1)).toEqual([]);
  });

  it("isClip picks out what can be played", () => {
    expect(hints.map(isClip)).toEqual([false, false, true, false, false]);
    expect(isClip(null)).toBe(false);
  });
});

describe("rankStandings / leadersOf", () => {
  const ranked = (...scores) => rankStandings(scores.map((score, i) => ({ id: `p${i}`, score })));
  const places = (list) => list.map((e) => e.place);

  it("sorts the best to the top and numbers the places", () => {
    const list = ranked(10, 30, 20);
    expect(list.map((e) => e.id)).toEqual(["p1", "p2", "p0"]);
    expect(places(list)).toEqual([0, 1, 2]);
  });

  it("gives the same score the same place and leaves out the ones after it", () => {
    expect(places(ranked(30, 30, 20, 10, 10, 10, 5))).toEqual([0, 0, 2, 3, 3, 3, 6]);
  });

  it("everybody with the top score leads, also below zero", () => {
    expect(leadersOf(ranked(10, 30, 30)).map((e) => e.id)).toEqual(["p1", "p2"]);
    expect(leadersOf(ranked(-5, -20)).map((e) => e.id)).toEqual(["p0"]);
  });

  it("a draw has no leader; alone it takes any points", () => {
    expect(leadersOf(ranked(0, 0, 0))).toEqual([]);
    expect(leadersOf(ranked(7))).toHaveLength(1);
    expect(leadersOf(ranked(0))).toEqual([]);
    expect(leadersOf(rankStandings(null))).toEqual([]);
  });
});

describe("summarizeGame", () => {
  const mk = (scores) => ({
    quiz: { title: "Q" },
    players: scores.map((s, i) => ({ id: `p${i}`, name: `P${i}`, score: s })),
  });

  it("marks the top scorer as winner when the board isn't tied", () => {
    const s = summarizeGame(mk([10, 30, 20]));
    expect(s.players.map((p) => p.won)).toEqual([false, true, false]);
    expect(s.quizTitle).toBe("Q");
  });

  it("awards a win to the least-negative player in an all-negative game", () => {
    const s = summarizeGame(mk([-100, -500]));
    expect(s.players.find((p) => p.score === -100).won).toBe(true);
  });

  it("declares no winner when everyone is tied", () => {
    const s = summarizeGame(mk([0, 0]));
    expect(s.players.every((p) => !p.won)).toBe(true);
  });
});

describe("aggregateLeaderboard", () => {
  it("tallies games, wins, totals and best score by case-insensitive name", () => {
    const results = [
      {
        players: [
          { name: "Ann", score: 30, won: true },
          { name: "bob", score: 10, won: false },
        ],
      },
      {
        players: [
          { name: "ann", score: 20, won: false },
          { name: "Bob", score: 40, won: true },
        ],
      },
    ];
    const board = aggregateLeaderboard(results);
    const ann = board.find((e) => e.name.toLowerCase() === "ann");
    const bob = board.find((e) => e.name.toLowerCase() === "bob");
    expect(ann).toMatchObject({ games: 2, wins: 1, totalScore: 50, bestScore: 30 });
    expect(bob).toMatchObject({ games: 2, wins: 1, totalScore: 50, bestScore: 40 });
  });

  it("sorts by wins, then total score; tolerates junk", () => {
    const board = aggregateLeaderboard([
      { players: [{ name: "A", score: 5, won: false }] },
      { players: [{ name: "B", score: 5, won: true }] },
      null,
      { players: "nope" },
    ]);
    expect(board[0].name).toBe("B");
    expect(board).toHaveLength(2);
  });
});

describe("player profiles (Supabase)", () => {
  it("normalizeProfile coerces a row, requires an id, and carries `locked`", () => {
    expect(normalizeProfile(null)).toBe(null);
    expect(normalizeProfile({ name: "x" })).toBe(null); // no id
    expect(normalizeProfile({ id: "u1", name: "Ann", emoji: "ghost", color: "#f00", locked: true })).toEqual({
      id: "u1",
      name: "Ann",
      emoji: "ghost",
      color: "#f00",
      locked: true,
    });
    // junk types coerced to null; locked defaults false
    expect(normalizeProfile({ id: "u2", name: 7, emoji: 5, color: {} })).toEqual({
      id: "u2",
      name: "",
      emoji: null,
      color: null,
      locked: false,
    });
  });

  it("normalizeLeaderboard coerces view rows (snake→camel) and sorts by wins/total/best", () => {
    expect(normalizeLeaderboard("nope")).toEqual([]);
    const board = normalizeLeaderboard([
      { id: "a", name: "Ann", games: 3, wins: 1, total_score: 80, best_score: 40 },
      { id: "b", name: "Bob", games: 5, wins: "3", total_score: 120, best_score: 50 },
      { name: "no-id" }, // dropped (no id)
    ]);
    expect(board.map((e) => e.id)).toEqual(["b", "a"]); // Bob (3 wins) first
    expect(board[0]).toMatchObject({ name: "Bob", games: 5, wins: 3, totalScore: 120, bestScore: 50 });
  });

  it("buildResultRow computes a phone's own row from the standings it mirrors", () => {
    const scores = [
      { id: "a", name: "Ann", score: 30, deviceIds: ["d1"] },
      { id: "b", name: "Bob", score: 10, deviceIds: ["d2"] },
    ];
    expect(buildResultRow(scores, "d1", { gameId: "g1", quizTitle: "Fri", mode: "solo", roomCode: "ABCD" })).toEqual({
      game_id: "g1",
      quiz_title: "Fri",
      score: 30,
      won: true,
      team_name: null,
      room_code: "ABCD",
    });
    expect(buildResultRow(scores, "d2", { gameId: "g1" }).won).toBe(false);
    expect(buildResultRow(scores, "nope", { gameId: "g1" })).toBe(null); // not in standings
    expect(buildResultRow(scores, "d1", {})).toBe(null); // no gameId
    // team mode → team_name from the entity; tie → nobody won
    const tied = [
      { id: "r", name: "Reds", score: 20, deviceIds: ["d1"] },
      { id: "b", name: "Blues", score: 20, deviceIds: ["d2"] },
    ];
    expect(buildResultRow(tied, "d1", { gameId: "g2", mode: "teams" })).toMatchObject({
      won: false,
      team_name: "Reds",
    });
  });

  it("normalizeResults + summarizeResults coerce rows and aggregate", () => {
    expect(normalizeResults("nope")).toEqual([]);
    const rows = [
      { game_id: "g1", quiz_title: "Q", score: "30", won: true, team_name: null, room_code: "ABCD" },
      { game_id: "g2", score: 10, won: 0 },
    ];
    const n = normalizeResults(rows);
    expect(n[0]).toMatchObject({ game_id: "g1", quiz_title: "Q", score: 30, won: true, room_code: "ABCD" });
    expect(n[1]).toMatchObject({ quiz_title: "Untitled quiz", score: 10, won: false });
    expect(summarizeResults(rows)).toMatchObject({ games: 2, wins: 1, totalScore: 40, bestScore: 30 });
  });

  it("summarizeForProfile finds the phone's entity and computes its win (solo + team)", () => {
    const solo = {
      id: "game1",
      mode: "solo",
      quiz: { title: "Friday" },
      players: [
        { id: "a", name: "Ann", score: 30, deviceIds: ["d1"] },
        { id: "b", name: "Bob", score: 10, deviceIds: ["d2"] },
      ],
    };
    expect(summarizeForProfile(solo, "d1")).toEqual({
      game_id: "game1",
      quiz_title: "Friday",
      score: 30,
      won: true,
      team_name: null,
    });
    expect(summarizeForProfile(solo, "d2").won).toBe(false);
    expect(summarizeForProfile(solo, "unknown")).toBe(null); // phone not in the game

    const team = {
      id: "g2",
      mode: "teams",
      quiz: { title: "T" },
      players: [
        { id: "r", name: "Reds", score: 50, deviceIds: ["d1", "d2"] },
        { id: "b", name: "Blues", score: 40, deviceIds: ["d3"] },
      ],
    };
    expect(summarizeForProfile(team, "d2")).toMatchObject({ score: 50, won: true, team_name: "Reds" });
  });

  it("normalizeGame round-trips an optional per-player profileId", () => {
    const g = normalizeGame({
      quiz: { rounds: [{ type: "classic", questions: [{ q: "Q", a: "A" }] }] },
      players: [
        { id: "a", name: "Ann", score: 0, deviceIds: ["d1"], profileId: "prof-1" },
        { id: "b", name: "Bob", score: 0 },
      ],
    });
    expect(g.players[0].profileId).toBe("prof-1");
    expect(g.players[1].profileId).toBeUndefined();
  });
});

describe("presenter payloads", () => {
  const game = (over = {}) => ({
    stage: "question",
    ri: 0,
    qi: 0,
    revealed: false,
    hintsShown: 1,
    players: [
      { id: "a", name: "Ann", score: 30, color: "#6366f1", emoji: "🦊", deviceIds: ["d1"] },
      { id: "b", name: "Bob", score: 10 },
    ],
    quiz: {
      title: "Q",
      rounds: [
        {
          id: "r1",
          type: "map",
          title: "Where?",
          questions: [{ id: "m1", q: "Where is it?", name: "Paris", lat: 48.85, lng: 2.35, points: 10 }],
        },
      ],
    },
    ...over,
  });

  it("buildPresentQ omits map coordinates (pins stay hidden until reveal)", () => {
    const p = buildPresentQ(game());
    expect(p.stage).toBe("question");
    expect(p.roundType).toBe("map");
    expect(p.q).toMatchObject({ q: "Where is it?" });
    expect(p.q.lat).toBeUndefined();
    expect(p.q.lng).toBeUndefined();
    expect(p.q.name).toBeUndefined();
  });

  it("buildLive omits the answer until revealed, then includes it", () => {
    expect(buildLive(game()).reveal).toBeUndefined();
    const revealed = buildLive(game({ revealed: true }));
    expect(revealed.reveal.answer).toEqual({ lat: 48.85, lng: 2.35, name: "Paris" });
  });

  it("what a place on a map is called comes with the answer: the name could give it away", () => {
    const map = { type: "map", lat: 48.85, lng: 2.35, name: "Paris" };
    const cases = {
      hints: [{ questions: [{ hints: ["It is large", "", map], answer: "France" }] }, ["", "Paris"]],
      connect: [{ questions: [{ clues: [map, "Rome", map], answer: "Capitals" }] }, ["Paris", "", "Paris"]],
      jeopardy: [{ categories: [{ questions: [{ clue: "Here", media: map, answer: "France" }] }] }, ["Paris"]],
    };
    for (const [type, [round, places]] of Object.entries(cases)) {
      const g = game({ tile: { ci: 0, qi: 0 }, hintsShown: 9, quiz: { rounds: [{ type, ...round }] } });
      const present = buildPresentQ(g);
      expect(JSON.stringify([present, buildLive(g)]), type).not.toContain("Paris");
      // the TV finds each name at the same place as the map it belongs to
      const cards = openCards(type, normalizePresent(present).q, Infinity);
      expect(cards.map((card) => card.type === "map" && card.lat === 48.85)).toEqual(places.map(Boolean));
      expect(normalizeLive(buildLive({ ...g, revealed: true })).reveal.places, type).toEqual(places);
    }
    const plain = { rounds: [{ type: "hints", questions: [{ hints: ["x"], answer: "y" }] }] };
    expect(buildLive(game({ quiz: plain, revealed: true })).reveal.places).toBeUndefined();
    expect(normalizeLive({ reveal: { places: ["x", 5, null] } }).reveal.places).toEqual(["x", "", ""]);
  });

  it("buildLive sends map guess pins only after reveal (TV mirrors everyone's pins)", () => {
    // pre-reveal there's no reveal payload at all, so no coords leak
    expect(buildLive(game({ guesses: { a: { lat: 1, lng: 2 } } })).reveal).toBeUndefined();
    // on reveal, each player who guessed becomes a marker (colour/label from the player)
    const revealed = buildLive(game({ revealed: true, guesses: { a: { lat: 1, lng: 2 } } }));
    expect(revealed.reveal.guesses).toEqual([{ lat: 1, lng: 2, color: "#6366f1", label: "Ann" }]);
  });

  it("who said what reaches the TV only after the reveal, and cleaned up", () => {
    const results = [
      { id: "a", pts: 12, said: 2, ms: 4200 },
      { id: "b", pts: 0, said: "x".repeat(200), off: 3.5 },
      { pts: 5 },
      "junk",
    ];
    expect(buildLive(game(), { results }).reveal).toBeUndefined();
    const live = normalizeLive(buildLive(game({ revealed: true }), { results }));
    expect(live.reveal.results).toEqual([
      { id: "a", pts: 12, said: 2, off: null, ms: 4200 },
      { id: "b", pts: 0, said: "x".repeat(60), off: 3.5, ms: null },
    ]);
    expect(normalizeLive({ reveal: { results: "junk" } }).reveal.results).toEqual([]);
  });

  it("buildLive strips standings to id/name/score/color/emoji", () => {
    const live = buildLive(game());
    expect(live.standings).toEqual([
      { id: "a", name: "Ann", score: 30, color: "#6366f1", emoji: "🦊" },
      { id: "b", name: "Bob", score: 10, color: null, emoji: null },
    ]);
  });

  it("buildLive carries the recap window only when opts.recap is set", () => {
    expect(buildLive(game()).showRecap).toBe(false);
    expect(buildLive(game()).recapFrom).toBe(null);
    const r = buildLive(game(), { recap: true, recapFrom: { a: 10, b: 5, junk: "x" } });
    expect(r.showRecap).toBe(true);
    expect(r.recapFrom).toEqual({ a: 10, b: 5 }); // non-numeric entries dropped
  });

  it("buildLive carries the media transport + soundOnTv + volume (so the TV plays/pauses the clip)", () => {
    expect(buildLive(game()).transport).toEqual({ n: 0, action: "idle", at: null });
    expect(buildLive(game()).soundOnTv).toBe(false);
    expect(buildLive(game()).volume).toBe(100); // full by default
    const t = buildLive(game(), { transport: { n: 3, action: "play", at: 2 }, soundOnTv: true, volume: 40 });
    expect(t.transport).toEqual({ n: 3, action: "play", at: 2 }); // for the third hint
    expect(Object.keys(t.transport)).toEqual(["n", "action", "at"]); // (a living room knows no common start)
    const shared = { n: 4, action: "play", at: null, pos: 1.25, t: 1_798_000_000_600 };
    expect(normalizeLive(buildLive(game(), { transport: shared })).transport).toEqual(shared);
    expect(t.soundOnTv).toBe(true);
    expect(t.volume).toBe(40);
  });

  it("buildLive/normalizeLive mirror morphRunning (so the host remote can label/toggle the demorph)", () => {
    expect(buildLive(game()).morphRunning).toBe(false); // off by default
    expect(buildLive(game(), { morphRunning: true }).morphRunning).toBe(true);
    expect(normalizeLive({}).morphRunning).toBe(false);
    expect(normalizeLive({ morphRunning: 1 }).morphRunning).toBe(true); // coerced
    expect(normalizeLive({ morphRunning: true }).morphRunning).toBe(true);
  });

  it("buildLive/normalizeLive carry the question key (so the TV can ignore a stale reveal)", () => {
    const g = game();
    g.ri = 1;
    g.qi = 2;
    expect(buildLive(g).qKey).toBe("1-2");
    expect(normalizeLive({ qKey: "3-4" }).qKey).toBe("3-4");
    expect(normalizeLive({}).qKey).toBe("");
  });

  it("the clues of a jeopardy board have a key each, the same in both payloads", () => {
    const clue = (id) => ({ id, clue: id, answer: id, points: 10 });
    const quiz = { rounds: [{ type: "jeopardy", categories: [{ questions: [clue("a"), clue("b")] }] }] };
    const keys = [0, 1].map((qi) => {
      const g = game({ quiz, tile: { ci: 0, qi } });
      expect(buildLive(g).qKey).toBe(buildPresentQ(g).qKey);
      return normalizePresent(buildPresentQ(g)).qKey;
    });
    expect(new Set(keys).size).toBe(2);
    expect(normalizePresent({ ri: 1, qi: 2 }).qKey).toBe("1-2"); // a host of the previous version
  });

  it("the TV learns who has answered, but not what", () => {
    const live = buildLive(game(), { answered: ["a", "", 5, null, "b"] });
    expect(live.answered).toEqual(["a", "b"]);
    expect(normalizeLive(live).answered).toEqual(["a", "b"]);
    expect(buildLive(game()).answered).toEqual([]);
    expect(normalizeLive({ answered: "junk" }).answered).toEqual([]);
  });

  it("the countdown reaches the TV, and nothing that isn't one", () => {
    const clock = { secs: 30, left: 12, run: true };
    expect(normalizeLive(buildLive(game(), { clock })).clock).toEqual(clock);
    expect(buildLive(game()).clock).toBe(null);
    expect(normalizeLive({ clock: { secs: 30, left: 99 } }).clock).toEqual({ secs: 30, left: 30, run: false });
    expect(normalizeLive({ clock: { secs: 30, left: 9, run: true, t: 5 } }).clock).toEqual({
      secs: 30,
      left: 9,
      run: true,
      t: 5,
    });
    expect(normalizeLive({ clock: { secs: 0, left: 5 } }).clock).toBe(null);
    expect(normalizeLive({ clock: "junk" }).clock).toBe(null);
    expect([0, 9, 65, 600].map(fmtClock)).toEqual(["0:00", "0:09", "1:05", "10:00"]);
  });

  it("everything a question shows arrives on the TV, whatever the round type", () => {
    // no field at its default, so that one which gets lost on the way is noticed
    const set = {
      ...{ q: "?", clue: "c", url: "https://x.y/z.mp3", urlA: "a", urlB: "b", unit: "km", left: "l", right: "r" },
      ...{ audioOnly: true, reverse: true, start: 3, end: 9, steps: 2, points: 35, effect: "zoom", mode: "minority" },
      ...{ tileLayer: "satellite", street: "123", options: ["x", "y"], hints: ["h", "i"], clues: ["j", "k"] },
      ...{ media: { type: "image", url: "https://x.y/z.png" }, entries: [{ name: "n" }, { name: "m" }] },
    };
    for (const type of ROUND_TYPES) {
      const q = { ...makeQuestion(type), ...set };
      const round = type === "jeopardy" ? { type, categories: [{ questions: [q] }] } : { type, questions: [q] };
      const sent = buildPresentQ(game({ tile: { ci: 0, qi: 0 }, quiz: { rounds: [round] } }));
      expect(Object.keys(sent.q).length, type).toBeGreaterThan(0);
      expect(normalizePresent(sent).q, type).toMatchObject(sent.q);
    }
  });

  it("normalizeLive validates the transport action + soundOnTv + volume against junk", () => {
    expect(normalizeLive({}).transport).toEqual({ n: 0, action: "idle", at: null });
    expect(normalizeLive({}).volume).toBe(100);
    expect(normalizeLive({ transport: { n: 5, action: "restart" }, soundOnTv: 1, volume: 25 })).toMatchObject({
      transport: { n: 5, action: "restart" },
      soundOnTv: true,
      volume: 25,
    });
    const lost = { n: 2, action: "play", at: null };
    expect(normalizeLive({ transport: { ...lost, pos: -3, t: 5 } }).transport).toEqual({ ...lost, pos: 0, t: 5 });
    expect(normalizeLive({ transport: { ...lost, pos: 3, t: "now" } }).transport).toEqual(lost);
    const hacked = normalizeLive({ transport: { n: 2, action: "hack", at: {} } }).transport;
    expect(hacked).toEqual({ n: 2, action: "idle", at: null }); // bad action dropped
    expect(normalizeLive({ transport: { n: 2, action: "pause", at: 1 } }).transport.at).toBe(1);
    expect(normalizeLive({ volume: 999 }).volume).toBe(100); // clamped
    expect(normalizeLive({ volume: -5 }).volume).toBe(0); // clamped
  });

  it("buildPresentQ → normalizePresent round-trips a clip ladder (steps + window survive)", () => {
    const g = game({
      quiz: {
        title: "Q",
        rounds: [
          {
            id: "r",
            type: "clip",
            title: "V",
            questions: [
              { id: "c1", url: "https://youtu.be/x", q: "?", a: "A", points: 10, start: 10, end: 40, steps: 2 },
            ],
          },
        ],
      },
    });
    const n = normalizePresent(buildPresentQ(g));
    expect(n.roundType).toBe("clip");
    expect(n.q).toMatchObject({ start: 10, end: 40, steps: 2 });
    expect(n.q.url).toBe("https://youtu.be/x");
    expect(clipEnd(n.q, 0)).toBeCloseTo(10 + 30 * (1 / 3) ** 2); // progressive: short first slice
    expect(n.q.values).toEqual([10, 7, 3]); // what every part is worth
    g.quiz.rounds[0].reveal = "end"; // in a pub-quiz round nothing gets cheaper
    expect(normalizePresent(buildPresentQ(g)).q.values).toBeUndefined();
  });

  it("plain video present payload carries no clip-ladder steps", () => {
    const g = game({
      quiz: {
        title: "Q",
        rounds: [
          {
            id: "r",
            type: "video",
            title: "V",
            questions: [{ id: "v1", url: "https://youtu.be/x", q: "?", a: "A", points: 10, start: 10, end: 40 }],
          },
        ],
      },
    });
    const n = normalizePresent(buildPresentQ(g));
    expect(n.roundType).toBe("video");
    expect(n.q).toMatchObject({ start: 10, end: 40, audioOnly: false });
    expect(n.q.steps).toBeUndefined();
  });

  it("buildPresentQ has no q when not in the question stage", () => {
    expect(buildPresentQ(game({ stage: "intro" })).q).toBeUndefined();
  });

  it("normalizePresent rejects hostile input and coerces fields", () => {
    expect(normalizePresent(null)).toBeNull();
    expect(normalizePresent([1, 2, 3])).toBeNull();
    const n = normalizePresent({
      stage: "haxx",
      roundType: "evil",
      q: { q: "Hi", effect: "nope", steps: "3" },
    });
    expect(n.stage).toBe("intro"); // unknown stage → default
    expect(n.roundType).toBeNull(); // unknown type dropped
    expect(n.q).toMatchObject({ q: "Hi", effect: "blur", steps: 3 });
  });

  it("normalizeLive coerces and defends against junk", () => {
    expect(normalizeLive("nope")).toBeNull();
    const n = normalizeLive({
      revealed: 1,
      hintsShown: 0,
      standings: [{ name: "X", score: "5" }, "junk"],
      reveal: { answer: { lat: "1", lng: "2", name: 5 } },
    });
    expect(n.revealed).toBe(true);
    expect(n.hintsShown).toBe(1); // clamped to >= 1
    expect(n.standings[0]).toMatchObject({ name: "X", score: 5, color: null, emoji: null });
    expect(n.reveal.answer).toEqual({ lat: 1, lng: 2, name: "" });
  });

  it("normalizeLive validates the recap variant (unknown → first variant)", () => {
    expect(normalizeLive({ recapVariant: "race" }).recapVariant).toBe("race");
    expect(normalizeLive({ recapVariant: "stacker" }).recapVariant).toBe("stacker");
    expect(normalizeLive({ recapVariant: "hax" }).recapVariant).toBe("invaders");
    expect(normalizeLive({}).recapVariant).toBe("invaders");
  });

  it("buildLive carries the recap variant only sanely (defaults bad input)", () => {
    expect(buildLive(game(), { recapVariant: "whales" }).recapVariant).toBe("whales");
    expect(buildLive(game(), { recapVariant: "nope" }).recapVariant).toBe("invaders");
  });

  it("the recaps of every edition reach the TV", () => {
    for (const v of Object.values(RECAP_VARIANTS).flat())
      expect(normalizeLive(buildLive(game(), { recapVariant: v })).recapVariant).toBe(v);
  });

  it("pickRecapVariant stays within the edition and never repeats itself", () => {
    expect(Object.keys(RECAP_VARIANTS)).toEqual(EDITIONS);
    for (const [edition, pool] of Object.entries(RECAP_VARIANTS)) {
      let previous = null;
      const seen = new Set();
      for (let i = 0; i < 60; i++) {
        const next = pickRecapVariant(edition, previous, () => ((i * 37) % 60) / 60);
        expect(pool).toContain(next);
        expect(next).not.toBe(previous);
        seen.add((previous = next));
      }
      expect(seen.size).toBe(pool.length);
    }
    expect(pickRecapVariant("xmas", null, () => 0.999)).toBe(RECAP_VARIANTS.xmas.at(-1));
  });

  describe("jeopardy board", () => {
    const clue = (id, points) => ({ id, clue: `clue ${id}`, answer: `answer ${id}`, points });
    const jeop = (over = {}) =>
      game({
        stage: "board",
        ri: 1,
        quiz: {
          title: "Q",
          rounds: [
            { id: "r0", type: "classic", title: "", questions: [] },
            {
              id: "r1",
              type: "jeopardy",
              title: "Wall",
              categories: [
                { id: "c0", name: "Cookies", questions: [clue("a", 10), clue("b", 20)] },
                { id: "c1", name: "Films", questions: [clue("c", 10)] },
              ],
            },
          ],
        },
        ...over,
      });

    it("shows names, points and what's been played, but no clues or answers", () => {
      const present = buildPresentQ(jeop({ used: { "0-0-0": true, "1-0-1": true, "1-0-0": true } }));
      expect(present.board).toEqual({
        cats: [
          {
            name: "Cookies",
            tiles: [
              { points: 10, used: true },
              { points: 20, used: true },
            ],
          },
          { name: "Films", tiles: [{ points: 10, used: false }] },
        ],
        last: "0-0", // the most recent one, and only of this round
      });
      expect(JSON.stringify(present)).not.toMatch(/clue|answer/);
      expect(normalizePresent(present).board).toEqual(present.board);
    });

    it("is only sent while the board is up", () => {
      expect(jeopardyBoard(jeop({ ri: 0 }))).toBeNull();
      expect(buildPresentQ(jeop({ stage: "question", tile: { ci: 0, qi: 0 } })).board).toBeUndefined();
      expect(normalizePresent(buildPresentQ(game())).board).toBeNull();
    });

    it("knows when every tile has been played", () => {
      expect(boardDone(jeopardyBoard(jeop({ used: { "1-0-0": true, "1-0-1": true } })))).toBe(false);
      expect(boardDone(jeopardyBoard(jeop({ used: { "1-0-0": true, "1-0-1": true, "1-1-0": true } })))).toBe(true);
      expect(boardDone(null)).toBe(false);
    });

    it("defends the TV against junk", () => {
      expect(normalizePresent({ board: "x" }).board).toBeNull();
      expect(normalizePresent({ board: { cats: {} } }).board).toBeNull();
      const { board } = normalizePresent({
        board: {
          cats: [null, { name: 5, tiles: "x" }, { name: "A", tiles: [null, { points: "30", used: 1 }] }],
          last: "../",
        },
      });
      expect(board.last).toBeNull();
      expect(board.cats[0]).toEqual({ name: "", tiles: [] });
      expect(board.cats[2].tiles).toEqual([
        { points: 0, used: false },
        { points: 30, used: true },
      ]);
      const huge = normalizePresent({
        board: { cats: Array(500).fill({ name: "x".repeat(999), tiles: Array(500).fill({}) }) },
      });
      expect(huge.board.cats).toHaveLength(12);
      expect(huge.board.cats[0].tiles).toHaveLength(12);
      expect(huge.board.cats[0].name).toHaveLength(80);
    });
  });

  it("buildLive/normalizeLive round-trip the recap round number (only when recapping)", () => {
    const l = buildLive(game(), { recap: true, recapRound: 2, recapTotal: 5 });
    expect(l.recapRound).toBe(2);
    expect(l.recapTotal).toBe(5);
    expect(buildLive(game(), { recapRound: 2, recapTotal: 5 }).recapRound).toBe(0); // not recapping → 0
    expect(normalizeLive({ showRecap: true, recapRound: "3", recapTotal: "8" }).recapRound).toBe(3);
    expect(normalizeLive({ showRecap: true, recapRound: "3", recapTotal: "8" }).recapTotal).toBe(8);
    expect(normalizeLive({ recapRound: 3 }).recapRound).toBe(0); // no showRecap → 0
  });

  describe("summarizeGamesFromResults (admin past-games)", () => {
    it("groups result rows by game, newest first, entries by score desc", () => {
      const games = summarizeGamesFromResults([
        {
          game_id: "g1",
          quiz_title: "Q1",
          room_code: "AAA",
          score: 5,
          won: false,
          profile_id: "p1",
          played_at: "2026-01-01T10:00:00Z",
        },
        {
          game_id: "g1",
          quiz_title: "Q1",
          room_code: "AAA",
          score: 9,
          won: true,
          profile_id: "p2",
          played_at: "2026-01-01T10:05:00Z",
        },
        {
          game_id: "g2",
          quiz_title: "Q2",
          room_code: "BBB",
          score: 3,
          won: true,
          profile_id: "p1",
          played_at: "2026-02-02T20:00:00Z",
        },
        { junk: true },
        { game_id: "", score: 1 },
      ]);
      expect(games.map((g) => g.gameId)).toEqual(["g2", "g1"]); // newest first
      const g1 = games.find((g) => g.gameId === "g1");
      expect(g1.entries.map((e) => e.profileId)).toEqual(["p2", "p1"]); // score desc
      expect(g1.entries[0]).toMatchObject({ score: 9, won: true });
      expect(g1.playedAt).toBe("2026-01-01T10:05:00Z"); // latest entry's timestamp
      expect(g1.quizTitle).toBe("Q1");
    });

    it("returns an empty array for junk", () => {
      expect(summarizeGamesFromResults(null)).toEqual([]);
      expect(summarizeGamesFromResults([{ no: "game_id" }])).toEqual([]);
    });
  });

  describe("recapStory (between-rounds commentary)", () => {
    it("returns nothing for an empty field", () => {
      expect(recapStory([])).toEqual({ mid: null, winner: null });
    });

    it("names the ROUND winner = biggest positive mover, not the overall leader", () => {
      const s = recapStory([
        { id: "a", name: "Ann", from: 30, to: 35 }, // overall leader, only +5
        { id: "b", name: "Bo", from: 0, to: 12 }, // biggest mover this round, +12
      ]);
      expect(s.winner).toEqual({ key: "recapStory.winner", vars: { name: "Bo", delta: 12 } });
    });

    it("has no round winner when nobody gained points", () => {
      const s = recapStory([
        { id: "a", name: "Ann", from: 30, to: 30 },
        { id: "b", name: "Bo", from: 5, to: 5 },
      ]);
      expect(s.winner).toBeNull();
    });

    it("calls out a lead change as an overtake (mid)", () => {
      const s = recapStory([
        { id: "a", name: "Ann", from: 2, to: 10 },
        { id: "b", name: "Bo", from: 8, to: 9 },
      ]);
      expect(s.mid).toEqual({ key: "recapStory.overtake", vars: { name: "Ann", prev: "Bo" } });
    });

    it("flags a photo finish when the top two are within a hair (mid)", () => {
      const s = recapStory([
        { id: "a", name: "Ann", from: 0, to: 10 },
        { id: "b", name: "Bo", from: 0, to: 9 },
      ]);
      expect(s.mid).toEqual({ key: "recapStory.photoFinish", vars: {} });
    });
  });

  it("a note on the answer comes with it, and not a moment earlier", () => {
    const quiz = {
      rounds: [
        { type: "choice", questions: [{ q: "?", options: ["a", "b"], correct: 1, note: "why" }] },
        { type: "truefalse", questions: [{ q: "?", correct: 1, note: "why" }] },
        { type: "number", questions: [{ q: "?", answer: 4, note: "why" }] },
        { type: "typeit", questions: [{ q: "?", answer: "x", note: "why" }] },
        { type: "spectrum", questions: [{ q: "?", target: 40, note: "why" }] },
        { type: "classic", questions: [{ q: "?", a: "x", note: "why" }] }, // (it has none)
      ],
    };
    const seen = normalizeQuiz(quiz).rounds.map((_, ri) => {
      const game = normalizeGame({ quiz, players: [{ id: "p", name: "P" }], ri, stage: "question" });
      const closed = [buildPresentQ(game), buildLive(game)];
      expect(JSON.stringify(closed.map((said, i) => (i ? normalizeLive : normalizePresent)(said)))).not.toContain(
        "why",
      );
      return normalizeLive(buildLive({ ...game, revealed: true })).reveal.note;
    });
    expect(seen.slice(0, 5)).toEqual(Array(5).fill("why"));
    expect(seen[5]).toBeFalsy();
  });

  it("normalizeLive round-trips a true/false reveal (correct + note for the TV)", () => {
    const n = normalizeLive({ reveal: { correct: 1, note: "It's a myth." } });
    expect(n.reveal).toMatchObject({ correct: 1, note: "It's a myth." });
  });

  it("normalizeLive round-trips a who-knows payload and defends against junk", () => {
    expect(normalizeLive({}).whoknows).toBeNull();
    const n = normalizeLive({
      whoknows: {
        phase: "answering",
        winner: { name: "Ann", color: "#f00", emoji: "🦊" },
        claimed: 3,
        picked: [{ i: 1, text: "Poland" }, "junk"],
        result: "hack", // not deliver|bust -> ""
        showAll: false,
        answers: ["should", "be", "hidden"], // dropped while showAll=false (no leak)
        ordered: 1,
        total: 9,
        secsLeft: 12,
      },
    });
    expect(n.whoknows).toMatchObject({
      phase: "answering",
      winner: { name: "Ann", color: "#f00", emoji: "🦊" },
      claimed: 3,
      result: "",
      ordered: true,
      total: 9,
      secsLeft: 12,
      answers: [], // not exposed until the host shows all
    });
    expect(n.whoknows.picked).toEqual([
      { i: 1, text: "Poland" },
      { i: 0, text: "" },
    ]);
  });

  it("normalizeLive who-knows surfaces the full answer list only when showAll is set", () => {
    const n = normalizeLive({
      whoknows: { phase: "done", showAll: true, answers: ["France", 42, "Poland"], total: 3 },
    });
    expect(n.whoknows.answers).toEqual(["France", "42", "Poland"]);
  });

  it("normalizeLive who-knows carries winnerId for the host remote to highlight", () => {
    expect(normalizeLive({ whoknows: { phase: "auction", winnerId: "p2" } }).whoknows.winnerId).toBe("p2");
    expect(normalizeLive({ whoknows: { phase: "auction", winnerId: 5 } }).whoknows.winnerId).toBe(null); // junk dropped
  });

  it("buildHostAux carries the full who-knows answer list (host-only topic, never the TV)", () => {
    const g = game({
      quiz: {
        title: "Q",
        rounds: [
          {
            id: "r",
            type: "whoknows",
            title: "WK",
            questions: [{ id: "wk1", q: "Cats", answers: ["Lion", "Tiger", "Puma"], ordered: true }],
          },
        ],
      },
    });
    const aux = buildHostAux(g);
    expect(aux.whoknows).toEqual({ answers: ["Lion", "Tiger", "Puma"], ordered: true });
    // The TV-facing present payload must NOT carry the answers (only the count).
    expect(buildPresentQ(g).q).toEqual({ q: "Cats" });
  });

  it("buildHostAux is empty for non-whoknows rounds and off the question stage", () => {
    expect(buildHostAux(game()).whoknows).toBe(null); // map round
    const g = game({
      stage: "intro",
      quiz: {
        title: "Q",
        rounds: [{ id: "r", type: "whoknows", title: "WK", questions: [{ id: "w", answers: ["X"] }] }],
      },
    });
    expect(buildHostAux(g).whoknows).toBe(null); // not the question stage
  });

  it("normalizePhoneScores coerces the standings pushed to phones (incl. deviceIds)", () => {
    expect(normalizePhoneScores("nope")).toEqual([]);
    expect(normalizePhoneScores(undefined)).toEqual([]);
    const s = normalizePhoneScores([
      { id: "p1", name: "Ann", score: "30", color: "#f00", emoji: "🦊", deviceIds: ["d1", 5, ""] },
      { name: "Bob" },
    ]);
    // non-string deviceIds are dropped (real ids are uid strings)
    expect(s[0]).toEqual({ id: "p1", name: "Ann", score: 30, color: "#f00", emoji: "🦊", deviceIds: ["d1"] });
    expect(s[1]).toEqual({ id: "Bob", name: "Bob", score: 0, color: null, emoji: null, deviceIds: [] });
  });

  it("normalizeHostAux defends against junk and coerces numeric answers", () => {
    expect(normalizeHostAux("nope")).toBeNull();
    expect(normalizeHostAux({}).whoknows).toBe(null);
    expect(normalizeHostAux({ whoknows: "bad" }).whoknows).toBe(null);
    expect(normalizeHostAux({ whoknows: { answers: ["A", 7, null], ordered: 1 } }).whoknows).toEqual({
      answers: ["A", "7", ""],
      ordered: true,
    });
  });

  it("buildPresentQ → normalizePresent round-trips a choice question", () => {
    const g = game({
      quiz: {
        title: "Q",
        rounds: [
          {
            id: "r",
            type: "choice",
            title: "C",
            questions: [{ id: "c1", q: "Pick", options: ["A", "B"], correct: 1, points: 10 }],
          },
        ],
      },
    });
    const n = normalizePresent(buildPresentQ(g));
    expect(n.roundType).toBe("choice");
    expect(n.q.options).toEqual(["A", "B"]);
    expect(n.q.correct).toBeUndefined(); // the correct index is never in the present payload
  });

  it("no longer carries avatar photos (the photo feature was removed)", () => {
    const g = game();
    g.players = [
      { id: "a", name: "Ann", score: 1 },
      { id: "b", name: "Bob", score: 0 },
    ];
    expect("photos" in buildPresentQ(g)).toBe(false);
    expect(buildLive(g).standings.every((s) => !("photo" in s))).toBe(true);
  });

  it("normalizePresent ignores any incoming avatar photos", () => {
    const n = normalizePresent({ stage: "intro", photos: { a: "data:image/png;base64,Z" } });
    expect("photos" in n).toBe(false);
  });
});

describe("momentOf (what the remote saw when it was tapped)", () => {
  const quiz = normalizeQuiz({
    title: "Q",
    rounds: [{ type: "classic", questions: [{ q: "1", a: "1" }, { q: "2", a: "2" }] }], // prettier-ignore
  });
  const game = normalizeGame({ quiz, players: [{ id: "a", name: "A", score: 0 }], stage: "question" });
  const seen = (more, opts) => momentOf(normalizeLive(buildLive({ ...game, ...more }, opts)));

  it("is the same on both ends, and another one as soon as the game has moved on", () => {
    expect(momentOf(buildLive(game))).toBe(seen({}));
    const all = [
      seen({}),
      seen({ revealed: true }),
      seen({ qi: 1 }),
      seen({ stage: "end" }),
      seen({}, { recap: true }),
    ];
    expect(new Set(all).size).toBe(all.length);
  });

  it("doesn't change with what doesn't matter for going on", () => {
    expect(seen({ hintsShown: 3 }, { value: 7, step: 2, morphProgress: 0.4, showStandings: true })).toBe(seen({}));
  });

  it("knows whether the flight to the first round has begun: a second tap on the start must not skip it", () => {
    const [waits, flies] = [seen({ stage: "start" }), seen({ stage: "start" }, { launch: true })];
    expect(waits).not.toBe(flies);
    expect(seen({ stage: "intro" })).not.toBe(flies);
  });
});

describe("before the first round", () => {
  const quiz = normalizeQuiz({
    title: "Friday",
    rounds: [
      { type: "classic", title: "Secret round", timer: 20, questions: [{ q: "Secret question", a: "Secret answer" }] },
      { type: "choice", title: "Another", questions: [{ q: "Q", options: ["A", "B"], correct: 1 }] },
    ],
  });
  const players = [
    {
      id: "a",
      name: "Reds",
      score: 0,
      deviceIds: ["d1", "d2"],
      members: [{ name: "Ann" }, { name: " " }, { name: "Bo" }],
    },
    { id: "b", name: "Blues", score: 0 },
  ];
  const game = (over) => ({ ...normalizeGame({ quiz, players, mode: "teams", stage: "start" }), ...over });

  it("a game can wait for its start, and is still waiting after a reload", () => {
    expect(game().stage).toBe("start");
    expect(beforeStart("start")).toBe(true);
    expect(beforeStart("intro")).toBe(false);
    // the lobby is only something to be shown: there is no game in it yet
    expect(beforeStart("lobby")).toBe(true);
    expect(normalizeGame({ quiz, players, stage: "lobby" }).stage).toBe("intro");
  });

  it("the TV shows the lobby and the start, but nothing of what is to come", () => {
    for (const stage of ["lobby", "start"]) {
      const present = normalizePresent(buildPresentQ(game({ stage })));
      expect(present).toMatchObject({ stage, quizTitle: "Friday", total: 2, roundType: null, roundTitle: "" });
      expect(present.rules).toEqual([]);
      const live = normalizeLive(buildLive(game({ stage, revealed: true })));
      expect(live).toMatchObject({ stage, launch: false });
      expect(JSON.stringify([buildPresentQ(game({ stage })), live])).not.toContain("Secret");
    }
    expect(buildPresentQ(game({ stage: "intro" }))).toMatchObject({ roundType: "classic", roundTitle: "Secret round" });
  });

  it("the TV shows the lobby before there is a game", () => {
    const lobby = { stage: "lobby", quiz, players: [] };
    expect(normalizePresent(buildPresentQ(lobby))).toMatchObject({ stage: "lobby", ri: 0, total: 2 });
    expect(normalizeLive(buildLive(lobby))).toMatchObject({ stage: "lobby", standings: [] });
  });

  it("everybody hears that it takes off", () => {
    expect(normalizeLive(buildLive(game(), { launch: true })).launch).toBe(true);
    expect(normalizeLive({ launch: "yes" }).launch).toBe(true);
    expect(normalizeLive({}).launch).toBe(false);
  });

  it("who is in which team is only told as long as everybody waits", () => {
    const membersAt = (stage) => normalizeLive(buildLive(game({ stage }))).standings.map((s) => s.members);
    expect(membersAt("lobby")).toEqual([["Ann", "Bo"], []]);
    expect(membersAt("start")).toEqual([["Ann", "Bo"], []]);
    expect(membersAt("question")).toEqual([undefined, undefined]);
    const junk = normalizeLive({ standings: [{ id: "a", name: "A", members: [5, null, { name: "Cy" }, "Di", {}] }] });
    expect(junk.standings[0].members).toEqual(["Cy", "Di"]);
  });
});

describe("roundsFromImport", () => {
  const r = (over = {}) => ({ type: "classic", title: "T", questions: [{ q: "Q", a: "A", points: 10 }], ...over });

  it("accepts a single round, an array, a {rounds} object, and a {quiz} wrapper", () => {
    expect(roundsFromImport(r())).toHaveLength(1);
    expect(roundsFromImport([r(), r({ type: "image" })])).toHaveLength(2);
    expect(roundsFromImport({ rounds: [r()] })).toHaveLength(1);
    expect(roundsFromImport({ quiz: { rounds: [r(), r()] } })).toHaveLength(2);
  });

  it("normalizes + assigns ids and drops invalid rounds", () => {
    const out = roundsFromImport([r(), { type: "bogus" }, { nope: 1 }]);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBeTruthy();
    expect(out[0].type).toBe("classic");
  });

  it("returns [] for junk", () => {
    expect(roundsFromImport(null)).toEqual([]);
    expect(roundsFromImport(42)).toEqual([]);
    expect(roundsFromImport("nope")).toEqual([]);
    expect(roundsFromImport({})).toEqual([]);
  });
});

describe("questionsFromImport", () => {
  it("takes a single question, an array, a round, and a quiz — coerced to the target type", () => {
    expect(questionsFromImport({ q: "Q", a: "A", points: 5 }, "classic")).toHaveLength(1);
    expect(questionsFromImport([{ q: "Q1" }, { q: "Q2" }], "classic")).toHaveLength(2);
    const round = { type: "classic", questions: [{ q: "A" }, { q: "B" }] };
    expect(questionsFromImport(round, "classic")).toHaveLength(2);
    expect(questionsFromImport({ quiz: { rounds: [round] } }, "classic")).toHaveLength(2);
    // normalized to the target shape (classic gets a, points)
    expect(questionsFromImport({ q: "Q" }, "classic")[0]).toMatchObject({ q: "Q", a: "", points: 10 });
  });

  it("only pulls questions of the matching type from multi-type imports", () => {
    const rounds = [
      { type: "classic", questions: [{ q: "C" }] },
      { type: "image", questions: [{ q: "I", url: "u" }] },
    ];
    expect(questionsFromImport(rounds, "image")).toHaveLength(1);
    expect(questionsFromImport(rounds, "image")[0]).toMatchObject({ url: "u" });
  });

  it("returns [] for jeopardy (category-based) and for junk", () => {
    expect(questionsFromImport({ q: "Q" }, "jeopardy")).toEqual([]);
    expect(questionsFromImport(null, "classic")).toEqual([]);
    expect(questionsFromImport("nope", "classic")).toEqual([]);
  });
});

describe("Anythingle", () => {
  const LUKE = {
    name: "Luke Skywalker",
    aliases: ["Luke"],
    species: "Human",
    gender: "Male",
    alignment: "Hero/Good",
    role: ["Warrior", "Mystic"],
    powers: ["Magic/Sorcery", "Telepathy/Mind", "Weapon mastery"],
    franchise: "Star Wars",
    affiliation: "Jedi Order",
    origin: "Tatooine",
    medium: "Film/TV (live-action)",
    year: 1977,
    quote: { en: "I've got a bad feeling about this.", de: "Mieses Gefuehl." },
  };
  const LUFFY = {
    name: "Monkey D. Luffy",
    species: "Human",
    gender: "Male",
    alignment: "Hero/Good",
    role: ["Adventurer", "Outlaw"],
    powers: ["Elasticity/Stretch", "Martial arts", "Super strength"],
    franchise: "One Piece",
    affiliation: "Straw Hat Pirates",
    origin: "East Blue",
    medium: "Manga",
    year: 1997,
  };
  const cellFor = (cells, key) => cells.find((c) => c.key === key);

  it("normText folds case, diacritics and whitespace", () => {
    expect(normText("  Lúke   Skywalker ")).toBe("luke skywalker");
    expect(normText("GÉRALT")).toBe("geralt");
    expect(normText(null)).toBe("");
  });

  it("makeAnyChar produces a valid, normalizable empty entry shape", () => {
    const c = makeAnyChar();
    expect(c.powers).toEqual(["None"]);
    expect(ANYTHINGLE_TRAITS).toHaveLength(10);
  });

  it("normalizeAnyChar clamps vocab, dedupes/caps powers+role, keeps None exclusive, drops nameless", () => {
    expect(normalizeAnyChar({ name: "" })).toBeNull();
    const c = normalizeAnyChar({
      name: " Goku ",
      species: "Saiyan", // not in vocab -> Object/Other
      gender: "male", // wrong case -> default None/Genderless
      role: ["Warrior", "Warrior", "Bogus", "Athlete", "Adventurer", "Leader"],
      powers: ["Flight", "Flight", "Bogus", "Energy/Beams", "Super strength", "Super speed"],
      franchise: "",
      affiliation: "  Z Fighters  ",
      origin: "  Earth  ",
      medium: "OVA",
      year: "1984",
    });
    expect(c.species).toBe("Object/Other");
    expect(c.gender).toBe("None/Genderless");
    expect(c.powers).toHaveLength(3); // capped, deduped, "Bogus" dropped
    expect(c.powers).not.toContain("Bogus");
    expect(c.role).toHaveLength(3); // capped + "Bogus" dropped
    expect(c.role).not.toContain("Bogus");
    expect(c.franchise).toBe("Standalone");
    expect(c.affiliation).toBe("Z Fighters"); // free text, trimmed
    expect(c.origin).toBe("Earth");
    expect(c.medium).toBe("Web/Other");
    expect(c.year).toBe(1984);
    // None is exclusive
    expect(normalizeAnyChar({ name: "X", powers: ["None", "Flight"] }).powers).toEqual(["None"]);
    expect(normalizeAnyChar({ name: "X", powers: [] }).powers).toEqual(["None"]);
  });

  it("gradeAnythingle returns one cell per trait in matrix order", () => {
    const cells = gradeAnythingle(LUKE, LUFFY);
    expect(cells.map((c) => c.key)).toEqual(ANYTHINGLE_TRAITS.map((t) => t.key));
  });

  it("grades exact matches green and misses grey (guess Luffy vs secret Luke)", () => {
    const cells = gradeAnythingle(LUKE, LUFFY);
    expect(cellFor(cells, "species").result).toBe("green");
    expect(cellFor(cells, "gender").result).toBe("green");
    expect(cellFor(cells, "alignment").result).toBe("green");
    expect(cellFor(cells, "powers").result).toBe("grey"); // no shared ability
    expect(cellFor(cells, "role").result).toBe("grey"); // no shared role
    expect(cellFor(cells, "franchise").result).toBe("grey");
    expect(cellFor(cells, "affiliation").result).toBe("grey");
    expect(cellFor(cells, "origin").result).toBe("grey");
    expect(cellFor(cells, "medium").result).toBe("grey");
  });

  it("powers yields yellow on partial overlap, green on equal set", () => {
    const goku = { ...LUFFY, powers: ["Super strength", "Energy/Beams", "Flight"] };
    const p = cellFor(gradeAnythingle(goku, LUFFY), "powers"); // share Super strength
    expect(p.result).toBe("yellow");
    expect(p.shared).toContain("Super strength");
    expect(cellFor(gradeAnythingle(LUKE, { ...LUFFY, powers: LUKE.powers }), "powers").result).toBe("green");
  });

  it("None powers green only against None, never via overlap", () => {
    const hamlet = { ...LUKE, powers: ["None"] };
    expect(cellFor(gradeAnythingle(hamlet, { ...LUFFY, powers: ["None"] }), "powers").result).toBe("green");
    expect(cellFor(gradeAnythingle(hamlet, LUFFY), "powers").result).toBe("grey");
  });

  it("debut year gives the up/down arrow + a yellow close-band", () => {
    // secret 1977, guess 1997 -> secret OLDER -> down, beyond 15y -> grey
    const far = cellFor(gradeAnythingle(LUKE, LUFFY), "year");
    expect(far.result).toBe("grey");
    expect(far.dir).toBe("down");
    // within 15 years -> yellow, secret newer -> up
    const near = cellFor(gradeAnythingle({ ...LUKE, year: 1990 }, { ...LUFFY, year: 1980 }), "year");
    expect(near.result).toBe("yellow");
    expect(near.dir).toBe("up");
    // exact -> green, no arrow
    const exact = cellFor(gradeAnythingle(LUKE, { ...LUFFY, year: 1977 }), "year");
    expect(exact.result).toBe("green");
    expect(exact.dir).toBeUndefined();
  });

  it("anyAllGreen / isAnyTarget detect a solve by all-green and by identity", () => {
    expect(anyAllGreen(gradeAnythingle(LUKE, LUKE))).toBe(true);
    expect(anyAllGreen(gradeAnythingle(LUKE, LUFFY))).toBe(false);
    expect(isAnyTarget(LUKE, { name: "luke skywalker" })).toBe(true); // case-insensitive
    expect(isAnyTarget(LUKE, { name: "Luke" })).toBe(true); // via target alias
    expect(isAnyTarget(LUKE, { name: "Han Solo" })).toBe(false);
  });

  it("matchAnyEntity resolves by name + alias, accent/case-insensitive", () => {
    const pool = [normalizeAnyChar(LUKE), normalizeAnyChar(LUFFY)];
    expect(matchAnyEntity(pool, "LUKE SKYWALKER").name).toBe("Luke Skywalker");
    expect(matchAnyEntity(pool, "luke").name).toBe("Luke Skywalker"); // alias
    expect(matchAnyEntity(pool, "Mónkey D. Lúffy").name).toBe("Monkey D. Luffy");
    expect(matchAnyEntity(pool, "Gandalf")).toBeNull();
  });

  it("anyTurnOrder puts the trailing player first, tie-broken by seed index", () => {
    const order = anyTurnOrder([
      { id: "a", score: 5 },
      { id: "b", score: 1 },
      { id: "c", score: 1 },
    ]);
    expect(order).toEqual(["b", "c", "a"]);
  });

  it("normalizeQuiz validates an anythingle round (target, pool, clamps)", () => {
    const q = normalizeQuiz({
      rounds: [
        {
          type: "anythingle",
          questions: [{ q: "Guess", target: LUKE, pool: [LUFFY, { name: "" }], points: 30, maxGuesses: 99 }],
        },
      ],
    });
    const r = q.rounds[0].questions[0];
    expect(r.target.name).toBe("Luke Skywalker");
    expect(r.pool).toHaveLength(1); // nameless dropped
    expect(r.maxGuesses).toBe(20); // clamped to <=20
  });

  // ---- reveal-safety: the secret target + traits must never reach present/pre-reveal live ----
  const anyGame = (over = {}) =>
    normalizeGame({
      quiz: {
        title: "T",
        rounds: [{ type: "anythingle", title: "R", questions: [{ q: "Guess", target: LUKE, pool: [LUFFY] }] }],
      },
      players: [{ id: "a", name: "Ann" }],
      ri: 0,
      qi: 0,
      stage: "question",
      anythingle: {
        order: ["a"],
        turn: 0,
        guesses: [{ name: "Monkey D. Luffy", by: "a", cells: gradeAnythingle(LUKE, LUFFY) }],
        solvedBy: null,
      },
      ...over,
    });

  it("present payload carries only the prompt, never the secret", () => {
    const g = anyGame();
    const present = buildPresentQ(g);
    expect(present.q).toEqual({ q: g.quiz.rounds[0].questions[0].q });
    expect(JSON.stringify(present)).not.toContain("Luke Skywalker");
  });

  it("pre-reveal live carries graded rows but NOT the secret target; reveal adds it", () => {
    const g = anyGame();
    const live = buildLive(g);
    expect(live.anythingle.guesses[0].name).toBe("Monkey D. Luffy"); // public guess
    expect(live.anythingle.target).toBeNull();
    expect(JSON.stringify(live.anythingle)).not.toContain("Luke Skywalker");
    // once revealed, the target name is exposed via live
    const revealed = buildLive(anyGame({ revealed: true }));
    expect(revealed.anythingle.target.name).toBe("Luke Skywalker");
  });

  it("streams a starter board (turn order, no guesses) before the per-round state seeds", () => {
    // game.anythingle isn't seeded until a PlayView effect runs a tick after the
    // question first renders — buildAnyLive must synthesize a board so the TV/host
    // remote show "whose turn" from the first frame instead of a null banner.
    const g = anyGame({ anythingle: null });
    expect(g.anythingle).toBeNull();
    const live = buildLive(g);
    expect(live.anythingle).not.toBeNull();
    expect(live.anythingle.active?.name).toBe("Ann"); // the only player is up first
    expect(live.anythingle.guesses).toEqual([]);
    expect(live.anythingle.target).toBeNull(); // still no secret leak
  });

  it("the secret quote is a hint: withheld from live until ANY_QUOTE_AFTER wrong guesses", () => {
    const cells = gradeAnythingle(LUKE, LUFFY);
    const withGuesses = (n) =>
      anyGame({
        anythingle: {
          order: ["a"],
          turn: 0,
          solvedBy: null,
          guesses: Array.from({ length: n }, () => ({ name: "X", by: "a", cells })),
        },
      });
    expect(buildLive(withGuesses(ANY_QUOTE_AFTER - 1)).anythingle.quote).toBeNull(); // too few → no leak
    expect(buildLive(withGuesses(ANY_QUOTE_AFTER)).anythingle.quote.en).toBe("I've got a bad feeling about this.");
  });

  it("the colour-scheme hint is withheld from live until ANY_COLORS_AFTER wrong guesses", () => {
    const palette = ["#112233", "#445566", "#778899"];
    const cells = gradeAnythingle(LUKE, LUFFY);
    const withGuesses = (n) =>
      anyGame({
        quiz: {
          title: "T",
          rounds: [
            {
              type: "anythingle",
              title: "R",
              questions: [{ q: "Guess", target: { ...LUKE, colors: palette }, pool: [LUFFY] }],
            },
          ],
        },
        anythingle: {
          order: ["a"],
          turn: 0,
          solvedBy: null,
          guesses: Array.from({ length: n }, () => ({ name: "X", by: "a", cells })),
        },
      });
    expect(buildLive(withGuesses(ANY_COLORS_AFTER - 1)).anythingle.colors).toBeNull(); // too few → no leak
    expect(buildLive(withGuesses(ANY_COLORS_AFTER)).anythingle.colors).toEqual(palette);
    // the colour hint appears before the quote (vaguer hint first)
    expect(ANY_COLORS_AFTER).toBeLessThan(ANY_QUOTE_AFTER);
  });

  it("normalizeAnyChar keeps up to three valid hex colours and drops bad ones", () => {
    expect(
      normalizeAnyChar({ name: "X", colors: ["#ABCDEF", "nope", "#123456", "#789ABC", "#fff000"] }).colors,
    ).toEqual(["#abcdef", "#123456", "#789abc"]);
    expect(normalizeAnyChar({ name: "X" }).colors).toEqual([]);
  });

  it("normalizeAnyChar keeps a bilingual quote (trimmed) and defaults it empty", () => {
    expect(normalizeAnyChar({ name: "X", quote: { en: "  hi  ", de: "hallo" } }).quote).toEqual({
      en: "hi",
      de: "hallo",
    });
    expect(normalizeAnyChar({ name: "X" }).quote).toEqual({ en: "", de: "" });
  });

  it("host-only aux carries the secret target + pool (for the host remote)", () => {
    const aux = buildHostAux(anyGame());
    expect(aux.anythingle.target.name).toBe("Luke Skywalker");
    expect(aux.anythingle.pool[0].name).toBe("Monkey D. Luffy");
    // and it round-trips through the untrusted-input validator
    expect(normalizeHostAux(aux).anythingle.target.name).toBe("Luke Skywalker");
  });

  it("normalizeGame defaults the anythingle block to null on old saves", () => {
    const g = normalizeGame({
      quiz: { rounds: [{ type: "classic", questions: [{ q: "Q", a: "A", points: 10 }] }] },
      players: [{ id: "a", name: "Ann" }],
    });
    expect(g.anythingle).toBeNull();
  });
});

describe("Anythingle character DB integrity", () => {
  it("ships a healthy pool with unique primary names", () => {
    expect(ANYTHINGLE_DB.length).toBeGreaterThan(1000);
    const keys = ANYTHINGLE_DB.map((c) => normText(c.name));
    expect(new Set(keys).size).toBe(keys.length); // no duplicate characters
  });

  it("resolves every primary name to a row with that name (no alias shadows a primary)", () => {
    const shadowed = ANYTHINGLE_DB.filter((c) => normText(findAnyChar(c.name)?.name) !== normText(c.name)).map(
      (c) => c.name,
    );
    expect(shadowed).toEqual([]);
  });

  it("every row passes normalize without losing its name (valid tokens throughout)", () => {
    expect(ANYTHINGLE_DB.every((c) => c && c.name)).toBe(true);
  });
});
