/* ====================================================================
   SIGNS — what is there to be read
   --------------------------------------------------------------------
   After a right answer the harvest flies about for two seconds. All of it
   comes out from behind the signs and passes behind them: whatever somebody
   may be reading right now stays in front, wherever it is on the page.
   ==================================================================== */

import { artPixel } from "../scene/stage.js";

/** After so long (ms) we look again where they are: some are still on their way. */
const LOOK_AGAIN = 60;
/** What can be seen through more than that isn't a sign. */
const SOLID = 0.4;

let looked = -Infinity;
let boxes = [];

/** Whether an element has a ground of its own. */
function isSign(el) {
  const { backgroundColor, backgroundImage, borderImageSource } = getComputedStyle(el);
  if (backgroundImage !== "none" || borderImageSource !== "none") return true;
  const [, , , alpha = 1] = backgroundColor.match(/[\d.]+/g) ?? [0, 0, 0, 0];
  return backgroundColor !== "transparent" && +alpha >= SOLID;
}

/** Where all signs of the page are right now: the nearest ground under each text. */
function signs() {
  if (performance.now() - looked < LOOK_AGAIN) return boxes;
  looked = performance.now();
  const found = new Set();
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let text = texts.nextNode(); text; text = texts.nextNode()) {
    if (!text.data.trim()) continue;
    let el = text.parentElement;
    while (el && el !== document.body && !el.matches(".qn-app-bg") && !found.has(el) && !isSign(el))
      el = el.parentElement;
    if (el && el !== document.body && !el.matches(".qn-app-bg")) found.add(el);
  }
  boxes = [...found].map((el) => el.getBoundingClientRect()).filter((box) => box.width > 2);
  return boxes;
}

const half = (v) => Math.round(v * 2) / 2;

/**
 * The same effects, but whatever they add is drawn behind all signs.
 * @param {import("../scene/fxStage.js").Fx} fx
 * @returns {import("../scene/fxStage.js").Fx}
 */
export const behindSigns = (fx) =>
  Object.create(fx, {
    add: {
      value: (actor) =>
        fx.add((ctx, dt) => {
          const px = artPixel(window.innerWidth, window.innerHeight);
          ctx.save();
          // (one opening after the other: within a single path, two signs that overlap would cancel each other out)
          for (const { left, top, width, height } of signs()) {
            ctx.beginPath();
            ctx.rect(0, 0, fx.W, fx.H);
            ctx.rect(half(left / px), half(top / px), half(width / px), half(height / px));
            ctx.clip("evenodd");
          }
          const goesOn = actor(ctx, dt);
          ctx.restore();
          return goesOn;
        }),
    },
  });
