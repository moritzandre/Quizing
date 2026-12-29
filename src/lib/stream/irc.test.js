import { describe, it, expect } from "vitest";
import { readLine, channelOf, chatMessage, chatModes } from "./irc.js";

// The lines are the examples of Twitch's documentation (made-up people) or built like them.
const said = (tags, text) => chatMessage(readLine(`@${tags} :cara!cara@cara.tmi.twitch.tv PRIVMSG #anna :${text}`));

describe("readLine", () => {
  it("takes a message apart", () => {
    const line = readLine(
      "@badge-info=;badges=turbo/1;color=#0D4200;display-name=ronni;emotes=25:0-4,12-16/1902:6-10;id=b34ccfc7;mod=0;room-id=1337;user-id=1337;user-type=global_mod :ronni!ronni@ronni.tmi.twitch.tv PRIVMSG #ronni :Kappa Keepo Kappa",
    );
    expect(line).toMatchObject({ from: "ronni", command: "PRIVMSG", params: ["#ronni", "Kappa Keepo Kappa"] });
    expect(line.tags).toMatchObject({ emotes: "25:0-4,12-16/1902:6-10", "badge-info": "", "room-id": "1337" });
  });

  it("undoes what is escaped in the tags", () => {
    const { tags } = readLine("@a=x\\sy\\:z\\\\;b=;c;d=1=2;e=end\\ :n!n@n PRIVMSG #c :hi");
    expect({ ...tags }).toEqual({ a: "x y;z\\", b: "", c: "", d: "1=2", e: "end" });
  });

  it("finds the text, with colons in it, or without the colon in front", () => {
    expect(readLine(":n!n@n PRIVMSG #c :hi :) there").params).toEqual(["#c", "hi :) there"]);
    expect(readLine(":n!n@n PRIVMSG #c hi").params).toEqual(["#c", "hi"]);
    expect(readLine("PING :tmi.twitch.tv")).toMatchObject({ command: "PING", params: ["tmi.twitch.tv"] });
  });

  it("can't be fooled by a tag with a special name, nor by half a line", () => {
    expect(readLine("@__proto__=x;constructor=y :n!n@n PRIVMSG #c :hi").tags.__proto__).toBe("x");
    for (const line of ["", "@", ":", "@a=b", ":only", "   "]) expect(() => readLine(line)).not.toThrow();
  });
});

describe("channelOf", () => {
  it("understands whatever people paste", () => {
    for (const text of [
      "some_name",
      "Some_Name",
      "@Some_Name",
      "#some_name ",
      "twitch.tv/some_name",
      "https://www.twitch.tv/Some_Name?x=1",
      "http://m.twitch.tv/some_name/",
      "https://www.twitch.tv/popout/some_name/chat?popout=",
      "https://www.twitch.tv/some_name/about",
      "https://www.twitch.tv/moderator/Some_Name",
      "https://www.twitch.tv/popout/moderator/some_name/chat",
      "https://www.twitch.tv/embed/some_name/chat?parent=localhost",
      "https://dashboard.twitch.tv/u/some_name/stream-manager",
      "https://player.twitch.tv/?channel=Some_Name&parent=localhost",
      "https://de.twitch.tv/some_name",
      "https://www.twitch.tv/some_name/video/123",
    ])
      expect([text, channelOf(text)]).toEqual([text, "some_name"]);
  });

  it("says so if it is no channel", () => {
    for (const text of [
      "",
      "  ",
      "some name",
      "https://example.com/some_name",
      "https://www.twitch.tv/",
      "https://www.twitch.tv/directory/category/some_game",
      "https://www.twitch.tv/videos/123456789",
      "https://www.twitch.tv/moderator",
      "https://clips.twitch.tv/SomeFunnyClip",
      "https://dashboard.twitch.tv/stream-manager",
      "a",
      "x".repeat(26),
      "ä_ö",
      null,
      undefined,
      {},
    ])
      expect([text, channelOf(text)]).toEqual([text, ""]);
  });
});

