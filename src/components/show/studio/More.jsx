/* ====================================================================
   MORE: what most streamers never have to touch
   --------------------------------------------------------------------
   A line for each thing, which says how it is set, and opens. Whatever is
   changed counts at once and stays from show to show.
   ==================================================================== */

import { useState } from "react";
import {
  Eye,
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
  Trash2,
  Trophy,
} from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { behindOf } from "../../../lib/stream/channel.js";
import { ownWords } from "../../../lib/stream/names.js";
import { PACES, normalizeStudio } from "../../../lib/stream/studio.js";
import { fitting, wordsIn } from "../../../lib/stream/wordList.js";
import { useEdition } from "../../EditionProvider.jsx";
import Glide from "../../Glide.jsx";
import Modal from "../../Modal.jsx";
import { Button, EditionSwitch, IconButton, Rank, inputCls } from "../../ui.jsx";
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

/** A dialog that is only there to look something up, or change it: what is done in it counts at once. */
function Sheet({ onClose, ...props }) {
  const { t } = useI18n();
  const foot = (
    <Button className="px-5 py-2.5" onClick={onClose}>
      {t("common.done")}
    </Button>
  );
  return <Modal onClose={onClose} foot={foot} {...props} />;
}

/** The names that are in the picture, or would be. Strangers have made them up, so nobody sees them without asking. */
function BestDialog({ mine, room, onClose }) {
  const { t } = useI18n();
  return (
    <Sheet title={t("show.studio.best.title")} icon={Trophy} onClose={onClose}>
      <p className={HOW}>{t("show.studio.best.how")}</p>
      <Glide className="mt-2 flex flex-col">
        {mine.map(({ user, name, points, place, hidden }) => (
          <div key={user} className="flex min-h-11 items-center gap-2.5 text-sm">
            <Rank i={place - 1} className="size-6 text-[9px]" />
            <span className={`min-w-0 flex-1 truncate font-medium ${hidden ? "line-through opacity-60" : ""}`}>
              {name}
            </span>
            <span className={`tabular-nums ${hidden ? "opacity-60" : ""}`}>{points}</span>
            {hidden && (
              <TwoTaps
                icon={Trash2}
                asks={t("show.studio.best.forget.sure")}
                aria-label={t("show.studio.best.forget", { name })}
                className="qn-pop px-2.5 py-1.5 text-xs"
                onConfirm={() => room.panel("forgetName", { user })}
              />
            )}
            <IconButton
              label={t(hidden ? "show.studio.best.show" : "show.studio.best.hide", { name })}
              onClick={() => room.panel("hideName", { user, yes: !hidden })}
            >
              {hidden ? <EyeOff size={17} className="text-red-600 dark:text-red-400" /> : <Eye size={17} />}
            </IconButton>
          </div>
        ))}
      </Glide>
    </Sheet>
  );
}

/** Whose names are seen, and whose votes count. */
function Viewers({ studio }) {
  const { t } = useI18n();
  const { settings, set, snapshot, chats, room } = studio;
  const { names, top, regulars } = settings;
  const { mine } = snapshot.names;
  const [looking, setLooking] = useState(false);
  const here = chats.reduce((sum, { login }) => sum + (snapshot.channels[login]?.here ?? 0), 0);
  return (
    <Row
      icon={Trophy}
      title={t("show.studio.viewers")}
      value={t(`show.studio.viewers.${names === "none" ? "off" : top ? "value" : "first"}`, { n: top })}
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
          options={[0, 3, 5, 10].map((n) => ({
            key: String(n),
            label: n ? `Top ${n}` : t("show.studio.best.none"),
            how: n > 3 ? t("show.studio.best.most") : undefined,
          }))}
          value={String(top)}
          onChange={(key) => set({ top: Number(key) })}
        />
      </Fold>
      <Fold open={mine.length > 0}>
        <Button type="button" variant="outline" className="px-3.5 py-2.5 text-sm" onClick={() => setLooking(true)}>
          <Eye size={16} /> {t("show.studio.best.look")}
        </Button>
      </Fold>
      <p className={HOW}>{t("show.studio.viewers.again")}</p>
      <Switch
        title={t("show.studio.regulars")}
        how={t("show.studio.regulars.how")}
        on={regulars}
        onChange={(yes) => set({ regulars: yes })}
      />
      <Fold open={regulars}>
        <p className={HOW}>{counted(t, "show.studio.regulars.now", here)}</p>
      </Fold>
      {looking && <BestDialog mine={mine} room={room} onClose={() => setLooking(false)} />}
    </Row>
  );
}

/** Which names do the words hide? Best tried with one's own. */
function TryName({ words }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  return (
    <>
      <label className="mt-4 block text-sm font-medium">
        {t("show.studio.words.try")}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("show.studio.words.try.hint")}
          autoComplete="off"
          spellCheck={false}
          maxLength={60}
          className={`mt-1 block font-normal ${inputCls}`}
        />
      </label>
      <p role="status" className="mt-1.5 min-h-5 text-sm leading-5">
        {name.trim() && t(`show.studio.words.try.${ownWords(words)(name) ? "yes" : "no"}`)}
      </p>
    </>
  );
}

/** Words that never show up in the picture. They are private, so they are only shown when somebody asks for them. */
function Words({ settings, set }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { text, rested, field } = useDraft(settings.words, (words) => {
    const { kept, from } = fitting(words);
    set({ words: kept });
    return from === null; // (what there is no room for stays in the field, and the field says so)
  });
  const many = wordsIn(settings.words).length;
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
        <Sheet title={t("show.studio.words")} icon={EyeOff} onClose={() => setOpen(false)}>
          <Notice>{t("show.studio.words.care")}</Notice>
          <textarea
            {...field}
            onKeyDown={undefined}
            aria-label={t("show.studio.words")}
            rows={6}
            spellCheck={false}
            autoComplete="off"
            className={`mt-3 block resize-none leading-relaxed ${inputCls}`}
          />
          <div role="status">
            <Fold open={rested} className="pt-2">
              <Notice>{rested && t("show.studio.words.most", { from: fitting(text).from })}</Notice>
            </Fold>
          </div>
          <p className={`mt-2 ${HOW}`}>{t("show.studio.words.how")}</p>
          <TryName words={fitting(text).kept} />
        </Sheet>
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

function Reset({ set, room, onFresh }) {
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
          onFresh();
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
 * @param {() => void} props.onFresh everything has been forgotten
 */
export default function More({ studio, i, slim = false, onFresh }) {
  const { t } = useI18n();
  const { settings, set, snapshot, show, room, chats, picture } = studio;
  return (
    <Card id="more" i={i} title={t("show.studio.more")}>
      <div className={`grid gap-x-8 ${slim ? "" : "md:grid-cols-2"}`}>
        <div>
          <Pace settings={settings} set={set} />
          <Viewers studio={studio} />
          <Words settings={settings} set={set} />
          <Delays chats={chats} snapshot={snapshot} show={show} />
        </div>
        <div>
          <Scenes settings={settings} set={set} lacks={picture.lacks} />
          <Style />
          <Links room={room} />
          <Reset set={set} room={room} onFresh={onFresh} />
        </div>
      </div>
    </Card>
  );
}
