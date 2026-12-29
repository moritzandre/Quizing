/* ====================================================================
   THE PICTURE IN OBS
   --------------------------------------------------------------------
   One large thing to drag onto OBS: a small drawing of the picture itself,
   which shows at the same time where everything will lie. Below it are the
   other way (copying the link), a look at the picture in a window, and what
   OBS has to know about cameras and sound.

   The link is only in the drag itself. An `href` would write it at the
   bottom of the browser's window as soon as the mouse is over it. And no
   page is told where a drag has ended. So if no picture turns up in OBS
   afterwards, a new link is offered: the old one may stand in a chat.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import {
  AppWindow,
  Check,
  CircleHelp,
  Grab,
  Loader2,
  MonitorPlay,
  RectangleHorizontal,
  RectangleVertical,
  Unplug,
  Video,
  Volume2,
} from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { playSound } from "../../../lib/sound.js";
import { dragLink } from "../../../lib/stream/intoObs.js";
import { openPicture } from "../../../lib/stream/pictureWindow.js";
import { pictureNews } from "../../../lib/stream/ready.js";
import { ticking } from "../../../lib/ticker.js";
import { Button, Segments } from "../../ui.jsx";
import CameraNumbers from "./CameraNumbers.jsx";
import MiniPicture from "./MiniPicture.jsx";
import OldLink from "./OldLink.jsx";
import { layoutOf } from "./later.js";
import { HOW, SMALL, STACK, pictureWords } from "./looks.js";
import { Card, Choice, CopyButton, Fold, Light, Notice, Row } from "./pieces.jsx";

/** Where everything lies, the way the picture will ask for it itself. */
function layoutFor({ settings, parties }, upright) {
  const mine = parties.findIndex(({ person }) => person?.host);
  const cameras = settings.cameras === "mine" && mine < 0 ? "none" : settings.cameras;
  return layoutOf({
    upright,
    cameras,
    people: parties.length,
    hostAsks: !!parties[0]?.person?.asks,
    mine: Math.max(0, mine),
  });
}

/** How the picture in OBS is doing. The minutes since it has gone go on by themselves. */
function PictureLight({ picture }) {
  const { t } = useI18n();
  const { key, mood } = pictureNews(picture);
  const gone = key === "gone";
  const [, setBeat] = useState(0);
  useEffect(() => {
    if (gone) return ticking(20_000, () => setBeat((n) => n + 1));
  }, [gone]);
  return <Light mood={mood}>{pictureWords(t, picture)}</Light>;
}

/** So long (ms) a picture that has been let go over OBS may take until it is there. (OBS asks first.) */
const ASKS = 15_000;

/** Nothing in the studio takes the picture: in one of its fields, the link could be read. */
function refuse(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = "none";
}

/**
 * On its way into OBS: the picture is being dragged ("drop"), has been let go somewhere ("asks"), hasn't turned up
 * ("lost"), and has a new link since ("anew"); or its link has been copied ("pasted").
 * @param {{there: boolean, inObs?: number}} picture of the room
 * @returns {[?string, (step: ?string) => void]} null = nothing of that, or it has arrived
 */
function useWay({ there, inObs = there ? 1 : 0 }) {
  const [way, setWay] = useState(null); // `had` = so many were there before
  if (inObs > way?.had) setWay(null);
  if (inObs < way?.had) setWay({ ...way, had: inObs });
  const step = way?.step ?? null;
  useEffect(() => {
    if (step === "drop") {
      document.addEventListener("dragover", refuse);
      return () => document.removeEventListener("dragover", refuse);
    }
    if (step === "asks") {
      const id = setTimeout(() => setWay((was) => was && { ...was, step: "lost" }), ASKS);
      return () => clearTimeout(id);
    }
  }, [step]);
  return [step, (next) => setWay((was) => next && { step: next, had: was?.had ?? inObs })];
}

const SIGNS = { off: Unplug, wait: Loader2, there: Check, before: MonitorPlay };

