/* ====================================================================
   RECAP MINIGAME — Trim the Tree (Christmas Edition)
   --------------------------------------------------------------------
   Everyone decorates one big fir. Baubles in a player's colour stand for
   that player's share of all points: the ones from earlier rounds already
   hang, this round's fly over from the avatar one by one. When the last
   one is up, the star lights. The leader's baubles go up last.
   ==================================================================== */

import { useEffect } from "react";
import { Avatar } from "../ui.jsx";
import Ornament from "../xmas/Ornament.jsx";
import { bareTreeUri } from "../xmas/sceneryPainter.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { easeOutCubic, scoreAt, rankRecap, phaseFor, useRecapSfx } from "./recapShared.js";

/** Where baubles can hang, in % of the scene: rows that widen towards the bottom. */
const SLOTS = Array.from({ length: 8 }, (_, r) =>
  Array.from({ length: r + 2 }, (_, i) => ({
    x: 50 + ((i + 0.5) / (r + 2) - 0.5) * (7 + r * 4.6),
    y: 24 + r * 8.6 + ((i * 7 + r) % 3),
  })),
).flat();
// Handing them out in this order mixes the colours (17 shares no factor with 44).
const slotAt = (k) => SLOTS[(k * 17) % SLOTS.length];

/** One bauble in a player's colour. */
function Bauble({ color, size }) {
  return (
    <svg viewBox="0 0 7 8" width={size} height={(size * 8) / 7} shapeRendering="crispEdges" className="block">
      <path d="M3 0h1v1h-1z" fill="#fbbf24" />
      <path d="M2 1h3v1h1v1h1v3h-1v1h-1v1h-3v-1h-1v-1h-1v-3h1v-1h1z" fill={color} />
      <path d="M2 2h2v1h-1v1h-1z" fill="#fff" opacity="0.85" />
      <path d="M5 6h1v1h-1zM6 4h1v2h-1zM3 7h2v1h-2z" fill="#000" opacity="0.25" />
    </svg>
  );
}

export default function TreeTrimRecap({ entities = [], present = false, progress = 1 }) {
  const { t } = useI18n();
  const { ranked, topMoverId } = rankRecap(entities);
  const n = ranked.length;
  const perSide = Math.ceil(n / 2);
  const crowded = perSide > 5;
  const bauble = present ? 26 : 15;
  const sfx = useRecapSfx(!present);

  // Share the slots out by final score, then split each share into old and new.
  const totalTo = ranked.reduce((sum, e) => sum + Math.max(0, e.to), 0);
  let next = 0;
  let hung = 0;
  const rows = ranked.map((entity, idx) => {
    const localP = phaseFor(progress, n - 1 - idx, n);
    const mine = totalTo ? Math.round((SLOTS.length * Math.max(0, entity.to)) / totalTo) : 0;
    const count = Math.min(mine, SLOTS.length - next);
    const old = entity.to > 0 ? Math.round(count * Math.max(0, Math.min(1, entity.from / entity.to))) : 0;
    const left = idx % 2 === 0;
    const top = 16 + ((Math.floor(idx / 2) + 0.5) / perSide) * 78;
    const baubles = Array.from({ length: count }, (_, k) => {
      const slot = slotAt(next + k);
      if (k < old) return { x: `${slot.x}%`, y: slot.y, up: true };
      // one after the other, each on a little arc
      const fresh = count - old;
      const f = Math.max(0, Math.min(1, (localP * (fresh + 1.6) - (k - old)) / 1.6));
      const e = easeOutCubic(f);
      if (f >= 1) hung++;
      return {
        // it takes off from the avatar, `--home` away from that side's edge
        x: `(${left ? "var(--home)" : "100% - var(--home)"}) * ${1 - e} + ${slot.x * e}%`,
        y: top + (slot.y - top) * e - Math.sin(f * Math.PI) * 14,
        up: f >= 1,
        waiting: f <= 0,
      };
    });
    next += count;
    return { entity, left, top, baubles, score: scoreAt(entity, localP) };
  });
  useEffect(() => sfx(hung, "coin"), [hung, sfx]);
  const done = progress >= 0.98;

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border-2 border-green-400/50 bg-gradient-to-b from-[#071226] via-[#12284c] to-[#2c4f85] p-4 text-stone-100">
      <p className={`relative text-center font-pixel text-green-300 ${present ? "text-base" : "text-[10px]"}`}>
        {t("recap.tree")}
      </p>
      <div className="relative w-full [--home:10%] sm:[--home:25.4%]" style={{ height: present ? 430 : 300 }}>
        <div className="absolute inset-x-0 bottom-0 h-[7%] rounded-t-[50%] bg-[#c4d8f3]" />
        <img
          src={bareTreeUri()}
          alt=""
          draggable={false}
          className="absolute bottom-[2%] left-1/2 h-[90%] max-w-none -translate-x-1/2 [image-rendering:pixelated]"
        />
        <span
          className={`absolute left-1/2 top-[2.5%] -translate-x-1/2 transition duration-500 ${
            done ? "scale-125 drop-shadow-[0_0_18px_#fde68a]" : "opacity-60 brightness-50"
          }`}
        >
          <Ornament name="star" size={present ? 44 : 30} />
        </span>
        {/* with room to spare the names stand beside the avatars, away from the tree */}
        {rows.map(({ entity, left, top, score }) => (
          <div
            key={entity.id}
            className={`absolute flex w-[20%] -translate-y-1/2 flex-col items-center text-center sm:w-[28%] sm:gap-2.5 ${
              left ? "left-0 sm:flex-row-reverse sm:text-right" : "right-0 sm:flex-row sm:text-left"
            }`}
            style={{ top: `${top}%` }}
          >
            <Avatar
              color={entity.color}
              emoji={entity.emoji}
              name={entity.name}
              size={(present ? 46 : 32) * (crowded ? 0.7 : 1)}
              className={entity.id === topMoverId ? "ring-2 ring-amber-300" : ""}
            />
            <span className="flex min-w-0 max-w-full flex-col">
              <span
                className={`truncate font-semibold leading-tight ${present ? "text-lg" : "text-[10px] sm:text-sm"} ${
                  perSide > 3 ? "max-sm:hidden" : ""
                }`}
              >
                {entity.name}
              </span>
              <span className={`font-pixel text-green-300 ${present ? "text-base" : "text-[9px] sm:text-[11px]"}`}>
                {score}
              </span>
            </span>
          </div>
        ))}
        {rows.map(({ entity, baubles }) =>
          baubles.map(
            (b, k) =>
              !b.waiting && (
                <span
                  key={`${entity.id}-${k}`}
                  className="absolute -translate-x-1/2"
                  style={{ left: `calc(${b.x})`, top: `${b.y}%`, zIndex: b.up ? 1 : 2 }}
                >
                  <Bauble color={entity.color || "#6366f1"} size={bauble} />
                </span>
              ),
          ),
        )}
      </div>
    </div>
  );
}
