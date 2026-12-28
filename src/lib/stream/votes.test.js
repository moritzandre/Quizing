import { describe, it, expect } from "vitest";
import { readVote, readAmount } from "./votes.js";

const vote = (asked, text, words) => readVote({ text, words }, asked);
const all = (asked, texts, value) => {
  for (const text of texts) expect([text, vote(asked, text)]).toEqual([text, value]);
};

describe("one of several options", () => {
  const cities = { phase: "choice", type: "choice", options: ["Berlin", "München", "Köln", "The Hague"], lang: "de" };

  it("is a letter or a number, however it is wrapped up", () => {
    all(cities, ["B", "b", "b)", "(b)", "B!!!", "!b", "#b", " b ", "Ｂ", "2", "2.", "#2", "2️⃣", "②"], 1);
    all(cities, ["!vote 2", "vote b", "Antwort: b", "answer b", "Option 2"], 1);
    all(cities, ["D", "4"], 3);
  });

  it("is what the option says, however it is written", () => {
    all(cities, ["München", "munchen", "MUENCHEN", "münchen!", "Mun chen"], 1);
    all(cities, ["the hague", "The Hague."], 3);
  });

  it("is nothing but that", () => {
    all(cities, ["ich nehme B", "2 please", "BB", "LUL", "E", "5", "0", "22", "", "Berlin oder Köln", "?"], null);
  });

  it("is no smiley", () => {
    all(cities, ["<3", ":D", "D:", ":3", ";D", "=D", "XD", ":b", "c:"], null);
  });

  it("may have emotes around it, or be called like one", () => {
    expect(vote(cities, "B LUL", "B    ")).toBe(1);
    expect(vote({ ...cities, options: ["Kappa", "Keepo"] }, "Kappa", "     ")).toBe(0);
    expect(vote(cities, "LUL", "   ")).toBe(null);
  });

  it("prefers what an option says to where it stands", () => {
    const years = { phase: "choice", options: ["4", "2", "1", "3"] };
    expect(vote(years, "3")).toBe(3);
    expect(vote(years, "c")).toBe(2);
    expect(vote({ phase: "choice", options: ["C++", "C", "Java"] }, "c")).toBe(1);
    expect(vote({ phase: "choice", options: ["", "", ""] }, "")).toBe(null);
  });

  it("is yes or no in both languages, and the letters of the show's own", () => {
    const fact = { phase: "choice", type: "truefalse", options: ["Wahr", "Falsch"], lang: "de" };
    all(fact, ["wahr", "true", "ja", "Richtig!", "w", "a", "1", "✅", "✔️"], 0);
    all(fact, ["falsch", "FALSE", "nein", "nope", "f", "b", "2", "❌"], 1);
    expect(vote({ ...fact, options: ["True", "False"], lang: "en" }, "W")).toBe(null); // a cheer
    expect(vote({ ...fact, options: ["True", "False"], lang: "en" }, "t")).toBe(0);
  });

  it("is up or down", () => {
    const more = { phase: "choice", type: "higherlower", options: ["Höher", "Niedriger"], lang: "de" };
    all(more, ["höher", "hoeher", "HIGHER", "mehr", "h", "⬆️", "🔼"], 0);
    all(more, ["niedriger", "lower", "weniger", "n", "⬇️", "tiefer"], 1);
    expect(vote(more, "L")).toBe(null);
    // true and false have no business here
    expect(vote(more, "wahr")).toBe(null);
  });
});

