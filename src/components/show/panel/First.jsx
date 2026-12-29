/* ====================================================================
   THE PANEL: who was right first
   --------------------------------------------------------------------
   Their names are here some seconds before they are in the picture: that is
   the line which runs out. Whoever has a name that nobody should have to
   read out loud is gone with one tap. So they stand where the answer was,
   right in sight. Further down, nobody would find them in time.
   ==================================================================== */

import { useState } from "react";
import { Eye, EyeOff, Medal } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import Glide from "../../Glide.jsx";
import { Button } from "../../ui.jsx";
import { SMALL, STRUCK } from "./looks.js";
import { Careful, Part } from "./pieces.jsx";

/** Here, nobody is right, somebody is only closer than the others. (The picture says it like that, too.) */
const GUESSED = ["number", "slider", "map"];

const NAME = "qn-pop h-7 max-w-full gap-1.5 rounded-full px-2.5 py-0 text-xs pointer-coarse:h-10";

/** A name, and the eye that belongs to it. It goes with one press, and takes two to come back. */
function Name({ name, hidden, onHide }) {
  const { t } = useI18n();
  if (hidden)
    return (
      <Careful className={NAME} aria-label={t("show.panel.viewers.unhide", { name })} onClick={() => onHide(false)}>
        <span className={`truncate ${STRUCK}`}>{name}</span>
        <EyeOff size={13} className="shrink-0 text-red-600 dark:text-red-400" />
      </Careful>
    );
  const label = t("show.panel.viewers.hide", { name });
  return (
    <Button
      type="button"
      variant="outline"
      className={NAME}
      aria-label={label}
      title={label}
      onClick={() => onHide(true)}
    >
      <span className="truncate">{name}</span>
      <Eye size={13} className="text-stone-500 dark:text-stone-400" />
    </Button>
  );
}

/**
 * @param {object} props
 * @param {{first: Array<{user: string, name: string}>, picture: ?{first: Array<{name: string}>}}} props.names the
 *   conductor's: who it is, and who is in the picture by now
 * @param {import("../../../lib/stream/panel.js").Asked} props.asked
 * @param {string} props.question another one has another key
 * @param {(action: string, args: object) => void} props.act
 */
export default function First({ names: { first, picture }, asked, question, act }) {
  const { t } = useI18n();
  // (they stay until the next question is answered, which may be of another kind)
  const [closest, setClosest] = useState(false);
  const guessed = GUESSED.includes(asked.phase);
  if (asked.out && asked.phase && guessed !== closest) setClosest(guessed);

  // Whoever is hidden isn't among them any more, and somebody else moves up. Here they stay, each in their place: or the
  // next one would be under the finger, and it couldn't be taken back.
  const [gone, setGone] = useState({ question, list: [] });
  const hidden = gone.question === question ? gone.list : [];
  const all = first.filter(({ user }) => !hidden.some((one) => one.user === user));
  for (const one of hidden) all.splice(one.at, 0, one);
  const hide = (one, yes) => {
    const others = hidden.filter(({ user }) => user !== one.user);
    const list = yes ? [...others, { ...one, at: all.indexOf(one), hidden: true }] : others;
    setGone({ question, list: list.sort((a, b) => a.at - b.at) });
    act("hideName", { user: one.user, yes });
  };

  const isUp = first.every(({ name }) => picture?.first.some((one) => one.name === name));
  return (
    <Part
      icon={Medal}
      title={t(closest ? "show.panel.first.closest" : "show.panel.first")}
      aside={asked.out && <span className={SMALL}>{t(isUp ? "show.panel.first.up" : "show.panel.first.soon")}</span>}
    >
      <div className="relative mt-1.5">
        {asked.out && !isUp && (
          <span
            aria-hidden
            className="absolute -top-1 left-0 h-0.5 w-full origin-left scale-x-0 rounded-full bg-amber-500 duration-5000 ease-linear motion-safe:transition-transform starting:scale-x-100"
          />
        )}
        {/* (as high as the box with the answer) */}
        <Glide className="flex min-h-15.5 flex-wrap content-start gap-1.5">
          {all.map((one) => (
            <span key={one.user} className="flex min-w-0 max-w-full">
              <Name {...one} onHide={(yes) => hide(one, yes)} />
            </span>
          ))}
        </Glide>
      </div>
    </Part>
  );
}
