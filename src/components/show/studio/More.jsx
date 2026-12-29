/* ====================================================================
   MORE: what most streamers never have to touch
   --------------------------------------------------------------------
   A line for each thing, which says how it is set, and opens. Whatever is
   changed counts at once and stays from show to show.
   ==================================================================== */

import { useState } from "react";
import {
  EyeOff,
  Hourglass,
  KeyRound,
  Minus,
  MonitorPlay,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Timer,
  Trophy,
} from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { behindOf } from "../../../lib/stream/channel.js";
import { PACES, normalizeStudio } from "../../../lib/stream/studio.js";
import { useEdition } from "../../EditionProvider.jsx";
import Modal from "../../Modal.jsx";
import { Button, EditionSwitch, IconButton, inputCls } from "../../ui.jsx";
import { HOW, STACK, counted } from "./looks.js";
import { Card, Choice, Fold, Notice, Row, Switch, TwoTaps } from "./pieces.jsx";
import { useDraft } from "./useDraft.js";

/** How the show goes on by itself, and what a chat's answer is worth. */
function Pace({ settings, set }) {
  const { t } = useI18n();
  const { seconds, auto, pay } = settings;
  const inOrder = [...PACES].sort((a, b) => a - b);
  return (
    <Row
      icon={Timer}
      title={t("show.studio.pace")}
      value={seconds ? t("show.studio.pace.value", { n: seconds }) : t("show.studio.pace.open")}
    >
      <Choice
        title={t("show.studio.pace.seconds")}
        options={inOrder.map((n) => ({
          key: String(n),
          label: n ? `${n} s` : t("show.studio.pace.free"),
          how: t(n ? "show.studio.pace.seconds.how" : "show.studio.pace.free.how"),
        }))}
        value={String(seconds)}
        onChange={(key) => set({ seconds: Number(key) })}
        tight
      />
      <Switch
        title={t("show.studio.auto")}
        how={t("show.studio.auto.how")}
        on={auto}
        onChange={(yes) => set({ auto: yes })}
      />
      <Choice
        title={t("show.studio.pay")}
        options={["auto", "full", "share"].map((key) => ({
          key,
          label: t(`show.studio.pay.${key}`),
          how: t(`show.studio.pay.${key}.how`),
        }))}
        value={pay}
        onChange={(key) => set({ pay: key })}
      />
    </Row>
  );
}

/** Whose names are seen, and whose votes count. */
function Viewers({ settings, set }) {
  const { t } = useI18n();
  const { names, top, regulars } = settings;
  const shown = names !== "none" && top > 0;
  return (
    <Row
      icon={Trophy}
      title={t("show.studio.viewers")}
      value={shown ? t("show.studio.viewers.value", { n: top }) : t("show.studio.viewers.off")}
    >
      <Choice
        title={t("show.studio.names")}
        options={["none", "asked", "all"].map((key) => ({
          key,
          label: t(`show.studio.names.${key}`),
          how: t(`show.studio.names.${key}.how`),
        }))}
        value={names}
        onChange={(key) => set({ names: key })}
      />
      <Fold open={names !== "none"}>
        <Choice
          title={t("show.studio.best")}
          options={[0, 3, 5, 10].map((n) => ({ key: String(n), label: n ? `Top ${n}` : t("show.studio.best.none") }))}
          value={String(top)}
          onChange={(key) => set({ top: Number(key) })}
        />
      </Fold>
      <Switch
        title={t("show.studio.regulars")}
        how={t("show.studio.regulars.how")}
        on={regulars}
        onChange={(yes) => set({ regulars: yes })}
      />
      <p className={HOW}>{t("show.studio.viewers.again")}</p>
    </Row>
  );
}

const wordsIn = (text) => text.split(/[\n,;]+/).filter((word) => word.trim()).length;

/** Words that never show up in the picture. They are private, so they are only shown when somebody asks for them. */
function Words({ settings, set }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { field } = useDraft(settings.words, (words) => set({ words }));
  const many = wordsIn(settings.words);
  return (
    <Row
      icon={EyeOff}
      title={t("show.studio.words")}
      value={many ? counted(t, "show.studio.words.value", many) : t("show.studio.words.none")}
    >
      <p className={HOW}>{t("show.studio.words.how")}</p>
      <Button type="button" variant="outline" className="w-fit px-3.5 py-2.5 text-sm" onClick={() => setOpen(true)}>
        {t("show.studio.words.open")}
      </Button>
      {open && (
        <Modal
          title={t("show.studio.words")}
          icon={EyeOff}
          onClose={() => setOpen(false)}
          foot={
            <Button className="px-5 py-2.5" onClick={() => setOpen(false)}>
              {t("common.done")}
            </Button>
          }
        >
          <Notice>{t("show.studio.words.care")}</Notice>
          <textarea
            {...field}
            onKeyDown={undefined}
            aria-label={t("show.studio.words")}
            rows={7}
            spellCheck={false}
            autoComplete="off"
            className={`mt-3 block resize-none leading-relaxed ${inputCls}`}
          />
          <p className={`mt-2 ${HOW}`}>{t("show.studio.words.how")}</p>
        </Modal>
      )}
    </Row>
  );
}

