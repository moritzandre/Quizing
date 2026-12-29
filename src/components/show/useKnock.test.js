import { useEffect, useState } from "react";
import { describe, expect, it } from "vitest";
import { using } from "../noPage.js";
import { useKnock } from "./useKnock.js";

const lock = { id: "me", word: () => "brave otter" };
const MIA = { name: "Mia", channel: "mia_live" };

/** Somebody outside a door. `door` = what it says, `seen` = that and what there was to read, since the last time. */
async function outside() {
  const said = [];
  let read = [];
  const connRef = { current: { say: (message) => void said.push(message.type) } };
  let set;
  const it = await using(() => {
    const [door, setDoor] = useState(undefined);
    set = setDoor;
    const at = useKnock({ connRef, lock, door });
    const now = `${door ? (door.in ? "yes" : "no") : door === null ? "who?" : "…"} ${at.me.standing}`;
    useEffect(() => void read.push(now), [now]);
    return at;
  });
  return {
    it,
    said,
    door: (now) => it.act(() => set(now)),
    knock: () => it.act(() => it.now.knock(MIA)),
    leave: () => it.act(() => it.now.leave()),
    seen() {
      const all = read;
      read = [];
      return all;
    },
  };
}

describe("at the door of a show", () => {
  it("whoever asks is let in, and thrown out", async () => {
    const e = await outside();
    await e.door(null);
    expect(e.seen()).toEqual(["… null", "who? new"]);
    await e.knock();
    expect(e.seen()).toEqual(["who? waiting"]);
    expect(e.said).toEqual(["knock"]);
    expect(e.it.now.me).toMatchObject({ id: "me", name: "Mia", word: "brave otter" });
    await e.door({ in: true, role: "guest", name: "Mia", row: "me" });
    await e.door({ in: false });
    expect(e.seen()).toEqual(["yes in", "no out"]);
    await e.it.leave();
  });

  it("nobody reads that they wait once they have been turned away, and they may ask again", async () => {
    const e = await outside();
    await e.door(null);
    await e.knock();
    e.seen();
    await e.door({ in: false });
    expect(e.seen()).toEqual(["no refused"]);
    await e.knock(); // (the door still says no: that was about the last time)
    expect(e.seen()).toEqual(["no waiting"]);
    await e.door(null);
    await e.door({ in: false });
    expect(e.seen()).toEqual(["who? waiting", "no refused"]);
    await e.it.leave();
  });

  it("whoever leaves is out at once, although the door still says that they are in", async () => {
    const e = await outside();
    await e.door({ in: true, role: "guest", name: "Mia", row: "me" });
    e.seen();
    await e.leave();
    expect(e.seen()).toEqual(["yes new"]);
    expect(e.said).toEqual(["leave"]);
    await e.knock();
    expect(e.seen()).toEqual(["yes in"]);
    await e.it.leave();
  });
});