describe("chatMessage", () => {
  it("knows who has written what, and where", () => {
    const m = said("badges=moderator/1,subscriber/12;display-name=Cara;id=m1;room-id=5;user-id=7", "B");
    expect(m).toEqual({
      id: "m1",
      key: "m1",
      user: "7",
      login: "cara",
      name: "Cara",
      room: "5",
      home: "5",
      text: "B",
      words: "B",
      bot: false,
      mod: true,
      known: true,
    });
  });

  it("recognizes a copy from a joined chat, with the badges of the chat it came from", () => {
    const copy = said(
      "badges=;id=m2;room-id=9;source-id=m1;source-room-id=5;source-badges=lead_moderator/1;user-id=7",
      "B",
    );
    expect(copy).toMatchObject({ id: "m2", key: "m1", room: "9", home: "5", mod: true });
    // the badges of the other channel say nothing; somebody without any has no tag for them at all
    const plain = said("badges=moderator/1;id=m3;room-id=9;source-id=m1;source-room-id=5;user-id=7", "B");
    expect(plain.mod).toBe(false);
  });

  it("takes off /me, and the name of whom somebody answers", () => {
    expect(said("id=1", "\u0001ACTION @Anna_1 2\u0001").text).toBe("2");
    expect(said("id=1", "@Anna_1 b").text).toBe("b");
    expect(said("id=1", "mail@example.com b").text).toBe("mail@example.com b");
  });

  it("leaves out Twitch's emotes, whose places are counted in whole characters", () => {
    expect(said("id=1;emotes=425618:2-4", "B LUL").words.trim()).toBe("B");
    expect(said("id=1;emotes=25:0-4/9:8-9", "Kappa c <3").words.trim()).toBe("c");
    expect(said("id=1;emotes=425618:2-4", "😀 LUL").words.trim()).toBe("😀");
    expect(said("id=1;emotes=emotesv2_ab12:8-10", "@Anna b LUL")).toMatchObject({ text: "b LUL", words: "b    " });
  });

  it("knows bots that say so, what the app has written itself, and copes with a message without anything", () => {
    expect(said("id=1;badges=bot-badge/1", "hello").bot).toBe(true);
    expect(said("id=1;badges=broadcaster/1", "[Quiz-Bot] Round 2 of 6: Music").bot).toBe(true);
    expect(said("id=1;badges=broadcaster/1", "Quiz-Bot is typing").bot).toBe(false);
    expect(chatMessage(readLine("PRIVMSG"))).toMatchObject({ id: "", key: "", user: "", name: "", text: "" });
  });

  it("knows the usual bots, which hardly ever say that they are one", () => {
    const from = (login) => chatMessage(readLine(`@id=1;user-id=9 :${login}!${login}@x PRIVMSG #mira_plays :5`)).bot;
    expect(
      ["nightbot", "streamelements", "streamlabs", "wizebot", "tipeeebot"].filter((login) => !from(login)),
    ).toEqual([]);
    expect(["anna", "nightbot_fan", "bot"].filter(from)).toEqual([]);
  });
});

describe("chatModes", () => {
  it("tells how a chat is set", () => {
    const line =
      "@emote-only=0;followers-only=10;r9k=1;room-id=12345678;slow=30;subs-only=0 :tmi.twitch.tv ROOMSTATE #bar";
    expect(chatModes(readLine(line).tags)).toEqual({
      id: "12345678",
      emotesOnly: false,
      subsOnly: false,
      followers: 10,
      slow: 30,
      unique: true,
    });
  });

  it("only mentions what this line mentions", () => {
    expect(chatModes(readLine("@slow=10 :tmi.twitch.tv ROOMSTATE #dallas").tags)).toEqual({ slow: 10 });
    expect(chatModes(readLine("@followers-only=-1 :tmi.twitch.tv ROOMSTATE #dallas").tags)).toEqual({ followers: -1 });
  });
});
