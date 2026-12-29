/* ====================================================================
   PLOT TILE — a jeopardy value as a plot in the garden
   --------------------------------------------------------------------
   A raised bed with a price sign. Every category grows its own crop, from
   seedlings in the first row to a prize exemplar in the last one. The plot
   that was just played loses its sign, its plants jump out of the soil, and
   what remains is a hole, some footprints and now and then a mole.

   There can be forty of them on a screen, so none has a loop of its own: its
   pictures are painted once and turned into data URIs (plotPainter.js,
   plotShelf.js), and all the moving is done by the stylesheet (farm.css,
   "plots").
   ==================================================================== */

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { BURST, LEANS, MOLE, paintBurst, paintHarvested, paintPlot, paintPulled } from "./plotPainter.js";
import { numberSize, plotScale } from "./plotPlan.js";
import { fromShelf, inTurn, onShelf, uriOf } from "./plotShelf.js";
import { useOutside } from "./useOutside.js";

/** How far the tiles of the board are apart, in pixels (see SIZES in ../JeopardyBoard.jsx). */
const GAP = { host: 8, tv: 12, remote: 6 };
/** How small a number may be there, and how much of the width its sign may take up. */
const NUMBER = {
  host: { least: 16, most: 0.62 },
  tv: { least: 24, most: 0.78 },
  remote: { least: 10, most: 0.78 },
};

/** The style of a painted picture. `frames` = how many are on the strip, of which one at a time is to be seen. */
function placed(art, zoom, frames = 1) {
  if (!art) return null;
  const { picture, x, y } = art;
  const [w, h] = [picture.width, picture.height];
  return {
    backgroundImage: `url(${uriOf(picture)})`,
    backgroundSize: `${w * zoom}px ${h * zoom}px`,
    left: x * zoom,
    top: y * zoom,
    width: (w / frames) * zoom,
    height: h * zoom,
  };
}

const snap = (v) => Math.round(v * window.devicePixelRatio) / window.devicePixelRatio;

/** Everything about a plot that depends on how much room there is. */
function measured(room, digits, size) {
  const dpr = window.devicePixelRatio || 1;
  const zoom = plotScale(room.h * dpr) / dpr;
  const [w, h] = [Math.round(room.w / zoom), Math.round(room.h / zoom)];
  const type = numberSize({ ...room, zoom, dpr, ...NUMBER[size] }, digits);
  return {
    sizes: { w, h, zoom, type, digits, number: type / zoom, gap: GAP[size] / zoom },
    // whole pixels of the screen, or the picture gets blurred
    frame: {
      width: w * zoom,
      height: h * zoom,
      left: snap((room.w - w * zoom) / 2),
      top: snap((room.h - h * zoom) / 2),
    },
  };
}

const planted = (key, spec) =>
  fromShelf(`planted ${key}`, () => {
    const art = paintPlot(spec);
    const { zoom, type, h } = spec;
    const { sign, rows } = art.plan;
    /** Something that sways, stretches or falls over: around the place where it stands. */
    const rooted = (part, foot, frames) =>
      part && { ...placed(part, zoom, frames), transformOrigin: `50% ${(foot - part.y) * zoom}px` };
    return {
      plan: art.plan,
      ground: placed(art.ground, zoom),
      back: rooted(art.back, rows[1] ?? rows[0], LEANS.length),
      front: rooted(art.front, rows[0], LEANS.length),
      lamp: placed(art.lamp, zoom),
      sign: rooted(art.sign, h + 1),
      // in the middle, but at a whole pixel of the screen, or the pixel font is blurred (the last row and the last
      // column of pixels are empty in all of its letters)
      number: (points) => ({
        fontSize: type,
        paddingLeft: snap((sign.w * zoom - (String(points).length - 1 / 8) * type) / 2),
        paddingTop: snap((sign.h * zoom - (7 / 8) * type) / 2),
      }),
      prize: art.prize && placed({ ...art.prize, x: art.prize.x - sign.x, y: art.prize.y - sign.y }, zoom),
    };
  });

const harvested = (key, spec) =>
  fromShelf(`harvested ${key}`, () => {
    const art = paintHarvested(spec);
    return { ground: placed(art.ground, spec.zoom), mole: placed(art.mole, spec.zoom, MOLE.length) };
  });

/** What flies through the air when a plot is opened. */
function pulled(spec, plan) {
  const { zoom, h, night } = spec;
  const plants = paintPulled(spec).map((plant, i) => ({
    ...placed(plant, zoom),
    "--i": i,
    "--roots": `${8 * zoom}px`,
    "--side": `${((i * 5) % 7) * 3 * zoom - 9 * zoom}px`,
    "--up": `${-(h * 0.8 + ((i * 3) % 5) * 3) * zoom}px`,
    "--turn": `${((i * 5) % 7) * 7 - 21}deg`,
  }));
  const strip = fromShelf(`burst ${night}`, () => paintBurst(night));
  const bursts = [...plan.front, ...plan.back.slice(-1)].map(({ x, y }) =>
    placed({ picture: strip, x: x - BURST.w / 2, y: y - BURST.h + BURST.foot }, zoom, BURST.steps),
  );
  return { plants, bursts };
}

