/* ====================================================================
   THE BROADCAST PICTURE — what OBS shows, and everybody watches
   --------------------------------------------------------------------
   From back to front: the edition's scenery (with holes for the cameras
   that lie under the page in OBS) · a band along the top · the stage with
   the question (StageFrame.jsx, a window of its own) · everybody who plays ·
   the chat's line · cards for the time before the show, for breaks and for
   the end · big moments · a sign while it is only a rehearsal.

   Where things lie says lib/stream/layouts.js, in the pixels of the stream;
   what they say is decided in broadcast.js. The whole picture is as large as
   its window allows. There is nothing to press.

   A camera is only to be seen while the game is on. Whenever its place
   changes or a card comes up, first its shutters close, then the scenery,
   and only then does anything else move.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/picture.js";
import { emitCue } from "../../lib/cues.js";
import { playSound } from "../../lib/sound.js";
import { fitInto, isUpright, layoutOf } from "../../lib/stream/layouts.js";
import Countdown from "../Countdown.jsx";
import { useWindowSize } from "../useWindowSize.js";
import ChatLine from "./ChatLine.jsx";
import StageFrame from "./StageFrame.jsx";
import SurveyCard from "./SurveyCard.jsx";
import { camOf, camerasOf, isLoud, liesBelow, sceneOf, tilesOf } from "./broadcast.js";
import Boarding from "./picture/Boarding.jsx";
import Credits, { AFTER } from "./picture/Credits.jsx";
import Crowns from "./picture/Crowns.jsx";
import Extra from "./picture/Extra.jsx";
import Moment from "./picture/Moment.jsx";
import PartyTile from "./picture/PartyTile.jsx";
import Pause from "./picture/Pause.jsx";
import Scenery from "./picture/Scenery.jsx";
import TopBand from "./picture/TopBand.jsx";
import { PLACE } from "./picture/cards.js";
import { crownAt, crownOnCard, kindOf } from "./picture/tiles.js";
import { useLeaving } from "./picture/useLeaving.js";
import { useMoment } from "./picture/useMoment.js";
import { useNewPlace } from "./picture/useNewPlace.js";
import { useNow } from "./picture/useNow.js";
import { useObs } from "./picture/useObs.js";
import { useSteps } from "./picture/useSteps.js";
import { useOpening } from "./useOpening.js";
import "./picture/picture.css";

/** Cameras: everybody comes in (ms), the scenery opens behind the closed shutters, and then those open. */
const OPENING = [1000, 60];
const CLOSING = [280, 0];
/** How long somebody takes who leaves the show (ms, see `qn-air-tile`), and everybody with everything when a card comes. */
const GOING = 420;
const ALL_GOING = 800;

/** What a big moment sounds like, if the picture makes the sounds. */
const SOUNDS = { buzzer: "sparkle", overtakes: "zap", lead: "levelup", allWrong: "shatter", wins: "sparkle" };

/** What stays true, also if nobody has seen it happen (see lib/cues.js). */
const LASTING = ["here", "warp", "crew", "launch"];

/** The room on the right of the band that the sign "Rehearsal" needs. */
const SIGN = 270;

/** The chats are made up, and nobody should ever go live with them by accident. */
function RehearsalSign({ right }) {
  const { t } = useI18n();
  return (
    <p
      className="qn-arrive absolute z-20 flex h-16 items-stretch overflow-hidden rounded-lg shadow-lg"
      style={{ right, top: 40 }}
    >
      <span className="qn-air-tape w-7" />
      <span className="bg-stone-900 px-4 pt-3 text-[38px] leading-none text-amber-300">
        {t("show.picture.rehearsal")}
      </span>
      <span className="qn-air-tape w-7" />
    </p>
  );
}

/** The host asks the chat something, for a round that is still to be made. */
function Survey({ room: { show, hostNow }, upright }) {
  const { question, until, seconds, people } = show.cover;
  const left = Math.max(0, Math.ceil((until - useNow(hostNow)) / 1000));
  return (
    <div className="absolute" style={PLACE[upright ? "upright" : "wide"]}>
      <SurveyCard question={question} left={left} seconds={seconds} people={people} />
    </div>
  );
}

