/* ====================================================================
   RECAP MINIGAME — Snowman Showdown (Christmas Edition)
   --------------------------------------------------------------------
   Everyone builds a snowman, with the avatar as its head and a scarf in
   the player's colour. It starts as big as the player's start-of-round
   score; this round's points roll in as snowballs and make it grow. The
   biggest snowman wins, and the leader's is finished last.
   ==================================================================== */

import { useEffect } from "react";
import { Avatar } from "../ui.jsx";
import { pixelUri } from "../pixelArt.js";
import { PINES, SNOWBALL } from "../xmas/art.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { easeOutCubic, glyphsForDelta, rankRecap, phaseFor, useRecapSfx } from "./recapShared.js";

function Ball({ size, className = "", style }) {
  return (
    <img
      src={pixelUri(SNOWBALL)}
      alt=""
      draggable={false}
      className={`max-w-none shrink-0 [image-rendering:pixelated] ${className}`}
      style={{ width: size, height: size, ...style }}
    />
  );
}

export default function SnowmanRecap({ entities = [], present = false, progress = 1 }) {
  const { t } = useI18n();
  const { ranked, topMoverId, maxTo } = rankRecap(entities);
  const n = ranked.length;
  // six stand side by side at full size; a bigger crowd builds smaller ones, so nobody is cut off
  const fit = Math.min(1, 6 / n);
  const areaH = (present ? 330 : 220) * fit;
  const sfx = useRecapSfx(!present);

  let totalLanded = 0;
  const cols = ranked.map((entity, idx) => {
    const localP = phaseFor(progress, n - 1 - idx, n);
    const glyphs = glyphsForDelta(entity.to - entity.from, 8);
    const rolled = glyphs * easeOutCubic(localP);
    const landed = localP >= 1 ? glyphs : Math.floor(rolled);
    totalLanded += landed;
    // grows with every snowball that lands (a round without points just stays put)
    const score = glyphs
      ? Math.round(entity.from + ((entity.to - entity.from) * landed) / glyphs)
      : Math.round(entity.from + (entity.to - entity.from) * localP);
    return { entity, score, landed, coming: landed < glyphs && localP > 0 ? rolled - landed : null };
  });
  useEffect(() => sfx(totalLanded, "thud"), [totalLanded, sfx]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border-2 border-cyan-200/50 bg-gradient-to-b from-[#0a1734] via-[#234272] to-[#4a70a8] p-4 pb-3 text-stone-100">
      <p className={`relative mb-1 text-center font-pixel text-cyan-200 ${present ? "text-base" : "text-[10px]"}`}>
        {t("recap.snowman")}
      </p>
      <div
        aria-hidden
        className="absolute inset-x-0 opacity-50 [image-rendering:pixelated]"
        style={{
          bottom: present ? 74 : 56,
          height: PINES.length * 4,
          background: `url("${pixelUri(PINES)}") repeat-x`,
          backgroundSize: `${PINES[0].length * 4}px 100%`,
        }}
      />
      <div aria-hidden className="absolute inset-x-0 bottom-0 bg-[#c4d8f3]" style={{ height: present ? 76 : 58 }} />
      <div className="relative flex items-end justify-center-safe gap-1 overflow-x-auto sm:gap-3">
        {cols.map(({ entity, score, landed, coming }) => {
          const h = areaH * (0.36 + 0.56 * Math.max(0, Math.min(1, score / maxTo)));
          const belly = h * 0.46;
          const chest = h * 0.34;
          const head = h * 0.3;
          return (
            <div
              key={entity.id}
              className={`flex flex-1 flex-col items-center ${present ? "min-w-0 max-w-32" : "min-w-14 max-w-24"}`}
            >
              <div className="relative flex flex-col items-center justify-end" style={{ height: areaH + 12 }}>
                <div
                  key={landed}
                  className={`relative flex flex-col items-center ${landed ? "qn-squash" : ""}`}
                  style={{ height: h }}
                >
                  <span className="relative z-20" style={{ marginBottom: -head * 0.18 }}>
                    <Avatar
                      color={entity.color}
                      emoji={entity.emoji}
                      name={entity.name}
                      size={head}
                      className={entity.id === topMoverId ? "ring-2 ring-amber-300" : ""}
                    />
                  </span>
                  <span
                    className="relative z-10 rounded-sm shadow-[0_2px_0_0_rgb(0_0_0/0.25)]"
                    style={{ width: chest * 0.72, height: h * 0.05, background: entity.color || "#dc2626" }}
                  >
                    <span
                      className="absolute left-1/4 top-full"
                      style={{ width: h * 0.055, height: chest * 0.42, background: entity.color || "#dc2626" }}
                    />
                  </span>
                  <Ball size={chest} style={{ marginTop: -h * 0.035 }} />
                  <Ball size={belly} style={{ marginTop: -h * 0.09 }} />
                </div>
                {coming != null && (
                  <Ball
                    size={areaH * 0.12}
                    className="absolute bottom-0"
                    style={{ left: `${-34 + coming * 60}%`, transform: `rotate(${coming * 420}deg)` }}
                  />
                )}
              </div>
              <span
                className={`mt-1.5 w-full truncate text-center font-bold text-[#12284c] ${present ? "text-base" : "text-xs"}`}
              >
                {entity.name}
              </span>
              <span className={`font-pixel text-[#12284c] ${present ? "text-base" : "text-[10px]"}`}>{score}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
