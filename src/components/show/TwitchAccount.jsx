/* ====================================================================
   TWITCH ACCOUNT — the host's, for whoever wants to connect it
   --------------------------------------------------------------------
   A card for the studio. Before the log-in it says what the quiz could do
   with the account; afterwards each of these things has a switch of its
   own. Whatever would be posted can be read here first, word for word, and
   changed. When a switch needs something that Twitch hasn't allowed yet, the
   card says what, before the small window opens.

   Without an application at Twitch there is no card.
   ==================================================================== */

import { useEffect, useId, useRef, useState } from "react";
import {
  Clapperboard,
  ExternalLink,
  Loader2,
  Megaphone,
  MessageSquareText,
  Pencil,
  Plug,
  PlugZap,
  Undo2,
  X,
} from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/account.js";
import {
  EXTRAS,
  MESSAGES,
  compose,
  factsOf,
  isOn,
  normalizeExtras,
  permissionsFor,
  playsAlong,
  troubleWith,
  usualText,
} from "../../lib/stream/herald.js";
import { Lamp } from "../Devices.jsx";
import Glide from "../Glide.jsx";
import { Button, FOCUS, IconButton, cardCls, inputCls } from "../ui.jsx";

/** Where Twitch keeps what somebody has allowed, and the only place where it can be taken back. */
const CONNECTIONS = "twitch.tv/settings/connections";
/** What isn't a message in the chat. */
const CHANNEL = ["clip", "ads", "shout", "predict"];

const SMALL = "text-xs text-stone-500 dark:text-stone-400";
const NOTICE = "rounded-xl bg-amber-50 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200";
const LINE = "border-t border-stone-200 pt-4 dark:border-stone-700";
/** Whatever comes waits a moment: something has to leave first, or to make room. */
const COMES = "qn-arrive [--after:0.18s]";

