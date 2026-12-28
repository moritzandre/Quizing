/* ====================================================================
   A FRAME WITH THE STAGE IN IT
   --------------------------------------------------------------------
   What the TV shows, in a window of its own size.
   ==================================================================== */

/**
 * @param {{room: object, view: "tv"|"picture"|"seat", className?: string, zoom?: number}} props `room` = what
 *   usePresenterRoom or useSeat returns
 */
export default function StageFrame({ room, className = "" }) {
  return (
    <div className={`flex aspect-video items-center justify-center rounded-2xl bg-stone-900 text-white ${className}`}>
      {room?.present?.quizTitle || "Stage"}
    </div>
  );
}
