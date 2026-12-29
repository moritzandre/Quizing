import { describe, expect, it } from "vitest";
import { HOST_RUN_TYPES, ROUND_TYPES } from "../../lib/model.js";
import {
  camOf,
  camerasOf,
  clockOf,
  isLoud,
  liesBelow,
  lineOf,
  momentOf,
  noteOf,
  onlyChat,
  sceneOf,
  tilesOf,
} from "./broadcast.js";
import { MOMENTS, SECRET, WAYS, isOut, roomAt } from "./picture/testRoom.js";

const ids = (room, more) => lineOf(room, more).says.map((one) => one.id);
const names = (more) => ({ qKey: "", first: [], top: [], ...more });
const top = [{ place: 1, name: "Pixelpeter", chat: "chat:mara_plays", points: 120 }];
/** The line and its clock, the way the picture asks for them. */
const lineAt = (room) => lineOf(room, { left: clockOf(room)?.left ?? null });
/** The same room, but `news` about one of the chats: in `live.show`, or `off` = it has been sent out until further notice. */
const about = (id, { off = false, ...news }, room) => {
  const cast = room.show.cast.map((one) => (one.id === id ? { ...one, off } : one));
  const { show } = room.live;
  const chats = show?.chats
    .filter((one) => !(off && one.id === id))
    .map((one) => (one.id === id ? { ...one, ...news } : one));
  return {
    ...room,
    show: { ...room.show, cast },
    live: { ...room.live, show: chats?.length ? { ...show, chats } : null },
  };
};
const MARAS = "chat:mara_plays";

describe("what the picture is about", () => {
  it("gathers everybody, flies, and plays", () => {
    expect(sceneOf(roomAt("soon"))).toBe("boarding");
    expect(sceneOf(roomAt("lobby"))).toBe("boarding");
    expect(sceneOf(roomAt("start"))).toBe("boarding");
    expect(sceneOf(roomAt("launch"))).toBe("launch");
    expect(sceneOf(roomAt("intro:choice"))).toBe("game");
    expect(sceneOf(roomAt("ask:choice"))).toBe("game");
    expect(sceneOf(roomAt("end"))).toBe("game");
  });

  it("is still flying when only one of two messages says that we have arrived", () => {
    const { live } = roomAt("intro:choice");
    expect(sceneOf({ ...roomAt("start"), live })).toBe("launch");
  });

  it("shows a card in front of whatever is on", () => {
    for (const card of ["break", "ads", "thanks"])
      for (const moment of ["start", "ask:choice", "end"])
        expect(sceneOf(roomAt(moment, { show: { cover: { card } } }))).toBe(card);
    expect(sceneOf(roomAt("ask:choice", { show: { cover: { card: "soon" } } }))).toBe("boarding");
  });

  it("asks only those viewers something whose chat is heard", () => {
    const survey = { card: "survey", question: "Which game?", until: 1 };
    const seen = (moment, mine) => sceneOf(roomAt(moment, { way: "guests", mine, show: { cover: survey } }));
    for (const moment of ["lobby", "ask:choice"])
      for (const mine of ["host", "jonas"]) expect(seen(moment, mine), `${moment}, ${mine}`).toBe("survey");
    expect(seen("lobby", "ole")).toBe("boarding");
    expect(seen("ask:choice", "ole")).toBe("break");
    expect(sceneOf(roomAt("ask:choice", { way: "others", show: { cover: survey } }))).toBe("break"); // (the host's)
  });

  it("knows nothing yet, and shows nobody that", () => {
    const nothing = { present: null, live: null, show: null, launching: false };
    expect(sceneOf(nothing)).toBe("boarding");
    expect(sceneOf(nothing, true)).toBe("boarding");
  });

  it("looks like a break when the host stays away, unless there is a card anyway", () => {
    expect(sceneOf(roomAt("gone:choice"))).toBe("game");
    expect(sceneOf(roomAt("gone:choice"), true)).toBe("break");
    expect(sceneOf(roomAt("ads"), true)).toBe("ads");
    expect(sceneOf(roomAt("lobby"), true)).toBe("boarding");
    expect(sceneOf(roomAt("end"), true)).toBe("thanks"); // (nothing comes after that)
  });

  it("explains itself to whoever has opened it, and never to viewers", () => {
    const alone = { broken: false, old: false, inside: false, onAir: false, empty: true, touched: true };
    expect(noteOf(alone)).toBe("waiting");
    expect(noteOf({ ...alone, inside: true })).toBeNull(); // (OBS is open before the studio is)
    expect(noteOf({ ...alone, touched: false })).toBeNull(); // (another program that streams)
    expect(noteOf({ ...alone, empty: false })).toBeNull(); // (the host has gone for a moment)
    const inObs = { ...alone, inside: true };
    expect(noteOf({ ...inObs, broken: true })).toBe("linkBroken");
    expect(noteOf({ ...inObs, old: true, empty: false })).toBe("linkOld");
    for (const wrong of ["broken", "old"]) expect(noteOf({ ...inObs, [wrong]: true, onAir: true })).toBeNull();
  });
});

