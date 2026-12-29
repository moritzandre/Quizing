/* ====================================================================
   A MAP WITH FACES ON IT
   --------------------------------------------------------------------
   On a TV, everybody's name stands beside their pin. In a show, sixteen may
   have one, on a low map at a desk or on one that is read on a phone. So
   here their faces fall onto it, and names stand below the map.
   ==================================================================== */

import { useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { MapPin } from "lucide-react";
import LeafletMap from "../LeafletMap.jsx";
import { Avatar } from "../ui.jsx";

/** Room (px) around where they had guessed: a head is above that. */
const MARGIN = { top: 44, right: 26, bottom: 14, left: 26 };

/** The map flies to where it was (s). There, the truth falls onto it, and then everybody who had guessed, together with
    their ways to it (stage.css). */
const FLIGHT = 1.1;
const FACES = FLIGHT + 0.4;

/** Who has guessed this. (A guess only comes with a name and a colour, and two of them may have the same name.) */
const whoseIs = ({ label, color }, players) => {
  const named = players.filter((one) => one.name === label);
  return named.find((one) => one.color === color) ?? named[0];
};

/** The same object as before, as long as the same is in it. (Every message of the host brings new ones.) */
function useSame(value) {
  const kept = useRef(value);
  if (JSON.stringify(kept.current) !== JSON.stringify(value)) kept.current = value;
  return kept.current;
}

const spot = () => document.createElement("div");
const NOBODY = [];

/**
 * Takes the props of LeafletMap, and:
 * @param {object} props
 * @param {Array<{name: string, color?: string, emoji?: string}>} [props.players] among whom those who guessed are found
 * @param {string} [props.size] of a face
 */
export default function FaceMap({ answer, guesses = NOBODY, players = NOBODY, size = "1.75rem", margin, ...map }) {
  const place = useSame(answer ?? null);
  const tips = useSame(guesses);
  // Leaflet says where they are, React draws them.
  const [pin, faces] = useMemo(() => [place && spot(), tips.map(spot)], [place, tips]);
  const right = useMemo(() => (place ? { lat: place.lat, lng: place.lng, face: pin } : undefined), [place, pin]);
  const all = useMemo(() => tips.map((tip, i) => ({ ...tip, face: faces[i] })), [tips, faces]);
  const landed = map.showLines ? FLIGHT : 0.5;
  return (
    <>
      <LeafletMap
        {...map}
        answer={right}
        guesses={all}
        margin={margin ?? (map.showLines ? MARGIN : null)}
        flight={FLIGHT}
      />
      {pin &&
        createPortal(
          <span
            className="qn-drop absolute bottom-0 left-0 -translate-x-1/2"
            style={{ fontSize: size, "--after": `${landed}s` }}
          >
            <MapPin
              className="size-[1.54em] fill-emerald-500 text-white drop-shadow-[0_3px_3px_rgb(0_0_0/0.6)]"
              strokeWidth={1.6}
            />
          </span>,
          pin,
        )}
      {faces.map((el, i) => {
        const { label: name = "", color } = tips[i];
        return createPortal(
          <span
            className="qn-drop absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center"
            style={{ fontSize: size, "--i": i, "--after": `${FACES}s` }}
          >
            <Avatar name={name} emoji={whoseIs(tips[i], players)?.emoji} color={color} size="1em" />
            <span className="h-[0.23em] w-[0.115em] rounded-b-full" style={{ background: color || "#78716c" }} />
          </span>,
          el,
          i,
        );
      })}
    </>
  );
}
