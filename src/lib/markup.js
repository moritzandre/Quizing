/* ====================================================================
   A LITTLE MARKUP FOR LONG TEXTS
   --------------------------------------------------------------------
   The texts of data/legal are easier to write, to check and to translate
   as text than as components. Three things can be marked in them, one at
   a time (nothing inside of something else):

     **important**   `what is typed`   [a link](its address)

   Pure and framework-free.
   ==================================================================== */

const MARKED = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

/**
 * @param {string} text
 * @returns {Array<{text: string, as?: "strong"|"typed"|"link", href?: string}>} the pieces, one after the other; `as` is
 *   only there if it is more than plain text
 */
export function parseMarkup(text) {
  const pieces = [];
  let done = 0;
  for (const found of text.matchAll(MARKED)) {
    const [whole, strong, typed, label, href] = found;
    if (found.index > done) pieces.push({ text: text.slice(done, found.index) });
    if (strong) pieces.push({ text: strong, as: "strong" });
    else if (typed) pieces.push({ text: typed, as: "typed" });
    else pieces.push({ text: label, as: "link", href });
    done = found.index + whole.length;
  }
  if (done < text.length) pieces.push({ text: text.slice(done) });
  return pieces;
}