describe("the chat's line", () => {
  it("says what to type, for each kind of round", () => {
    const asked = (type) => lineOf(roomAt(`ask:${type}`), { left: 13 });
    expect(asked("choice")).toMatchObject({ mood: "ask", voters: 100, says: [{ id: "typeSigns" }] });
    expect(asked("choice").says[0].signs).toEqual(["A", "B", "C", "D"]);
    expect(asked("truefalse").says[0]).toMatchObject({ id: "typeSigns", type: "truefalse" });
    expect(asked("crowdsays").says[0].signs).toHaveLength(3);
    expect(asked("number").says[0].id).toBe("typeNumber");
    expect(asked("spectrum").says[0].id).toBe("typeScale");
    expect(asked("map").says[0].id).toBe("typeField");
    expect(asked("typeit").says[0].id).toBe("typeWords");
    for (const type of ["classic", "hints", "image", "jeopardy", "video"])
      expect(lineOf(roomAt(`ask:${type}`))).toMatchObject({ mood: "ask", says: [{ id: "typeWords" }] });
  });

  it("gives an example that suits the question", () => {
    const asked = (q, unit = "") => {
      const ask = { phase: "number", type: "number", unit };
      const room = roomAt("ask:number", { votes: { ask } });
      return ids({ ...room, present: { ...room.present, q: { ...room.present.q, q } } }, { left: 13 });
    };
    expect(asked("The fax is older than the telephone. In which year was it patented?")).toEqual(["typeYear"]);
    expect(asked("Ein Laserpointer, kaputt. In welchem Jahr war das?")).toEqual(["typeYear"]);
    expect(asked("When was the first text message sent?")).toEqual(["typeYear"]);
    expect(asked("Eine SMS, die erste überhaupt. Wann war das?")).toEqual(["typeYear"]);
    expect(asked("Wann geht im Juni in Hamburg die Sonne auf?", "Uhr")).toEqual(["typeNumber"]);
    expect(asked("How old was Einstein when he died?")).toEqual(["typeNumber"]);
    expect(asked("How many years did it take?")).toEqual(["typeNumber"]);
    expect(asked("Wie viele Jahre hat das gedauert?")).toEqual(["typeNumber"]);
  });

  it("only asks for something while it counts", () => {
    const room = roomAt("closing:choice");
    expect(lineOf(room, { left: 4 }).mood).toBe("ask");
    expect(lineOf(room, { left: 0 })).toMatchObject({ mood: "wait", says: [{ id: "counting" }], voters: 100 });
    expect(lineOf(room, { left: null })).toMatchObject({ mood: "wait", says: [{ id: "counting" }] }); // (without a clock)
  });

  it("never invites anybody to a round that isn't for them", () => {
    for (const type of HOST_RUN_TYPES) {
      expect(ids(roomAt(`ask:${type}`, { way: "chat" }))).toEqual(["plays"]);
      expect(lineOf(roomAt(`ask:${type}`, { way: "chat" })).says[0].vars).toEqual({ name: "Mara" });
      expect(ids(roomAt(`ask:${type}`, { way: "guests" }))).toEqual(["guests"]);
      expect(ids(roomAt(`ask:${type}`, { way: "crowd" }))).toEqual(["more"]);
    }
  });

  it("only claims what is true when no chat seems to play", () => {
    // (next to the clock of an open question, "Next question in a moment" would be a lie)
    const at = (moment) => ids(roomAt(moment, { way: "table" }));
    expect(at("intro:choice")).toEqual(["next"]);
    for (const moment of ["ask:choice", "ask:classic", "ask:number"]) expect(at(moment)).toEqual(["guess"]);
    expect(at("ask:whoknows")).toEqual(["guests"]);
    expect(clockOf(roomAt("ask:choice", { way: "table" }))).not.toBeNull();
  });

  it("speaks to the viewers of one channel: whose chat only watches, while others play, isn't invited", () => {
    const at = (moment, mine) => lineAt(roomAt(moment, { way: "others", mine }));
    for (const type of ["choice", "number", "classic"]) {
      expect(at(`ask:${type}`, "jonas")).toMatchObject({ mood: "ask", voters: 100 });
      for (const mine of ["host", "ole"]) expect(at(`ask:${type}`, mine)).toMatchObject({ mood: "quiet", voters: 0 });
    }
    const said = (moment) => ["jonas", "host"].map((mine) => at(moment, mine).says[0].id);
    expect(said("intro:choice")).toEqual(["upNext", "next"]);
    expect(said("ask:choice")).toEqual(["typeSigns", "guess"]);
    expect(said("closing:choice")).toEqual(["typeSigns", "guess"]);
    expect(said("wrong:classic")).toEqual(["waits", "guess"]);
    expect(said("revealed:choice")).toEqual(["right", "more"]);
    expect(said("end")).toEqual(["thanksChat", "thanksAll"]);
  });

  it("tells a chat that sits out for now that it does, and nobody else", () => {
    const said = (moment, mine) => {
      const { mood, says } = lineAt(about(MARAS, { off: true }, roomAt(moment, { way: "guests", mine })));
      return `${mood} ${says[0].id}`;
    };
    for (const moment of ["intro:choice", "ask:choice", "ask:classic"])
      expect(said(moment, "host")).toBe("quiet sitsOut");
    expect(said("ask:choice", "jonas")).toBe("ask typeSigns");
    // (also if there is no other one)
    expect(ids(about(MARAS, { off: true }, roomAt("ask:choice")))).toEqual(["sitsOut"]);
    expect(ids(about(MARAS, { off: true }, roomAt("ask:whoknows")))).toEqual(["plays"]);
  });

  it("asks nobody to type what can't arrive", () => {
    for (const moment of ["ask:choice", "closing:choice", "ask:classic", "wrong:classic"]) {
      const deaf = about(MARAS, { gone: true }, roomAt(moment, { way: "guests" }));
      expect(lineAt(deaf), moment).toMatchObject({ mood: "quiet", says: [{ id: "unheard" }], voters: 0 });
      expect(clockOf(deaf), moment).toBeNull();
      expect(lineAt({ ...deaf, mine: "elif" }).mood, moment).toBe("ask"); // (hers can be heard)
    }
  });

  it("only counts votes that are there, and none at the buzzer", () => {
    const nobody = roomAt("closing:choice", { votes: { voters: 0 } });
    expect(lineOf(nobody, { left: 0 })).toMatchObject({ mood: "wait", says: [{ id: "timeUp" }], voters: 0 });
    expect(lineOf(roomAt("ask:classic"), { left: 3 }).mood).toBe("ask");
    expect(lineOf(roomAt("ask:classic"), { left: 0 })).toMatchObject({ mood: "wait", says: [{ id: "timeUp" }] });
  });

  it("knows the chat that shares a row with its streamer", () => {
    const { live } = roomAt("ask:choice");
    const at = (moment, together, more) => {
      const room = roomAt(moment, { way: "table" });
      const cast = room.show.cast.map((one, i) => ({ ...one, together: together && !i }));
      return { ...room, show: { ...room.show, cast }, ...more };
    };
    expect(ids(at("intro:choice", true))).toEqual(["upNext"]);
    expect(onlyChat(at("intro:choice", true)).name).toBe("Mara");
    expect(ids(at("ask:choice", true, { live }))).toEqual(["typeSigns"]);
    expect(ids(at("ask:whoknows", true))).toEqual(["guests"]);
    // (if nobody has told us, a question does)
    expect(ids(at("intro:choice", false))).toEqual(["next"]);
    expect(ids(at("ask:choice", false, { live }))).toEqual(["typeSigns"]);
  });

  it("promises another question only if there is one", () => {
    // (nobody has told us how many a round has)
    expect(ids(roomAt("revealed:choice")).at(-1)).toBe("more");
    expect(ids(roomAt("standings"))).toEqual(["more"]);
    const room = roomAt("board");
    expect(ids(room)).toEqual(["next"]);
    for (const tile of room.present.board.cats.flatMap((one) => one.tiles)) tile.used = true;
    expect(ids(room)).toEqual(["more"]);
  });

  it("tells a chat that was wrong that it is the others' turn", () => {
    expect(ids(roomAt("wrong:classic", { way: "chat" }))).toEqual(["waits"]);
    expect(ids(roomAt("wrong:classic", { way: "guests" }))).toEqual(["waits"]);
    expect(ids(roomAt("wrong:classic", { way: "guests", mine: "jonas" }))).toEqual(["typeWords"]); // (they may still try)
  });

  it("says who has the buzzer, for as long as the question is open", () => {
    const line = lineOf(roomAt("chatbuzz:classic"));
    expect(line).toMatchObject({ mood: "buzz", says: [{ id: "buzzed", vars: { name: "Mara's chat" } }] });
    expect(line.says[0].who.color).toBe("#6366f1");
    const late = { ...roomAt("revealed:classic"), buzzer: roomAt("chatbuzz:classic").buzzer };
    expect(lineOf(late).mood).toBe("news");
  });

  it("waits for the answers in the second half of a pub-quiz round", () => {
    expect(ids(roomAt("review:choice"))).toEqual(["answers"]);
    const out = roomAt("revealed:choice", { live: { review: true } });
    expect(ids(out)[0]).toBe("right");
  });

  it("keeps calm when there is nothing to do", () => {
    const best = names({ top });
    for (const moment of ["intro:choice", "board", "standings", "recap", "end", "gone:choice"])
      expect(lineOf(roomAt(moment, { names: best })).mood).toBe("quiet");
    expect(ids(roomAt("intro:choice"))).toEqual(["upNext"]);
    expect(ids(roomAt("intro:whoknows", { way: "guests" }))).toEqual(["guests"]);
    expect(ids(roomAt("board", { names: best }))).toEqual(["next", "best"]);
    expect(ids(roomAt("recap"))).toEqual(["goesOn"]);
    expect(ids(roomAt("recap", { live: { recapRound: 20 } }))).toEqual(["whoWins"]);
    // (a chat that plays alone has nobody to win against)
    expect(ids(roomAt("recap", { way: "crowd", live: { recapRound: 20 } }))).toEqual(["yourResult"]);
    expect(ids(roomAt("end", { names: best }))).toEqual(["thanksChat", "best"]);
    expect(ids(roomAt("end", { way: "table" }))).toEqual(["thanksAll"]); // (no chat has played)
    expect(ids(roomAt("gone:choice"))).toEqual(["moment"]); // (and nobody is told to vote for nothing)
  });

  it("tells whoever has come in after the start how to be named, and only where that is up to them", () => {
    const at = (moment, names, more) => ids(roomAt(moment, { show: { names }, ...more }));
    expect(at("intro:choice", "asked")).toEqual(["upNext", "askName"]);
    expect(at("recap", "asked")).toEqual(["goesOn", "askName"]);
    expect(at("recap", "asked", { live: { recapRound: 20 } })).toEqual(["whoWins"]); // (it's too late for that)
    for (const names of ["none", "all"]) expect(at("intro:choice", names)).toEqual(["upNext"]);
    expect(at("intro:choice", "asked", { way: "guests", mine: "jonas" })).toEqual(["upNext"]);
    expect(at("intro:choice", "asked", { way: "table" })).toEqual(["next"]);
  });

  it("goes by the question that is on, not by news about another one", () => {
    const { live } = roomAt("revealed:choice", { live: { qKey: "0-9" } });
    expect(ids({ ...roomAt("ask:choice"), live })).toEqual(["upNext"]);
  });
});

