/* ====================================================================
   DEPARTURE (TV) — before the first round: who is coming along?
   --------------------------------------------------------------------
   From the lobby on, the TV shows the way in and everybody who has found
   it. They climb aboard below, in the scenery, which has the lower part
   of the picture to itself (and the right side of it, where a rocket needs
   more height than a sleigh). Once the quiz is about to start, the same
   picture says so.
   ==================================================================== */

import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";
import Glide from "./Glide.jsx";
import { counted } from "./show/counted.js";
import { Avatar, ON_SCENE, Words } from "./ui.jsx";
import { useQr } from "./useQr.js";

/**
 * @param {object} props
 * @param {string} props.code The room's.
 * @param {boolean} props.lobby The players are still being gathered.
 * @param {string} props.title The quiz's.
 * @param {number} props.rounds How many it has.
 * @param {Array<object>} props.crew The players or teams so far (`standings` of the live payload).
 */
export default function Departure({ code, lobby, title, rounds, crew }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const qr = useQr(`${window.location.origin}${window.location.pathname}#/join/${code}`, 640);
  return (
    <div className="flex h-full min-h-0 flex-col items-center pb-[27vh] text-center">
      <p className={`qn-read font-medium uppercase tracking-widest ${ON_SCENE}`}>
        {t(`start.${lobby ? "board" : "headline"}.${edition}`)}
      </p>
      <h2 className="qn-headline mt-[1.5vh] font-bold tracking-tight">
        <Words text={title} />
      </h2>
      <div className="mt-[3vh] flex min-h-0 w-full flex-1 items-center justify-center gap-[3vw] space:pr-[31vw]">
        <div className="flex shrink-0 flex-col items-center">
          <div className="qn-frame size-[27vh] overflow-hidden rounded-[2.4vh] bg-white p-[0.6vh] shadow-xl ring-1 ring-stone-900/10 farm:size-[31vh] farm:rounded-none farm:p-[calc(var(--art)*8)] farm:shadow-none farm:ring-0">
            {qr && <img src={qr} alt="" className="qn-pop size-full" />}
          </div>
          <p className={`qn-read mt-[1.4vh] font-semibold ${ON_SCENE}`}>
            {t("start.scan")} · <span className="font-pixel text-[0.85em] tracking-widest">{code}</span>
          </p>
        </div>
        {crew.length > 0 && (
          <Glide className="flex max-h-full max-w-[52vw] flex-wrap content-center items-center justify-start gap-[1.1vh] overflow-hidden space:max-w-[36vw] xmas:pt-[2vh] farm:pt-[2vh]">
            {crew.map((p) => (
              <span
                key={p.id}
                className="qn-pop inline-flex items-center gap-[0.5em] rounded-full border border-stone-200 bg-white py-[0.25em] pl-[0.3em] pr-[0.9em] text-left font-bold leading-tight dark:border-stone-700 dark:bg-stone-900"
                style={{ fontSize: crew.length > 8 ? "2.7vh" : "3.4vh" }}
              >
                <Avatar color={p.color} emoji={p.emoji} name={p.name} size="2em" />
                <span className="max-w-[9em]">
                  <span className="block truncate">{p.name}</span>
                  {p.members?.length > 0 && (
                    <span className="block truncate text-[0.62em] font-medium text-stone-500 dark:text-stone-300">
                      {p.members.join(", ")}
                    </span>
                  )}
                </span>
              </span>
            ))}
          </Glide>
        )}
      </div>
      {!lobby && <p className="sr-only">{counted(t, "start.facts", rounds, { rounds, n: crew.length })}</p>}
    </div>
  );
}
