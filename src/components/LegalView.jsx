/* ====================================================================
   LEGAL VIEW (#/privacy, #/imprint) — what happens to whose data, and who
   runs this page
   --------------------------------------------------------------------
   Two pages for everybody: they need no sign-in, no game and nothing that
   is stored. The texts are in data/legal, one file per page and language.
   Every section has an address of its own (#/privacy/viewers), which is
   what streamers link to from their channel. Within the page such a link
   only scrolls, so that "back" leads away from it at once.
   ==================================================================== */

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import "../i18n/show/legal.js";
import { useI18n, LanguageToggle } from "../i18n/I18nProvider.jsx";
import { whatIsStored } from "../lib/forget.js";
import { isSupabaseConfigured } from "../lib/supabase.js";
import { OPERATOR } from "../data/operator.js";
import { privacy as privacyDe } from "../data/legal/privacy.de.js";
import { privacy as privacyEn } from "../data/legal/privacy.en.js";
import { imprint as imprintDe } from "../data/legal/imprint.de.js";
import { imprint as imprintEn } from "../data/legal/imprint.en.js";
import LegalLinks from "./LegalLinks.jsx";
import ForgetEverything from "./legal/ForgetEverything.jsx";
import OperatorCard from "./legal/OperatorCard.jsx";
import Prose from "./legal/Prose.jsx";
import { Backdrop } from "./kit.jsx";
import { BackButton, FOCUS, PANE, PLATE, ThemeToggle, cardCls, prefersReducedMotion } from "./ui.jsx";

/** When the texts were last compared with the app. */
const AS_OF = new Date(2026, 11, 29);

const TEXTS = { privacy: { de: privacyDe, en: privacyEn }, imprint: { de: imprintDe, en: imprintEn } };
/** What the texts have to know about this site. */
const SITE = {
  operator: OPERATOR,
  database: isSupabaseConfigured,
  login: !!import.meta.env.VITE_TWITCH_CLIENT_ID,
  licences: import.meta.env.PROD ? "licenses.txt" : null, // (the build writes it, see vite.config.js)
};

const headingOf = (id) => document.getElementById(`legal-${id}`);

/** To a section, for the eyes and for a screen reader. */
function goTo(id, behavior = "auto") {
  const heading = headingOf(id);
  heading?.scrollIntoView({ behavior });
  heading?.focus({ preventScroll: true });
}