describe("whoever has come over with a raid", () => {
  const TIM = { channel: "mara_plays", name: "Tim" };
  const at = (moment, { greets = [TIM], show, ...more } = {}) =>
    lineAt(roomAt(moment, { ...more, show: { greets, ...show } }));

  it("is greeted while a question is open, and may answer it right away", () => {
    const usual = { choice: "typeSigns", classic: "typeWords" };
    for (const type of Object.keys(usual)) {
      const line = at(`ask:${type}`);
      expect(line, type).toEqual({ mood: "ask", says: [expect.anything()], voters: 100 }); // (the clock stays beside it)
      expect(line.says[0]).toMatchObject({ id: "greet", vars: { name: "Tim" }, tone: "good" });
      expect(at(`ask:${type}`, { greets: [] }).says[0].id, type).toBe(usual[type]);
    }
  });

  it("is greeted between the questions as well, before anything else is said", () => {
    for (const moment of ["intro:choice", "chatbuzz:classic", "revealed:choice", "review:choice", "board", "recap"])
      expect(at(moment), moment).toMatchObject({ mood: "news", says: [{ id: "greet", vars: { name: "Tim" } }] });
    const eva = { ...TIM, name: "Eva" };
    expect(at("standings", { greets: [TIM, eva] }).says).toMatchObject([{ vars: { name: "Eva" } }]); // (the last one)
  });

  it("isn't told to type anything where that would lead to nothing", () => {
    const only = (...how) => expect(at(...how).says, JSON.stringify(how)).toMatchObject([{ id: "greetOnly" }]);
    only("ask:choice", { show: { regulars: true } });
    only("ask:whoknows");
    only("wrong:classic"); // (the others may try first)
    only("end");
    only("ask:choice", { way: "others" }); // (Mara's chat only watches there)
    const off = about(MARAS, { off: true }, roomAt("ask:choice", { show: { greets: [TIM] } }));
    expect(lineAt(off).says).toMatchObject([{ id: "greetOnly" }]);
  });

  it("is greeted where they are looking, and nowhere else", () => {
    const greets = [{ channel: "jonas_live", name: "Tim" }];
    const said = (mine) => at("ask:choice", { way: "guests", mine, greets }).says[0].id;
    expect(["host", "jonas", "elif", "ole"].map(said)).toEqual(["typeSigns", "greet", "typeSigns", "guess"]);
  });

  it("isn't greeted by somebody who isn't there", () => {
    expect(at("gone:choice").says[0].id).toBe("moment");
  });
});

