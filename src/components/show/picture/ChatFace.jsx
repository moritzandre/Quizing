/* ====================================================================
   THE CHAT, IN PERSON
   --------------------------------------------------------------------
   It sits at the head of the chat's line, larger than an avatar and with
   more of a face: it says what is to be typed, thinks along, is happy, and
   takes it hard.
   ==================================================================== */

import { useEdition } from "../../EditionProvider.jsx";
import { Hat } from "../../pixelAvatar.jsx";
import { AERIAL, chatFace } from "./chatFaces.js";

const picture = "absolute inset-0 h-full w-full [image-rendering:pixelated]";

/**
 * @param {object} props
 * @param {string} props.color its tile's
 * @param {number} props.size
 * @param {"calm"|"happy"|"sad"|"think"|"dizzy"} [props.look]
 * @param {string} [props.says] whenever this changes, it speaks
 * @param {string} [props.className]
 */
export default function ChatFace({ color, size, look = "calm", says = "", className = "" }) {
  const { edition } = useEdition();
  const face = { left: size * 0.09, top: size * 0.14, width: size * 0.82, height: (size * 0.82 * 10) / 11 };
  return (
    <span aria-hidden className={`relative block shrink-0 ${className}`} style={{ width: size, height: size }}>
      {edition === "classic" && (
        <span className="absolute -top-[17%] left-1/2 w-[24%] -translate-x-1/2">
          <img src={AERIAL} alt="" className="w-full [image-rendering:pixelated]" />
          <span className="qn-blink absolute -top-[36%] left-[30%] aspect-square w-[40%] bg-[#ff5468]" />
        </span>
      )}
      <span
        className="absolute inset-0 rounded-full border-4 border-white transition-colors duration-500"
        style={{ backgroundColor: color }}
      />
      <span className="absolute" style={face}>
        {look === "calm" ? (
          <>
            {/* it blinks: for a moment, the open eyes aren't there */}
            <img src={chatFace("shut")} alt="" className={picture} />
            <img src={chatFace("calm")} alt="" className={`${picture} qn-eyes`} />
          </>
        ) : (
          <img key={look} src={chatFace(look)} alt="" className={picture} />
        )}
        {says && <img key={says} src={chatFace("talk")} alt="" className={`${picture} qn-air-talk`} />}
      </span>
      {edition !== "classic" && <Hat edition={edition} />}
    </span>
  );
}