const Pic = ({ style, className = "" }) => (
  <span className={`absolute block bg-no-repeat [image-rendering:pixelated] ${className}`} style={style} />
);

/** Everything of a plot that has not been harvested yet. */
function Planted({ look, points, opening }) {
  const leaves = opening ? "qn-plot-gone" : "";
  return (
    <>
      <Pic style={look.ground} className={leaves} />
      {!opening && look.back && <Pic style={look.back} className="qn-plot-row" />}
      {!opening && look.front && <Pic style={look.front} className="qn-plot-row" />}
      {look.lamp && <Pic style={look.lamp} className={leaves} />}
      {opening?.plants.map((style, i) => (
        <Pic key={i} style={style} className="qn-plot-jump" />
      ))}
      {opening?.bursts.map((style, i) => (
        <Pic key={i} style={style} className="qn-plot-burst" />
      ))}
      <span
        className={`absolute block bg-no-repeat [image-rendering:pixelated] ${opening ? "qn-plot-tip" : "qn-plot-sign"}`}
        style={look.sign}
      >
        <span
          className="block text-left font-pixel leading-none whitespace-nowrap text-[#4a2814]"
          style={look.number(points)}
        >
          {points}
        </span>
        {look.prize && <Pic style={look.prize} />}
      </span>
    </>
  );
}

/** What there is until a plot has been painted: a bed, and what it is worth. */
const Bare = ({ frame, type, children }) => (
  <span
    className="absolute flex items-center justify-center bg-[#8a5a35] font-pixel leading-none text-[#fff4d8] shadow-[inset_0_0_0_2px_#53301a]"
    style={{ ...frame, fontSize: type }}
  >
    {children}
  </span>
);

/**
 * @param {object} props
 * @param {number} props.points
 * @param {boolean} props.used
 * @param {boolean} props.opening The tile that was just played.
 * @param {number} props.ci Column.
 * @param {number} props.qi Row.
 * @param {number} [props.turn] When it is this tile's turn to pop up: they are painted in the same order.
 * @param {number} [props.rows] How many rows the board has: the crops in the last one are the biggest.
 * @param {number} [props.digits] How long the longest number on the board is, so that all signs are the same size.
 * @param {"host"|"tv"|"remote"} props.size
 */
export default function PlotTile({ points, used, opening, ci, qi, turn = 0, rows = 5, digits = 0, size }) {
  const box = useRef(null);
  const [room, setRoom] = useState(null);
  const [art, setArt] = useState(null);
  const { night, season } = useOutside();
  useLayoutEffect(() => {
    const measure = () => {
      const { offsetWidth: w, offsetHeight: h } = box.current;
      setRoom((old) => (old?.w === w && old.h === h ? old : w && h ? { w, h } : null));
    };
    measure();
    const eye = new ResizeObserver(measure);
    eye.observe(box.current);
    return () => eye.disconnect();
  }, []);

  const long = Math.max(digits, String(points).length);
  const place = useMemo(() => room && measured(room, long, size), [room, long, size]);
  useLayoutEffect(() => {
    if (!place) return;
    const spec = { ci, qi, rows, night, season, ...place.sizes };
    const key = Object.values(spec).join(" ");
    const paint = () => {
      const soil = used && harvested(key, spec);
      const look = (!used || opening) && planted(key, spec);
      setArt({ frame: place.frame, soil, look, flying: used && opening ? pulled(spec, look.plan) : null });
    };
    // the one that everybody looks at doesn't wait, and what is there already needn't
    if (opening || onShelf(`${used ? "harvested" : "planted"} ${key}`)) return paint();
    return inTurn(paint, turn);
  }, [place, ci, qi, rows, night, season, used, opening, turn]);

  return (
    <span ref={box} className="qn-plot pointer-events-none absolute inset-0" style={{ "--ci": ci, "--qi": qi }}>
      {art ? (
        <span className="absolute" style={art.frame}>
          {art.soil && <Pic style={art.soil.ground} />}
          {art.soil?.mole && <Pic style={art.soil.mole} className="qn-plot-mole" />}
          {art.look && <Planted look={art.look} points={points} opening={art.flying} />}
        </span>
      ) : (
        place && (
          <Bare frame={place.frame} type={place.sizes.type}>
            {!used && points}
          </Bare>
        )
      )}
    </span>
  );
}
