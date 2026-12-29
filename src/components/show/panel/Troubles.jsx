/* ====================================================================
   THE PANEL: what is wrong, and what helps
   --------------------------------------------------------------------
   One sentence for each. Whoever has read it can put it away; the lamps at
   the top still know.
   ==================================================================== */

import { useEffect, useId, useState } from "react";
import { Check, Copy, Info, TriangleAlert } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { FOCUS } from "../../ui.jsx";
import { BOXES } from "./looks.js";

/** A word that can be pressed, inside of a box. */
const LINK = `min-h-7 rounded-md px-2 text-xs font-semibold underline decoration-current/40 underline-offset-2 transition hover:decoration-current active:scale-95 pointer-coarse:min-h-11 ${FOCUS}`;

/** What somebody has to type in the chat, ready to be copied. */
function Command({ command }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
    } catch {
      // (it can still be read)
    }
  };
  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      aria-label={t("show.panel.trouble.copy", { command })}
      onClick={copy}
      className={`inline-flex min-h-7 items-center gap-1.5 rounded-md border border-current/25 bg-white/70 px-2 font-mono text-xs font-semibold transition hover:border-current/60 active:scale-95 pointer-coarse:min-h-11 dark:bg-black/25 ${FOCUS}`}
    >
      {command}
      <Icon size={13} strokeWidth={copied ? 3 : 2} />
      <span role="status" className="sr-only">
        {copied && t("show.panel.trouble.copied")}
      </span>
    </button>
  );
}

function Trouble({ one: { tone, text, span, n, who, all, command }, onPutAway }) {
  const { t, lang } = useI18n();
  const id = useId();
  const names = new Intl.ListFormat(lang).format(who);
  const Icon = tone === "note" ? Info : TriangleAlert;
  const words = t(`show.panel.trouble.${text}`, {
    names,
    n,
    where: all ? t("show.panel.where") : t("show.panel.where.of", { names }),
    time: span
      ? new Intl.NumberFormat(lang, { style: "unit", unit: span.unit, unitDisplay: "long" }).format(span.n)
      : "",
  });
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`qn-arrive flex gap-2 ${BOXES[tone]}`}>
      <Icon
        size={16}
        className={`mt-px shrink-0 ${tone === "bad" ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}
      />
      <div className="min-w-0 flex-1">
        <p id={id} className="wrap-anywhere">
          {words}
        </p>
        {(command || onPutAway) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            {command && (
              <>
                <span className="text-xs">{t("show.panel.trouble.off")}</span>
                <Command command={command} />
              </>
            )}
            {onPutAway && (
              <button type="button" aria-describedby={id} onClick={onPutAway} className={`ml-auto ${LINK}`}>
                {t("show.panel.trouble.putAway")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * @param {object} props
 * @param {object[]} props.list of `troublesOf`, the worst first
 * @param {number} [props.most] so many of them; the others when somebody asks for them
 * @param {(id: string) => void} props.putAway
 */
export default function Troubles({ list, most = Infinity, putAway }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const more = all ? 0 : Math.max(0, list.length - most);
  return (
    <>
      {list.slice(0, list.length - more).map((one) => (
        // (that we are cut off will be over by itself, and as long as it isn't, nothing here is true)
        <Trouble key={one.id} one={one} onPutAway={/^cutOff/.test(one.text) ? null : () => putAway(one.id)} />
      ))}
      {more > 0 && (
        <button
          key="more"
          type="button"
          onClick={() => setAll(true)}
          className={`qn-arrive self-center bg-white/85 text-stone-600 dark:bg-stone-900/85 dark:text-stone-300 ${LINK}`}
        >
          {t(more === 1 ? "show.panel.trouble.more.one" : "show.panel.trouble.more", { n: more })}
        </button>
      )}
    </>
  );
}