/** The drawing, which can be dragged onto OBS. `says` = the words on it, `go` see `useWay`. */
function DragMe({ studio, layout, says, go }) {
  const { t } = useI18n();
  const { linked, address, parties } = studio;
  const pill = useRef(null);
  const { width, height } = layout;
  const there = says === "there";
  // It is in OBS, or will be as soon as that is open. Then it can still be dragged, but nobody is asked to.
  const quiet = there || says === "before" || says === "wait";
  const Icon = SIGNS[says] ?? Grab;
  return (
    <div
      role="img"
      aria-label={t("show.studio.obs.drawing")}
      draggable={linked}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/uri-list", dragLink(address("picture"), layout));
        e.dataTransfer.effectAllowed = "copyLink";
        e.dataTransfer.setDragImage(pill.current, pill.current.offsetWidth / 2, pill.current.offsetHeight / 2);
        setTimeout(() => go("drop")); // (a page that changes right now ends the drag in Chrome)
      }}
      onDragEnd={(e) => go(says === "drop" && e.dataTransfer.dropEffect !== "none" ? "asks" : null)}
      className={`group relative mx-auto overflow-hidden rounded-xl shadow-md transition-[max-width,box-shadow,translate] duration-700 ease-glide select-none ${
        height > width ? "w-full max-w-44" : "w-full max-w-full short:max-w-[420px]"
      } ${linked ? "cursor-grab hover:shadow-xl active:cursor-grabbing motion-safe:hover:-translate-y-0.5" : "cursor-wait"}`}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <div className="pointer-events-none">
        <MiniPicture layout={layout} parties={parties} />
        <span
          className={`absolute inset-0 transition-colors duration-500 ${there ? "" : "bg-stone-950/25 group-hover:bg-stone-950/10"}`}
        />
        {!quiet && (
          <svg className="absolute inset-0 size-full text-white drop-shadow-[0_1px_1px_rgb(0_0_0/0.6)]">
            <rect
              x="5"
              y="5"
              rx="9"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className="qn-ants"
              style={{ width: "calc(100% - 10px)", height: "calc(100% - 10px)" }}
            />
          </svg>
        )}
        <span className={`absolute inset-0 flex justify-center p-2 ${quiet ? "items-end" : "items-center"}`}>
          <span ref={pill} key={says} className="qn-pop">
            <span
              className={`flex items-center gap-2 rounded-xl text-center font-semibold text-white shadow-lg ${
                quiet
                  ? `px-2.5 py-1 text-xs ${there ? "bg-emerald-700" : "bg-stone-900/90"}`
                  : "bg-violet-700 px-4 py-2.5 text-base ring-2 ring-white/80 xmas:bg-red-700 farm:bg-[#a8451f]"
              } ${says === "drag" ? "qn-float" : ""}`}
            >
              <Icon
                size={quiet ? 15 : 20}
                className={`shrink-0 ${says === "wait" ? "motion-safe:animate-spin" : ""}`}
              />
              {t(`show.studio.obs.${says}`)}
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}

/** Whose cameras are in the picture, how they get there, and the numbers for OBS. */
function Cameras({ studio, layout }) {
  const { t } = useI18n();
  const { settings, set, parties } = studio;
  const { cameras, cams, way } = settings;
  const guests = way === "guests";
  const whose = ["none", "mine", ...(guests || cameras === "all" ? ["all"] : [])];
  return (
    <Row icon={Video} title={t("show.studio.cams")} value={t(`show.studio.cams.${cameras}`)}>
      <Choice
        title={t("show.studio.cams")}
        options={whose.map((key) => ({ key, label: t(`show.studio.cams.${key}`) }))}
        value={cameras}
        onChange={(key) => set({ cameras: key })}
        known
      />
      <Fold open={cameras === "none"}>
        <p className={HOW}>{t("show.studio.cams.none.how")}</p>
      </Fold>
      <Fold open={cameras === "all" && guests} className={STACK}>
        <Choice
          title={t("show.studio.cams.via")}
          options={["obs", "ninja"].map((key) => ({ key, label: t(`show.studio.cams.${key}`) }))}
          value={cams}
          onChange={(key) => set({ cams: key })}
        />
        <Fold open={cams === "ninja"} className={`flex flex-col gap-2 ${HOW}`}>
          <p>{t("show.studio.cams.ninja.how")}</p>
          <p>{t("show.studio.cams.ninja.busy")}</p>
        </Fold>
      </Fold>
      <CameraNumbers layout={layout} parties={parties} />
    </Row>
  );
}

/** Where music and sounds come from, and a sound to try it with. */
function Sound({ studio }) {
  const { t } = useI18n();
  const { settings, set, picture, room, muted, unmute } = studio;
  const { sound } = settings;
  const [tried, setTried] = useState(false);
  const here = sound === "host";
  const none = !here && pictureNews(picture).mood !== "good";
  const test = () => {
    if (here) playSound("reveal");
    else room.testTv();
    setTried(true);
  };
  return (
    <Row icon={Volume2} title={t("show.studio.sound")} value={t(`show.studio.sound.${sound}`)}>
      <Choice
        title={t("show.studio.sound.from")}
        options={["host", "picture"].map((key) => ({
          key,
          label: t(`show.studio.sound.${key}`),
          how: t(`show.studio.sound.${key}.how`),
        }))}
        value={sound}
        onChange={(key) => {
          set({ sound: key });
          setTried(false);
        }}
      />
      {here && muted ? (
        <Notice
          action={
            <Button
              type="button"
              variant="outline"
              className="px-3 py-2 text-sm"
              onClick={() => {
                unmute();
                test();
              }}
            >
              <Volume2 size={16} /> {t("show.studio.sound.unmute")}
            </Button>
          }
        >
          {t("show.studio.sound.muted")}
        </Notice>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button type="button" variant="outline" className="px-3.5 py-2.5 text-sm" disabled={none} onClick={test}>
            <Volume2 size={16} /> {t("show.studio.sound.test")}
          </Button>
          <p role="status" className={`min-w-40 flex-1 ${HOW}`}>
            {none ? t("show.studio.sound.none") : tried && t("show.studio.sound.bar")}
          </p>
        </div>
      )}
    </Row>
  );
}

