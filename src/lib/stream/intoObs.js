/* ====================================================================
   HOW THE PICTURE GETS INTO OBS
   --------------------------------------------------------------------
   OBS makes a source of an address that is dropped on it, and reads from
   that address what the source is called and how large it is. Cameras lie
   below the picture, which has holes for them; where they have to go is a
   matter of four numbers each.

   Pure and framework-free.
   ==================================================================== */

/** What the source is called in OBS. */
const SOURCE = "Quiz";

/**
 * The picture's address as it is dropped on OBS. What is meant for OBS stands in front of the #, and OBS takes it out.
 * A wide picture says nothing about its size: then OBS makes it as large as the canvas, whatever that is.
 * @param {string} link the whole address
 * @param {{width: number, height: number}} size of the picture
 */
export function dragLink(link, { width, height }) {
  const [page, key] = link.split("#");
  const size = height > width ? `&layer-width=${width}&layer-height=${height}` : "";
  return `${page}?layer-name=${SOURCE}${size}#${key}`;
}

/** The heights a canvas in OBS usually has. All numbers here are for 1080. */
export const CANVASES = [1080, 720, 1440];

/**
 * The numbers of a box on a canvas of another size.
 * @param {{x: number, y: number, w: number, h: number}} box
 * @param {number} height of the canvas
 * @param {number} [full] height of the picture that the box is from
 */
export const onCanvas = ({ x, y, w, h }, height, full = 1080) => {
  const scaled = (n) => Math.round((n * height) / full);
  return { x: scaled(x), y: scaled(y), w: scaled(w), h: scaled(h) };
};
