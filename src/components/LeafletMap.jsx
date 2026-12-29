/* ====================================================================
   LEAFLET MAP (real slippy map on keyless Esri tiles)
   --------------------------------------------------------------------
   Shows an answer pin and per-player guess markers, draws guess→answer
   lines on reveal, and calls onPick(lat, lng) when clicked (builder +
   phone pin placement). tileLayer="satellite" uses Esri World Imagery (and
   does NOT follow the light/dark theme); otherwise the light or dark gray
   canvas tracks the app theme. Optional `search` (OSM Nominatim) and
   `mapillary` (street-level link-out) overlays are builder-facing.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Search, ExternalLink, Loader2 } from "lucide-react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { isStill } from "../lib/still.js";
import { GRID, cellMiddle } from "../lib/stream/mapGrid.js";

// Keyless on purpose. Carto's basemaps, used here before, now answer every request
// with an "API KEY REQUIRED" picture (HTTP 200, so no tile error fires; seen 12/2026).
const esri = (service) => `https://server.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`;
const CANVAS = {
  attribution: "Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors",
  maxZoom: 19,
  maxNativeZoom: 16, // the canvas maps end here; Leaflet enlarges them beyond
};

/** Base layers: `urls` are stacked from bottom to top (land, then place names). */
const TILES = {
  light: { urls: [esri("Canvas/World_Light_Gray_Base"), esri("Canvas/World_Light_Gray_Reference")], options: CANVAS },
  dark: { urls: [esri("Canvas/World_Dark_Gray_Base"), esri("Canvas/World_Dark_Gray_Reference")], options: CANVAS },
  satellite: {
    urls: [esri("World_Imagery")],
    options: { attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics", maxZoom: 19 },
  },
};

const isDark = () => typeof document !== "undefined" && document.documentElement.classList.contains("dark");

const answerIcon = () =>
  L.divIcon({
    className: "",
    html: '<div style="width:18px;height:18px;border-radius:9999px;background:var(--qn-pin,#4f46e5);border:3px solid #fff;box-shadow:0 0 0 3px color-mix(in srgb,var(--qn-pin,#4f46e5) 35%,transparent)"></div>',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });

/** What a tooltip says. (Leaflet would read a string as HTML, and the names come from the phones.) */
const label = (text) => Object.assign(document.createElement("span"), { textContent: text });

/** The world as a chessboard: every other field a shade apart, letters above and below, numbers on both sides. */
function chessboard() {
  const layer = L.layerGroup();
  const half = GRID.step / 2;
  const dark = [];
  const write = (text, lat, lng, side) =>
    L.marker([lat, lng], {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: "", iconSize: null, html: `<b class="qn-map-coordinate qn-${side}">${text}</b>` }),
    }).addTo(layer);
  [...GRID.columns].forEach((column, x) => {
    for (let row = 1; row <= 9; row++) {
      const { lat, lng } = cellMiddle(column + row);
      if ((x + row) % 2)
        dark.push([
          [lat - half, lng - half],
          [lat + half, lng - half],
          [lat + half, lng + half],
          [lat - half, lng + half],
        ]);
      if (!x) [GRID.west, GRID.east].forEach((edge, i) => write(row, lat, edge, i ? "right" : "left"));
      if (row === 1) [GRID.north, GRID.south].forEach((edge, i) => write(column, edge, lng, i ? "below" : "above"));
    }
  });
  L.polygon(
    dark.map((field) => [field]),
    { className: "qn-map-board", weight: 1, interactive: false },
  ).addTo(layer);
  return layer;
}
/** The edges of the board, and how much room (px) its letters and numbers need around it (below, there are
    the sources of the map as well). */
const BOARD = L.latLngBounds([GRID.south, GRID.west], [GRID.north, GRID.east]);
const MARGIN = { top: 32, right: 32, bottom: 50, left: 32 };
const LETTER = 15; // how high the letters are at least, with some air around them
const clearOf = ({ top, right, bottom, left }) => ({
  paddingTopLeft: [left, top],
  paddingBottomRight: [right, bottom],
});

/** A wide map goes on beside the world, with the same continents again. Next to a chessboard they would only be in the way. */
const ONE_WORLD = {
  noWrap: true,
  bounds: [
    [-90, -179.9],
    [90, 179.9],
  ],
};