/** Which section is being read: the last one whose heading is above the middle of the window. */
function useReading(ids) {
  const all = ids.join();
  const [reading, setReading] = useState(ids[0]);
  useEffect(() => {
    const look = () => {
      const list = all.split(",");
      const { scrollHeight } = document.documentElement;
      const atTheEnd = window.scrollY + window.innerHeight > scrollHeight - 8;
      const above = (id) => headingOf(id)?.getBoundingClientRect().top < window.innerHeight / 2;
      setReading(atTheEnd ? list.at(-1) : (list.findLast(above) ?? list[0]));
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    return () => window.removeEventListener("scroll", look);
  }, [all]);
  return reading;
}

/** Back to wherever this came from. In a tab of its own that is closing it, if the browser allows that. */
function leave() {
  // (not every browser says whether it could go back; the length also counts what lies ahead)
  const before = window.navigation?.canGoBack ?? window.history.length > 1;
  if (before) return window.history.back();
  window.close();
  setTimeout(() => (window.location.hash = "#/"), 200);
}

/**
 * @param {object} props
 * @param {"privacy"|"imprint"} props.name
 * @param {string} [props.at] The section to begin with.
 */
export default function LegalView({ name, at }) {
  const { lang, t } = useI18n();
  const [stored, setStored] = useState(null);
  const look = useCallback(() => whatIsStored().then(setStored), []);
  useEffect(() => {
    look();
    // (another tab has put something there, or taken it away: after "delete everything" a show still says goodbye)
    const onStorage = ({ key, oldValue, newValue }) => (key == null || oldValue == null || newValue == null) && look();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [look]);

  // (before anything on the page scrolls by itself: the note that everything is deleted wants to be seen)
  useLayoutEffect(() => {
    if (at) goTo(at);
    else window.scrollTo(0, 0);
  }, [name, at]);

  const title = t(`legal.${name}`);
  useEffect(() => {
    const before = document.title;
    document.title = `${title} · Quiz Night`;
    return () => {
      document.title = before;
    };
  }, [title]);

  const sections = TEXTS[name][lang](SITE);
  const reading = useReading(sections.map(({ id }) => id));
  const slots = {
    operator: <OperatorCard operator={OPERATOR} />,
    forget: <ForgetEverything stored={stored} onLook={look} database={SITE.database} />,
  };

  const onClick = (e) => {
    const href = e.target.closest("a")?.getAttribute("href") ?? "";
    const [, id] = href.split(`#/${name}/`);
    if (!id || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    window.history.replaceState(null, "", href);
    goTo(id, prefersReducedMotion() ? "auto" : "smooth");
  };

  const section = ({ id, title, body }) => (
    <section key={id} aria-labelledby={`legal-${id}`} className={`${cardCls} p-5 sm:p-7`}>
      <h2
        id={`legal-${id}`}
        tabIndex={-1}
        className="mb-4 scroll-mt-10 text-2xl font-bold leading-tight text-stone-900 focus:outline-none dark:text-stone-50"
      >
        {title}
      </h2>
      <Prose body={body} slots={slots} here={stored?.groups} />
    </section>
  );
  const [first, ...others] = sections;
  const long = sections.length > 5;

  return (
    <div
      lang={lang}
      onClick={onClick}
      className="qn-app-bg min-h-[100dvh] px-4 pb-10 pt-10 font-sans text-stone-900 antialiased sm:px-6 dark:text-stone-100"
    >
      <Backdrop />
      <div className={`mx-auto ${long ? "max-w-3xl lg:max-w-6xl" : "max-w-3xl"}`}>
        <div className="flex items-center justify-between gap-2">
          <BackButton onClick={leave} />
          <span className={`flex items-center gap-1 px-1 ${PANE}`}>
            <LanguageToggle />
            <ThemeToggle />
          </span>
        </div>
        <header className={`mb-5 mt-6 py-2.5 ${PLATE}`}>
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-stone-900 dark:text-stone-50">{title}</h1>
          <p className="text-sm">
            {t("legal.asOf", { date: new Intl.DateTimeFormat(lang, { dateStyle: "long" }).format(AS_OF) })}
          </p>
        </header>

        <main className={long ? "grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]" : "grid gap-5"}>
          {section(first)}
          {long && (
            <nav aria-labelledby="legal-contents" className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
              <div className={`p-3 lg:sticky lg:top-6 ${PANE}`}>
                <p
                  id="legal-contents"
                  className="px-2.5 pb-1 pt-1 text-sm font-semibold text-stone-500 dark:text-stone-400"
                >
                  {t("legal.contents")}
                </p>
                <ul>
                  {sections.map(({ id, title }) => (
                    <li key={id}>
                      <a
                        href={`#/${name}/${id}`}
                        aria-current={reading === id || undefined}
                        className={`block rounded-lg px-2.5 py-2 text-sm leading-snug transition-colors hover:bg-stone-900/5 lg:py-1.5 dark:hover:bg-white/10 ${FOCUS} ${
                          reading === id
                            ? "font-semibold text-indigo-700 lg:bg-stone-900/5 dark:text-indigo-300 dark:lg:bg-white/10"
                            : "text-stone-700 dark:text-stone-200"
                        }`}
                      >
                        {title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>
          )}
          <div className="grid gap-5">{others.map(section)}</div>
        </main>
        <LegalLinks className="mt-8" />
      </div>
    </div>
  );
}
