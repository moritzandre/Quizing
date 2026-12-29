/* ====================================================================
   A GUEST'S CAMERA — the dialog for it, and the frame that sends it
   --------------------------------------------------------------------
   First they see themselves, and nobody else does. When they say yes, the
   page of VDO.Ninja takes over in a small frame, in the very same place.

   That frame has to be the same one, in the same place of the document, for
   as long as they are on air, whatever this page shows meanwhile: every new
   connection begins with 20 seconds of a picture in which nobody can be
   recognized. So the dialog is always there, only that it is closed mostly,
   and then nothing in it can be seen, pressed or focused.
   ==================================================================== */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Eye, Smartphone, TriangleAlert, Video, VideoOff, X, Zap } from "lucide-react";
import "../../i18n/show/camera.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Button, FOCUS, IconButton, cardCls, inputCls } from "../ui.jsx";
import { useClickGuard } from "../useClickGuard.js";
import CameraTerms from "./CameraTerms.jsx";
import { Fold } from "./studio/pieces.jsx";
import { useDesk } from "./useFront.js";
import { useLong } from "./useLong.js";

/** After this long (ms) the browser may be waiting for a second yes. (Mostly everything is done after two seconds.) */
const SLOW = 4000;
/** On a phone that is held across, every line counts. */
const LOW = {
  sheet: "[@media(max-height:480px)]:p-3",
  head: "[@media(max-height:480px)]:mb-1",
  foot: "[@media(max-height:480px)]:mt-2",
};
/** Their page keeps this much (px) of its own height for buttons that we have switched off. */
const BAR = 54;

/** Behind the picture, and in front of it as long as there is none. */
const DARK = "bg-stone-900 dark:bg-stone-950";

/** They see themselves, in front of what the viewers see. Not mirrored: it is how the others will see them. */
function Own({ stream, onShape }) {
  const play = useCallback(
    (video) => {
      if (video) video.srcObject = stream;
    },
    [stream],
  );
  const measure = ({ currentTarget: { videoWidth, videoHeight } }) => onShape(videoHeight > videoWidth);
  return (
    <video
      ref={play}
      autoPlay
      muted
      playsInline
      onLoadedMetadata={measure}
      onResize={measure}
      className={`absolute inset-0 h-full w-full object-contain ${DARK}`}
    />
  );
}

