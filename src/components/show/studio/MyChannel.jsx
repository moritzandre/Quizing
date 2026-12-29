/* ====================================================================
   MY CHANNEL
   --------------------------------------------------------------------
   The one thing the studio can't do without: a name to type, and then a
   lamp that says in plain words how the chat is doing. If the chat has
   rules that keep viewers from playing, they are told in words a streamer
   can do something about, with the command to copy.
   ==================================================================== */

import { useEffect, useId, useRef, useState } from "react";
import { Palette, Plug, ShieldCheck } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { FAR_BEHIND, behindOf, chatNews, chatRules, readChannel, timeSpan } from "../../../lib/stream/channel.js";
import { hostSits, ownChat } from "../../../lib/stream/studio.js";
import { useEdition } from "../../EditionProvider.jsx";
import Modal from "../../Modal.jsx";
import { Avatar, Button, FOCUS, PLAYER_COLORS, inputCls, spritesFor } from "../../ui.jsx";
import BackIn from "./BackIn.jsx";
import { HOW, SMALL, counted, goTo, spanOf } from "./looks.js";
import { Card, CopyButton, Fold, Light, Notice } from "./pieces.jsx";
import { useDraft } from "./useDraft.js";

function ChannelField({ channel, optional, onTake }) {
  const { t } = useI18n();
  const id = useId();
  const { text, rested, field } = useDraft(channel, (typed) => {
    const { login, problem } = readChannel(typed);
    if (problem) return false;
    onTake(login);
  });
  const { problem } = readChannel(text);
  const wrong = rested && problem;
  // The first time, this is the one thing to type.
  const input = useRef(null);
  const first = useRef(!channel && !optional);
  useEffect(() => {
    if (first.current) input.current.focus({ preventScroll: true });
  }, []);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {t("show.studio.channel.field")}
      </label>
      <div
        className={`flex items-center rounded-xl border bg-white pl-3.5 transition-[border-color,box-shadow] focus-within:ring-2 focus-within:ring-indigo-500 dark:bg-stone-800 ${
          wrong ? "border-red-500" : "border-stone-300 dark:border-stone-600"
        }`}
      >
        <span aria-hidden className="text-stone-500 dark:text-stone-400">
          twitch.tv/
        </span>
        <input
          ref={input}
          id={id}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={t("show.studio.channel.hint")}
          aria-invalid={!!wrong}
          aria-describedby={`${id}-how`}
          className="min-w-0 flex-1 rounded-r-xl bg-transparent py-2.5 pl-px pr-3 text-lg font-semibold outline-none placeholder:font-normal placeholder:text-stone-500 dark:placeholder:text-stone-400"
          {...field}
        />
      </div>
      <div id={`${id}-how`} role="status">
        <Fold open={!!wrong || (optional && !text)} className="pt-1.5">
          <p className={wrong ? "text-sm text-red-700 dark:text-red-300" : HOW}>
            {t(wrong ? `show.studio.channel.${problem}` : "show.studio.channel.optional")}
          </p>
        </Fold>
      </div>
    </div>
  );
}

function NameField({ name, placeholder, onTake }) {
  const { t } = useI18n();
  const id = useId();
  const { field } = useDraft(name, onTake);
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {t("show.studio.name")}
      </label>
      <input id={id} autoComplete="off" maxLength={25} placeholder={placeholder} className={inputCls} {...field} />
    </div>
  );
}

/** Which character I am in the picture, and its colour. */
function LookDialog({ me, onChange, onClose }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  return (
    <Modal
      title={t("show.studio.look.title")}
      icon={Palette}
      onClose={onClose}
      foot={
        <Button className="px-5 py-2.5" onClick={onClose}>
          {t("common.done")}
        </Button>
      }
    >
      {/* (hats stand out at the top) */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1 xmas:pt-4 farm:pt-4">
        <Avatar key={me.emoji + me.color} {...me} size={64} className="qn-hop shadow-sm" />
        <div className="flex min-w-0 flex-1 basis-60 flex-wrap gap-2.5">
          {PLAYER_COLORS.map((color, i) => (
            <button
              key={color}
              type="button"
              aria-pressed={me.color === color}
              aria-label={t("join.colorN", { n: i + 1 })}
              onClick={() => onChange({ color })}
              style={{ backgroundColor: color }}
              className={`size-9 rounded-full transition duration-300 ease-spring active:scale-75 ${FOCUS} ${
                me.color === color
                  ? "scale-105 ring-2 ring-stone-900 ring-offset-2 ring-offset-white dark:ring-stone-100 dark:ring-offset-stone-900"
                  : ""
              }`}
            />
          ))}
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-1.5 xmas:gap-y-2.5 farm:gap-y-2.5">
        {spritesFor(edition).map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-pressed={me.emoji === emoji}
            aria-label={emoji}
            onClick={() => onChange({ emoji })}
            className={`rounded-xl p-1 transition duration-300 ease-spring active:scale-75 ${FOCUS} ${
              me.emoji === emoji
                ? "scale-110 bg-stone-900 ring-2 ring-stone-900 dark:bg-stone-100 dark:ring-stone-100"
                : "bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700"
            }`}
          >
            <Avatar color={me.color} emoji={emoji} size={36} />
          </button>
        ))}
      </div>
    </Modal>
  );
}

