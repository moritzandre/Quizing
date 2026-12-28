/**
 * What of a quiz comes from somewhere else (framework-free). In a living room nobody has to care. On a stream, recorded
 * music and other people's videos can cost a channel, and the terms of YouTube and Spotify don't allow it either. So
 * before a show the quiz is looked through (`foreignMedia`), and whatever the streamer has no rights for is left out
 * (`withoutMedia`).
 */
import { deepClone, hintHasContent, mediaSource, str } from "../model.js";

/** The page this runs on; under node there is none. */
const here = () => globalThis.location?.href ?? "http://localhost/";

/** The server something comes from. "" = from the app itself, or uploaded into the quiz. */
function hostOf(url, home) {
  try {
    const u = new URL(str(url).trim(), home);
    return u.origin === new URL(home).origin ? "" : u.host;
  } catch {
    return "";
  }
}

/** What there is to say about a clip. null = nothing, it is one of the app's own. */
function aboutClip(url, home) {
  const src = mediaSource(url);
  if (!src) return null;
  if (src.kind !== "file") return { kind: src.kind, from: src.kind === "spotify" ? "spotify.com" : "youtube.com" };
  const kind = src.media === "video" ? "video" : "sound";
  if (/^data:/i.test(src.url)) return { kind, from: "" };
  const from = hostOf(src.url, home);
  return from ? { kind, from } : null;
}
/** The same for a picture. One that was uploaded is the author's own business. */
function aboutPicture(url, home) {
  const from = /^data:|^blob:/i.test(str(url).trim()) ? "" : hostOf(url, home);
  return from ? { kind: "picture", from } : null;
}
/** The same for a hint, a clue, or what lies beside a clue on the jeopardy board. */
function aboutHint(h, home) {
  if (!h || typeof h !== "object" || !hintHasContent(h)) return null;
  if (h.type === "audio" || h.type === "video") return aboutClip(h.url, home);
  return h.type === "image" ? aboutPicture(h.url, home) : null;
}

/** Everything in a question that isn't just text: [where in it, what about it] */
function mediaOf(type, q, home) {
  if (type === "jeopardy") return [["media", aboutHint(q.media, home)]];
  if (type === "video" || type === "clip") return [["url", aboutClip(q.url, home)]];
  if (type === "image" || type === "morph") return [["url", aboutPicture(q.url, home)]];
  if (type === "fusion") return ["urlA", "urlB"].map((k) => [k, aboutPicture(q[k], home)]);
  if (type === "hints" || type === "connect")
    return (type === "hints" ? q.hints : q.clues).map((h, i) => [String(i), aboutHint(h, home)]);
  if (type === "map" && str(q.street).trim()) return [["street", { kind: "street", from: "mapillary.com" }]];
  return [];
}

/** All questions of a round, with their place: the board has them in categories. */
const questionsOf = (round) =>
  round.type === "jeopardy"
    ? round.categories.flatMap((c, ci) => c.questions.map((q, qi) => ({ q, ci, qi })))
    : round.questions.map((q, qi) => ({ q, ci: null, qi }));

const keyOf = (ri, ci, qi, part) => [ri, ci ?? "", qi, part].join("/");

/** Recorded music and films: what a channel is closed for. Pictures are a matter of manners and of licences. */
const RISKY = ["youtube", "spotify", "sound", "video"];

/**
 * @param {object} quiz a normalized quiz
 * @param {string} [home] the address of the page
 * @returns {{key: string, ri: number, ci: number|null, qi: number, kind: string, from: string, risky: boolean}[]}
 *   kind: youtube | spotify | sound | video | picture | street; from: the server, "" = uploaded
 */
export function foreignMedia(quiz, home = here()) {
  return quiz.rounds.flatMap((round, ri) =>
    questionsOf(round).flatMap(({ q, ci, qi }) =>
      mediaOf(round.type, q, home)
        .filter(([, about]) => about)
        .map(([part, about]) => ({
          key: keyOf(ri, ci, qi, part),
          ri,
          ci,
          qi,
          ...about,
          // what somebody has uploaded, they have had in their hands
          risky: RISKY.includes(about.kind) && about.from !== "",
        })),
    ),
  );
}

/** A question without some of its parts. null = nothing is left to ask. */
function without(type, q, parts) {
  if (!parts.size) return q;
  if (type === "jeopardy") return null; // (what is left may be "Who is this?")
  if (type === "hints" || type === "connect") {
    const field = type === "hints" ? "hints" : "clues";
    const left = q[field].filter((_, i) => !parts.has(String(i)));
    return left.some(hintHasContent) ? { ...q, [field]: left } : null;
  }
  if (type === "map") return str(q.q).trim() ? { ...q, street: "" } : null;
  return null;
}

/**
 * The quiz without what was found under these keys. A question goes with its clip or picture, unless there is certainly
 * something left to ask; a round without questions goes as well.
 * @param {object} quiz the same quiz that `foreignMedia` has looked through
 * @param {Iterable<string>} keys
 */
export function withoutMedia(quiz, keys) {
  const parts = new Map();
  for (const key of keys) {
    const cut = key.lastIndexOf("/");
    const place = key.slice(0, cut);
    if (!parts.has(place)) parts.set(place, new Set());
    parts.get(place).add(key.slice(cut + 1));
  }
  if (!parts.size) return quiz;

  const NONE = new Set();
  const cleaned = (type, list, ri, ci) =>
    list.map((q, qi) => without(type, q, parts.get([ri, ci ?? "", qi].join("/")) ?? NONE)).filter(Boolean);
  const rounds = deepClone(quiz.rounds)
    .map((round, ri) =>
      round.type === "jeopardy"
        ? {
            ...round,
            categories: round.categories
              .map((c, ci) => ({ ...c, questions: cleaned(round.type, c.questions, ri, ci) }))
              .filter((c) => c.questions.length),
          }
        : { ...round, questions: cleaned(round.type, round.questions, ri, null) },
    )
    .filter((round, ri) => {
      // a round that was empty before is the author's business
      const before = questionsOf(quiz.rounds[ri]).length;
      return questionsOf(round).length > 0 || before === 0;
    });
  return { ...quiz, rounds };
}