describe("on the stream of a guest whose chat isn't in the show", () => {
  const theirs = (moment, more) => roomAt(moment, { way: "guests", mine: "ole", ...more });

  it("nobody is told to type anything, or thanked for what they haven't done", () => {
    for (const moment of MOMENTS) {
      const room = theirs(moment, { votes: { late: 7 } });
      const first = [{ name: "Pixelpeter", chat: "" }];
      const said = ids({ ...room, names: names({ qKey: room.present.qKey, first }) }, { left: 9 });
      expect(said.filter((id) => /^(type|up|thanksChat|count|wait|right|said|voted|first|clos|late)/.test(id))).toEqual(
        [],
      );
    }
  });

  it("they are told what happens", () => {
    expect(ids(theirs("intro:choice"))).toEqual(["next"]);
    expect(ids(theirs("ask:choice"), { left: 13 })).toEqual(["guess"]);
    expect(ids(theirs("closing:choice"), { left: 0 })).toEqual(["guess"]);
    expect(ids(theirs("chatbuzz:classic"))).toEqual(["buzzed"]);
    expect(ids(theirs("revealed:choice", { said: [{ share: 0.2 }, { share: 0.75 }] }))).toEqual(["bestChat", "more"]);
    expect(ids(theirs("end"))).toEqual(["thanksAll"]);
    expect(onlyChat(theirs("ask:choice", { way: "chat" }))).toBeNull(); // (it isn't the one that reads this)
    // … while the chat of somebody else among the guests plays along
    expect(ids(theirs("ask:choice", { mine: "jonas" }), { left: 13 })).toEqual(["typeSigns"]);
  });
});

