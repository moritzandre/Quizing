import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MorphImage from "./MorphImage.jsx";

/* A hidden picture on a page that has been loaded anew in the middle of the question: it is there before the edition's own
   frame. */

const edition = vi.hoisted(() => ({ arrive: null }));
vi.mock("./space/kit.jsx", () => new Promise((ok) => (edition.arrive = ok)));

const nothing = () => {};
const listens = { addEventListener: nothing, removeEventListener: nothing };
const page = {
  ...listens,
  ...{ nodeType: 9, activeElement: null, defaultView: { HTMLIFrameElement: class {} } },
  createElement: (name) => new Part(name),
};

/** As much of an element as React needs to put it into a page, and of a canvas to paint on it. */
class Part {
  nodeType = 1;
  ownerDocument = page;
  style = {};
  inside = [];
  painted = 0;
  constructor(name) {
    Object.assign(this, listens, { nodeName: name, tagName: name, setAttribute: nothing, removeAttribute: nothing });
  }
  appendChild(part) {
    this.inside.push(part);
  }
  insertBefore(part, next) {
    this.inside.splice(this.inside.indexOf(next), 0, part);
  }
  removeChild(part) {
    this.inside.splice(this.inside.indexOf(part), 1);
  }
  getContext() {
    return { drawImage: () => this.painted++ };
  }
  /** The only one of that name in it. */
  find(name) {
    return this.nodeName === name ? this : this.inside.map((part) => part.find(name)).find(Boolean);
  }
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", { ...listens });
  vi.stubGlobal("document", page);
  vi.stubGlobal(
    "Image",
    class {
      width = 40;
      height = 30;
      decode = () => Promise.resolve();
      set src(_) {
        queueMicrotask(() => this.onload());
      }
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

it("is painted in the edition's frame, too, when that only comes later", async () => {
  const body = new Part("body");
  const root = createRoot(body);
  await act(async () => root.render(createElement(MorphImage, { url: "house.png", effect: "pixelate" })));
  const before = body.find("canvas");
  expect(before.painted).toBe(1);

  await act(async () => {
    edition.arrive({ PictureStage: ({ children }) => createElement("section", null, children) });
    await vi.dynamicImportSettled();
  });
  const after = body.find("section").find("canvas");
  expect(after).not.toBe(before);
  expect(after.painted).toBe(1);
  await act(async () => root.unmount());
});