/** Something that is drawn by somebody else, and only has to be in the right place. */
const guest = (face, place, zIndexOffset) =>
  L.marker(place, {
    icon: L.divIcon({ className: "", iconSize: null, html: face }),
    interactive: false,
    keyboard: false,
    zIndexOffset,
  });

const round4 = (n) => Math.round(n * 1e4) / 1e4;
const wrapLng = (lng) => round4(((((lng + 180) % 360) + 360) % 360) - 180);

/**
 * @param {object} props
 * @param {{lat:number,lng:number,label?:string,face?:HTMLElement}} [props.answer] Answer/editable pin.
 * @param {Array<{lat:number,lng:number,label?:string,color?:string,face?:HTMLElement}>} [props.guesses] Guess
 *   markers. `face` = what there is to see in this place, instead of a pin, or a dot with a name.
 * @param {boolean} [props.showLines] Draw guess→answer lines and fit all into view.
 * @param {(lat:number,lng:number)=>void} [props.onPick] Click handler to place a pin.
 * @param {boolean} [props.steady] The map stays where somebody has moved it, whatever pin appears on it.
 * @param {"map"|"satellite"} [props.tileLayer] Base layer; satellite ignores the theme.
 * @param {boolean} [props.search] Show a place-search box (sets the pin via onPick).
 * @param {(name:string)=>void} [props.onSearchName] Receives a chosen place's short name.
 * @param {boolean} [props.mapillary] Show a Mapillary street-level link-out button.
 * @param {boolean} [props.grid] Show the whole world as a chessboard, for those who can only write where
 *   something is (the viewers of a stream, see lib/stream/mapGrid.js).
 * @param {{top:number,right:number,bottom:number,left:number}} [props.margin] How much room (px) there has to be
 *   around the chessboard, or around what was guessed.
 * @param {number} [props.flight] It flies to what was guessed, for so many seconds (instead of being there at once).
 * @param {string} [props.className] Sizing classes (must give the map a height).
 */
