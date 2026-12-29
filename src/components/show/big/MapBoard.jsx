/* ====================================================================
   WHERE IN THE WORLD IS THAT? (for viewers)
   --------------------------------------------------------------------
   Nobody can tap a map in a chat. While a chat plays, there is a ruler around
   the world with letters and figures that can be read on a phone. When the
   answer is out, it goes, and the map flies to where everybody had guessed.
   ==================================================================== */

import { Fragment, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { MapPin } from "lucide-react";
import { writeNumber } from "../../../lib/guess.js";
import { mapillaryEmbedUrl } from "../../../lib/model.js";
import { GRID } from "../../../lib/stream/mapGrid.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Avatar } from "../../ui.jsx";
import Glide from "../../Glide.jsx";
import LeafletMap from "../../LeafletMap.jsx";
import MapillaryEmbed from "../../MapillaryEmbed.jsx";
import Ask from "./Ask.jsx";
import { ROWS, SHAPE } from "./atlas.js";
import Fit from "./Fit.jsx";
import Plates from "./Plates.jsx";
import Solution from "./Solution.jsx";
import { mapSizes } from "./sizes.js";

/** From here on the question has enough width beside the map. */
const BESIDE = 2.3;

/** The same object as before, as long as the same is in it. (Every message of the host brings new ones.) */
function useSame(value) {
  const kept = useRef(value);
  if (JSON.stringify(kept.current) !== JSON.stringify(value)) kept.current = value;
  return kept.current;
}

const spot = () => document.createElement("div");

/** Room around what there is on the map, in rem. (Leaflet counts in pixels of this window.) */
const margin = (top, side, bottom) => {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return { top: top * rem, right: side * rem, bottom: bottom * rem, left: side * rem };
};
const RULER = { high: 2.375, wide: 2.25 }; // rem
const PIN = 5;

/** Letters above, figures at both sides, on the colour of whatever a chat can type. */
function Ruler({ gone }) {
  const tone = (i) => (i % 2 ? "bg-[color-mix(in_oklab,var(--key)_84%,white)]" : "bg-(--key)");
  const cell = "flex min-h-0 min-w-0 items-center justify-center pt-[0.12em]";
  return (
    <div
      aria-hidden
      data-type="label"
      className={`absolute inset-0 grid text-[min(2.125rem,calc((100cqw-5rem)/24*1.14))] leading-none text-white transition-opacity duration-500 ${gone ? "opacity-0" : ""}`}
      style={{
        gridTemplateColumns: `${RULER.wide}rem repeat(${GRID.columns.length}, minmax(0, 1fr)) ${RULER.wide}rem`,
        gridTemplateRows: `${RULER.high}rem ${ROWS.map((high) => `minmax(0, ${high.toFixed(4)}fr)`).join(" ")}`,
      }}
    >
      <span className={tone(1)} />
      {[...GRID.columns].map((letter, i) => (
        <span key={letter} className={`${cell} ${tone(i)}`}>
          {letter}
        </span>
      ))}
      <span className={tone(0)} />
      {ROWS.map((_, i) => (
        <Fragment key={i}>
          <span className={`${cell} ${tone(i)}`}>{i + 1}</span>
          <span style={{ gridColumn: `span ${GRID.columns.length}` }} />
          <span className={`${cell} ${tone(i + 1)}`}>{i + 1}</span>
        </Fragment>
      ))}
    </div>
  );
}

/** @param {import("./BigQuestion.jsx").Body} props */
export default function MapBoard({ q, qKey, now, revealed, reveal, voices, chats, labels, shape, again }) {
  const { t, lang } = useI18n();
  const beside = shape >= BESIDE;
  const board = chats || now?.show?.ask?.phase === "map";
  const street = mapillaryEmbedUrl(q.street) ? q.street : "";
  // whoever plays without a chat has a map on the phone: for them, the street is what counts
  const walk = street && !board && !revealed;
  const place = useSame(reveal?.answer?.lat != null ? reveal.answer : null);
  const tips = useSame(reveal?.guesses ?? []);
  // Leaflet says where they are, React draws them.
  const [pin, faces] = useMemo(() => [place && spot(), tips.map(spot)], [place, tips]);
  const answer = useMemo(() => (place ? { lat: place.lat, lng: place.lng, face: pin } : undefined), [place, pin]);
  const guesses = useMemo(() => tips.map((tip, i) => ({ ...tip, face: faces[i] })), [tips, faces]);
  const near = voices.filter((one) => one.off != null);
  const caption = beside && place?.name;
  return (
    <Fit sizes={mapSizes(beside)} again={again}>
      <div
        className="flex min-h-0 flex-1 flex-col gap-4 [container-type:size] group-data-side/fit:flex-row group-data-side/fit:gap-8"
        style={{ "--shape": SHAPE }}
      >
        <Glide className="flex shrink-0 gap-5 group-data-side/fit:order-2 group-data-side/fit:min-w-0 group-data-side/fit:flex-1 group-data-side/fit:flex-col group-data-side/fit:justify-center">
          <Ask
            key="ask"
            text={q.q}
            labels={labels}
            answer={beside ? null : place?.name || null}
            className="min-w-0 flex-1 group-data-side/fit:flex-none"
          />
          {street && board && (
            <div
              key="street"
              className="qn-arrive relative min-h-52 w-[44%] shrink-0 overflow-hidden rounded-[1.75rem] border-4 border-white group-data-side/fit:w-auto group-data-side/fit:flex-1 dark:border-stone-700"
            >
              <MapillaryEmbed street={street} className="absolute inset-0 h-full" />
            </div>
          )}
        </Glide>
        <div className="qn-atlas-place">
          <div className="qn-atlas relative">
            <div
              data-loose
              className="qn-atlas-map absolute inset-0 isolate overflow-hidden rounded-[1.75rem] border-4 border-white dark:border-stone-700"
            >
              {walk ? (
                <MapillaryEmbed street={street} className="absolute inset-0 h-full" />
              ) : (
                <LeafletMap
                  key={qKey}
                  answer={answer}
                  guesses={guesses}
                  showLines={revealed}
                  tileLayer={q.tileLayer}
                  grid={board && !revealed}
                  margin={
                    revealed
                      ? margin(PIN + (caption ? 6.75 : 0.5), 3, near.length ? 5.75 : 1.5)
                      : margin(RULER.high, RULER.wide, 0)
                  }
                  className="h-full w-full"
                />
              )}
              {board && <Ruler gone={revealed} />}
            </div>
            {caption && <Solution text={caption} className="absolute! inset-x-4 top-3 w-fit" />}
            {near.length > 0 && (
              <Plates
                voices={near}
                says={(one) => t("show.stage.km", { n: writeNumber(Math.round(one.off), lang) })}
                faces={!beside}
                className="absolute! inset-x-3 bottom-3 [--names:1]"
              />
            )}
          </div>
        </div>
      </div>
      {pin &&
        createPortal(
          <span className="qn-drop absolute bottom-0 left-0 -translate-x-1/2" style={{ "--after": "0.5s" }}>
            <MapPin
              className="size-20 fill-emerald-500 text-white drop-shadow-[0_3px_3px_rgb(0_0_0/0.6)]"
              strokeWidth={1.6}
            />
          </span>,
          pin,
        )}
      {faces.map((el, i) => {
        const tip = tips[i];
        const who = voices.find((one) => one.name === tip.label) ?? { name: tip.label ?? "" };
        return createPortal(
          <span
            className="qn-drop absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center"
            style={{ "--i": i, "--after": "1s" }}
          >
            <Avatar name={who.name} emoji={who.emoji} color={tip.color} size="3.25rem" />
            <span className="h-3 w-1.5 rounded-b-full" style={{ background: tip.color || "#78716c" }} />
          </span>,
          el,
          i,
        );
      })}
    </Fit>
  );
}
