/* The whole picture, drawn at every moment there is. (There is no browser here, so everything that only happens after a
   while, a camera that opens or a big moment, has happened at once.) */

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../../i18n/I18nProvider.jsx";
import { LANGS } from "../../../i18n/strings.js";
import { onCue } from "../../../lib/cues.js";
import { EDITIONS } from "../../../lib/edition.js";
import { EditionContext } from "../../EditionProvider.jsx";
import BroadcastView from "../BroadcastView.jsx";
import Picture from "../Picture.jsx";
import Credits from "./Credits.jsx";
import { MOMENTS, NUMBER, SECRET, WAYS, isOut, roomAt } from "./testRoom.js";

const page = vi.hoisted(() => ({
  size: { w: 1920, h: 1080 },
  obs: { inside: true, hidden: false, onAir: true, scene: null },
  room: null,
  stage: null,
}));
vi.mock("../../useWindowSize.js", () => ({ useWindowSize: () => page.size }));
vi.mock("../../useRoom.js", () => ({ usePresenterRoom: () => page.room }));
vi.mock("../StageFrame.jsx", () => ({
  default: (props) => ((page.stage = props), (<div data-stage={props.view} data-loud={props.loud} />)),
}));
vi.mock("../../pixelAvatar.jsx", () => ({ PixelSprite: () => null, Hat: () => null })); // (hundreds of little squares)
vi.mock("./useObs.js", () => ({ useObs: () => page.obs, showScene() {} }));
vi.mock("./useSteps.js", () => ({
  useSteps: (wanted, up) => ({ done: wanted === null ? 0 : up.length, leaving: false }),
}));
vi.mock("./useMoment.js", async () => {
  const { momentOf } = await import("../broadcast.js");
  return { useMoment: (room, missed) => (missed ? null : momentOf(room)) };
});

vi.setConfig({ testTimeout: 60_000 }); // (it is a big picture, and often there are other tests at the same time)

const SIZES = { wide: { w: 1920, h: 1080 }, upright: { w: 1080, h: 1920 }, odd: { w: 2560, h: 900 } };

/** The ways in which a chat takes part: it votes, it guesses, it races for the buzzer, it watches. */
const KINDS = ["choice", "number", "classic", "whoknows"];
/** All the types of rounds are drawn with everybody in the picture, and one of each kind in all the other ones. */
const momentsOf = (way, cameras) =>
  way === "guests" && cameras === "none"
    ? MOMENTS
    : MOMENTS.filter((moment) => KINDS.includes(moment.split(":")[1] ?? KINDS[0]));

const draw = (what, { lang = "en", edition = "classic" } = {}) =>
  renderToStaticMarkup(
    <EditionContext value={{ edition, xmas: edition === "xmas", setEdition() {}, follow() {} }}>
      <I18nProvider lang={lang}>{what}</I18nProvider>
    </EditionContext>,
  );
/** Only what can be read. */
const words = (html) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");

const SECRETS = new RegExp(`${SECRET}|${NUMBER}|${NUMBER.toLocaleString("en")}|${NUMBER.toLocaleString("de")}`);
const NOTHING_COUNTED = /(^|\D)0 (votes?|Stimmen?|of you|von euch)/;
/** How many cameras can be seen through the page. */
const holes = (html) => (html.match(/clip-path:\s*path\(evenodd[^)]*/)?.[0].match(/M/g)?.length ?? 1) - 1;
const KEY = `P${"k3Y".repeat(21)}`;

beforeEach(() => {
  page.size = SIZES.wide;
  page.obs = { inside: true, hidden: false, onAir: true, scene: null };
});
afterEach(() => vi.unstubAllGlobals());

