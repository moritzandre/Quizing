import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { XMAS_QUIZZES } from "./xmasQuiz.js";
import { CAROLS, carolNotes, noteHz, parseBars } from "./carols.js";
import {
  BINARY_TYPES,
  ROUND_TYPES,
  buildHostAux,
  buildPresentQ,
  clipEnd,
  countQuestions,
  letterTiles,
  matchTyped,
  mediaSource,
  normalizeHostAux,
  normalizePresent,
  normalizeQuiz,
} from "../lib/model.js";
import { FESTIVE, SPRITES, XMAS_SPRITES, mirrorRow } from "../components/pixelSprites.js";
import * as art from "../components/xmas/art.js";
import { THEME_KEYS } from "../components/xmas/giftThemes.js";

const read = (file) => readFileSync(new URL(`../../public/${file}`, import.meta.url));

/** Length of a PCM .wav in seconds, from its header. */
const wavSeconds = (buf) => buf.readUInt32LE(40) / buf.readUInt32LE(28);

const questionsOf = (round) => round.questions || round.categories.flatMap((c) => c.questions);

describe.each(["de", "en"])("built-in Christmas quiz (%s)", (lang) => {
  const quiz = XMAS_QUIZZES[lang];

  it("survives normalizeQuiz with nothing lost or changed", () => {
    expect(normalizeQuiz(structuredClone(quiz))).toMatchObject(quiz);
    expect(quiz.rounds).toHaveLength(12);
    expect(countQuestions(quiz)).toBeGreaterThan(60);
  });

  it("brings a different kind of round every time, and none that is a matter of opinion", () => {
    const types = quiz.rounds.map((r) => r.type);
    expect(new Set(types).size).toBe(types.length);
    for (const type of ["crowdsays", "spectrum"]) expect(types).not.toContain(type);
  });

  it("has unique ids everywhere", () => {
    const ids = quiz.rounds.flatMap((r) => [
      r.id,
      ...(r.categories || []).map((c) => c.id),
      ...questionsOf(r).map((q) => q.id),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a valid answer to every question", () => {
    for (const round of quiz.rounds)
      for (const q of questionsOf(round)) {
        const where = `${round.type} ${q.id}`;
        if (round.type === "choice") expect(q.options[q.correct], where).toBeTruthy();
        else if (BINARY_TYPES.includes(round.type)) expect([0, 1], where).toContain(q.correct);
        else if (round.type === "number") expect(Number.isFinite(q.answer), where).toBe(true);
        else if (round.type === "whoknows") expect(new Set(q.answers).size, where).toBe(q.answers.length);
        else if (round.type === "toplist") expect(new Set(q.entries.map((e) => e.name)).size, where).toBe(10);
        else if (round.type === "map") {
          expect(Math.abs(q.lat), where).toBeLessThanOrEqual(90);
          expect(Math.abs(q.lng), where).toBeLessThanOrEqual(180);
          expect(q.name, where).toBeTruthy();
        } else expect(q.answer || q.a, where).toBeTruthy();
      }
  });

  it("scrambles words without losing a letter", () => {
    for (const q of quiz.rounds.find((r) => r.type === "typeit").questions) {
      expect(letterTiles(q.letters, q.answer).solved, q.id).toBe(true);
      expect(matchTyped(q.letters, q.answer), q.id).toBe(false);
    }
  });

  it("ends with an auction in five categories", () => {
    const finale = quiz.rounds.at(-1);
    expect(finale.type).toBe("whoknows");
    expect(finale.questions).toHaveLength(5);
  });

  it("the whole of a long list reaches the host remote, and only that", () => {
    const ri = quiz.rounds.findIndex((r) => r.type === "whoknows");
    quiz.rounds[ri].questions.forEach((q, qi) => {
      const game = { stage: "question", ri, qi, quiz, players: [] };
      expect(normalizeHostAux(buildHostAux(game)).whoknows.answers).toEqual(q.answers);
      expect(JSON.stringify(normalizePresent(buildPresentQ(game)))).not.toContain(q.answers[3]);
    });
  });

  it("ships every file it plays or shows", () => {
    for (const { clues } of quiz.rounds.find((r) => r.type === "connect").questions)
      for (const clue of clues.filter((c) => c.url)) {
        const file = read(clue.url);
        if (clue.type === "image") expect(file.subarray(1, 4).toString()).toBe("PNG");
        else expect(wavSeconds(file)).toBeGreaterThanOrEqual(clue.end);
      }
    for (const round of quiz.rounds.filter((r) => ["clip", "morph"].includes(r.type)))
      for (const q of round.questions) {
        const file = read(q.url);
        if (round.type === "morph") expect(file.subarray(1, 4).toString()).toBe("PNG");
        else {
          expect(mediaSource(q.url).kind).toBe("file");
          expect(wavSeconds(file)).toBeGreaterThanOrEqual(q.end - 0.05);
          expect(clipEnd(q, 0)).toBeLessThan(2); // the first slice stays a teaser
        }
      }
  });
});

describe("carols", () => {
  it.each(Object.keys(CAROLS))("%s: full bars, real notes, one chord per bar", (key) => {
    const { tune, meter, chords } = CAROLS[key];
    const bars = parseBars(tune);
    const beats = bars.map((bar) => bar.reduce((sum, n) => sum + n.beats, 0));
    for (const n of beats.slice(1, -1)) expect(n).toBeCloseTo(meter);
    expect(Math.max(beats[0], beats.at(-1))).toBeLessThanOrEqual(meter);
    for (const { note } of bars.flat()) expect(note === "-" || noteHz(note) > 0, note).toBe(true);
    expect(chords.split(" ")).toHaveLength(bars.length);
  });

  it("turns a tune into timed notes, skipping the rests", () => {
    expect(noteHz("A4")).toBeCloseTo(440);
    expect(noteHz("C5")).toBeCloseTo(523.25, 1);
    const [first, second] = carolNotes("jingle", { bars: 1, beat: 0.5 });
    expect(first).toMatchObject({ start: 0, dur: 0.5 });
    expect(second.start).toBe(0.5);
    expect(carolNotes("jingle", { bars: 1 })).toHaveLength(3);
    const all = parseBars(CAROLS.tannenbaum.tune).flat();
    expect(carolNotes("tannenbaum")).toHaveLength(all.filter((n) => n.note !== "-").length);
  });
});

describe("Christmas drawings", () => {
  const drawings = [
    ...Object.entries(art.ORNAMENTS),
    ...art.REINDEER.map((rows, i) => [`reindeer ${i}`, rows]),
    ["sleigh", art.SLEIGH],
    ...Object.entries(XMAS_SPRITES),
  ];

  it.each(drawings)("%s is a clean rectangle in known colours", (_, rows) => {
    expect(new Set(rows.map((r) => r.length)).size).toBe(1);
    for (const ch of new Set(rows.join(""))) expect(ch === " " || ch in FESTIVE, `"${ch}"`).toBe(true);
  });

  it("there is something in the present of every type of round", () => {
    expect([...THEME_KEYS].sort()).toEqual([...ROUND_TYPES].sort());
  });

  it("every avatar is drawn as a left half, which gets mirrored", () => {
    for (const [key, rows] of Object.entries({ ...SPRITES, ...XMAS_SPRITES })) {
      expect(rows[0].length, key).toBe(6);
      expect(mirrorRow(rows[0]), key).toHaveLength(11);
    }
  });
});