/** What the picture says while there is none: a sign, and what we are waiting for. */
const Cover = ({ icon: Icon, waits, late = false, children }) => (
  <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center ${DARK}`}>
    <Icon size={40} className={`shrink-0 text-stone-400 ${waits ? "motion-safe:animate-pulse" : ""}`} />
    {children && (
      <p
        className="qn-arrive max-w-sm text-balance text-sm font-semibold leading-snug"
        style={{ "--after": late ? "0.6s" : "0s" }} // (whoever has allowed it already isn't asked)
      >
        {children}
      </p>
    )}
  </div>
);

/** Which camera? `leave` = nobody has to do with this any more: with the keys, they would only choose another one. */
function Which({ list, one, next, change, leave }) {
  const { t } = useI18n();
  if (!list.length) return null;
  const at = list.findIndex(({ id }) => id === (next ?? one)?.id);
  const nameOf = ({ side, name, no }, i) => {
    if (!side && !name) return t("show.camera.nth", { n: i + 1 });
    const says = side ? t(`show.camera.${side}`) : name;
    return no ? `${says} (${no + 1})` : says;
  };
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{t("show.camera.which")}</span>
      <select
        value={at}
        onChange={({ target }) => {
          change(list[+target.value]);
          if (!target.matches(":focus-visible")) leave(); // (whoever goes through them with the keys stays)
        }}
        className={`${inputCls} cursor-pointer py-2.5 focus-visible:ring-2 focus-visible:ring-indigo-500`}
      >
        {at < 0 && (
          <option value={-1} disabled>
            {t("show.camera.pick")}
          </option>
        )}
        {list.map((camera, i) => (
          <option key={i} value={i}>
            {nameOf(camera, i)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Two programs want the same camera. Whoever streams has that all the time, so the way out is never far. */
function BothWays({ busy }) {
  const { t } = useI18n();
  const id = useId();
  const [open, setOpen] = useState(false);
  const steps = (
    <>
      <ol className="flex flex-col gap-1.5">
        {[1, 2, 3].map((n) => (
          <li key={n} className="flex gap-2">
            <span aria-hidden className="mt-1 font-pixel text-[9px] text-indigo-600 dark:text-indigo-300">
              {n}
            </span>
            {t(`show.camera.obs.${n}`)}
          </li>
        ))}
      </ol>
      <p className="mt-2">{t("show.camera.obs.windows")}</p>
    </>
  );
  if (busy)
    return (
      <div className="text-pretty text-sm leading-snug">
        <p className="mb-2">{t("show.camera.help.busy")}</p>
        {steps}
      </div>
    );
  return (
    <div className="text-pretty text-sm leading-snug">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-1.5 rounded-lg py-1.5 text-left font-semibold ${FOCUS}`}
      >
        {t("show.camera.obs")}
        <ChevronDown
          size={16}
          className={`shrink-0 transition-transform duration-300 ease-spring ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div id={id}>
        <Fold open={open} className="pt-1.5">
          {steps}
        </Fold>
      </div>
    </div>
  );
}

/** What helps, if that is something else on a phone. */
const ON_PHONES = ["busy", "system"];

/** How it stands, in words. */
function Says({ camera, tall }) {
  const { t } = useI18n();
  const desk = useDesk();
  const { at, why, live, next, stream } = camera;
  const slow = useLong(at, SLOW) && at === "starting";
  const text = "text-pretty text-sm leading-snug";
  if (at === "stuck")
    return (
      <div className="qn-arrive flex flex-col gap-2">
        <p className="flex gap-2 text-pretty font-bold leading-snug">
          <TriangleAlert size={20} className="shrink-0 text-amber-600 dark:text-amber-400" />
          {t(`show.camera.why.${why}`)}
        </p>
        {why === "busy" && desk ? (
          <BothWays busy />
        ) : (
          <p className={text}>{t(`show.camera.help.${why}${!desk && ON_PHONES.includes(why) ? ".phone" : ""}`)}</p>
        )}
        {live && <p className={text}>{t("show.camera.goOn")}</p>}
      </div>
    );
  return (
    <div className={`flex flex-col gap-3 ${text}`}>
      {at === "asking" && <p>{t("show.camera.nobody")}</p>}
      {at === "looking" && (
        <p>
          <CameraTerms />
        </p>
      )}
      {at === "looking" && stream && tall && !desk && (
        <p className="qn-arrive flex gap-2 font-semibold">
          <Smartphone size={18} className="mt-px shrink-0 rotate-90 text-indigo-600 dark:text-indigo-300" />
          {t("show.camera.turn")}
        </p>
      )}
      {slow && <p className="qn-arrive">{t("show.camera.twice")}</p>}
      {at === "on" && why && (
        <p role="status" className="qn-arrive flex gap-2 font-semibold">
          <TriangleAlert size={18} className="mt-px shrink-0 text-amber-600 dark:text-amber-400" />
          {t("show.camera.kept")}
        </p>
      )}
      {at === "on" && next && <p className="qn-arrive">{t(`show.camera.trying${desk ? "" : ".phone"}`)}</p>}
      {at === "on" && !next && !why && (
        <p>
          <b className="block text-base">{t("show.camera.isOn")}</b>
          {t("show.camera.blurred")}
        </p>
      )}
      {desk && at !== "asking" && <BothWays key={why} busy={why === "busy"} />}
    </div>
  );
}

/**
 * @param {object} props
 * @param {ReturnType<typeof import("./useSeatCamera.js").useSeatCamera>} props.camera
 * @param {boolean} props.asks a question is open, or about to
 */
export default function SeatCamera({ camera, asks }) {
  const { t } = useI18n();
  const desk = useDesk();
  const { wanted, open, at, why, live, one, next, stream, frame, frameRef, close, off, change, retry, show } = camera;
  const trying = at === "on" && !!next; // another one, and the viewers still see the old one
  const guard = useClickGuard(`${open} ${live} ${at === "stuck"} ${trying}`); // (where "yes" was, there is "off" now)
  const title = useId();
  const sheet = useRef(null);
  const [tall, setTall] = useState(false); // a phone that is held upright
  const over = useRef(close);
  over.current = close;
  useEffect(() => {
    if (!open) return;
    const box = sheet.current;
    box.focus({ preventScroll: true });
    const key = (e) => e.key === "Escape" && over.current();
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      if (box.contains(document.activeElement)) document.activeElement.blur(); // (or the space bar would press it)
    };
  }, [open]);
  const pressed = useRef(null); // selecting something, and letting go beside it, closes nothing
  const beside = {
    onPointerDown: (e) => (pressed.current = e.target),
    onClick: (e) => e.target === e.currentTarget && pressed.current === e.target && close(),
  };

  const silent = why === "silent" && !!frame; // maybe there is something to press in there
  return (
    <>
      {(wanted || frame) && (
        <div
          inert={!open}
          onClickCapture={guard}
          {...beside}
          className={`fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 text-left sm:items-center ${
            // (it has to be there at once: nothing can be focused in something that is still about to be seen)
            open
              ? "qn-veil"
              : "invisible opacity-0 transition-[opacity,visibility] duration-200 motion-reduce:transition-none"
          }`}
        >
          <div
            ref={sheet}
            tabIndex={-1}
            {...(open && { role: "dialog", "aria-modal": true, "aria-labelledby": title })}
            className={`flex max-h-[90dvh] w-full max-w-4xl flex-col p-5 text-stone-900 shadow-2xl outline-none dark:text-stone-100 ${LOW.sheet} ${cardCls} ${
              open ? "qn-sheet" : ""
            }`}
          >
            <div className={`mb-3 flex shrink-0 items-center justify-between gap-2 ${LOW.head}`}>
              <h3 id={title} className="flex min-w-0 items-center gap-2 text-base font-semibold">
                <Video size={18} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span className="truncate">{t("show.camera.title")}</span>
              </h3>
              <IconButton label={t("common.close")} onClick={close} className="-mr-1.5">
                <X size={18} />
              </IconButton>
            </div>
            {asks && (
              <div
                role="alert"
                className="qn-pop mb-3 flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-amber-300 py-1.5 pl-3 pr-1.5 text-sm font-bold text-amber-950"
              >
                <span className="flex items-center gap-2">
                  <Zap size={18} className="shrink-0" />
                  {t("show.camera.question")}
                </span>
                <button
                  autoFocus // (whatever they were about to do: the keys are for the question now)
                  onClick={close}
                  className={`rounded-lg bg-amber-950 px-3 py-1.5 text-amber-50 transition active:scale-95 ${FOCUS}`}
                >
                  {t("show.camera.toQuestion")}
                </button>
              </div>
            )}
            <div className="qn-scroll -mx-2 grid min-h-0 gap-4 overflow-y-auto px-2 py-1 sm:grid-cols-[1.25fr_1fr]">
              <div className={`relative aspect-video self-start overflow-hidden rounded-2xl text-white ${DARK}`}>
                {frame && (
                  <iframe
                    key={frame.n}
                    ref={frameRef}
                    src={frame.src}
                    title={t("show.camera.title")}
                    allow="camera"
                    referrerPolicy="no-referrer"
                    tabIndex={-1}
                    inert={!silent}
                    className="absolute inset-x-0 top-0 w-full border-0"
                    style={{ height: `calc(100% + ${silent ? 0 : BAR}px)` }}
                  />
                )}
                {stream && <Own stream={stream} onShape={setTall} />}
                {at === "asking" && (
                  <Cover icon={Video} waits late>
                    {t("show.camera.asking")}
                  </Cover>
                )}
                {at === "looking" && !stream && <Cover icon={Video} waits />}
                {at === "starting" && (
                  <Cover icon={Video} waits>
                    {t("show.camera.soon")}
                  </Cover>
                )}
                {at === "stuck" && !silent && <Cover icon={VideoOff} />}
                {(at === "on" || stream) && (
                  <span
                    className={`absolute left-2 top-2 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                      stream ? "bg-black/70" : "bg-red-600"
                    }`}
                  >
                    {stream ? <Eye size={14} /> : <Video size={14} />}
                    {t(stream ? "show.camera.onlyYou" : "show.camera.everybody")}
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-3">
                <Which {...camera} leave={() => sheet.current.focus({ preventScroll: true })} />
                <Says camera={camera} tall={tall} />
              </div>
            </div>
            <div className={`mt-4 flex shrink-0 flex-wrap items-center justify-end gap-2 ${LOW.foot}`}>
              <Button
                variant="outline"
                className="px-4 py-2 text-sm"
                onClick={() => {
                  if (trying) return change(one);
                  off();
                  close();
                }}
              >
                {t(live && !trying ? "show.camera.off" : "show.camera.never")}
              </Button>
              {at === "stuck" && why !== "insecure" && (
                <Button className="px-4 py-2 text-sm" onClick={retry}>
                  {t("show.camera.again")}
                </Button>
              )}
              {live && at !== "stuck" && !trying && (
                <Button className="px-4 py-2 text-sm" onClick={close}>
                  {t("common.done")}
                </Button>
              )}
              {(trying || (!live && at !== "stuck")) && (
                <Button className="px-4 py-2 text-sm" disabled={!stream && (desk || !trying)} onClick={show}>
                  <Video size={16} />
                  {t(trying ? "show.camera.take" : "show.camera.show")}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
