import { useEffect } from "react";
import { ExternalLink } from "lucide-react";

/**
 * In the place of a clip that can't be played: why not, and for the host where to find it instead.
 * @param {object} props
 * @param {React.ReactNode} props.children What is wrong. (What can be done about it only helps the host.)
 * @param {?string} [props.href] Where the clip can be opened. Only for the host: its title is the answer.
 * @param {string} [props.link] What that link says.
 * @param {(what: "clip") => void} [props.onFailed]
 */
export default function ClipProblem({ children, href, link, onFailed }) {
  useEffect(() => void onFailed?.("clip"), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-white/80 px-6 text-center dark:border-stone-700 dark:bg-stone-950/70">
      <p className="text-sm font-medium text-stone-600 dark:text-stone-300">{children}</p>
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300"
        >
          <ExternalLink size={15} /> {link}
        </a>
      )}
    </div>
  );
}
