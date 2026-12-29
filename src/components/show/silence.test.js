import { afterEach, expect, it, vi } from "vitest";
import { silence } from "./silence.js";

afterEach(() => vi.unstubAllGlobals());

it("plays ten seconds of nothing, over and over, and calls them Quiz Night", async () => {
  const told = [];
  const files = [];
  const session = {};
  vi.stubGlobal("navigator", { mediaSession: session });
  vi.stubGlobal("MediaMetadata", Object);
  vi.stubGlobal("URL", { createObjectURL: (file) => `blob:${files.push(file)}` });
  vi.stubGlobal(
    "Audio",
    class {
      constructor(url) {
        told.push(url);
      }
      play = async () => void told.push(`play${this.loop ? ", again and again" : ""}`);
      pause = () => void told.push("pause");
    },
  );
  silence(false); // (there is nothing yet that could stop)
  silence(true);
  silence(true);
  silence(false);
  expect(told).toEqual(["blob:1", "play, again and again", "play, again and again", "pause"]);
  expect(session.metadata.title).toBe("Quiz Night");

  const file = await files[0].arrayBuffer();
  const [text, number] = [(at) => String.fromCharCode(...new Uint8Array(file, at, 4)), new DataView(file)];
  expect([0, 8, 12, 36].map(text)).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
  expect([4, 24, 28, 40].map((at) => number.getUint32(at, true))).toEqual([80036, 8000, 8000, 80000]);
  expect([20, 22, 32, 34].map((at) => number.getUint16(at, true))).toEqual([1, 1, 1, 8]);
  expect([file.byteLength, new Set(new Uint8Array(file, 44))]).toEqual([80044, new Set([128])]);
});
