/* ====================================================================
   A BREAK, ADS, OR THE END
   --------------------------------------------------------------------
   Nothing happens for ten minutes, and it should still be nice to look at:
   the scenery goes on behind this card, and everybody who plays spends the
   time in a little world of their own, a streamer next to their chat, with
   the scores below. Where the journey starts, they are down there in the
   scenery anyway.
   ==================================================================== */

import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { beforeStart } from "../../../lib/model.js";
import { useEdition } from "../../EditionProvider.jsx";
import { AvatarGlobe } from "../../kit.jsx";
import { Avatar, Words } from "../../ui.jsx";
import { tilesOf } from "../broadcast.js";
import { isInvited } from "../onStage.js";
import { Until } from "./Boarding.jsx";
import { PLACE } from "./cards.js";
import { useFit } from "./useFit.js";

/** The room for a globe, in its own pixels. Next to another one it takes a little less: there is air around it. */
const GLOBE = { alone: 88, two: 72, h: 100 };
/** Below it: whose that is, and the points. */
const PLATE = 64;
const GAP = 20;

/** The scores of the two, or of the only one there is. */
function Points({ who, small }) {
  if (who?.score == null) return null;
  return (
    <span
      className={`flex shrink-0 items-center gap-1.5 rounded-lg pt-1 text-[42px] leading-none tabular-nums ${
        who.leads ? "bg-amber-400 px-2.5 text-stone-900" : ""
      }`}
    >
      {small && <Avatar color={who.color} emoji={who.emoji} name="" size={34} className="-mt-1" />}
      {who.score}
    </span>
  );
}

/** A streamer and their chat, each on their own. */
function Party({ tile: { person, chat }, zoom, width, i, scored }) {
  const who = person ?? chat;
  const room = (person && chat ? GLOBE.two : GLOBE.alone) * zoom;
  return (
    <div className="qn-arrive flex flex-col items-center" style={{ width, "--i": i + 3 }}>
      <div className="flex">
        {[person, chat].map(
          (one, k) =>
            one && (
              <span key={one.id} className="flex justify-center" style={{ width: room }}>
                <AvatarGlobe
                  color={one.color}
                  emoji={one.emoji}
                  name=""
                  zoom={zoom}
                  wait={1.2 + i * 1.1 + k * 4.3}
                  every={11 + i}
                />
              </span>
            ),
        )}
      </div>
      <p
        className="flex max-w-full items-center gap-3 rounded-2xl border-2 border-stone-200 bg-white px-3.5 text-stone-900 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-50"
        style={{ height: PLATE }}
      >
        <span className="min-w-0 truncate pt-1.5 text-[36px]">{who.name}</span>
        {scored && (
          <>
            <Points who={person} />
            <Points who={chat} small={!!person} />
          </>
        )}
      </p>
    </div>
  );
}

/** Everybody, as large as they get, in up to three rows. */
function Everybody({ room, width, height }) {
  const tiles = tilesOf(room);
  const scored = (room.live?.standings ?? []).some((one) => one.score);
  const widest = tiles.some(({ person, chat }) => person && chat) ? 2 * GLOBE.two : GLOBE.alone;
  const fit = (rows) => {
    const across = Math.ceil(tiles.length / rows) || 1;
    const each = Math.min(600, Math.floor((width - (across - 1) * GAP) / across));
    const high = (height - (rows - 1) * GAP) / rows - PLATE;
    return { across, each, zoom: Math.min(4, Math.floor(Math.min(each / widest, high / GLOBE.h))) };
  };
  const { across, each, zoom } = [1, 2, 3].map(fit).reduce((best, one) => (one.zoom > best.zoom ? one : best));
  return (
    <div
      inert
      className="flex flex-wrap items-end justify-center"
      style={{ gap: GAP, width: across * (each + GAP) - GAP }}
    >
      {tiles.map((tile, i) => (
        <Party key={tile.id} tile={tile} zoom={Math.max(1, zoom)} width={each} i={i} scored={scored} />
      ))}
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.room
 * @param {"break"|"ads"|"thanks"} props.card
 * @param {boolean} props.upright
 */
export default function Pause({ room, card, upright }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const { show, present } = room;
  const until = card !== "thanks" && show?.cover?.card === card && show.cover.until;
  const waiting = !present || beforeStart(present.stage);
  const place = waiting
    ? PLACE[upright ? "upright" : edition === "classic" ? "beside" : "wide"]
    : { ...PLACE[upright ? "upright" : "wide"], ...(upright ? null : { height: 832 }) };
  const high = upright ? 250 : 156;
  const heading = useFit(`${card} ${upright} ${place.width}`, { most: upright ? 124 : 132, least: 72 });
  return (
    <div
      className={`absolute flex flex-col items-center gap-3 text-center text-stone-900 dark:text-stone-50 ${waiting ? "justify-center" : ""}`}
      style={place}
    >
      <h1
        ref={heading}
        className="qn-air-title flex w-full shrink-0 items-center justify-center"
        style={{ height: high }}
      >
        <span className="max-w-full text-balance">
          <Words text={t(`show.picture.${card === "thanks" && !isInvited(room) ? "thanksAll" : card}`)} />
        </span>
      </h1>
      {(until || card === "thanks") && (
        <p className="qn-arrive shrink-0 rounded-2xl bg-white/90 px-8 pt-3 pb-1 text-[50px] leading-tight text-stone-800 dark:bg-stone-950/85 dark:text-stone-100">
          {until ? (
            <Until until={until} before={t("show.picture.backIn")} clock={room.hostNow} />
          ) : (
            t("show.picture.seeYou")
          )}
        </p>
      )}
      {!waiting && show && (
        <div className="flex flex-1 items-center">
          <Everybody room={room} width={place.width} height={place.height - high - 110} />
        </div>
      )}
    </div>
  );
}