/**
 * @param {object} props
 * @param {object} props.room what usePresenterRoom returns
 * @param {boolean} [props.lost] nobody has heard from the host for a while
 */
export default function Picture({ room, lost = false }) {
  const { w, h } = useWindowSize();
  const { inside, hidden } = useObs();
  const scene = sceneOf(room, lost);
  const opening = useOpening(room); // (viewers mustn't know a question before those who play it from home)
  const playing = scene === "game";
  const upright = isUpright(w, h);
  // While a card comes, whatever has to go for it stays as it was: the room may be about something else already.
  const [game = { room }] = useLeaving(playing ? [{ key: "game", room }] : [], ALL_GOING);
  const { present, show, names } = game.room;
  const recap = !!game.room.live?.showRecap;

  /* ---- where everything lies ---- */
  const wanted = whereAll(game.room, upright);
  const seen = wanted.layout.people.flatMap(({ cam }, i) => (cam ? [wanted.tiles[i].id, cam] : []));
  const cameras = useSteps(playing ? JSON.stringify(seen) : null, OPENING, CLOSING);
  // As long as a camera can be seen, nothing moves away from under it. (Also without one it takes that moment until a
  // card comes: the question has to go first.)
  const kept = useRef(wanted);
  if (!cameras.leaving) kept.current = wanted;
  const { tiles, layout } = kept.current;
  const stage = useNewPlace(layout.stage);
  const open = cameras.done === OPENING.length;
  const out = !playing && !cameras.done;
  const place = fitInto(layout, { width: w, height: h });
  const seated = tiles.slice(0, layout.people.length).map((tile, i) => ({ tile, place: layout.people[i], i }));
  const isBelow = (tile) => inside && liesBelow(room, tile);
  const holes = cameras.done
    ? seated.filter(({ tile, place }) => place.cam && isBelow(tile)).map(({ place }) => place.cam)
    : [];

  /* ---- who has a card of their own, who wears the crown ---- */
  const viewers = names?.top ?? [];
  const own = layout.extra ? seated.find(({ place }) => place.cam)?.tile : null;
  const card = own?.person && own.chat?.score != null ? own.chat : null;
  const alone = tiles.length === 1;
  const heads = seated.flatMap(({ tile: { person, chat }, place }) => {
    const kind = kindOf({ person, chat: chat === card ? null : chat }, place, alone);
    const onChat = () =>
      chat === card ? crownOnCard(layout.extra, viewers.length > 0) : crownAt(kind, place, !!person);
    return [
      person?.leads && { who: person.id, ...crownAt(kind, place, false) },
      chat?.leads && { who: chat.id, ...onChat() },
    ].filter(Boolean);
  });
  const people = useLeaving(
    seated.map((one) => ({ key: one.tile.id, ...one, alone, apart: !!card && one.tile.chat === card })),
    GOING,
  );
  const extras = useLeaving(layout.extra ? [{ key: "extra", box: layout.extra, chat: card }] : [], GOING);

  /* ---- big moments, and the end ---- */
  const loud = isLoud(room, upright);
  const moment = useMoment(room, hidden || !playing);
  const kind = moment?.kind;
  useEffect(() => {
    if (kind) (loud ? playSound : emitCue)(SOUNDS[kind]);
  }, [kind, loud]);
  const moments = useLeaving(moment ? [{ key: `${moment.n}`, moment }] : [], 350);
  // (While OBS shows another scene, there are no frames. Sparks and rings would wait for the next one, and all fly at once.)
  const announce = (kind, detail) => {
    if (!hidden || LASTING.includes(kind)) (loud ? playSound : emitCue)(kind, detail);
  };

  const ended = playing && present.stage === "end";
  const [rolling, setRolling] = useState(false);
  useEffect(() => {
    if (!ended) return setRolling(false);
    const id = setTimeout(setRolling, AFTER, true);
    return () => clearTimeout(id);
  }, [ended]);
  const credits = useLeaving(rolling ? [{ key: "credits" }] : [], 280);

  /* ---- the cards ---- */
  const covered = room.show && !playing && scene !== "launch" ? scene : null;
  const cards = useLeaving(covered && !cameras.done ? [{ key: covered, room }] : [], 260);
  // (one after the other: the game comes back when the card has gone)
  const hold = playing && cards.length ? "0.2s" : "0s";

  return (
    <div className="qn-air fixed inset-0 overflow-hidden text-stone-900 antialiased select-none dark:text-stone-50">
      <Scenery window={{ w, h }} place={place} holes={holes} />
      <div
        data-recap={recap}
        className="absolute left-0 top-0 origin-top-left"
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(${place.x}px, ${place.y}px) scale(${place.scale})`,
          "--hold": hold,
        }}
      >
        {present && show && (
          <>
            <TopBand
              present={present}
              title={show.title || present.quizTitle}
              box={layout.top}
              free={show.rehearsal ? SIGN : 0}
              out={out}
            />
            {/* It stays where it is behind a card, so that nothing in it starts anew. */}
            <div
              ref={stage.it}
              className={`absolute transition-opacity delay-(--hold) ${stage.away ? "duration-200" : "duration-500"} ${playing && !rolling && !stage.away ? "" : "opacity-0"}`}
              style={{ left: stage.box.x, top: stage.box.y, width: stage.box.w, height: stage.box.h }}
            >
              <StageFrame
                room={room}
                view="picture"
                className="h-full w-full"
                loud={loud}
                cues={announce}
                covered={opening.covered}
              />
            </div>
            {/* (in an order that never changes: a frame loads anew when it is moved, and a guest's camera would be gone) */}
            {people.toSorted(byId).map(({ key, leaving, ...one }) => (
              <PartyTile
                key={key}
                {...one}
                out={out || leaving}
                open={open && !leaving && (isBelow(one.tile) || !!camOf(one.tile))}
              />
            ))}
            {extras.map(({ key, leaving, ...one }) => (
              <Extra key={key} {...one} viewers={viewers} out={out || leaving} />
            ))}
            <Crowns at={heads} out={out || recap} />
            <ChatLine room={game.room} box={layout.line} out={out || moments.some((one) => !one.leaving)} />
            {moments.map(({ key, moment, leaving }) => (
              <Moment
                key={key}
                moment={moment}
                box={layout.line}
                picture={{ width: layout.width, height: layout.height }}
                leaving={leaving}
              />
            ))}
            {credits.map(({ key, leaving }) => (
              <Credits
                key={key}
                show={show}
                names={names}
                box={layout.stage}
                leaving={leaving}
                onOver={() => setRolling(false)}
              />
            ))}
          </>
        )}
        {cards.map(({ key, room, leaving }) => (
          <div key={key} data-leaving={leaving} className="qn-air-card absolute inset-0">
            {key === "boarding" ? (
              <Boarding room={room} upright={upright} />
            ) : key === "survey" ? (
              <Survey room={room} upright={upright} />
            ) : (
              <Pause room={room} card={key} upright={upright} />
            )}
          </div>
        ))}
        {show?.rehearsal && <RehearsalSign right={layout.width - layout.top.x - layout.top.w} />}
      </div>
      {scene === "launch" && (
        <div className="absolute inset-x-0 top-[6vh]">
          <Countdown />
        </div>
      )}
    </div>
  );
}

/** Everybody who plays, and where they and all the rest belong. */
function whereAll(room, upright) {
  const tiles = room.show ? tilesOf(room) : [];
  const layout = layoutOf({
    upright,
    ...(room.show && camerasOf(room, tiles)),
    people: tiles.length,
    hostAsks: !!tiles[0]?.person?.asks,
  });
  return { tiles, layout };
}

const byId = (a, b) => (a.tile.id < b.tile.id ? -1 : 1);