describe("what has come of a question", () => {
  const says = (more, lang) => lineOf(roomAt("revealed:choice", more), { lang }).says;

  it("counts those who were right", () => {
    expect(says({})[0]).toMatchObject({ id: "right", vars: { n: "60" }, tone: "good" });
    expect(says({ said: [{ share: 0 }] })[0]).toMatchObject({ id: "rightNone", tone: "bad" });
    expect(says({ said: [{ share: 0.01 }] })[0].id).toBe("rightOne");
    expect(says({ said: [{ share: 0.2, right: false }] })[0]).toMatchObject({ id: "rightFew", tone: "bad" });
    expect(says({ said: [{ share: 0.4, right: true }] })[0].id).toBe("right"); // (the most votes, although not half of them)
  });

  it("doesn't call a chat wrong of which most knew it", () => {
    // At the buzzer, everybody may try more than once: another word may have come even more often.
    const at = (said) => roomAt("revealed:classic", { said: [{ value: null, counts: null, right: false, ...said }] });
    expect(lineOf(at({ share: 0.69 })).says[0]).toMatchObject({ id: "right", vars: { n: "69" }, tone: "good" });
    expect(tilesOf(at({ share: 0.69 }))[0].votes).toMatchObject({ share: 0.69, knew: true });
    expect(tilesOf(at({ share: 0.31 }))[0].votes.knew).toBe(false);
    expect(tilesOf(at({ share: 0.31, right: true }))[0].votes.knew).toBe(true); // (it was quick, and has won the buzzer)
  });

  it("never says that nobody has voted, but that somebody came too late", () => {
    const nobody = (late) => {
      return { votes: { voters: 0, late }, said: [{ voters: 0, share: 0, value: null, right: false }] };
    };
    expect(says(nobody(0)).map((one) => one.id)).toEqual(["more"]);
    expect(lineOf(roomAt("revealed:choice", nobody(0))).mood).toBe("quiet");
    expect(says(nobody(1)).map((one) => one.id)).toEqual(["lateOne", "more"]);
    expect(says(nobody(3))[0]).toMatchObject({ id: "late", vars: { n: "3" } });
    expect(lineOf(roomAt("ask:choice", { votes: { voters: 0 } })).voters).toBe(0);
  });

  it("has only one thing to say of a question that doesn't count, to everybody", () => {
    for (const mine of ["host", "jonas", "ole"]) {
      const room = roomAt("revealed:choice", { way: "guests", mine, votes: { struck: true, late: 3 } });
      const first = names({ qKey: room.present.qKey, first: [{ name: "Pixelpeter", chat: MARAS }] });
      expect(ids({ ...room, names: first }), mine).toEqual(["struck", "more"]);
    }
  });

  it("names the best of several chats", () => {
    const said = [{ share: 0.2 }, { share: 0.75 }, { share: 0.5 }];
    const room = roomAt("revealed:choice", { way: "guests", said });
    const best = lineOf(room).says.find((one) => one.id === "bestChat");
    expect(best.vars).toEqual({ name: "Jonas's chat", share: "75" });
    expect(says({}).some((one) => one.id === "bestChat")).toBe(false); // (the only one is no news)
  });

  it("names none if there is no best one, or if it is the first one that counts", () => {
    const says = (moment, ...shares) =>
      ids(roomAt(moment, { way: "guests", said: shares.map((share) => ({ share })) }));
    expect(says("revealed:choice", 0.75, 0.5, 0.2)).toContain("bestChat");
    expect(says("revealed:choice", 0.75, 0.75, 0.2)).not.toContain("bestChat");
    expect(says("revealed:choice", 0.749, 0.751, 0.2)).not.toContain("bestChat"); // (both would be told 75 %)
    expect(says("revealed:choice", 0, 0, 0)).not.toContain("bestChat");
    // One chat has won the buzzer and got the points, and in another one a few more knew it.
    expect(says("revealed:classic", 0.65, 0.67, 0.2)).not.toContain("bestChat");
    expect(
      ids(roomAt("revealed:classic", { way: "guests", mine: "ole", said: [{ share: 0.65 }, { share: 0.67 }] })),
    ).toEqual(["more"]);
  });

  it("names the chat that came closest", () => {
    const closest = (type, offs, mine = "host") => {
      const results = offs.map(([login, said, off]) => ({ id: `chat:${login}`, pts: 0, said, off, ms: null }));
      const room = roomAt(`revealed:${type}`, { way: "guests", mine, live: { reveal: { results } } });
      return lineOf(room, { lang: "de" }).says.find((one) => one.id.startsWith("closestChat"))?.vars;
    };
    const guesses = [
      ["mara_plays", 80417, 10000],
      ["jonas_live", 92000, 1583],
    ];
    expect(closest("number", guesses)).toEqual({ name: "Jonas", value: "92.000 km" });
    expect(closest("number", guesses, "ole")).toEqual({ name: "Jonas", value: "92.000 km" }); // (who only watches)
    expect(closest("map", [["elif_live", "", 141.01], ...guesses])).toEqual({ name: "Elif", value: "141 km" });
    expect(closest("number", [...guesses, ["elif_live", 88834, 1583]])).toEqual({ n: "2" });
    expect(closest("number", guesses.slice(1))).toBeUndefined(); // (the only one is no news)
  });

  it("repeats a guess, and doesn't call it right or wrong", () => {
    const said = [{ value: 12000, share: null, counts: null }];
    const line = (lang) => lineOf(roomAt("revealed:number", { said }), { lang }).says[0];
    expect(line("de")).toMatchObject({ id: "said", vars: { value: "12.000 km" } });
    expect(line("de").tone).toBeUndefined();
    const field = roomAt("revealed:map", { said: [{ value: "K5", share: null, counts: null }] });
    expect(lineOf(field).says[0]).toMatchObject({ id: "said", vars: { value: "K5" } });
    const several = roomAt("revealed:number", { way: "guests", said: [said[0], said[0], said[0]] });
    expect(ids(several)).not.toContain("said"); // (each on their own tile)
  });

  it("counts opinions, which are never wrong", () => {
    const said = [{ value: null, share: null, right: null }];
    expect(ids(roomAt("revealed:crowdsays", { said }))[0]).toBe("voted");
  });

  it("names the first ones of this question only", () => {
    const room = roomAt("revealed:choice");
    const first = [{ name: "Pixelpeter", chat: "chat:mara_plays" }];
    const mine = names({ qKey: room.present.qKey, first, top });
    expect(ids({ ...room, names: mine })).toEqual(["right", "first", "late", "best", "more"]);
    expect(ids({ ...room, names: { ...mine, qKey: "0-9" } })).not.toContain("first");
    expect(
      ids({ ...roomAt("revealed:number"), names: { ...mine, qKey: roomAt("revealed:number").present.qKey } }),
    ).toContain("closest");
    expect(ids({ ...room, names: null })).toEqual(["right", "late", "more"]);
  });

  it("calls nobody the first of all if those before them may not want to be named", () => {
    const at = (moment, names) => {
      const room = roomAt(moment, { show: { names } });
      const first = [{ name: "Pixelpeter", chat: MARAS }];
      return ids({ ...room, names: { qKey: room.present.qKey, first, top: [] } }).find((id) =>
        /^(first|closest)/.test(id),
      );
    };
    expect([at("revealed:choice", "all"), at("revealed:number", "all")]).toEqual(["first", "closest"]);
    expect([at("revealed:choice", "asked"), at("revealed:number", "asked")]).toEqual(["firstNamed", "closestNamed"]);
  });
});

