/* ====================================================================
   THE PICTURE IN OBS
   --------------------------------------------------------------------
   One large thing to drag onto OBS: a small drawing of the picture itself,
   which shows at the same time where everything will lie. Below it are the
   other way (copying the link), a look at the picture in a window, and what
   OBS has to know about cameras and sound.

   The link is only in the drag itself. An `href` would write it at the
   bottom of the browser's window as soon as the mouse is over it.
   ==================================================================== */

import { useEffect, useRef, useState } from "react";
import {
  AppWindow,
  Check,
  CircleHelp,
  Grab,
  Loader2,
  RectangleHorizontal,
  RectangleVertical,
  Unplug,
  Video,
  Volume2,
} from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { isMuted, playSound, setMuted } from "../../../lib/sound.js";
import { dragLink } from "../../../lib/stream/intoObs.js";
import { openPicture } from "../../../lib/stream/pictureWindow.js";
import { pictureNews } from "../../../lib/stream/ready.js";
import { ticking } from "../../../lib/ticker.js";
import { Button, Segments } from "../../ui.jsx";
import CameraNumbers from "./CameraNumbers.jsx";
import MiniPicture from "./MiniPicture.jsx";
import { layoutOf } from "./later.js";
import { HOW, SMALL, STACK } from "./looks.js";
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
  const minutes = gone ? Math.floor((Date.now() - picture.seen) / 60_000) : 0;
  return (
    <Light mood={mood}>
      {t(`show.studio.picture.${gone && !minutes ? "justGone" : gone && minutes > 90 ? "longGone" : key}`, {
        n: minutes,
      })}
    </Light>
  );
}

/** So long (ms) the studio reminds of OBS's question after something has been let go over it. */
const ASKS = 15_000;

/** The drawing, which can be dragged onto OBS. */
function DragMe({ studio, layout }) {
  const { t } = useI18n();
  const { linked, door, address, picture, parties } = studio;
  const [drag, setDrag] = useState(null); // "drop" = under way, "asks" = let go somewhere
  const pill = useRef(null);
  useEffect(() => {
    if (drag !== "asks") return;
    const id = setTimeout(() => setDrag(null), ASKS);
    return () => clearTimeout(id);
  }, [drag]);

  const { width, height } = layout;
  const there = pictureNews(picture).mood === "good" && !drag;
  const off = door === "elsewhere" || door === "failed";
  const says = off ? "off" : !linked ? "wait" : (drag ?? (there ? "there" : "drag"));
  const Icon = off ? Unplug : !linked ? Loader2 : there ? Check : Grab;
  return (
    <div
      role="img"
      aria-label={t("show.studio.obs.drawing")}
      draggable={linked}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/uri-list", dragLink(address("picture"), layout));
        e.dataTransfer.effectAllowed = "copyLink";
        e.dataTransfer.setDragImage(pill.current, pill.current.offsetWidth / 2, pill.current.offsetHeight / 2);
        setTimeout(() => setDrag("drop")); // (a page that changes right now ends the drag in Chrome)
      }}
      onDragEnd={(e) => setDrag(e.dataTransfer.dropEffect === "none" ? null : "asks")}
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
        {!there && (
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
        <span className={`absolute inset-0 flex justify-center p-2 ${there ? "items-end" : "items-center"}`}>
          <span ref={pill} key={says} className="qn-pop">
            <span
              className={`flex items-center gap-2 rounded-xl text-center font-semibold text-white shadow-lg ${
                there
                  ? "bg-emerald-700 px-2.5 py-1 text-xs"
                  : "bg-violet-700 px-4 py-2.5 text-base ring-2 ring-white/80 xmas:bg-red-700 farm:bg-[#a8451f]"
              } ${says === "drag" ? "qn-float" : ""}`}
            >
              <Icon
                size={there ? 15 : 20}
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
  const { settings, set, picture, room } = studio;
  const { sound } = settings;
  const [muted, setMutedNow] = useState(isMuted);
  const [tried, setTried] = useState(false);
  const here = sound === "host";
  const none = !here && !picture.there;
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
                setMuted(false);
                setMutedNow(false);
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
  const { settings, picture, linked, address, room } = studio;
  const [upright, setUpright] = useState(false);
  const [refused, setRefused] = useState(false);
  const layout = layoutFor(studio, upright);
  const twice = picture.inObs > 1 && settings.sound === "picture";
  return (
    <Card
      id="obs"
      n={4}
      i={i}
      done={pictureNews(picture).mood === "good"}
      title={t("show.studio.obs")}
      aside={<PictureLight picture={picture} />}
    >
      <DragMe studio={studio} layout={layout} />
      <p className={`mt-2.5 ${SMALL}`}>{t("show.studio.obs.once")}</p>
      <div className="mt-3 mb-4 flex flex-wrap items-center gap-2">
        <CopyButton text={() => address("picture")} disabled={!linked} className="px-3 py-2 text-sm">
          {t("show.studio.obs.copy")}
        </CopyButton>
        <Button
          type="button"
          variant="outline"
          className="px-3 py-2 text-sm"
          disabled={!linked}
          onClick={() => setRefused(!openPicture(room.show.links.picture, layout))}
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
      <div role="status">
        <Fold open={refused} className="pb-4">
          <Notice>{t("show.studio.obs.blocked")}</Notice>
        </Fold>
        <Fold open={twice} className="pb-4">
          {twice && <Notice>{t("show.studio.picture.twice", { n: picture.inObs })}</Notice>}
        </Fold>
      </div>
      <Cameras studio={studio} layout={layout} />
      <Sound studio={studio} />
      <Help settings={settings} upright={upright} />
    </Card>
  );
}
