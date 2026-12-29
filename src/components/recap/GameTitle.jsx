/* ====================================================================
   GAME TITLE — what's written above a recap minigame
   --------------------------------------------------------------------
   Its name, until the commentator has something to say. It keeps its height,
   so the game below never has to move.
   ==================================================================== */

/**
 * @param {object} props
 * @param {string} props.title
 * @param {string|null} [props.caption] The commentator's line.
 * @param {boolean} [props.present] Larger, for the TV.
 * @param {string} [props.className] The title's colour.
 * @param {string} [props.voice] The commentator's.
 */
export default function GameTitle({
  title,
  caption = null,
  present = false,
  className = "",
  voice = "text-amber-300",
}) {
  return (
    <p
      className={`relative flex h-[2.6em] shrink-0 items-center justify-center text-balance text-center font-pixel leading-tight ${
        present ? "text-[clamp(0.7rem,2dvh,1.4rem)]" : "text-[10px] sm:text-xs"
      }`}
    >
      <span key={caption ? "caption" : "title"} className={`qn-pop ${caption ? voice : className}`}>
        {caption || title}
      </span>
    </p>
  );
}
