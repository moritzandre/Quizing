import { describe, expect, it } from "vitest";
import { HOST_DEVICE, isChat } from "../../../lib/model.js";
import { withStandIns } from "./madeUp.js";

const t = (key, { name } = {}) => (key === "show.chatOf" ? `${name}'s chat` : "Chat");
const HOST = { id: HOST_DEVICE, name: "Mara" };
const chatOf = (login) => ({ id: `chat:${login}`, name: login, chat: login });
const names = (players, settings) => withStandIns(players, settings, t).map(({ name }) => name);

describe("who plays in a rehearsal", () => {
  it("brings along a chat if there is no channel yet", () => {
    expect(names([HOST], { way: "chat", channel: "" })).toEqual(["Mara", "Chat"]);
    expect(names([], { way: "host", channel: "" })).toEqual(["Chat"]);
  });

  it("brings along the chats of two guests if nobody else is there", () => {
    const settings = { way: "guests", channel: "mara" };
    const theirs = ["Mia's chat", "Ben's chat"];
    expect(names([], { way: "guests", channel: "" })).toEqual(theirs);
    expect(names([HOST, chatOf("mara")], settings)).toEqual(["Mara", "mara", ...theirs]);
    // a guest, or their chat: then nobody has to be made up
    for (const one of [{ id: "guest1", name: "Jonas" }, chatOf("jonas")]) {
      expect(names([HOST, one], settings)).toEqual(["Mara", one.name]);
    }
  });

  it("leaves everybody alone who is there", () => {
    const players = [HOST, chatOf("mara")];
    expect(withStandIns(players, { way: "chat", channel: "mara" }, t)).toBe(players);
  });

  it("makes up real players, whose chats can be asked", () => {
    const [one, other] = withStandIns([], { way: "guests", channel: "" }, t);
    for (const player of [one, other]) {
      expect(isChat(player)).toBe(true);
      expect(player.deviceIds).toEqual([player.id]);
    }
    expect(one.chat).not.toBe(other.chat);
  });
});
