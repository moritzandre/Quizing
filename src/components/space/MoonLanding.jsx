/* ====================================================================
   MOON LANDING — first to buzz, first on the moon
   --------------------------------------------------------------------
   What the phone of the fastest finger shows: an astronaut who has just put
   up the number one, and can't stop jumping about it.
   ==================================================================== */

import { useEffect, useRef } from "react";
import { playCanvas } from "../scene/playCanvas.js";
import { TAU, box, clamp, pick, rasterise, seeded } from "../scene/pixelTools.js";
import { ASTRONAUT, COSMIC } from "./art.js";

const W = 72;
const H = 62;
const ART = 3; // screen pixels per art pixel
const GROUND = 42; // where the moon's top is

// Waving in a wind that isn't there.
// prettier-ignore
const FLAGS = [
  ["YYYYYY      ", "YYYOYYYYYYYY", "YYOOYYYYYYYY", "YYYOYYYYYYYY", "YYYOYYYYYYYY", "YYOOOYYYYYYY", "YYYYYYYYYYYY", "      YYYYYY"],
  ["      YYYY  ", "YYYOYYYYYYYY", "YYOOYYYYYYYY", "YYYOYYYYYYYY", "YYYOYYYYYYYY", "YYOOOYYYYYYY", "YYYYYYYYYYYY", "YYYYYY    YY"],
];
const MOON = ["#ffffff", "#e6e3f7", "#c3bee0", "#9690c0"];

const DEEP = 18; // … and how far it reaches down in the middle

const groundAt = (x) => GROUND + ((x - W / 2) / W) ** 2 * 26;

function playLanding(canvas) {
  const paint = (rows) => rasterise(rows, COSMIC);
  const flags = FLAGS.map(paint);
  const hero = { stand: paint(ASTRONAUT.stand), jump: paint(ASTRONAUT.jump) };
  const random = seeded(5);
  const stars = Array.from({ length: 26 }, () => ({ x: random() * W, y: random() * 36, phase: random() * TAU }));
  const craters = [
    [15, 50, 5],
    [37, 53, 6],
    [58, 50, 4],
  ];

  return playCanvas(
    canvas,
    W,
    H,
    (ctx, t) => {
      ctx.fillStyle = "#ffffff";
      for (const s of stars) {
        ctx.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.6 + s.phase));
        ctx.fillRect(s.x, s.y, 1, 1);
      }
      ctx.globalAlpha = 1;
      for (let x = 0; x < W; x++) {
        const f = (x - W / 2) / (W / 2);
        const top = Math.round(groundAt(x));
        const bottom = GROUND + 5 + (DEEP - 5) * Math.sqrt(Math.max(0, 1 - f * f * 1.1));
        for (let y = top; y < bottom; y++) box(ctx, x, y, 1, 1, pick(MOON, (y - top) / DEEP + 0.12 + f * 0.2, x, y));
      }
      ctx.fillStyle = "#a7a1cc";
      for (const [x, y, r] of craters) {
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.38, 0, 0, TAU);
        ctx.fill();
      }
      // the pole is rammed into the ground at the start
      const ram = clamp(t / 0.25, 0, 1);
      const foot = groundAt(45) + 2;
      const y = foot - 24 - (1 - ram) * 14;
      box(ctx, 45, y, 1, 24, "#e3e6fb");
      ctx.drawImage(flags[Math.floor(t * 3) % 2], 46, y + 1);
      // hop, hop
      const f = (t % 0.95) / 0.95;
      const air = f < 0.82 ? Math.sin((f / 0.82) * Math.PI) : 0;
      const x = 23 + Math.sin(t * 1.1) * 4;
      ctx.globalAlpha = 0.3;
      box(ctx, x + 2, groundAt(x + 5) + 1, 8 - air * 3, 1, "#2b2a5c");
      ctx.globalAlpha = 1;
      const pose = air > 0.05 ? hero.jump : hero.stand;
      ctx.drawImage(pose, x, groundAt(x + 5) - 12 - air * 15);
    },
    { sub: 3, still: 0.4 },
  );
}

export default function MoonLanding() {
  const canvas = useRef(null);
  useEffect(() => playLanding(canvas.current), []);
  return (
    <div aria-hidden className="qn-moon qn-pop mx-auto mb-4" style={{ width: W * ART, height: H * ART }}>
      <canvas ref={canvas} className="h-full w-full [image-rendering:pixelated]" />
    </div>
  );
}