const Link = ({ href, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className={`rounded-sm font-medium text-indigo-700 underline decoration-dotted underline-offset-2 hover:decoration-solid dark:text-indigo-300 ${FOCUS}`}
  >
    {children}
  </a>
);

/** The permission outlives the log-in, and that has to be said. */
function Permission() {
  const { t } = useI18n();
  return (
    <p className={SMALL}>
      {t("account.permission")}{" "}
      <Link href={`https://www.${CONNECTIONS}`}>
        {CONNECTIONS} <ExternalLink size={11} className="inline align-baseline" />
      </Link>
    </p>
  );
}

/** The small window is open, and maybe not where anybody looks. */
function Waiting({ onAgain }) {
  const { t } = useI18n();
  return (
    <div role="status" className={`flex flex-wrap items-center gap-x-3 gap-y-2.5 ${COMES}`}>
      <Loader2 size={20} className="shrink-0 animate-spin text-indigo-600 dark:text-indigo-400" />
      <p className="min-w-40 flex-1">
        <span className="block text-sm font-semibold text-stone-900 dark:text-stone-100">{t("account.asking")}</span>
        <span className="block text-xs text-stone-600 dark:text-stone-300">{t("account.behind")}</span>
      </p>
      <Button type="button" variant="outline" className="px-3 py-2 text-xs" onClick={onAgain}>
        {t("account.reopen")}
      </Button>
    </div>
  );
}

/** Something to switch on. `asked` = halfway: it only counts when Twitch has allowed it. */
const Choice = ({ title, how, on, asked, onFlip }) => (
  <label className="flex cursor-pointer items-start gap-3">
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-medium">{title}</span>
      {how && <span className={`mt-0.5 block ${SMALL}`}>{how}</span>}
    </span>
    <span className="relative mt-0.5 inline-flex shrink-0">
      <input type="checkbox" role="switch" checked={on} onChange={onFlip} className="peer sr-only" />
      <span
        aria-hidden
        className={`h-5 w-9 rounded-full transition-colors duration-300 peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-white dark:peer-focus-visible:ring-offset-stone-900 ${
          asked ? "bg-amber-500" : "bg-stone-400 dark:bg-stone-600"
        }`}
      />
      <span
        aria-hidden
        className={`absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform duration-300 ease-spring peer-checked:translate-x-4 ${
          asked ? "translate-x-2" : ""
        }`}
      />
    </span>
  </label>
);

/** Twitch would have to ask once more. What for is said here, and not only over there. */
function Ask({ twitch, scopes, onGo, onNot }) {
  const { t } = useI18n();
  return (
    <div className={`mt-2 p-3 ${NOTICE} ${COMES}`}>
      {twitch.asking && !twitch.trouble ? (
        <Waiting onAgain={onGo} />
      ) : (
        <>
          {twitch.trouble && (
            <p role="alert" className="mb-2 font-semibold">
              {t(`account.trouble.${twitch.trouble}`)}
            </p>
          )}
          <div role="status">
            <p>{t("account.ask")}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {scopes.map((scope) => (
                <li key={scope}>{t(`account.may.${scope}`)}</li>
              ))}
            </ul>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="accent" className="px-3.5 py-2 text-xs" onClick={onGo}>
              {t("account.toTwitch")}
            </Button>
            <Button type="button" variant="outline" className="px-3 py-2 text-xs" onClick={onNot}>
              {t("account.notNow")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

/** Changes a text. What is typed counts at once, and if there is nothing, the usual one does. */
function Editor({ name, text, usual, onText, onDone }) {
  const { t } = useI18n();
  const field = useRef(null);
  const [draft, setDraft] = useState(text);
  const { words, most, posts } = EXTRAS[name];
  useEffect(() => {
    const el = field.current;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length); // (on its own the caret stands at the beginning)
  }, []);
  const change = (next) => {
    setDraft(next);
    onText(next === usual ? "" : next);
  };
  const put = (word) => {
    const el = field.current;
    el.focus();
    el.setRangeText(`{${word}}`, el.selectionStart, el.selectionEnd, "end");
    change(el.value.slice(0, most));
  };
  return (
    <div className={`mt-2 space-y-2 ${COMES}`}>
      <textarea
        ref={field}
        rows={most > 100 ? 3 : 1}
        maxLength={most}
        value={draft}
        onChange={(e) => change(e.target.value)}
        aria-label={t("account.editOf", { what: t(`account.${name}`) })}
        className={`${inputCls} block resize-none`}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={SMALL}>{t("account.insert")}</span>
        {words.map((word) => (
          <button
            key={word}
            type="button"
            onClick={() => put(word)}
            className={`rounded-full border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:border-indigo-400 hover:bg-indigo-50 active:scale-95 dark:border-stone-600 dark:text-stone-200 dark:hover:border-indigo-500/60 dark:hover:bg-indigo-500/10 ${FOCUS}`}
          >
            {t(`account.word.${word}`)}
          </button>
        ))}
      </div>
      {posts && <p className={SMALL}>{t("account.mark")}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {draft !== usual && (
          <Button type="button" variant="ghost" className="mr-auto px-2 py-1.5 text-xs" onClick={() => change(usual)}>
            <Undo2 size={14} /> {t("account.original")}
          </Button>
        )}
        <Button type="button" variant="outline" className="px-3 py-1.5 text-xs" onClick={onDone}>
          {t("common.done")}
        </Button>
      </div>
    </div>
  );
}

/** The exact words, the way viewers get to see them. `by` = what stands in front of them, `loud` = in a coloured frame. */
function Words({ name, text, usual, facts, by, loud, open, onOpen, onText }) {
  const { t, lang } = useI18n();
  const said = compose(name, text, facts, lang);
  return (
    <div className={`mt-2 ${COMES}`}>
      <div
        className={`flex items-start gap-1 rounded-xl bg-stone-100 py-1 pl-3 pr-1 text-[13px] leading-snug dark:bg-stone-800 ${
          loud ? "ring-2 ring-inset ring-sky-500/70" : ""
        }`}
      >
        <p className="min-w-0 flex-1 py-1.5 wrap-anywhere">
          <span className="font-semibold text-indigo-700 dark:text-indigo-300">{by}: </span>
          {said ?? <i>{t("account.nothing")}</i>}
        </p>
        <IconButton label={t("account.edit")} aria-expanded={open} onClick={() => onOpen(!open)} className="shrink-0">
          <Pencil size={14} />
        </IconButton>
      </div>
      {open && <Editor name={name} text={text} usual={usual} onText={onText} onDone={() => onOpen(false)} />}
    </div>
  );
}

/**
 * @param {object} props
 * @param {ReturnType<typeof import("./useTwitchAccount.js").useTwitchAccount>} props.twitch
 * @param {(extras: {on: string[], texts: Record<string, string>}) => void} props.onExtras The host has switched something
 *   on or off, or changed a text: to be stored, and to be handed to `useTwitchAccount`.
 * @param {?object} [props.quiz] The one that will be played, so that the texts look like they will.
 * @param {{name: string, chat?: string}[]} [props.players] The same for those who will play it, as they are in a game:
 *   `chat` = the channel whose chat it is, or whose chat plays together with this one.
 * @param {string} [props.channel] The host's channel, as the studio knows it. If the account is another one, it is said.
 */
export default function TwitchAccount({ twitch, onExtras, quiz, players = [], channel }) {
  const { t, lang } = useI18n();
  const heading = useId();
  const [wanted, setWanted] = useState(null); // the extra that Twitch has to be asked for
  const [editing, setEditing] = useState(null); // the one whose text is open
  const [left, setLeft] = useState(false); // the host has just disconnected
  if (!twitch.ready) return null;

  const { who, extras, trouble, notes } = twitch;
  const waiting = twitch.asking && !trouble; // (nobody has to wait for a window that looks closed)
  const talks = MESSAGES.some((key) => isOn(extras, key));
  // One question at a time: about what has just been pressed, or about something that is on without being allowed.
  const question = who && (wanted ?? Object.keys(EXTRAS).find((key) => isOn(extras, key) && !twitch.may(key)));

  const example = { title: t("account.example"), rounds: Array(6).fill({ type: "choice" }) };
  const cast = players.length ? players : [{ name: "Anna" }, { name: "Ben" }];
  const facts = factsOf(
    {
      quiz: quiz?.rounds?.length ? quiz : example,
      players: cast.map((player, i) => ({ ...player, score: i ? 0 : 40 })),
    },
    (type) => t(`round.${type}.label`),
  );

  /** What Twitch would allow, but what won't work with those who play. */
  const misfit = (key) => {
    if (key === "start" && players.length && !playsAlong(players, who.login))
      return t("account.not.start", { name: who.name });
    return key === "predict" && players.length === 1 ? t("account.trouble.players") : null;
  };

  // (A log-in takes a while. What gets changed is what is chosen by then.)
  const save = (change) => onExtras(normalizeExtras(change(twitch.get().extras)));
  const put = (key, on) =>
    save((now) => ({ ...now, on: [...now.on.filter((one) => one !== key), ...(on ? [key] : [])] }));
  const write = (key, text) => save((now) => ({ ...now, texts: { ...now.texts, [key]: text } }));

  const switchOn = async (key) => {
    setWanted(null);
    put(key, true);
    if (!(await twitch.tryOut(key))) put(key, false);
  };
  const neverMind = () => {
    setWanted(null);
    twitch.cancel();
  };
  const logIn = async (how) => {
    setLeft(false);
    const { ok } = await twitch.logIn(how);
    if (ok && how?.extra && twitch.may(how.extra)) switchOn(how.extra);
  };
  const logOut = () => {
    setLeft(true);
    setWanted(null);
    twitch.logOut();
  };
  const flip = (key) => {
    if (extras.on.includes(key)) put(key, false);
    else if (twitch.may(key)) switchOn(key);
    else if (key === wanted) neverMind();
    else {
      twitch.cancel(); // (whatever else has been asked for)
      setWanted(key);
    }
  };

  const extraOf = (key) => {
    const { posts, words, needs } = EXTRAS[key];
    const on = isOn(extras, key);
    const asked = (on || key === wanted) && !twitch.may(key);
    const usual = t(usualText(key, cast));
    const wrong = !asked && (notes[key] ? t(troubleWith(key, notes[key])) : on && misfit(key));
    const pinned = key === "start" && isOn(extras, "pin");
    const lacking = [...new Set([...permissionsFor(extras), ...needs])].filter((one) => !twitch.scopes.includes(one));
    return (
      <div
        key={key}
        className={key === "pin" ? `mt-2.5 border-l-2 border-stone-300 pl-3 dark:border-stone-600 ${COMES}` : ""}
      >
        <Choice
          title={t(`account.${key}`)}
          how={key !== "pin" && t(`account.${key}.how`)}
          on={on && !asked}
          asked={asked}
          onFlip={() => flip(key)}
        />
        {words && (on || asked) && (
          <Words
            name={key}
            text={extras.texts[key] ?? usual}
            usual={usual}
            facts={facts}
            by={posts ? who.name : t("account.titled")}
            loud={posts && !pinned && isOn(extras, "loud")}
            open={key === editing}
            onOpen={(open) => setEditing(open ? key : null)}
            onText={(text) => write(key, text)}
          />
        )}
        {key === question && (
          <Ask
            twitch={twitch}
            scopes={lacking}
            onGo={() => logIn({ extra: key })}
            onNot={() => {
              if (on) put(key, false);
              neverMind();
            }}
          />
        )}
        {wrong && (
          <p role="status" className={`mt-2 px-3 py-2 ${NOTICE} ${COMES}`}>
            {wrong}
          </p>
        )}
        {key === "start" && on && !asked && extraOf("pin")}
      </div>
    );
  };

  const problem = trouble && !question && (
    <div key="trouble" role="alert" className={`flex items-start gap-1 py-1.5 pl-3 pr-1.5 ${NOTICE} ${COMES}`}>
      <p className="min-w-0 flex-1 py-1">{t(`account.trouble.${trouble}`)}</p>
      <IconButton label={t("common.close")} onClick={twitch.cancel} className="shrink-0 p-1.5 text-current">
        <X size={14} />
      </IconButton>
    </div>
  );

  const before = () => {
    const again = extras.on
      .filter((key) => isOn(extras, key))
      .map((key) => t("account.quoted", { what: t(`account.${key}`) }));
    return [
      left && !trouble && (
        <div key="left" role="status" className={`space-y-1 rounded-xl bg-stone-100 p-3 dark:bg-stone-800 ${COMES}`}>
          <p className="text-sm">{t("account.left")}</p>
          <Permission />
        </div>
      ),
      <div key="intro" className={`space-y-2 text-sm ${COMES}`}>
        <p>{t("account.intro")}</p>
        <ul className="space-y-1.5">
          {[
            [MessageSquareText, "canRead"],
            [Megaphone, "canWrite"],
            [Clapperboard, "canDo"],
          ].map(([Icon, key]) => (
            <li key={key} className="flex items-start gap-2.5">
              <Icon size={16} className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span className="min-w-0">{t(`account.${key}`)}</span>
            </li>
          ))}
        </ul>
      </div>,
      <div key="first" className={`space-y-1.5 ${SMALL} ${COMES}`}>
        {again.length > 0 ? (
          <p className="font-medium text-stone-700 dark:text-stone-200">
            {t("account.again", { list: new Intl.ListFormat(lang).format(again) })}
          </p>
        ) : (
          <p>{t("account.first")}</p>
        )}
        <p>{t("account.onlyYou")}</p>
      </div>,
      problem,
      waiting ? (
        <Waiting key="waiting" onAgain={() => logIn()} />
      ) : (
        <div key="connect" className={`space-y-2 ${COMES}`}>
          <Button type="button" variant="accent" className="w-full" onClick={() => logIn()}>
            <Plug size={18} /> {t("account.connect")}
          </Button>
          <p className={SMALL}>{t("account.how")}</p>
        </div>
      ),
    ];
  };

  const after = () => [
    <div key="who" className={`flex flex-wrap items-center gap-x-4 gap-y-2.5 ${COMES}`}>
      <p role="status" className="min-w-0 flex-1 basis-40 text-sm wrap-anywhere">
        {t("account.connectedAs", { name: who.name })}
      </p>
      <span className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="px-3 py-2 text-xs" onClick={logOut}>
          {t("account.disconnect")}
        </Button>
        <Button type="button" variant="outline" className="px-3 py-2 text-xs" onClick={() => logIn({ other: true })}>
          {t("account.other")}
        </Button>
      </span>
    </div>,
    channel && channel !== who.login && (
      <p key="elsewhere" role="status" className={`px-3 py-2 ${NOTICE} ${COMES}`}>
        {t("account.elsewhere", { channel, name: who.name })}
      </p>
    ),
    waiting && !question && <Waiting key="waiting" onAgain={() => logIn({ other: true })} />,
    problem,
    <div key="chat" className={`[--i:1] ${LINE} ${COMES}`}>
      <h4 className="text-sm font-semibold">{t("account.chat")}</h4>
      <p className={`mb-4 mt-1 ${SMALL}`}>{t("account.chatHow")}</p>
      <Glide className="flex flex-col gap-4">{[...MESSAGES, ...(talks ? ["loud"] : [])].map(extraOf)}</Glide>
    </div>,
    <div key="channel" className={`[--i:2] ${LINE} ${COMES}`}>
      <h4 className="mb-3 text-sm font-semibold">{t("account.channel")}</h4>
      <Glide className="flex flex-col gap-4">{CHANNEL.map(extraOf)}</Glide>
    </div>,
    <div key="permission" className={`[--i:3] ${LINE} ${COMES}`}>
      <Permission />
    </div>,
  ];

  const Icon = who ? PlugZap : Plug;
  return (
    <section aria-labelledby={heading} className={`p-5 text-left shadow-sm ${cardCls}`}>
      <Glide className="flex flex-col gap-4">
        <div key="title" className="flex items-center justify-between gap-2">
          <h3 id={heading} className="flex min-w-0 items-center gap-2 font-semibold">
            <Icon size={18} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span className="truncate">{t("account.title")}</span>
          </h3>
          {who ? (
            <Lamp on>{t("account.connected")}</Lamp>
          ) : (
            <span className={`rounded-full bg-stone-100 px-2 py-0.5 dark:bg-stone-800 ${SMALL}`}>
              {t("account.optional")}
            </span>
          )}
        </div>
        {who ? after() : before()}
        <p key="small" className="text-[11px] leading-snug text-stone-500 dark:text-stone-400">
          {t("account.small")} <Link href="#/privacy/twitch">{t("account.privacy")}</Link>
        </p>
      </Glide>
    </section>
  );
}
