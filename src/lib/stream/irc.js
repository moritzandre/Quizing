/**
 * What Twitch's chat server says, line by line (pure, framework-free). It speaks IRC with tags in front:
 *   @tag=value;tag=value :login!login@login.tmi.twitch.tv PRIVMSG #channel :the text
 * Everything here was compared with the live server on 2026-12-28; see chatLink.js for the conversation.
 */

const ESCAPED = { ":": ";", s: " ", "\\": "\\", r: "\r", n: "\n" };
const tagValue = (v) => (v.includes("\\") ? v.replace(/\\(.?)/g, (_, c) => ESCAPED[c] ?? c) : v);

/**
 * One line, taken apart.
 * @param {string} line without the line break
 * @returns {{tags: Record<string, string>, from: string, command: string, params: string[]}} the text is the last of `params`
 */
export function readLine(line) {
  let rest = line;
  const tags = Object.create(null); // (a tag may be called anything, "__proto__" too)
  if (rest.startsWith("@")) {
    const end = rest.indexOf(" ");
    for (const pair of rest.slice(1, end).split(";")) {
      const at = pair.indexOf("=");
      tags[at < 0 ? pair : pair.slice(0, at)] = at < 0 ? "" : tagValue(pair.slice(at + 1));
    }
    rest = rest.slice(end + 1).trimStart();
  }
  let from = "";
  if (rest.startsWith(":")) {
    const end = rest.indexOf(" ");
    from = rest.slice(1, end).split("!")[0];
    rest = rest.slice(end + 1);
  }
  const colon = rest.indexOf(" :");
  const params = (colon < 0 ? rest : rest.slice(0, colon)).split(" ").filter(Boolean);
  const command = params.shift() ?? "";
  if (colon >= 0) params.push(rest.slice(colon + 2)); // a single word may come without the colon
  return { tags, from, command, params };
}

/** Where channels are to be found: also on a phone (m.), in other languages, in the player and the dashboard. */
const SITE = /^(?:https?:\/\/)?(?:(?:www|m|go|player|dashboard|[a-z]{2}(?:-[a-z]{2})?)\.)?twitch\.tv\//i;
/** What may stand in front of a name in such an address … */
const BEFORE = ["popout", "moderator", "embed", "subs", "u"];
/** … and what stands there instead of one. */
const PAGES = ["directory", "videos", "search", "settings", "subscriptions", "inventory", "drops", "wallet", "team"];
/**
 * The channel somebody means: "https://www.twitch.tv/Some_Name?x=1", "@Some_Name" and "#some_name" are all "some_name".
 * Whatever a streamer has open will do, like the moderators' view of their own chat.
 * @param {string} text
 * @returns {string} "" = that is no channel
 */
