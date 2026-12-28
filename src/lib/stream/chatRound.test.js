import { describe, expect, it } from "vitest";
import { chatAsked, chatPart, chatTruth, optionSigns, rightAnswers, roundsForChat } from "./chatRound.js";
import { isRight, readVote } from "./votes.js";
import { ROUND_TYPES, makeRound, normalizeQuiz } from "../model.js";

const say = (text, asked) => readVote({ text, words: text }, asked);

describe("a chat in a round", () => {
  it("has its part in every kind of round", () => {
    const parts = Object.fromEntries(ROUND_TYPES.map((type) => [type, chatPart({ type })]));
    expect(parts).toMatchObject({
      choice: "votes",
      map: "votes",
      typeit: "votes",
      classic: "buzzer",
      jeopardy: "buzzer",
      crowdsays: "crowd",
      whoknows: "out",
      toplist: "out",
    });
    // everybody writes the answer down, and it comes out at the end of the round
    expect(chatPart({ type: "classic", reveal: "end" })).toBe("votes");
    expect(chatPart(null)).toBe("out");
  });

  it("knows how much of a quiz is for it", () => {
    const quiz = normalizeQuiz({ title: "x", rounds: ["choice", "whoknows", "classic", "crowdsays"].map(makeRound) });
    expect(roundsForChat(quiz)).toBe(3);
  });

  it("is asked the way the phones are, for every kind of round", () => {
    for (const type of ROUND_TYPES) {
      const round = normalizeQuiz({ title: "x", rounds: [makeRound(type)] }).rounds[0];
      const q = type === "jeopardy" ? round.categories[0].questions[0] : round.questions[0];
      const asked = chatAsked(round, q);
      expect(!asked, type).toBe(chatPart(round) === "out");
      if (asked) expect(["choice", "number", "slider", "map", "text", "buzz"], type).toContain(asked.phase);
    }
    expect(chatAsked({ type: "classic", reveal: "end" }, { a: "Rom" })).toMatchObject({
      phase: "text",
      answers: ["Rom"],
    });
    expect(chatAsked({ type: "classic" }, { a: "Rom" }).phase).toBe("buzz");
  });

  it("can answer what it is asked", () => {
    const fact = chatAsked({ type: "truefalse" }, { correct: 1 }, { options: ["Wahr", "Falsch"], lang: "de" });
    expect(say("falsch", fact)).toBe(1);
    expect(fact.correct).toBe(1);
    expect(say("4.000 km", chatAsked({ type: "number" }, { answer: 1, unit: "km" }, { lang: "de" }))).toBe(4000);
    expect(say("70", chatAsked({ type: "spectrum" }, { target: 50 }))).toBe(70);
    // an opinion is neither right nor wrong
    expect(chatAsked({ type: "crowdsays" }, { options: ["Tea", "Coffee"] })).toEqual({
      phase: "choice",
      type: "crowdsays",
      options: ["Tea", "Coffee"],
    });
  });

  it("is measured by the truth of the question", () => {
    expect(chatTruth({ type: "map" }, { lat: 1, lng: 2, points: 10 })).toEqual({ lat: 1, lng: 2 });
    expect(chatTruth({ type: "spectrum" }, { target: 40, band: 10 })).toEqual({ answer: 40, band: 10 });
    expect(chatTruth({ type: "number" }, { answer: 1492 })).toEqual({ answer: 1492 });
  });
});

describe("rightAnswers", () => {
  const ways = (a, type = "classic") => rightAnswers(type, type === "jeopardy" ? { answer: a } : { a });

  it("takes what a viewer would type of an answer that was written for a host", () => {
    expect(ways("Paris")).toEqual(["Paris"]);
    expect(ways("Bücher („Jólabókaflóð“, die Weihnachtsbücherflut)", "jeopardy")[0]).toBe("Bücher");
    const tft = ways("Teamfight Tactics (TFT)");
    for (const said of ["teamfight tactics", "TFT", "Teamfight Tactics TFT"])
      expect(isRight(said, tft), said).toBe(true);
    const cola = ways("Coke / Coca-Cola");
    for (const said of ["coke", "coca cola"]) expect(isRight(said, cola), said).toBe(true);
    // what stands in brackets is only an explanation
    expect(isRight("Kling Glöckchen", ways("Winter („Kling, Glöckchen“)"))).toBe(false);
  });

  it("is content with half of a song, but only of a song", () => {
    const song = ways("Queen – Bohemian Rhapsody", "clip");
    expect(song[0]).toBe("Queen – Bohemian Rhapsody");
    for (const said of ["queen", "bohemian rhapsody"]) expect(isRight(said, song), said).toBe(true);
    expect(isRight("Baden", ways("Baden – Württemberg"))).toBe(false);
  });

  it("knows the other spellings an author allows, and has none for an empty answer", () => {
    expect(rightAnswers("typeit", { answer: "Köln", accept: ["Cologne"] })).toEqual(["Köln", "Cologne"]);
    expect(rightAnswers("hints", { answer: "  " })).toEqual([]);
    expect(ways("(ohne)")).toEqual(["(ohne)"]);
  });
});

describe("optionSigns", () => {
  it("alternates, so that Twitch doesn't swallow the same letter twice", () => {
    const four = ["Rot", "Grün", "Blau", "Gelb"];
    expect(optionSigns(four, 0)).toEqual(["A", "B", "C", "D"]);
    expect(optionSigns(four, 1)).toEqual(["1", "2", "3", "4"]);
  });

  it("never puts a digit in front of another digit", () => {
    expect(optionSigns(["2", "3", "4"], 1)).toEqual(["A", "B", "C"]);
    expect(optionSigns(["B", "C"], 0)).toEqual(["1", "2"]);
    expect(optionSigns(["12", "15"], 1)).toEqual(["A", "B"]); // (is "1" the first one, or the beginning of it?)
    expect(optionSigns(["Mars", "8 Minuten"], 1)).toEqual(["A", "B"]);
    expect(optionSigns(["Apollo 11", "Sputnik 1"], 1)).toEqual(["1", "2"]);
  });
});