export default function LeafletMap({
  answer,
  guesses = [],
  showLines = false,
  onPick,
  steady = false,
  tileLayer = "map",
  search = false,
  onSearchName,
  mapillary = false,
  grid = false,
  margin = null,
  flight = 0,
  className = "",
}) {
  const { t } = useI18n();
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const tileRef = useRef(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const tileLayerRef = useRef(tileLayer);
  tileLayerRef.current = tileLayer;
  const didCenterRef = useRef(false); // center once on mount; don't yank the view while picking
  const freshRef = useRef(true); // a new map is where it should be at once, only later moves are to be seen
  const boardRef = useRef(null); // the chessboard, while it is on
  const onceRef = useRef(false); // it has been on: this map shows the world only once
  onceRef.current ||= grid;
  const marginRef = useRef(margin);
  marginRef.current = margin;

  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState(null);

  // Choose the base layer: satellite is theme-independent; map follows light/dark.
  const applyTile = () => {
    const map = mapRef.current;
    if (!map) return;
    const kind = tileLayerRef.current === "satellite" ? "satellite" : isDark() ? "dark" : "light";
    const key = onceRef.current ? `${kind}, once` : kind;
    // Re-add even when the key matches if the tile isn't actually on THIS map
    // (StrictMode/remount leaves a stale ref pointing at a removed map's layer).
    if (tileRef.current && tileRef.current._qnKey === key && map.hasLayer(tileRef.current)) return;
    if (tileRef.current) tileRef.current.remove();
    const { urls, options } = TILES[kind];
    const once = onceRef.current && ONE_WORLD;
    const layer = L.layerGroup(urls.map((url, i) => L.tileLayer(url, { ...options, ...once, zIndex: i + 1 })));
    layer._qnKey = key;
    layer.addTo(map);
    tileRef.current = layer;
  };

  // The whole board, as large as the map allows, and its writing as large as a field allows. (The world has a smallest size.
  // On a guest's phone even that is too high for the letters: then it is a map like any other.)
  const fitBoard = () => {
    const [map, board] = [mapRef.current, boardRef.current];
    if (!map || !board) return;
    map.fitBounds(BOARD, { ...clearOf(marginRef.current ?? MARGIN), animate: false });
    if (map.latLngToContainerPoint(BOARD.getNorthWest()).y < LETTER) {
      board.remove();
      map.setView([25, 0], 1, { animate: false });
      return;
    }
    board.addTo(map);
    const field = (256 * 2 ** map.getZoom()) / GRID.columns.length;
    elRef.current.style.setProperty("--field", `${field.toFixed(1)}px`);
  };

  // init once
  useEffect(() => {
    const map = L.map(elRef.current, { worldCopyJump: true, zoomControl: true, attributionControl: true }).setView(
      [20, 0],
      2,
    );
    // The sources stay readable, but nothing in them is a link: a finger that misses the map
    // would leave the game. On a small map they get by with one line.
    map.attributionControl.setPrefix(false);
    if (elRef.current.clientWidth < 480) map.attributionControl.getContainer().style.fontSize = "9px";
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    freshRef.current = true;
    applyTile();

    map.on("click", (e) => onPickRef.current?.(round4(e.latlng.lat), wrapLng(e.latlng.lng)));

    // swap tiles when the app theme toggles (no-op while on satellite)
    const obs = new MutationObserver(() => applyTile());
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const fitIn = () => {
      map.invalidateSize();
      fitBoard();
    };
    const tm = setTimeout(fitIn, 60);
    // Re-fit when the container resizes — the map now lives in flex layouts that
    // change height (viewport-fit screens, device rotation, mobile browser chrome).
    let ro = null;
    if (typeof ResizeObserver !== "undefined" && elRef.current) {
      ro = new ResizeObserver(fitIn);
      ro.observe(elRef.current);
    }
    return () => {
      obs.disconnect();
      if (ro) ro.disconnect();
      clearTimeout(tm);
      map.remove();
      mapRef.current = null;
      boardRef.current = null;
      tileRef.current = null; // so a remount re-adds the base layer instead of skipping it
      didCenterRef.current = false; // … and looks at the pin again (StrictMode mounts everything twice)
    };
  }, []);

  // rebuild the base layer when the tileLayer prop changes
  useEffect(() => {
    applyTile();
  }, [tileLayer]);

  // the chessboard comes and goes; the map only stops between two zoom levels while it is there
  useEffect(() => {
    const map = mapRef.current;
    if (!grid || !map) return;
    map.options.zoomSnap = 0;
    map.zoomControl.remove();
    applyTile(); // (unless it was on from the beginning)
    boardRef.current = chessboard().addTo(map);
    fitBoard();
    return () => {
      if (!boardRef.current) return; // (gone with its map)
      map.options.zoomSnap = 1;
      map.zoomControl.addTo(map);
      boardRef.current.remove();
      boardRef.current = null;
    };
  }, [grid]);

  // keep the cursor/interaction hint in sync with whether picking is enabled
  useEffect(() => {
    const el = elRef.current;
    if (el) el.style.cursor = onPick ? "crosshair" : "";
  }, [onPick]);

  // redraw markers/lines when data changes
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const pts = [];
    const ans = answer && answer.lat != null && answer.lng != null ? [answer.lat, answer.lng] : null;

    guesses
      .filter((g) => g && g.lat != null && g.lng != null)
      .forEach((g) => {
        const ll = [g.lat, g.lng];
        pts.push(ll);
        const color = g.color || "#78716c";
        if (g.face) guest(g.face, ll, 0).addTo(layer);
        else
          L.circleMarker(ll, { radius: 8, color: "#ffffff", weight: 2.5, fillColor: color, fillOpacity: 1 })
            .addTo(layer)
            .bindTooltip(label(g.label || ""), {
              permanent: true,
              direction: "top",
              offset: [0, -8],
              className: "qn-map-label",
            });
        if (showLines && ans) {
          const look = g.face
            ? { weight: 6, dashArray: "4 14", opacity: 0.95, className: "qn-map-way" }
            : { weight: 2, dashArray: "4 6", opacity: 0.6 };
          L.polyline([ll, ans], { color, ...look }).addTo(layer);
        }
      });

    if (ans) {
      pts.push(ans);
      if (answer.face) guest(answer.face, ans, 1000).addTo(layer);
      else {
        // Non-interactive while picking, so tapping the pin itself relocates it.
        const m = L.marker(ans, { icon: answerIcon(), interactive: !onPickRef.current && !!answer.label }).addTo(layer);
        if (answer.label) m.bindTooltip(label(answer.label), { permanent: true, direction: "top", offset: [0, -10] });
      }
    }

    // On reveal, frame all the points. Otherwise only center once (initial load)
    // so the view doesn't jump while the user pans or places pins.
    const move = freshRef.current ? { animate: false } : {};
    freshRef.current = false;
    if (showLines && pts.length) {
      const room = marginRef.current;
      map.options.zoomSnap = room ? 0 : 1; // (with a margin of its own, it can be exact)
      if (room) map.invalidateSize({ pan: false }); // (names that have come below it have made it lower just now)
      const how = { maxZoom: 6, ...(room && clearOf(room)), ...move };
      if (flight && !isStill()) map.flyToBounds(pts, { ...how, duration: flight });
      else map.fitBounds(L.latLngBounds(pts).pad(room ? 0 : 0.3), how);
      didCenterRef.current = true;
    } else if (!steady && !didCenterRef.current && pts.length) {
      map.setView(pts[0], Math.max(map.getZoom(), 4), move);
      didCenterRef.current = true;
    }
  }, [answer, guesses, showLines, steady, flight]);

  // Place search via the free OpenStreetMap Nominatim service (submit-driven to
  // respect the ~1 req/s usage policy; the browser sends a Referer for them).
  const runSearch = async (e) => {
    e?.preventDefault();
    const query = q.trim();
    if (!query) return;
    setBusy(true);
    setResults(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`,
        { headers: { "Accept-Language": typeof navigator !== "undefined" ? navigator.language || "en" : "en" } },
      );
      const data = await res.json();
      setResults(Array.isArray(data) ? data.slice(0, 5) : []);
    } catch {
      setResults([]);
    }
    setBusy(false);
  };
  const pickResult = (r) => {
    const lat = round4(+r.lat);
    const lng = round4(+r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    mapRef.current?.setView([lat, lng], 8);
    onPickRef.current?.(lat, lng);
    onSearchName?.(String(r.display_name || "").split(",")[0]);
    setResults(null);
    setQ("");
  };

  const openMapillary = () => {
    const c = mapRef.current?.getCenter();
    if (c) window.open(`https://www.mapillary.com/app/?lat=${c.lat}&lng=${c.lng}&z=15`, "_blank", "noopener");
  };

  // `isolate`: Leaflet stacks its layers and buttons at z-index 100 to 1000. Among themselves
  // that's fine, but on the page they would lie on top of every dialog.
  return (
    <div
      data-tiles={tileLayer}
      className={`qn-map qn-frame relative isolate w-full overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-800 ${
        tileLayer === "satellite" ? "qn-map-photo" : ""
      } ${className}`}
    >
      <div ref={elRef} role="application" aria-label={t("map.label")} className="h-full w-full" />

      {search && (
        <div className="absolute left-1/2 top-2 z-[1000] w-[min(20rem,calc(100%-1rem))] -translate-x-1/2">
          <form onSubmit={runSearch} className="flex gap-1.5">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("map.searchPlaceholder")}
              className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white/95 px-3 py-2 text-sm text-stone-900 shadow-sm backdrop-blur placeholder:text-stone-400 focus:outline-none dark:border-stone-700 dark:bg-stone-900/95 dark:text-stone-100"
            />
            <button
              type="submit"
              aria-label={t("map.search")}
              className="flex items-center justify-center rounded-xl bg-indigo-600 px-3 text-white shadow-sm hover:bg-indigo-500"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            </button>
          </form>
          {results && (
            <div className="mt-1 overflow-hidden rounded-xl border border-stone-200 bg-white/95 shadow-lg backdrop-blur dark:border-stone-700 dark:bg-stone-900/95">
              {results.length === 0 ? (
                <p className="px-3 py-2 text-sm text-stone-400">{t("map.noResults")}</p>
              ) : (
                results.map((r, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pickResult(r)}
                    className="block w-full truncate px-3 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    {r.display_name}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {mapillary && (
        <button
          type="button"
          onClick={openMapillary}
          className="absolute right-2 top-2 z-[1000] inline-flex items-center gap-1 rounded-xl bg-white/95 px-2.5 py-1.5 text-xs font-medium text-stone-700 shadow-sm backdrop-blur hover:bg-white dark:bg-stone-900/95 dark:text-stone-200 farm:dark:hover:bg-stone-800"
        >
          <ExternalLink size={13} /> {t("map.streetView")}
        </button>
      )}
    </div>
  );
}