describe("numbers", () => {
  it("are read the way people write them", () => {
    const list = {
      1492: ["1492", "1492!", "1492?", "!1492", "#1492", "1492."],
      4000: ["4000", "4.000", "4,000", "4 000", "4'000", "4k", "4 k", "4K", "4 tsd", "4 tausend", "ca. 4000", "~4000"],
      4500000: ["4,5 mio", "4.5 Mio.", "4,5 Millionen", "4.5 million"],
      2e9: ["2 mrd", "2 Milliarden", "2 billions", "2bn"],
      330: ["330", "330 m", "330m", "etwa 330 Meter", "about 330", "so ca. 330", "330 people"],
      12: ["12%", "12 %", "12 €", "12€", "12 °C"],
      "-5": ["-5", "−5", "-5 °C", "-5 Grad"],
      0.5: ["0,5", "0.5", ".5"],
    };
    for (const [value, texts] of Object.entries(list))
      for (const text of texts) expect([text, readAmount(text)]).toEqual([text, Number(value)]);
  });

  it("depend on the language where they have to", () => {
    expect(readAmount("3,142", { lang: "de" })).toBe(3.142);
    expect(readAmount("3,142", { lang: "en" })).toBe(3142);
    expect(readAmount("1 billion", { lang: "en" })).toBe(1e9);
    expect(readAmount("1 Billion", { lang: "de" })).toBe(1e12);
  });

  it("know what the question counts in", () => {
    expect(readAmount("5", { unit: "Mio. €" })).toBe(5);
    expect(readAmount("5 mio", { unit: "Mio. €" })).toBe(5);
    expect(readAmount("5 Millionen €", { unit: "Mio. €" })).toBe(5);
    expect(readAmount("1,5 mrd", { unit: "Mio. €", lang: "de" })).toBe(1500);
    expect(readAmount("12 Tore", { unit: "Tore" })).toBe(12);
    expect(readAmount("12 tore")).toBe(null);
  });

  it("are the whole message", () => {
    for (const text of [
      "",
      "2 beers please",
      "1 vs 5",
      "3 4",
      "12:30",
      "<3",
      ":3",
      "1-2",
      "3/4",
      "b2b",
      "24/7 online",
      "x",
      "2 lol",
    ])
      expect([text, readAmount(text)]).toEqual([text, null]);
  });

  it("stay on the scale", () => {
    const scale = { phase: "slider" };
    all(scale, ["70", "70%", "ca. 70", "70!"], 70);
    all(scale, ["101", "-1", "hot", "7k"], null);
    expect(vote(scale, "0")).toBe(0);
    expect(vote(scale, "100")).toBe(100);
  });

  it("may have emotes around them", () => {
    expect(vote({ phase: "number" }, "1492 LUL", "1492    ")).toBe(1492);
  });
});

describe("places", () => {
  it("are fields of the map", () => {
    all({ phase: "map" }, ["K7", "k 7", "7k", "k7!", "I'd say K7"], "K7");
    all({ phase: "map" }, ["Paris", "K0", "Y3", ""], null);
  });
});

describe("words", () => {
  const paris = { phase: "text", answers: ["Paris"] };

  it("are taken as they are", () => {
    for (const text of ["Rome", "New York City", "Édith Piaf", "東京", "1984", "42"])
      expect(vote(paris, text)).toBe(text);
    expect(vote({ phase: "buzz" }, "Queen")).toBe("Queen");
  });

  it("come without what is said around them", () => {
    expect(vote(paris, "ich glaube Rom")).toBe("Rom");
    expect(vote(paris, "Das ist Rom!")).toBe("Rom!");
    expect(vote(paris, "I think it's Rome")).toBe("Rome");
    expect(vote(paris, "Vielleicht")).toBe("Vielleicht");
    expect(vote({ phase: "text", answers: ["It's a Wonderful Life"] }, "its a wonderful life")).toBe(
      "its a wonderful life",
    );
  });

  it("are no chatting, no commands, no links, and not said to somebody", () => {
    all(
      paris,
      [
        "lol",
        "LOOOL",
        "KEKW",
        "hahaha",
        "hahahah",
        "xD",
        "gg",
        "???",
        "…",
        "!song",
        "/me",
        "https://x.y/z",
        "frag google.com",
        "hi @anna",
        "😂😂",
        "f",
        "keine ahnung",
        "3",
      ],
      null,
    );
    all(paris, ["also ich hab das damals in der Schule gelernt aber wieder vergessen", "x".repeat(61)], null);
  });

  it("are always an answer if they are the answer", () => {
    expect(vote({ phase: "text", answers: ["LOL"] }, "lol")).toBe("lol");
    expect(vote({ phase: "text", answers: ["Wasserstoff", "H", "3"] }, "3")).toBe("3");
    expect(vote({ phase: "text", answers: ["?"] }, "?")).toBe("?");
    const long = "Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb";
    expect(vote({ phase: "text", answers: [long] }, long.toLowerCase())).toBe(long.toLowerCase());
  });

  it("aren't only emotes", () => {
    expect(vote(paris, "PogChamp Kappa", "              ")).toBe(null);
    expect(vote(paris, "Rome PogChamp", "Rome          ")).toBe("Rome");
  });
});

it("reads nothing where nothing is asked", () => {
  for (const phase of ["idle", "lobby", undefined, "constructor"]) expect(vote({ phase }, "B")).toBe(null);
});
