/* ====================================================================
   RECAP MINIGAME — Sleigh Ride (Christmas Edition)
   --------------------------------------------------------------------
   One lane per entity: a reindeer pulls each avatar's sleigh from its
   start-of-round score to its end-of-round score (as a % of the leader)
   past snowy firs. Whoever reaches the chimney drops off a present; the
   leader's sleigh sets off last. Lanes in final-standings order.
   ==================================================================== */

import { useEffect } from "react";
import { Avatar } from "../ui.jsx";
import { pixelUri } from "../pixelArt.js";
import { CHIMNEY, EMPTY_SLEIGH, PINES, REINDEER } from "../xmas/art.js";
import Ornament from "../xmas/Ornament.jsx";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { scoreAt, rankRecap, phaseFor, useRecapSfx } from "./recapShared.js";

const STARS = Array.from({ length: 24 }, (_, i) => ({
  top: (i * 43) % 70,
  left: (i * 29) % 100,
  delay: ((i * 23) % 16) / 10,
}));

/** A pixel drawing at a whole-number zoom, so every pixel stays square. */
function Sprite({ rows, zoom, className = "", style }) {
  return (
    <img
      src={pixelUri(rows)}
      alt=""
      draggable={false}
      className={`max-w-none shrink-0 [image-rendering:pixelated] ${className}`}
      style={{ width: rows[0].length * zoom, height: rows.length * zoom, ...style }}
    />
  );
}

export default function SleighRideRecap({ entities = [], present = false, progress = 1 }) {
  const { t } = useI18n();
  const { ranked, topMoverId, maxTo } = rankRecap(entities);
  const n = ranked.length;
  const zoom = present && n <= 8 ? 3 : 2; // more lanes than that only fit a TV at the small size
  const laneH = 24 * zoom;
  const team = (EMPTY_SLEIGH[0].length + REINDEER[0][0].length + 2) * zoom; // sleigh + reindeer
  const chimneyW = CHIMNEY[0].length * zoom;
  const gallop = Math.floor(progress * 48);
  const sfx = useRecapSfx(!present);
  useEffect(() => sfx(Math.floor(progress * 11), "jingle"), [progress, sfx]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border-2 border-sky-300/50 bg-gradient-to-b from-[#0a1734] to-[#1d3b69] p-4 text-stone-100">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {STARS.map((s, i) => (
          <span
            key={i}
            className="qn-twinkle absolute h-0.5 w-0.5 bg-white"
            style={{ top: `${s.top}%`, left: `${s.left}%`, animationDelay: `${s.delay}s`, opacity: 0.7 }}
          />
        ))}
      </div>
      <p className={`relative mb-3 text-center font-pixel text-sky-200 ${present ? "text-base" : "text-[10px]"}`}>
        {t("recap.sleigh")}
      </p>
      <div className="relative space-y-2">
        {ranked.map((entity, idx) => {
          const localP = phaseFor(progress, n - 1 - idx, n);
          const score = scoreAt(entity, localP);
          const share = Math.max(0, Math.min(1, score / maxTo));
          const moving = localP > 0 && localP < 1 && entity.to !== entity.from;
          const home = localP >= 1 && share >= 1;
          const bob = moving ? Math.sin(progress * 60 + idx) * zoom * 0.6 : 0;
          return (
            <div
              key={entity.id}
              className={`flex items-center gap-2 rounded-lg border pl-2 ${
                entity.id === topMoverId ? "border-amber-300/70 bg-amber-300/10" : "border-white/10 bg-white/5"
              }`}
            >
              <div className={present ? "w-32" : "w-20"}>
                <p className={`truncate font-semibold ${present ? "text-base" : "text-xs"}`}>{entity.name}</p>
                <p className={`font-pixel text-sky-200 ${present ? "text-base" : "text-[10px]"}`}>{score}</p>
              </div>
              <div className="relative min-w-0 flex-1 overflow-hidden rounded-r-lg" style={{ height: laneH }}>
                {/* the countryside rushes by while the sleigh is moving */}
                <div
                  className="absolute inset-x-0 opacity-60 [image-rendering:pixelated]"
                  style={{
                    bottom: 3 * zoom,
                    height: PINES.length * zoom,
                    background: `url("${pixelUri(PINES)}") repeat-x`,
                    backgroundSize: `${PINES[0].length * zoom}px 100%`,
                    backgroundPositionX: -Math.round(localP * 60 + idx * 13) * zoom,
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 bg-[#c4d8f3]" style={{ height: 3 * zoom }} />
                <Sprite rows={CHIMNEY} zoom={zoom} className="absolute right-0" style={{ bottom: 2 * zoom }} />
                {home && (
                  <span
                    className="qn-pop absolute"
                    style={{ right: chimneyW / 2 - 4.5 * zoom, bottom: (CHIMNEY.length + 1) * zoom }}
                  >
                    <Ornament name="gift" size={9 * zoom} />
                  </span>
                )}
                <div
                  className="absolute flex items-end"
                  style={{
                    left: `calc(${share} * (100% - ${team + chimneyW}px))`,
                    bottom: 2 * zoom,
                    transform: `translateY(${bob}px)`,
                  }}
                >
                  <span className="relative">
                    <span className="absolute" style={{ left: 2 * zoom, bottom: 5 * zoom }}>
                      <Avatar color={entity.color} emoji={entity.emoji} name={entity.name} size={11 * zoom} />
                    </span>
                    <Sprite rows={EMPTY_SLEIGH} zoom={zoom} className="relative" />
                  </span>
                  <Sprite
                    rows={REINDEER[moving ? (gallop + idx) % 2 : 0]}
                    zoom={zoom}
                    style={{ marginLeft: 2 * zoom }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