describe("the clock", () => {
  const [ours, theirs] = [
    { secs: 20, left: 13 },
    { secs: 25, left: 17 },
  ];

  it("is the chats' own, else the table's", () => {
    expect(clockOf(roomAt("ask:choice"))).toMatchObject(ours);
    expect(clockOf(roomAt("ask:classic"))).toMatchObject(theirs); // (at the buzzer, all have the same time)
    for (const way of ["table", "others"]) expect(clockOf(roomAt("ask:choice", { way }))).toMatchObject(theirs);
    expect(clockOf(roomAt("ask:whoknows"))).toMatchObject(theirs);
  });

  it("isn't there when it would mean nothing", () => {
    for (const moment of ["revealed:choice", "gone:choice", "intro:choice", "board", "start"])
      expect(clockOf(roomAt(moment))).toBeNull();
    // (the table has begun, and the chats are only asked in a moment)
    expect(clockOf(roomAt("ask:choice", { live: { show: null } }))).toBeNull();
    expect(clockOf(roomAt("wrong:classic"))).toBeNull();
    expect(clockOf(about(MARAS, { off: true }, roomAt("ask:choice")))).toBeNull();
  });
});

describe("the tiles", () => {
  const people = (room) =>
    tilesOf(room).map(({ person, chat }) => [person?.name, chat?.name].filter(Boolean).join("+"));

  it("put a streamer and their chat together, the host first", () => {
    expect(people(roomAt("ask:choice", { way: "guests" }))).toEqual([
      "Mara+Mara's chat",
      "Jonas+Jonas's chat",
      "Elif+Elif's chat",
      "Ole",
    ]);
  });

  it("have no score for whoever only asks", () => {
    const [mara, jonas] = tilesOf(roomAt("ask:choice", { way: "guests" }));
    expect(mara.person.score).toBeNull();
    expect(mara.chat.score).toBe(10);
    expect(jonas.person.score).toBe(20);
  });

  it("crown whoever leads, but nobody who is alone", () => {
    const leaders = (way) =>
      tilesOf(roomAt("ask:choice", { way })).flatMap(({ person, chat }) =>
        [person, chat].filter((one) => one?.leads).map((one) => one.id),
      );
    expect(leaders("guests")).toEqual(["ole"]);
    expect(leaders("chat")).toEqual(["chat:mara_plays"]);
    expect(leaders("crowd")).toEqual([]);
  });

  it("say how somebody is doing while the question is open", () => {
    const at = (moment, id) =>
      tilesOf(roomAt(moment, { way: "guests" }))
        .flatMap(({ person, chat }) => [person, chat])
        .find((one) => one?.id === id);
    expect(at("ask:choice", "jonas").answered).toBe(true);
    expect(at("ask:choice", "elif").answered).toBe(false);
    expect(at("buzz:classic", "jonas").buzzes).toBe(true);
    expect(at("chatbuzz:classic", "chat:mara_plays").buzzes).toBe(true);
    expect(at("wrong:classic", "chat:mara_plays").waits).toBe(true);
    expect(at("revealed:choice", "jonas").answered).toBe(false);
  });

  it("mark a chat that sits out for now, but not the streamer it shares a row with", () => {
    const [{ person, chat }] = tilesOf(about(MARAS, { off: true }, roomAt("ask:choice")));
    expect([person.waits, chat.waits]).toEqual([false, true]);
    expect(tilesOf(about("host", { off: true }, roomAt("ask:choice", { way: "table" })))[0].person.waits).toBe(false);
  });

  it("show what a chat has said, the way it is written on the stage, and only when the answer is out", () => {
    const votes = (moment, more) => tilesOf(roomAt(moment, { leaky: true, ...more })).map((one) => one.votes);
    expect(votes("revealed:choice")[0]).toMatchObject({ value: "B", share: 0.6, right: true });
    expect(votes("revealed:number", { said: [{ value: 4000 }] })[0].value).toBe(4000);
    for (const moment of ["standings", "recap", "end"]) expect(votes(moment)).toEqual([null]); // (it has had its time)
    for (const type of ROUND_TYPES)
      for (const what of ["ask", "closing", "wrong", "review"])
        for (const way of Object.keys(WAYS))
          for (const one of votes(`${what}:${type}`, { way })) expect(one).toBeNull();
  });
});