/**
 * @param {object} props
 * @param {object} props.studio as useStudio makes it
 * @param {boolean} props.hasAccount there is a card where the streamer can connect their account
 */
export default function MyChannel({ studio, i, hasAccount }) {
  const { t, lang } = useI18n();
  const { settings, set, snapshot, me, room, partOf } = studio;
  const { channel, way, name } = settings;
  const [looking, setLooking] = useState(false);

  const news = chatNews(channel, snapshot, partOf(channel));
  const reads = news.key === "on";
  const chat = snapshot.channels[channel] ?? {};
  const rules = reads ? chatRules(chat) : [];
  const behind = behindOf(channel, snapshot);
  // How many there really are is only known once they have answered something.
  const voters = snapshot.aux?.chats.find(({ login }) => login === channel)?.voters;
  const alone = way === "chat" && voters === 1; // (from two on they win about half of the evenings, see ballot.js)
  // (whoever wants to know whether their chat is read writes something themselves)
  const quiet = chat.tried ? "quiet.tried" : "quiet";
  const number = (n) => (n === undefined ? {} : { n, time: spanOf(lang, timeSpan(n)) });

  return (
    <Card
      id="channel"
      n={2}
      i={i}
      done={news.key === "off" || (!!channel && news.mood === "good" && !rules.some(({ stops }) => stops))}
      title={t("show.studio.channel")}
      aside={<Light mood={news.mood}>{t(`show.studio.chat.${news.key}`)}</Light>}
    >
      <ChannelField channel={channel} optional={way === "guests"} onTake={(login) => set({ channel: login })} />

      <Fold open={news.key === "refused" && hasAccount} className="pt-3">
        <Notice
          action={
            <Button type="button" variant="outline" className="px-3 py-2 text-sm" onClick={() => goTo("account")}>
              <Plug size={15} /> {t("show.studio.refused.do")}
            </Button>
          }
        >
          {t("show.studio.refused")}
        </Notice>
      </Fold>
      <Fold open={news.key === "rests"} className="pt-3">
        <Notice action={<BackIn login={channel} room={room} />}>{t("show.studio.rests")}</Notice>
      </Fold>
      <Fold open={reads} className="flex flex-col gap-2.5 pt-3">
        <p className="text-sm leading-snug text-stone-700 dark:text-stone-300">
          {chat.here ? counted(t, "show.studio.here", chat.here) : t(`show.studio.${quiet}`)}{" "}
          {counted(t, `show.studio.behind.${behind.how}`, behind.many, { n: behind.many ?? behind.seconds })}{" "}
          {behind.seconds > FAR_BEHIND && t("show.studio.behind.far")}
        </p>
        {rules.map(({ key, n, command }) => (
          <Notice
            key={key}
            action={
              <span className="flex items-center gap-2 text-xs font-medium">
                {t("show.studio.rule.off")}
                <CopyButton
                  text={command}
                  className="px-2.5 py-1.5 font-mono text-xs"
                  aria-label={t("show.studio.rule.copy", { command })}
                >
                  {command}
                </CopyButton>
              </span>
            }
          >
            {t(`show.studio.rule.${key}`, number(n))}
          </Notice>
        ))}
        {hostSits(settings) && ownChat(settings) && <p className={HOW}>{t("show.studio.hideChat")}</p>}
        {alone && <p className={HOW}>{t("show.studio.alone")}</p>}
      </Fold>

      <div className="mt-4 flex items-end gap-3">
        <button
          type="button"
          onClick={() => setLooking(true)}
          aria-label={t("show.studio.look")}
          title={t("show.studio.look")}
          className={`group relative shrink-0 rounded-full transition-transform duration-300 ease-spring active:scale-90 motion-safe:hover:scale-110 ${FOCUS}`}
        >
          <Avatar key={me.emoji + me.color} {...me} size={52} className="qn-hop" />
          <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-indigo-600 text-white ring-2 ring-white dark:ring-stone-900">
            <Palette size={13} />
          </span>
        </button>
        <NameField
          name={name}
          placeholder={channel || t("show.studio.name.hint")}
          onTake={(typed) => set({ name: typed })}
        />
      </div>

      <p className={`mt-4 flex gap-2 ${SMALL}`}>
        <ShieldCheck size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>
          {t("show.studio.data")}{" "}
          <a
            href="#/privacy/viewers"
            target="_blank"
            rel="noopener"
            className={`rounded-sm font-semibold underline underline-offset-2 hover:text-stone-900 dark:hover:text-stone-100 ${FOCUS}`}
          >
            {t("show.studio.data.more")}
          </a>
        </span>
      </p>
      {looking && <LookDialog me={me} onChange={set} onClose={() => setLooking(false)} />}
    </Card>
  );
}
