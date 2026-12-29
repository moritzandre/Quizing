/* ====================================================================
   FIT — a scene on the stage for viewers, in the largest type it has room for
   --------------------------------------------------------------------
   Each scene brings a list of sizes (sizes.js). The one that fits stands in
   custom properties and attributes on this box, and what is inside goes by
   them: `text-(length:--ask)`, `group-data-side/fit:flex-row`, …

   Whatever is in it should fill it (SCENE) and put its own children in the
   middle: a Glide can only see its children move, not itself.
   ==================================================================== */

import { useKitHere } from "../../kit.jsx";
import { useFit } from "../useFit.js";

/** One thing below the other, in the middle of the stage. For the Glide in it. */
export const SCENE = "flex min-h-0 flex-1 flex-col justify-center";
/** Once it has been seen, a thing shrinks when something else needs the room, instead of being another one all of a sudden.
    (Together with what is to change, for example `group-data-settled/fit:transition-[width]`.) */
export const SHRINKS = "group-data-settled/fit:duration-500 group-data-settled/fit:ease-glide";

const rem = (px) => `${px / 16}rem`;

const lengths = ({
  ask,
  say,
  reply,
  note = 36,
  cols = 1,
  rows = 1,
  tile = 112,
  pic = 200,
  share = 39,
  was = share,
  field = 32,
  names = 2,
  large = 1,
}) => ({
  "--ask": rem(ask),
  "--say": rem(say),
  "--reply": reply && rem(reply),
  "--note": rem(note),
  "--cols": `repeat(${cols}, minmax(0, 1fr))`,
  "--rows": `repeat(${rows}, minmax(0, 1fr))`,
  "--tiles": rem(tile),
  "--pic": rem(pic),
  "--share": `${share}%`,
  "--was": was / share,
  "--least": rem(field),
  "--names": names,
  "--large": large,
});
const marks = ({
  ask,
  say,
  reply,
  note,
  cols = 1,
  side = false,
  keep,
  names,
  large,
  bare = false,
  plain = false,
  broken = false,
  silent = false,
  open = false,
}) => ({
  "data-side": side ? "" : undefined,
  "data-bare": bare ? "" : undefined,
  "data-plain": plain ? "" : undefined,
  "data-broken": broken ? "" : undefined,
  "data-silent": silent ? "" : undefined,
  "data-open": open ? "" : undefined,
  "data-cols": cols,
  "data-keep": keep,
  "data-names": names,
  // (for whoever wants to know what has become of it)
  "data-fit": [
    `${ask}/${say}`,
    cols > 1 && `${cols} cols`,
    side && "side",
    keep && `keep ${keep}`,
    names != null && `names ${names}`,
    large && `x${large}`,
    bare && "bare",
    plain && "plain",
    broken && "broken",
    open && "open",
    reply && `reply ${reply}`,
    note && `note ${note}`,
    silent && "silent",
  ]
    .filter(Boolean)
    .join(" "),
});

function dress(root, size) {
  for (const [name, value] of Object.entries(lengths(size)))
    if (value === undefined) root.style.removeProperty(name);
    else root.style.setProperty(name, value);
  for (const [name, value] of Object.entries(marks(size)))
    if (value === undefined) root.removeAttribute(name);
    else root.setAttribute(name, value);
}

/**
 * @param {object} props
 * @param {import("./sizes.js").Size[]} props.sizes always the same list
 * @param {string} props.again see useFit
 * @param {string} [props.className]
 * @param {import("react").ReactNode} props.children
 */
export default function Fit({ sizes, again, className = "", children }) {
  // (nothing on the stage asks for the edition's pieces before the first round begins, so they come when it has been measured)
  const complete = useKitHere();
  const { ref, size, settled } = useFit(sizes, dress, `${again} ${complete}`);
  const last = size === sizes.at(-1); // (whatever is still too long for it is broken, which is better than cut off)
  return (
    <div
      ref={ref}
      className={`group/fit flex min-h-0 flex-1 flex-col justify-center ${className}`}
      style={lengths(size)}
      data-settled={settled ? "" : undefined}
      {...marks(last ? { ...size, broken: true } : size)}
    >
      {children}
    </div>
  );
}
