/* ====================================================================
   THE MEASURES OF THE MAP WITH FIELDS (for viewers)
   --------------------------------------------------------------------
   The fields of lib/stream/mapGrid.js are all as wide as each other. But a
   map on the web stretches the world towards its poles, so the rows are
   not equally high, and a ruler beside it has to know by how much.

   Pure.
   ==================================================================== */

import { GRID } from "../../../lib/stream/mapGrid.js";

/** How far from the equator the map draws a latitude, in degrees of longitude. */
const drawnAt = (lat) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;

const rows = (GRID.north - GRID.south) / GRID.step;

/** How high each row is, from the north to the south. 1 = as high as a field is wide. */
export const ROWS = Array.from({ length: rows }, (_, i) => {
  const top = GRID.north - i * GRID.step;
  return (drawnAt(top) - drawnAt(top - GRID.step)) / GRID.step;
});

/** The whole board: so many times as wide as it is high. */
export const SHAPE = GRID.columns.length / ROWS.reduce((sum, height) => sum + height, 0);