describe("the broadcast picture", () => {
  let shape = "wide";
  for (const way of Object.keys(WAYS))
    for (const cameras of ["none", "mine", "all"])
      it(`can be drawn at every moment (${way}, cameras: ${cameras})`, () => {
        for (const moment of momentsOf(way, cameras)) {
          shape = shape === "wide" ? "upright" : "wide"; // (each moment gets both of them, but not each time)
          page.size = SIZES[shape];
          const html = draw(<Picture room={roomAt(moment, { way, leaky: true, show: { cameras } })} />);
          const text = words(html);
          const where = `${moment} ${shape}: ${text.slice(0, 200)}`;
          if (!isOut(moment)) expect(html, where).not.toMatch(SECRETS);
          expect(text, where).not.toMatch(NOTHING_COUNTED);
          expect(text, where).not.toMatch(/undefined|NaN|null|\[object|show\.picture|KIWI/);
          expect(html, where).not.toMatch(/NaN|undefined/);
        }
      });

  it("speaks both languages, wears every edition, and fits into any window", () => {
    for (const lang of LANGS)
      for (const edition of EDITIONS)
        for (const size of Object.values(SIZES))
          for (const moment of ["soon", "launch", "ask:choice", "revealed:number", "break", "thanks"]) {
            page.size = size;
            const text = words(draw(<Picture room={roomAt(moment)} />, { lang, edition }));
            expect(text).not.toMatch(/show\.picture|start\.now|undefined/);
          }
    expect(words(draw(<Picture room={roomAt("ask:choice")} />, { lang: "de" }))).toContain("Chat: schreibt");
  });

  it("doesn't count votes that nobody has given", () => {
    for (const moment of ["ask:choice", "closing:choice", "ask:number", "revealed:choice", "revealed:crowdsays"])
      for (const lang of LANGS) {
        const said = [{ voters: 0, share: 0, counts: [0, 0, 0, 0], value: null, right: false }];
        const room = roomAt(moment, { votes: { voters: 0, late: 0 }, said });
        expect(words(draw(<Picture room={room} />, { lang }))).not.toMatch(NOTHING_COUNTED);
      }
  });

  it("lets a long name on the scoreboard go on in a second line, at its joints", () => {
    const room = roomAt("ask:choice", { way: "chat" });
    const called = (name) => {
      const cast = room.show.cast.map((one) => (one.chat ? one : { ...one, name }));
      return draw(<Picture room={{ ...room, show: { ...room.show, cast } }} />).replaceAll("\u200b", "|");
    };
    expect(called("MondscheinKeks88")).toContain(">Mondschein|Keks|88<");
    expect(called("Marmeladenoma_77")).toContain(">Marmeladenoma_|77<");
    expect(called("Kaan Alexander")).toContain(">Kaan Alexander<");
  });

  it("explains on the first card how to play, as soon as any chat does", () => {
    const first = (way, together = false) => {
      const room = roomAt("soon", { way });
      const cast = room.show.cast.map((one, i) => ({ ...one, together: together && !i }));
      return words(draw(<Picture room={{ ...room, show: { ...room.show, cast } }} />));
    };
    expect(first("chat")).toMatch(/The answer most of you type counts.*Type this number in the chat/);
    expect(first("guests")).toMatch(/Every chat scores for itself.*Type this number in the chat/);
    expect(first("table", true)).toMatch(/You score for your channel.*Type this number in the chat/); // (both in one row)
    expect(first("table")).not.toMatch(/in the chat/);
    const theirs = (mine) => words(draw(<Picture room={roomAt("soon", { way: "guests", mine })} />));
    expect(theirs("jonas")).toMatch(/Type this number in the chat/);
    expect(theirs("ole")).not.toMatch(/in the chat/); // (a guest's stream, and their chat isn't in the show)
  });

  it("says on that card what counts tonight, and what the number is good for", () => {
    const card = (show, more) => words(draw(<Picture room={roomAt("soon", { ...more, show })} />));
    expect(card({})).toMatch(/type counts .* Then we know how far behind your stream is/);
    expect(card({ share: true })).toMatch(/Every right answer counts/);
    expect(card({ names: "asked" })).toMatch(/That tells us the delay, and your name may be on screen/);
    expect(card({ regulars: true })).toMatch(/Write before the start and you count (?!, )/);
    // (viewers of all chats are only named in the host's picture)
    const guests = (mine) => card({ regulars: true, names: "asked" }, { way: "guests", mine });
    expect(guests("host")).toMatch(/and you count, and your name may be on screen/);
    expect(guests("jonas")).toMatch(/and you count, and Mara may show your name/);
  });

  it("only speaks to those who count", () => {
    const line = (moment, regulars) => words(draw(<Picture room={roomAt(moment, { show: { regulars } })} />));
    for (const [moment, chat, regulars] of [
      ["ask:choice", "Chat: type A", "Regulars: type A"],
      ["ask:number", "Chat: type a number", "Regulars: type a number"],
      ["intro:choice", "Chat, you're up", "Regulars, you're up"],
    ]) {
      expect(line(moment, false)).toContain(chat);
      expect(line(moment, true)).toContain(regulars);
    }
  });

  it("greets those who have come with a raid, in fewer words where the clock leaves little room for them", () => {
    const greets = [{ channel: "mara_plays", name: "Tim" }];
    const said = (moment, shape) => {
      page.size = SIZES[shape];
      return words(draw(<Picture room={roomAt(moment, { show: { greets } })} />));
    };
    const usual = "Welcome, Tim ! Just type your answer in the chat.";
    for (const shape of ["wide", "upright"]) expect(said("revealed:choice", shape), shape).toContain(usual);
    expect(said("ask:choice", "wide")).toContain(usual);
    expect(said("ask:choice", "upright")).toContain("Welcome, Tim ! Just type along.");
  });

  it("keeps the stage behind a card, so that nothing on it starts anew", () => {
    const stage = 'data-stage="picture"';
    for (const card of ["break", "ads"]) {
      const html = draw(<Picture room={roomAt("ask:choice", { show: { cover: { card } } })} />);
      expect(html).toContain(stage);
      expect(html).toMatch(/opacity-0"[^>]*><div data-stage/);
    }
    expect(draw(<Picture room={roomAt("gone:choice")} lost />)).toContain(stage);
  });

  it("opens a hole for a camera only where OBS lies behind it, and only while the game is on", () => {
    const at = (moment, more) =>
      draw(<Picture room={roomAt(moment, { way: "guests", show: { cameras: "all" }, ...more })} />);
    expect(holes(at("ask:choice"))).toBe(3); // (and one comes over the net)
    expect(holes(at("ask:choice", { show: { cameras: "all", cover: { card: "break" } } }))).toBe(0);
    page.obs = { ...page.obs, inside: false };
    expect(holes(at("ask:choice"))).toBe(0);
  });

  it("leaves room for a guest's own camera on their own stream, and for nobody else's", () => {
    const at = (mine, gap) => {
      const cast = WAYS.guests.map((one) => (one.id === "elif" ? { ...one, gap } : one));
      const html = draw(
        <Picture room={roomAt("ask:choice", { way: "guests", mine, show: { cast, cameras: "all" } })} />,
      );
      return [holes(html), html.includes("vdo.ninja")];
    };
    expect(at("elif", true)).toEqual([1, false]);
    expect(at("elif", false)).toEqual([1, true]); // (one of the others sends theirs: everybody gets a place then)
    expect(at("jonas", true)).toEqual([0, true]);
  });

  it("makes the sounds if it is the host's and the only one that does", () => {
    const loud = (show, size = "wide", mine = "host") => {
      page.size = SIZES[size];
      return draw(<Picture room={roomAt("ask:choice", { way: "guests", mine, show })} />).includes('data-loud="true"');
    };
    expect([loud({ sound: "host" }), loud({ sound: "picture" })]).toEqual([false, true]);
    expect(loud({ sound: "picture" }, "upright")).toBe(false);
    expect(loud({ sound: "picture", upright: true }, "upright")).toBe(true);
    expect(loud({ sound: "picture" }, "wide", "jonas")).toBe(false);
  });

  it("loads a guest's own camera by its id, without a sound, and only then", () => {
    const html = draw(<Picture room={roomAt("ask:choice", { way: "guests", show: { cameras: "all" } })} />);
    const frames = html.match(/https:\/\/vdo\.ninja\/[^"]*/g) ?? [];
    expect(frames).toHaveLength(1);
    expect(frames[0]).toMatch(/[#;&]view=jonasCam1(&|$)/);
    expect(frames[0]).toMatch(/noaudio/);
    expect(draw(<Picture room={roomAt("ask:choice", { way: "guests" })} />)).not.toContain("vdo.ninja");
  });

  it("leaves the scores to the recap of a round while that counts them", () => {
    const parts = (moment) => {
      const html = draw(<Picture room={roomAt(moment)} />);
      return [html.match(/data-recap="(\w+)"/)[1], html.match(/<[^>]*qn-air-crown[^>]*>/)[0]];
    };
    expect(parts("standings")).toEqual(["false", expect.stringContaining('data-out="false"')]);
    expect(parts("recap")).toEqual(["true", expect.stringContaining('data-out="true"')]);
  });

  it("doesn't tell of a chat that sits out that it was wrong", () => {
    const signs = (moment, off) => {
      const room = roomAt(moment, { way: "guests" });
      const cast = room.show.cast.map((one) => ({ ...one, off: off && one.chat }));
      const html = draw(<Picture room={{ ...room, show: { ...room.show, cast } }} />);
      return ["lucide-pause", "lucide-x"].filter((sign) => html.includes(sign));
    };
    expect(signs("ask:choice", false)).toEqual([]);
    expect(signs("ask:choice", true)).toEqual(["lucide-pause"]);
    expect(signs("wrong:classic", false)).toEqual(["lucide-x"]);
  });

  it("saves up nothing that happens while OBS shows something else", () => {
    const heard = [];
    const stop = onCue((kind) => heard.push(kind));
    for (const hidden of [false, true]) {
      page.obs = { ...page.obs, hidden };
      draw(<Picture room={roomAt("revealed:choice")} />);
      for (const kind of ["correct", "here"]) page.stage.cues(kind, { n: 1 });
      heard.push("|");
    }
    stop();
    expect(heard.join(" ")).toBe("correct here | here |");
  });

  it("tells of a big moment in place of the chat's line", () => {
    for (const kind of ["buzzer", "overtakes", "lead", "allWrong", "wins"])
      for (const way of ["chat", "guests"])
        for (const shape of ["wide", "upright"]) {
          page.size = SIZES[shape];
          const votes = { moment: { n: 3, kind, chat: "chat:mara_plays" } };
          const room = roomAt("revealed:choice", { way, votes, said: [{ share: 0.1, right: false }] });
          const html = draw(<Picture room={room} />);
          expect(html).toContain("qn-air-moment");
          expect(html).toMatch(/data-out="true"[^>]*class="qn-air-line|class="qn-air-line[^>]*data-out="true"/);
          expect(words(html)).not.toMatch(/undefined|NaN|show\.picture/);
        }
  });

  it("only names viewers that the host's own picture may name", () => {
    const top = [
      { place: 1, name: "Pixelpeter", chat: "chat:mara_plays", points: 120 },
      { place: 2, name: "zugvogel", chat: "chat:mara_plays", points: 90 },
    ];
    const { present, show } = roomAt("end");
    const names = { qKey: present.qKey, first: [], top };
    const box = { x: 0, y: 0, w: 1200, h: 600 };
    const credits = (list) =>
      words(draw(<Credits show={show} names={list} box={box} leaving={false} onOver={() => {}} />));
    expect(credits(names)).toMatch(/Pixelpeter.*zugvogel/);
    expect(credits(null)).toContain("Mara");
    expect(credits(null)).not.toMatch(/Pixelpeter|undefined|show\.picture/);
  });

  it("says when it is only a rehearsal", () => {
    expect(words(draw(<Picture room={roomAt("ask:choice", { show: { rehearsal: true } })} />))).toContain("Rehearsal");
    expect(words(draw(<Picture room={roomAt("ask:choice")} />))).not.toContain("Rehearsal");
  });
});

describe("the page that OBS shows", () => {
  const nothing = { ...roomAt("soon"), present: null, live: null, show: null, names: null, alive: false };
  const open = (room, code = KEY) => {
    vi.stubGlobal("window", { history: { state: null } });
    page.room = room;
    return draw(<BroadcastView code={code} />);
  };

  it("never shows the key it has come with", () => {
    for (const moment of ["soon", "ask:choice", "end", "gone:choice"]) expect(open(roomAt(moment))).not.toContain(KEY);
    expect(open({ ...nothing, status: "error" })).not.toContain(KEY);
  });

  it("says nothing while it looks for the host", () => {
    for (const status of ["connecting", "open", "reconnecting"])
      expect(words(open({ ...nothing, status })).trim()).toBe("");
  });

  it("only shows the scenery until it has heard everything", () => {
    const room = roomAt("ask:choice");
    for (const late of ["present", "live"]) {
      const html = open({ ...room, [late]: null });
      expect(html).toContain("qn-air");
      expect(words(html).trim()).toBe("");
    }
    expect(words(open(room))).toContain("Chat: type");
  });

  it("says in plain words what is wrong with a link, but not to viewers", () => {
    const broken = () => words(open({ ...nothing, status: "error" }, null));
    const renewed = () => words(open({ ...roomAt("ask:choice"), me: { ...nothing.me, standing: "old" } }));
    page.obs = { ...page.obs, onAir: false };
    expect(broken()).toContain("Something is missing in this link");
    expect(broken()).not.toContain("To the studio"); // (nobody can press it)
    expect(renewed()).toContain("has a new link");
    page.obs = { ...page.obs, inside: false };
    expect(broken()).toContain("To the studio");
    page.obs = { ...page.obs, inside: true, onAir: true };
    expect(broken().trim()).toBe("");
    expect(renewed()).not.toContain("link");
    expect(renewed()).toContain("Back in a moment");
  });

  it("goes dark on the stream of a guest who has left", () => {
    const theirs = (standing) => {
      const room = roomAt("ask:choice", { way: "guests", mine: "jonas" });
      return open({ ...room, names: null, me: { ...room.me, id: "jonas", row: "jonas", standing } });
    };
    expect(words(theirs("in"))).toContain("Jonas");
    for (const standing of ["refused", "out", "old"]) expect(words(theirs(standing)).trim()).toBe("");
  });
});
