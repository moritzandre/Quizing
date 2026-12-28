/* ====================================================================
   A SMALL DRAWING OF THE PICTURE
   --------------------------------------------------------------------
   Where everything will lie, and who is in it (lib/stream/layouts.js). It
   moves along with the settings: switch a camera on, and everybody makes
   room for it. All sizes go by the drawing's own.
   ==================================================================== */

import { Video } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import { Avatar } from "../../ui.jsx";

const PANEL = "rounded-[0.7cqw] bg-white/90 shadow-[0_0.4cqw_0_0_rgb(0_0_0/0.22)] dark:bg-stone-950/85";
const LINE = "block h-[2.2cqh] rounded-full bg-stone-400/80 dark:bg-stone-500/80";
const MOVES = "absolute transition-[left,top,width,height] duration-700 ease-glide";
const COLORS = ["bg-rose-600", "bg-sky-700", "bg-amber-700", "bg-emerald-700"];
/** The colour of a chat that has none of its own. */
const CHAT = "#a855f7";

/** @param {object} props
 * @param {object} props.layout of `layoutOf`
 * @param {{id: string, person: ?object, chat: ?object}[]} props.parties of `partiesOf`: one for each of its tiles */
export default function MiniPicture({ layout, parties }) {
  const { t } = useI18n();
  const { width, height, stage, line, people } = layout;
  const at = ({ x, y, w, h }) => ({
    left: `${(x / width) * 100}%`,
    top: `${(y / height) * 100}%`,
    width: `${(w / width) * 100}%`,
    height: `${(h / height) * 100}%`,
  });
  const upright = height > width;

  return (
    <div className="qn-land absolute inset-0 overflow-hidden [container-type:size]">
      <div className={`${MOVES} ${PANEL} flex flex-col gap-[4%] p-[2.4cqw]`} style={at(stage)}>
        <span className="font-semibold leading-none text-stone-700 [font-size:max(9px,2.5cqmax)] dark:text-stone-200">
          {t("show.studio.obs.question")}
        </span>
        <span className={`${LINE} w-[86%]`} />
        <span className={`${LINE} w-[58%]`} />
        <span className={`mt-auto grid gap-[1.2cqw] ${upright ? "" : "grid-cols-2"}`}>
          {COLORS.map((color, i) => (
            <span
              key={color}
              className="flex h-[7.4cqmin] items-center gap-[1cqw] rounded-[0.6cqw] bg-stone-200 px-[1cqw] dark:bg-stone-800"
            >
              <span
                className={`grid h-[74%] place-items-center rounded-[0.4cqw] font-pixel leading-none text-white [aspect-ratio:1] [font-size:2.4cqmin] ${color}`}
              >
                {"ABCD"[i]}
              </span>
              <span className={`${LINE} w-[56%]`} />
            </span>
          ))}
        </span>
      </div>

      <div className={`${MOVES} ${PANEL} flex items-center gap-[1.4cqmax] px-[1.6cqmax]`} style={at(line)}>
        <Avatar color={CHAT} emoji="chat" size={`${(line.h / height) * 72}cqh`} />
        <span className="truncate font-semibold leading-none text-stone-800 [font-size:max(8px,2.6cqmax)] dark:text-stone-100">
          Chat: A, B, C, D
        </span>
        <span className="ml-auto h-[58%] shrink-0 rounded-full border-[0.5cqmax] border-emerald-500 border-r-stone-300 [aspect-ratio:1] dark:border-r-stone-600" />
      </div>

      <Glide className="absolute! inset-0">
        {parties.slice(0, people.length).map(({ id, person, chat }, i) => {
          const { box, plate, cam } = people[i];
          const face = person ?? chat;
          const thin = `${(plate.h / height) * 100 * 0.72}cqh`;
          return (
            <div key={id} className={MOVES} style={at(box)}>
              <div className="qn-pop size-full" style={{ "--i": i }}>
                {cam && (
                  <div
                    className="absolute inset-0 grid place-items-center rounded-[0.7cqw] border-[0.45cqw] border-white/90 bg-stone-950/35 text-white dark:border-stone-950/85"
                    style={{ paddingTop: `${(plate.h / height) * 100}cqh` }}
                  >
                    <Video className="size-[4.6cqmax] opacity-90" />
                  </div>
                )}
                <div
                  className={`absolute inset-x-0 top-0 flex items-center gap-[0.7cqmax] px-[0.7cqmax] ${PANEL}`}
                  style={{ height: `${(plate.h / box.h) * 100}%` }}
                >
                  <Avatar color={face.color} emoji={face.emoji} name={face.name} size={thin} />
                  <span className="min-w-0 flex-1 truncate font-semibold leading-tight text-stone-800 [font-size:max(6px,1.7cqmax)] dark:text-stone-100">
                    {face.name}
                  </span>
                  {person && chat && <Avatar color={chat.color || CHAT} emoji="chat" size={`calc(${thin} * 0.8)`} />}
                </div>
              </div>
            </div>
          );
        })}
      </Glide>
    </div>
  );
}
