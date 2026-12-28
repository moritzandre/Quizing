/* ====================================================================
   DEVICES — phones, TV, remote and this computer, and how they are doing
   --------------------------------------------------------------------
   Each has a lamp that says whether it is there, the way in (a QR code, a
   link, a window on this computer), and what can be switched on it from
   here. All four stand on the start screen; the lobby has the TV and the
   remote in one line, and during a game they are in a dialog.
   ==================================================================== */

import { Fragment, useState } from "react";
import {
  AppWindow,
  BellRing,
  Check,
  Gamepad2,
  Loader2,
  Maximize,
  Monitor,
  MonitorSmartphone,
  QrCode,
  Smartphone,
  Tv,
  Volume2,
} from "lucide-react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { tvNews } from "../lib/screens.js";
import { isMuted, playSound, setMuted } from "../lib/sound.js";
import { hasTvWindow, openTvWindow } from "../lib/tvWindow.js";
import Glide from "./Glide.jsx";
import Modal from "./Modal.jsx";
import { Avatar, Button, FOCUS, cardCls } from "./ui.jsx";
import { useQr } from "./useQr.js";

/** Another page of the room: the TV's ("present"), the remote's ("host"). */
const pageOf = (room, page) => room.link.replace("#/join/", `#/${page}/`);

/** Is it there? Green and awake, or grey and waiting. */
export const Lamp = ({ on, children }) => (
  <span
    key={on}
    className={`qn-pop inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
      on
        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
        : "bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400"
    }`}
  >
    <span
      className={`size-1.5 rounded-full ${on ? "bg-emerald-500" : "bg-stone-400 motion-safe:animate-pulse dark:bg-stone-500"}`}
    />
    {children}
  </span>
);

/** Something that is on or off over there. `busy` = it has been asked for, but hasn't happened yet. */
export const Toggle = ({ icon: Icon, on, busy = false, className = "px-2.5 py-2.5 text-sm", children, ...props }) => (
  <Button
    type="button"
    variant="outline"
    aria-pressed={!!on}
    className={`min-w-0 gap-1.5 leading-tight disabled:opacity-60 ${className}`}
    {...props}
  >
    {busy ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}
    <span className="min-w-0">{children}</span>
    {on && <Check size={15} strokeWidth={3} className="qn-pop text-emerald-600 dark:text-emerald-300" />}
  </Button>
);

/** `plain` = without a card's trimmings, because it stands on one already. */
const Device = ({ icon: Icon, title, on, state, plain, i = 0, children }) => (
  <section
    className={`qn-arrive flex min-w-0 flex-col gap-3 p-4 text-left ${plain ? "rounded-2xl border border-stone-200 dark:border-stone-700" : `${cardCls} shadow-sm`}`}
    style={{ "--i": i }}
  >
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex min-w-0 items-center gap-2 font-semibold">
        <Icon size={18} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
        <span className="truncate">{title}</span>
      </h3>
      {state && <Lamp on={on}>{state}</Lamp>}
    </div>
    {children}
  </section>
);

const Small = ({ children }) => <p className="text-xs text-stone-500 dark:text-stone-400">{children}</p>;

/** A link to be typed somewhere else, or (`whole`) to be sent to somebody. (It breaks after a slash, not in the code.) */
const Address = ({ url, whole }) => (
  <p className="select-all rounded-lg [overflow-wrap:anywhere] bg-stone-100 px-2.5 py-1.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300">
    {(whole ? url : url.replace(/^https?:\/\//, "")).split("/").map((part, i) => (
      <Fragment key={i}>
        {i > 0 && "/"}
        {i > 0 && <wbr />}
        {part}
      </Fragment>
    ))}
  </p>
);