describe("whatever may not be known yet", () => {
  it("stays out of the chat's line, even if it has arrived too early", () => {
    const first = [{ name: "Pixelpeter", chat: "" }];
    for (const way of Object.keys(WAYS))
      for (const moment of MOMENTS.filter((moment) => !isOut(moment))) {
        const room = roomAt(moment, { way, leaky: true, votes: { late: 7 } });
        const line = lineOf({ ...room, names: names({ qKey: room.present.qKey, first }) }, { left: 9 });
        expect(
          line.says.map((one) => one.id).filter((id) => /right|best|said|voted|first|closest|late/.test(id)),
        ).toEqual([]);
        expect(JSON.stringify(line)).not.toMatch(new RegExp(`${SECRET}|0\\.6|60 %`));
      }
  });
});

describe("the cameras", () => {
  const cameras = (more) => {
    const room = roomAt("ask:choice", { way: "guests", ...more });
    return camerasOf(room, tilesOf(room));
  };

  it("are nobody's, everybody's, or the host's", () => {
    expect(cameras({}).cameras).toBe("none");
    expect(cameras({ show: { cameras: "all" } }).cameras).toBe("all");
    expect(cameras({ show: { cameras: "mine" } })).toEqual({ cameras: "mine", mine: 0 });
  });

  /** Everybody, and `more` about one of them. */
  const with_ = (id, more) => WAYS.guests.map((one) => (one.id === id ? { ...one, ...more } : one));

  it("are on a guest's own picture theirs if they want that, or else those that somebody sends", () => {
    for (const set of ["none", "mine", "all"]) {
      // (what the host has in OBS is none of a guest's business)
      const on = (mine, cast) => cameras({ mine, show: { cameras: set, cast } });
      expect(on("elif", with_("elif", { gap: true })), set).toEqual({ cameras: "mine", mine: 2 });
      expect(on("elif", WAYS.guests).cameras, set).toBe("all"); // (Jonas sends one)
      expect(on("ole", with_("elif", { gap: true })).cameras, set).toBe("all"); // (that room is on Elif's picture)
      expect(on("elif", with_("jonas", { cam: null })).cameras, set).toBe("none");
      expect(on("gone", with_("elif", { gap: true })).cameras, set).toBe("all"); // (out of the show)
    }
  });

  it("lie under the host's page unless they come over the net, and under a guest's there is only their own", () => {
    const at = (mine, cast = WAYS.guests) => {
      const room = roomAt("ask:choice", { way: "guests", mine, show: { cast } });
      const list = (test) => tilesOf(room).flatMap((tile) => (test(tile) ? [tile.person.name] : []));
      return { below: list((tile) => liesBelow(room, tile)), sent: list(camOf) };
    };
    expect(at("host")).toEqual({ below: ["Mara", "Elif", "Ole"], sent: ["Jonas"] });
    expect(at("elif")).toEqual({ below: ["Elif"], sent: ["Jonas"] });
    expect(at("jonas")).toEqual({ below: [], sent: ["Jonas"] });
    // (whoever has their own camera in OBS needn't get it back from the net)
    expect(at("jonas", with_("jonas", { gap: true }))).toEqual({ below: ["Jonas"], sent: [] });
    expect(at("host", with_("jonas", { gap: true })).sent).toEqual(["Jonas"]);
  });
});