/** Step by step, only what this show needs. */
function Help({ settings, upright }) {
  const { t } = useI18n();
  const picture = settings.sound === "picture";
  const steps = [
    "scene",
    "drag",
    settings.cameras !== "none" && "cams",
    picture && "sound",
    picture && "hear",
    settings.scenes.on && "scenes",
    "boxes",
  ].filter(Boolean);
  return (
    <Row icon={CircleHelp} title={t("show.studio.help")}>
      <ol className="flex flex-col gap-2 text-sm leading-snug">
        {steps.map((key, i) => (
          <li key={key} className="flex gap-2.5">
            <span aria-hidden className="mt-px font-pixel text-[10px] leading-5 text-indigo-600 dark:text-indigo-400">
              {i + 1}
            </span>
            <span>{t(`show.studio.help.${key}`)}</span>
          </li>
        ))}
      </ol>
      <p className={HOW}>
        {t("show.studio.help.nothing")} {t(upright ? "show.studio.help.sizeUpright" : "show.studio.help.size")}
      </p>
      <p className={HOW}>{t("show.studio.help.empty")}</p>
    </Row>
  );
}

const SHAPES = { wide: RectangleHorizontal, upright: RectangleVertical };

/** @param {object} props the studio, as useStudio makes it */
export default function IntoObs({ studio, i }) {
  const { t } = useI18n();
  const { settings, picture, linked, door, address, room } = studio;
  const [upright, setUpright] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [step, go] = useWay(picture);
  const layout = layoutFor(studio, upright);
  const { key, mood } = pictureNews(picture);

  const off = door === "elsewhere" || door === "failed";
  // (A wide one and an upright one belong together, and only one of them is loud. The room may not know that.)
  const { inObs, loud = inObs } = picture;
  const heard = settings.sound === "picture";
  const twice = (heard ? loud : inObs) > 1;
  const carried = step === "drop" || step === "asks";
  const known = key === "before" || key === "gone"; // (it is a source in OBS, but that isn't open)
  const is = mood === "good" ? "there" : mood === "busy" ? "wait" : known ? "before" : "drag";
  const says = off ? "off" : !linked ? "wait" : carried ? step : is;
  // What is good to know right now. (All of it lies on one another, so nothing below it moves.)
  const tip = { drop: "careful", pasted: "pasted" }[step] ?? (says === "before" ? "back" : "once");
  const tips = {
    once: ["once", "hidden"],
    careful: ["careful"],
    pasted: ["pasted"],
    back: [key === "before" && "lastTime", "back"].filter(Boolean),
  };

  return (
    <Card
      id="obs"
      n={4}
      i={i}
      done={mood === "good"}
      title={t("show.studio.obs")}
      aside={<PictureLight picture={picture} />}
    >
      <DragMe studio={studio} layout={layout} says={says} go={go} />
      <Fold open={says !== "there" || step === "pasted"} className="grid pt-2.5">
        {Object.entries(tips).map(([name, keys]) => (
          <p
            key={name}
            className={`[grid-area:1/1] ${SMALL} ${name === tip ? "qn-arrive" : "invisible"} ${
              name === "once" ? "" : "font-medium text-stone-800! dark:text-stone-100!"
            }`}
          >
            {keys.map((one) => t(`show.studio.obs.${one}`, { w: layout.width, h: layout.height })).join(" ")}
          </p>
        ))}
      </Fold>
      <div className="mt-3 mb-4 flex flex-wrap items-center gap-2">
        <CopyButton
          text={() => address("picture")}
          onCopied={() => go("pasted")}
          disabled={!linked}
          className="px-3 py-2 text-sm"
        >
          {t("show.studio.obs.copy")}
        </CopyButton>
        <Button
          type="button"
          variant="outline"
          className="px-3 py-2 text-sm"
          disabled={!linked}
          onClick={() => setBlocked(!openPicture(room.show.links.picture, layout))}
        >
          <AppWindow size={16} /> {t("show.studio.obs.window")}
        </Button>
        <Segments
          label={t("show.studio.obs.shape")}
          options={Object.entries(SHAPES).map(([key, icon]) => ({
            key,
            icon,
            label: <span className="sr-only">{t(`show.studio.obs.${key}`)}</span>,
          }))}
          value={upright ? "upright" : "wide"}
          onChange={(key) => setUpright(key === "upright")}
          className="ml-auto [&>button]:gap-0 [&>button]:px-2.5 [&>button]:py-1.5"
        />
      </div>
      <OldLink
        kind="picture"
        gone={{ lost: { says: "obs.lost" }, anew: { made: true } }[step]}
        room={room}
        onChange={(gone) => go(gone && "anew")}
      />
      <div role="status">
        <Fold open={blocked} className="pb-4">
          <Notice>{t("show.studio.obs.blocked")}</Notice>
        </Fold>
        <Fold open={twice} className="pb-4">
          {twice && (
            <Notice>{t(heard ? "show.studio.picture.twice.sound" : "show.studio.picture.twice", { n: inObs })}</Notice>
          )}
        </Fold>
      </div>
      <Cameras studio={studio} layout={layout} />
      <Sound studio={studio} />
      <Help settings={settings} upright={upright} />
    </Card>
  );
}
