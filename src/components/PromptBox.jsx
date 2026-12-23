/* ====================================================================
   PROMPT BOX — a prompt to copy into any AI (the Creator Room's first half)
   ==================================================================== */

import { useEffect, useState } from "react";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { FOCUS } from "./ui.jsx";

/** Copy a text, also over plain http (a LAN address), where there is no `navigator.clipboard`. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* the old way, then */
  }
  const box = document.createElement("textarea");
  box.value = text;
  box.style.cssText = "position:fixed;top:-1000px";
  document.body.append(box);
  box.focus();
  box.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    box.remove();
  }
}

/** @param {{text: string}} props */
export default function PromptBox({ text }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);
  return (
    <div className="relative">
      <textarea
        readOnly
        value={text}
        onFocus={(e) => e.target.select()}
        rows={6}
        className="block w-full resize-none rounded-xl bg-stone-100 p-3 pr-20 font-mono text-xs leading-relaxed text-stone-600 focus:outline-none dark:bg-stone-800 dark:text-stone-300"
      />
      <button
        onClick={() => copyText(text).then((ok) => ok && setCopied(true))}
        className={`absolute right-2 top-2 rounded-lg px-2 py-1 text-xs font-medium shadow-sm transition active:scale-95 ${FOCUS} ${
          copied
            ? "bg-emerald-600 text-white"
            : "bg-white text-stone-600 hover:text-indigo-600 dark:bg-stone-900 dark:text-stone-300"
        }`}
      >
        {copied ? t("ai.copied") : t("ai.copyPrompt")}
      </button>
    </div>
  );
}