const Code = ({ url, className = "size-28" }) => {
  const qr = useQr(url, 480);
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-stone-900/10 farm:ring-2 farm:ring-(color:--qn-wood) ${className}`}
    >
      {qr && <img src={qr} alt={url} className="qn-pop size-full" />}
    </div>
  );
};

/** The phones of the players: the way in, and who has found it. `players` = those of the game. */
export function PhonesCard({ room, players, plain, ...rest }) {
  const { t } = useI18n();
  const joined = Object.keys(room.participants);
  const linked = players.filter((p) => p.deviceIds?.some((d) => joined.includes(d)));
  return (
    <Device
      icon={Smartphone}
      title={t("devices.phones")}
      on={joined.length > 0}
      state={joined.length ? t("devices.joined", { n: joined.length }) : t("devices.notYet")}
      plain={plain}
      {...rest}
    >
      <div className="flex items-start gap-3">
        <Code url={room.link} />
        <div className="min-w-0">
          <p className="font-pixel text-lg tracking-widest">{room.code}</p>
          <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">{t("play.joinHint")}</p>
          {room.pass && <p className="mt-1 text-xs font-bold">{t("play.joinPass", { pass: room.pass })}</p>}
        </div>
      </div>
      {plain && <Address whole url={room.link} />}
      <Glide className="flex flex-wrap gap-1.5 empty:hidden">
        {linked.map((p) => (
          <span key={p.id} title={p.name} className="qn-pop inline-flex">
            <Avatar color={p.color} emoji={p.emoji} name={p.name} size={28} />
          </span>
        ))}
      </Glide>
    </Device>
  );
}

/** What the host's page can do for the TV. */
function useTvPage(room) {
  const { tvs, full, can } = room.screens;
  const [blocked, setBlocked] = useState(false);
  return {
    url: pageOf(room, "present"),
    there: tvs > 0,
    full,
    can,
    blocked,
    pending: !!room.tvWish?.on,
    open: () => setBlocked(!openTvWindow(pageOf(room, "present"))),
    toggleFull: () => room.fullTv(!full),
  };
}

/** What there is to say about the TV right now, as the last part of a text's key (`devices.…`). */
const newsOf = (room, tv, loud) => {
  if (!tv.there && tv.blocked) return "tvBlocked";
  const news = tvNews(room.screens, { asked: tv.pending, loud });
  // (While a window is being cast, full screen fills the television and leaves it as it is on this screen.
  // Before that, it would cover this screen.)
  return news === "tvSmall" && hasTvWindow() ? "tvBring" : news;
};

const OpenTv = ({ tv, className }) => {
  const { t } = useI18n();
  return (
    <Button type="button" variant={tv.there ? "outline" : "accent"} className={className} onClick={tv.open}>
      <AppWindow size={16} /> {t(tv.there && hasTvWindow() ? "devices.openAgain" : "devices.open")}
    </Button>
  );
};

const TvFull = ({ tv, className }) => {
  const { t } = useI18n();
  return (
    <Toggle
      icon={Maximize}
      on={tv.full}
      busy={tv.pending}
      disabled={!tv.there || !tv.can}
      onClick={tv.toggleFull}
      className={className}
    >
      {t("devices.full")}
    </Toggle>
  );
};

/** The TV. `soundOnTv` = the clips are to be heard there (without `setSoundOnTv`, that isn't up for discussion yet). */
export function TvCard({ room, soundOnTv = false, setSoundOnTv, ...rest }) {
  const { t } = useI18n();
  const tv = useTvPage(room);
  return (
    <Device
      icon={Tv}
      title={t("devices.tv")}
      on={tv.there}
      state={t(tv.there ? "devices.there" : "devices.notYet")}
      {...rest}
    >
      <OpenTv tv={tv} className="px-3 py-2.5 text-sm" />
      <div className={`grid gap-2 ${setSoundOnTv ? "grid-cols-2" : ""}`}>
        <TvFull tv={tv} />
        {setSoundOnTv && (
          <Toggle
            icon={Volume2}
            on={soundOnTv}
            onClick={() => setSoundOnTv(!soundOnTv)}
            title={t("play.soundOnTvHint")}
          >
            {t("devices.sound")}
          </Toggle>
        )}
      </div>
      {soundOnTv && tv.there && room.screens.sound && (
        <button
          type="button"
          onClick={room.testTv}
          className={`qn-arrive inline-flex items-center gap-1.5 self-start rounded-lg text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-300 ${FOCUS}`}
        >
          <BellRing size={14} /> {t("devices.test")}
        </button>
      )}
      <Small>{t(`devices.${newsOf(room, tv, soundOnTv)}`)}</Small>
      {!tv.there && <Address url={tv.url} />}
    </Device>
  );
}

/** The remote. Its code only shows when it is asked for: the players may be looking at this very screen. */
export function RemoteCard({ room, ...rest }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const there = room.screens.remotes > 0;
  return (
    <Device
      icon={Gamepad2}
      title={t("devices.remote")}
      on={there}
      state={t(there ? "devices.there" : "devices.notYet")}
      {...rest}
    >
      <div className="flex items-start gap-3">
        {shown && !there ? (
          <Code url={pageOf(room, "host")} />
        ) : (
          <button
            type="button"
            onClick={() => setShown(!there || !shown)}
            aria-label={t("devices.showQr")}
            className={`flex size-28 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 px-2 text-center text-xs font-medium text-stone-500 transition duration-200 hover:border-indigo-400 hover:text-indigo-700 active:scale-95 dark:border-stone-600 dark:text-stone-300 dark:hover:text-indigo-200 ${FOCUS}`}
          >
            {there ? <Check size={30} className="text-emerald-600 dark:text-emerald-300" /> : <QrCode size={30} />}
            {!there && t("devices.showQr")}
          </button>
        )}
        <Small>{t(there ? "devices.remoteReady" : "devices.remoteHow")}</Small>
      </div>
      {shown && !there && <Address url={pageOf(room, "host")} />}
    </Device>
  );
}

/** The computer this page is on. `full` = its own full screen, with the bigger type of the presentation mode. */
export function PcCard({ full, onFull, ...rest }) {
  const { t } = useI18n();
  const [loud, setLoud] = useState(() => !isMuted());
  const toggleSound = () => {
    setMuted(loud);
    setLoud(!loud);
    if (!loud) playSound("reveal"); // confirm that it is back
  };
  return (
    <Device icon={Monitor} title={t("devices.pc")} {...rest}>
      <div className="grid grid-cols-2 gap-2">
        <Toggle icon={Maximize} on={full} onClick={onFull}>
          {t("devices.full")}
        </Toggle>
        <Toggle icon={Volume2} on={loud} onClick={toggleSound}>
          {t("devices.sound")}
        </Toggle>
      </div>
      <Small>{t("devices.pcHow")}</Small>
    </Device>
  );
}

/** The room isn't open: phones, TV and remote have nowhere to go yet. Nothing goes online without this click. */
export function NoRoom({ room }) {
  const { t } = useI18n();
  return (
    <div className="py-3 text-center">
      <p className="text-sm text-stone-500 dark:text-stone-400">{t("play.devicesOff")}</p>
      <Button variant="accent" className="mt-4" onClick={() => room.enable()}>
        <Smartphone size={18} /> {t("buzzer.enable")}
      </Button>
    </div>
  );
}

/** Everything about the devices, in a dialog. */
export function DevicesDialog({ room, players, soundOnTv, setSoundOnTv, onClose }) {
  const { t } = useI18n();
  return (
    <Modal
      title={t("play.devices")}
      icon={MonitorSmartphone}
      className={room.enabled ? "max-w-4xl" : "max-w-md"}
      onClose={onClose}
    >
      {room.enabled ? (
        <div className="grid items-start gap-3 md:grid-cols-3">
          <PhonesCard plain room={room} players={players} />
          <TvCard plain i={1} room={room} soundOnTv={soundOnTv} setSoundOnTv={setSoundOnTv} />
          <RemoteCard plain i={2} room={room} />
        </div>
      ) : (
        <NoRoom room={room} />
      )}
    </Modal>
  );
}

/** The TV and the remote in one line, for the lobby: they can come in as soon as the room is open. */
export function DeviceLine({ room }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const tv = useTvPage(room);
  const remote = room.screens.remotes > 0;
  const news = newsOf(room, tv);
  const name = "flex items-center gap-2 font-semibold";
  return (
    <div
      className={`${cardCls} qn-arrive mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 shadow-sm`}
      style={{ "--i": 1 }}
    >
      <p className={name}>
        <Tv size={18} className="text-indigo-600 dark:text-indigo-400" /> {t("devices.tv")}
        <Lamp on={tv.there}>{t(tv.there ? "devices.there" : "devices.notYet")}</Lamp>
      </p>
      <OpenTv tv={tv} className="px-3.5 py-2.5 text-sm" />
      {tv.there && <TvFull tv={tv} className="px-3.5 py-2.5 text-sm" />}
      <p className={`${name} md:ml-auto`}>
        <Gamepad2 size={18} className="text-indigo-600 dark:text-indigo-400" /> {t("devices.remote")}
        <Lamp on={remote}>{t(remote ? "devices.there" : "devices.notYet")}</Lamp>
      </p>
      <Button type="button" variant="outline" className="px-3.5 py-2.5 text-sm" onClick={() => setOpen(true)}>
        <QrCode size={16} /> {t("devices.all")}
      </Button>
      {["tvBring", "tvPress", "tvBlocked"].includes(news) && (
        <div key={news} className="qn-arrive flex w-full flex-wrap items-center gap-2">
          <Small>{t(`devices.${news}`)}</Small>
          {news === "tvBlocked" && <Address url={tv.url} />}
        </div>
      )}
      {open && <DevicesDialog room={room} players={[]} onClose={() => setOpen(false)} />}
    </div>
  );
}