describe("the sounds", () => {
  it("come from one picture: the host's wide one, or an upright one if there is no other", () => {
    const loud = (show, mine = "host") =>
      [false, true].map((upright) => isLoud(roomAt("ask:choice", { way: "guests", mine, show }), upright));
    expect(loud({ sound: "host" })).toEqual([false, false]);
    expect(loud({ sound: "picture" })).toEqual([true, false]);
    expect(loud({ sound: "picture", upright: true })).toEqual([false, true]);
    for (const upright of [true, false]) expect(loud({ sound: "picture", upright }, "jonas")).toEqual([false, false]); // (their viewers hear what they hear)
    expect(isLoud({ mine: "host", show: null }, false)).toBe(false);
  });
});

describe("big moments", () => {
  const told = (moment, { standings, ...more } = {}) => {
    const room = roomAt("revealed:choice", {
      votes: { moment: { n: 7, chat: "chat:mara_plays", ...moment } },
      ...more,
    });
    if (standings) room.live.standings = room.live.standings.map((one) => ({ ...one, score: standings[one.id] ?? 0 }));
    return momentOf(room);
  };

  it("are about a chat, and whom it has left behind", () => {
    expect(told({ kind: "buzzer" })).toMatchObject({ id: "chatBuzzed", n: 7, vars: { name: "Mara's chat" } });
    expect(told({ kind: "wins" }).id).toBe("wins");
    expect(told({ kind: "lead" })).toMatchObject({ id: "chatLeads", other: { name: "Mara" }, score: [20, 10] });
    expect(told({ kind: "lead" }, { standings: { host: 90, "chat:mara_plays": 20 } }).id).toBe("chatScores");
    // (also another chat may be the next best)
    const standings = { "chat:mara_plays": 40, "chat:jonas_live": 30, ole: 10 };
    expect(told({ kind: "lead" }, { way: "guests", standings })).toMatchObject({ id: "chatLeads", score: [40, 30] });
  });

  it("say who has been overtaken: the best of those who are behind now", () => {
    const standings = { "chat:mara_plays": 40, jonas: 30, elif: 60, ole: 10 };
    expect(told({ kind: "overtakes" }, { way: "guests", standings })).toMatchObject({
      id: "overtakes",
      vars: { name: "Mara's chat", other: "Jonas" },
    });
    expect(told({ kind: "overtakes" }, { way: "guests", standings: { jonas: 9, elif: 9, ole: 9 } }).id).toBe("movesUp");
  });

  it("know how many were wrong together", () => {
    expect(told({ kind: "allWrong" }, { said: [{ share: 0.12, right: false }] })).toMatchObject({
      id: "allWrong",
      vars: { n: "88" },
    });
    expect(told({ kind: "allWrong" }, { said: [{ share: null }] })).toBeNull();
    // (whose chat it was doesn't matter to those who are in it)
    const there = { way: "guests", mine: "jonas", said: [{ share: 0.05, right: false }] };
    expect(told({ kind: "allWrong" }, there)).toMatchObject({
      id: "allWrongThere",
      vars: { name: "Mara's chat", n: "95" },
    });
  });

  it("aren't told of somebody who isn't here", () => {
    expect(told({ kind: "lead", chat: "chat:nobody" })).toBeNull();
    expect(momentOf(roomAt("revealed:choice"))).toBeNull();
    expect(momentOf({ live: null, show: null })).toBeNull();
  });
});

describe("the only chat there is", () => {
  it("speaks for itself", () => {
    expect(onlyChat(roomAt("ask:choice")).name).toBe("Mara's chat");
    expect(onlyChat(roomAt("intro:choice")).name).toBe("Mara's chat");
    expect(onlyChat(roomAt("ask:choice", { way: "guests" }))).toBeNull();
    expect(onlyChat(roomAt("ask:choice", { way: "table" }))).toBeNull();
    expect(onlyChat(roomAt("ask:choice", { way: "others" }))).toBeNull(); // (this one isn't it)
    expect(onlyChat(roomAt("ask:choice", { way: "others", mine: "jonas" })).name).toBe("Jonas's chat");
  });
});