/** How far each chat is behind, for the rare case that the quiz measures it wrong. */
function Delays({ chats, snapshot, show }) {
  const { t } = useI18n();
  const all = chats.map((chat) => ({ ...chat, ...behindOf(chat.login, snapshot) }));
  const byHand = all.some(({ how }) => how === "hand");
  return (
    <Row
      icon={Hourglass}
      title={t("show.studio.delay")}
      value={t(byHand ? "show.studio.delay.hand" : "show.studio.delay.measured")}
    >
      <p className={HOW}>{t(all.length ? "show.studio.delay.how" : "show.studio.delay.none")}</p>
      {all.map(({ login, name, how, seconds }) => {
        const to = (n) => show.setDelay(login, Math.max(0, Math.min(60, n)));
        const from = seconds ?? Math.round(snapshot.channels[login]?.delay ?? 10);
        return (
          <div key={login} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
            {how === "hand" && (
              <Button
                type="button"
                variant="ghost"
                className="qn-pop px-2.5 py-1.5 text-xs"
                onClick={() => show.setDelay(login, null)}
              >
                <RotateCcw size={14} /> {t("show.studio.delay.auto")}
              </Button>
            )}
            <IconButton label={t("show.studio.delay.less", { name })} onClick={() => to(from - 1)}>
              <Minus size={16} />
            </IconButton>
            <span role="status" className="w-10 text-center font-semibold tabular-nums">
              {seconds === null ? "?" : `${seconds} s`}
            </span>
            <IconButton label={t("show.studio.delay.more", { name })} onClick={() => to(from + 1)}>
              <Plus size={16} />
            </IconButton>
          </div>
        );
      })}
    </Row>
  );
}

function SceneName({ label, name, onTake }) {
  const { field } = useDraft(name, onTake);
  return (
    <label className="block text-sm font-medium">
      {label}
      <input autoComplete="off" maxLength={80} className={`mt-1 block font-normal ${inputCls}`} {...field} />
    </label>
  );
}

/** OBS changes to another scene when a break begins, and back. If it can't, the picture says why (`lacks`). */
function Scenes({ settings, set, lacks }) {
  const { t } = useI18n();
  const { scenes } = settings;
  return (
    <Row
      icon={MonitorPlay}
      title={t("show.studio.scenes")}
      value={t(`show.studio.scenes.${!scenes.on ? "off" : lacks ? "stuck" : "value"}`)}
    >
      <Switch
        title={t("show.studio.scenes.on")}
        how={t("show.studio.scenes.how")}
        on={scenes.on}
        onChange={(on) => set({ scenes: { ...scenes, on } })}
      />
      <Fold open={scenes.on} className={STACK}>
        <div className="grid gap-3 sm:grid-cols-2">
          {["game", "cover"].map((key) => (
            <SceneName
              key={key}
              label={t(`show.studio.scenes.${key}`)}
              name={scenes[key]}
              onTake={(name) => set({ scenes: { ...scenes, [key]: name } })}
            />
          ))}
        </div>
        <div role="status">{lacks && <Notice>{t(`show.studio.scenes.no.${lacks}`)}</Notice>}</div>
        {lacks !== "rights" && <p className={HOW}>{t("show.studio.scenes.allow")}</p>}
        <p className={HOW}>{t("show.studio.scenes.once")}</p>
      </Fold>
    </Row>
  );
}

/** What the picture wears. */
function Style() {
  const { t } = useI18n();
  const { edition } = useEdition();
  return (
    <Row icon={Palette} title={t("show.studio.style")} value={t(`edition.${edition}`)}>
      <EditionSwitch className="w-full" />
      <p className={HOW}>{t("show.studio.style.how")}</p>
    </Row>
  );
}

const KINDS = ["picture", "guest", "helper"];

/** The links stay the same from show to show. Here is what to do when one has got into the wrong hands. */
function Links({ room }) {
  const { t } = useI18n();
  const [made, setMade] = useState(null);
  return (
    <Row icon={KeyRound} title={t("show.studio.links")}>
      <p className={HOW}>{t("show.studio.links.how")}</p>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((kind) => (
          <TwoTaps
            key={kind}
            icon={RefreshCw}
            className="px-3 py-2 text-sm"
            onConfirm={() => {
              room.renew(kind);
              setMade(kind);
            }}
          >
            {t(`show.studio.links.${kind}`)}
          </TwoTaps>
        ))}
      </div>
      <div role="status" className="empty:-mt-3.5">
        {made && (
          <p key={made} className="qn-arrive text-sm font-medium text-emerald-800 dark:text-emerald-300">
            {t(`show.studio.links.${made}.done`)}
          </p>
        )}
      </div>
    </Row>
  );
}

function Reset({ set, room }) {
  const { t } = useI18n();
  return (
    <Row icon={RotateCcw} title={t("show.studio.reset")}>
      <p className={HOW}>{t("show.studio.reset.how")}</p>
      <TwoTaps
        icon={RotateCcw}
        className="w-fit px-3.5 py-2.5 text-sm"
        onConfirm={() => {
          set(normalizeStudio({}));
          KINDS.forEach((kind) => room.renew(kind));
        }}
      >
        {t("show.studio.reset.do")}
      </TwoTaps>
    </Row>
  );
}

/**
 * @param {object} props
 * @param {object} props.studio as useStudio makes it
 * @param {boolean} [props.slim] there is only room for one column
 */
export default function More({ studio, i, slim = false }) {
  const { t } = useI18n();
  const { settings, set, snapshot, show, room, chats, picture } = studio;
  return (
    <Card id="more" i={i} title={t("show.studio.more")}>
      <div className={`grid gap-x-8 ${slim ? "" : "md:grid-cols-2"}`}>
        <div>
          <Pace settings={settings} set={set} />
          <Viewers settings={settings} set={set} />
          <Words settings={settings} set={set} />
          <Delays chats={chats} snapshot={snapshot} show={show} />
        </div>
        <div>
          <Scenes settings={settings} set={set} lacks={picture.lacks} />
          <Style />
          <Links room={room} />
          <Reset set={set} room={room} />
        </div>
      </div>
    </Card>
  );
}