export function channelOf(text) {
  const [path, query] = String(text ?? "")
    .trim()
    .replace(SITE, "")
    .replace(/^[#@]/, "")
    .split("?");
  const words = path.toLowerCase().split(/[/#]/);
  const name = words.find((word) => word && !BEFORE.includes(word)) ?? new URLSearchParams(query).get("channel") ?? "";
  return /^\w{2,25}$/.test(name) && !PAGES.includes(name) ? name.toLowerCase() : "";
}

/**
 * The text without Twitch's own emotes ("B LUL" → "B  "), told by their places in the text: "25:0-4,12-16/1902:6-10".
 * The places count whole characters, not the halves that JavaScript cuts an emoji into.
 */
function withoutEmotes(text, emotes) {
  if (!emotes) return text;
  const letters = [...text];
  for (const [, from, to] of emotes.matchAll(/[:,](\d+)-(\d+)/g)) letters.fill(" ", Number(from), Number(to) + 1);
  return letters.join("");
}
/**
 * Every message that the app itself writes into a chat begins like this (herald.js). It comes back with all the others,
 * under the host's name, and must never be taken for an answer.
 */
export const MARK = "[Quiz-Bot]";
/**
 * Accounts of services that write into many chats, and hardly any of them wears the badge for it. Whatever they say is
 * no answer: with five people in a chat, a bot's reminder to drink something would be the sixth. (The names are those of
 * the public directory twitchbots.info, 12/2026, and of the services' own help pages. A bot that isn't in here can be
 * kept from voting by hand.)
 */
const BOTS = new Set(
  (
    "botisimo botrixoficial buttsbot coebot creatisbot fossabot kofistreambot lolrankbot moobot nightbot ohbot " +
    "overlayexpert own3d playwithviewersbot pokemoncommunitygame sery_bot songlistbot soundalerts stay_hydrated_bot " +
    "streamelements streamlabs supibot tangiabot thepositivebot tipeeebot vivbot wizebot wzbot"
  ).split(" "),
);
/** What is written with "/me" comes wrapped up like this. */
const ME = "\u0001ACTION ";
/** An answer to somebody begins with their name: "@Anna B". */
const toNobody = (s) => s.replace(/^\s*@\S+\s+/, "");

/**
 * What somebody has written into a chat. Where streamers have joined their chats, every message arrives once per chat;
 * `key` is the same for all of its copies, and `home` is the chat it was typed in.
 * @param {ReturnType<typeof readLine>} line a PRIVMSG
 * @returns {{id: string, key: string, user: string, login: string, name: string, room: string, home: string,
 *   text: string, words: string, bot: boolean, mod: boolean, known: boolean}} `room` = the chat it was read in (ids,
 *   like `home` and `user`); `text` = without "/me" and without the name of whom it answers; `words` = the same
 *   without emotes; `known` = this chat knows them: moderators, VIPs, subscribers
 */
export function chatMessage({ tags, from, params }) {
  const said = params[1] ?? "";
  const line = said.startsWith(ME) ? said.slice(ME.length).replace("\u0001", "") : said;
  // in a copy, `badges` are those of the other channel
  const badges = (tags["source-room-id"] ? tags["source-badges"] : tags.badges) ?? "";
  const wears = (badge) => badges.split(",").some((b) => b.startsWith(`${badge}/`));
  return {
    id: tags.id ?? "",
    key: tags["source-id"] || tags.id || "",
    user: tags["user-id"] ?? "",
    login: from,
    name: (tags["display-name"] || from).trim(),
    room: tags["room-id"] ?? "",
    home: tags["source-room-id"] || tags["room-id"] || "",
    text: toNobody(line),
    words: toNobody(withoutEmotes(line, tags.emotes)),
    bot: wears("bot-badge") || BOTS.has(from) || line.startsWith(MARK),
    mod: ["broadcaster", "moderator", "lead_moderator"].some(wears),
    known: ["broadcaster", "moderator", "lead_moderator", "vip", "subscriber", "founder"].some(wears),
  };
}

/**
 * Another streamer has sent their viewers over. (The same kind of line also tells of a new subscriber, and much more.)
 * Where streamers have joined their chats, everybody hears of a raid at any of them: only the one that was raided does.
 * @param {{tags: Record<string, string>}} line a USERNOTICE
 * @returns {?{user: string, login: string, name: string, many: number}} whose viewers they are, and how many; null = it
 *   is about something else, or somewhere else
 */
export function raidIn({ tags }) {
  const isElsewhere = !!tags["source-room-id"] && tags["source-room-id"] !== tags["room-id"];
  const login = tags["msg-param-login"] || "";
  if (tags["msg-id"] !== "raid" || isElsewhere || !login) return null;
  const many = Math.max(0, Math.round(Number(tags["msg-param-viewerCount"]) || 0));
  return { user: tags["user-id"] ?? "", login, name: (tags["msg-param-displayName"] || login).trim(), many };
}

/**
 * How a chat is set, as far as this line tells: after the first ROOMSTATE only what has changed is sent.
 * @param {Record<string, string>} tags
 * @returns {{id?: string, emotesOnly?: boolean, subsOnly?: boolean, followers?: number, slow?: number, unique?: boolean}}
 *   followers: -1 = everybody may write, otherwise for how many minutes somebody has to have followed; slow: seconds
 */
export function chatModes(tags) {
  const modes = {};
  if (tags["room-id"]) modes.id = tags["room-id"];
  if ("emote-only" in tags) modes.emotesOnly = tags["emote-only"] === "1";
  if ("subs-only" in tags) modes.subsOnly = tags["subs-only"] === "1";
  if ("followers-only" in tags) modes.followers = Number(tags["followers-only"]);
  if ("slow" in tags) modes.slow = Number(tags.slow);
  if ("r9k" in tags) modes.unique = tags.r9k === "1";
  return modes;
}
