/* ====================================================================
   PROSE — draws the long texts of data/legal
   --------------------------------------------------------------------
   A text is a list of blocks, one below the other:

     "Some words."                          a paragraph
     { h: "A question" }                    a small heading
     { list: ["…", "…"] }
     { table: { head: ["What", "What for", "How long"],
                rows: [{ name: "…", more: "…", cells: ["…", "…"], group: "quizzes" }] } }
     { box: [more blocks], title: "…", tone: "careful" | "say" }
     { slot: "forget" }                     something that can do more than be read, from `slots`

   In all of them **strong words**, `what is typed` and [links](address)
   can be marked (lib/markup.js). A row of a table begins with a name and,
   in small print, `more` about it. On a phone, every row is a little card
   of its own, and the rest is named by the table's head. A row with a
   `group` (lib/forget.js) gets a green light as long as there is something
   of it on this device.
   ==================================================================== */

import { Fragment } from "react";
import { Hand, TriangleAlert } from "lucide-react";
import { parseMarkup } from "../../lib/markup.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { FOCUS } from "../ui.jsx";

const TONES = {
  careful: {
    icon: TriangleAlert,
    box: "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10",
    head: "text-amber-900 dark:text-amber-200",
  },
  say: {
    icon: Hand,
    box: "border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10",
    head: "text-emerald-900 dark:text-emerald-200",
  },
};

/** One text with its marked words. */
function Marked({ text }) {
  return parseMarkup(text).map(({ text: words, as, href }, i) => {
    if (as === "strong")
      return (
        <strong key={i} className="font-semibold text-stone-900 dark:text-stone-50">
          {words}
        </strong>
      );
    if (as === "typed")
      return (
        <code
          key={i}
          className="whitespace-nowrap rounded-md bg-stone-900/8 px-1.5 py-0.5 font-mono text-[0.92em] font-semibold text-stone-900 dark:bg-white/12 dark:text-stone-50"
        >
          {words}
        </code>
      );
    if (as === "link")
      return (
        <a
          key={i}
          href={href}
          className={`rounded-sm font-medium text-indigo-700 underline decoration-indigo-700/30 underline-offset-[3px] transition-colors hover:decoration-current dark:text-indigo-300 dark:decoration-indigo-300/40 ${FOCUS}`}
          {...(/^(#|mailto:)/.test(href) ? {} : { target: "_blank", rel: "noopener noreferrer" })}
        >
          {words}
        </a>
      );
    return words;
  });
}

function Table({ head, rows, here }) {
  const { t } = useI18n();
  const light = (
    <span
      role="img"
      aria-label={t("legal.here")}
      title={t("legal.here")}
      className="mr-2 inline-block size-2.5 rounded-full bg-emerald-500 ring-3 ring-emerald-500/25"
    />
  );
  // (laid out as cards, a table isn't one any more for screen readers, unless it says so itself)
  return (
    <table role="table" className="w-full text-left max-sm:block sm:table-fixed">
      <thead role="rowgroup" className="max-sm:sr-only">
        <tr role="row">
          {head.map((title) => (
            <th
              key={title}
              role="columnheader"
              className="border-b-2 border-stone-200 pb-2 pr-5 text-sm font-semibold text-stone-500 last:pr-0 dark:border-stone-700 dark:text-stone-400"
            >
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="max-sm:grid max-sm:gap-3">
        {rows.map(({ name, more, cells, group }) => (
          <tr
            key={name}
            role="row"
            className="border-stone-200 max-sm:grid max-sm:gap-2 max-sm:rounded-xl max-sm:border max-sm:p-4 sm:align-top sm:not-last:border-b dark:border-stone-700"
          >
            <th scope="row" role="rowheader" className="font-normal sm:py-3 sm:pr-5">
              <span className="font-semibold text-stone-900 dark:text-stone-50">
                {here?.has(group) && light}
                <Marked text={name} />
              </span>
              {more && (
                <span className="mt-0.5 block text-sm">
                  <Marked text={more} />
                </span>
              )}
            </th>
            {cells.map((cell, i) => (
              <td key={i} role="cell" className="sm:py-3 sm:pr-5 sm:last:pr-0">
                <span aria-hidden className="block text-xs font-semibold text-stone-500 sm:hidden dark:text-stone-400">
                  {head[i + 1]}
                </span>
                <Marked text={cell} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Box({ title, tone, children }) {
  const { icon: Icon, box, head } = TONES[tone];
  return (
    <div className={`rounded-xl border-2 p-4 sm:p-5 ${box}`}>
      <p className={`mb-2 flex items-start gap-2.5 text-lg font-semibold leading-snug ${head}`}>
        <Icon size={20} className="mt-0.5 shrink-0" />
        <span>
          <Marked text={title} />
        </span>
      </p>
      {children}
    </div>
  );
}

/**
 * @param {object} props
 * @param {Array<string|object>} props.body The blocks, see above.
 * @param {Record<string, React.ReactNode>} [props.slots]
 * @param {?Set<string>} [props.here] The groups of what is stored on this device right now.
 */
export default function Prose({ body, slots = {}, here = null }) {
  const draw = (block) => {
    if (typeof block === "string")
      return (
        <p>
          <Marked text={block} />
        </p>
      );
    if (block.h) return <h3 className="pt-2 text-lg font-semibold text-stone-900 dark:text-stone-50">{block.h}</h3>;
    if (block.list)
      return (
        <ul className="list-disc space-y-2 pl-5 marker:text-stone-400">
          {block.list.map((item) => (
            <li key={item}>
              <Marked text={item} />
            </li>
          ))}
        </ul>
      );
    if (block.table) return <Table {...block.table} here={here} />;
    if (block.box)
      return (
        <Box title={block.title} tone={block.tone}>
          <Prose body={block.box} />
        </Box>
      );
    return slots[block.slot];
  };
  return (
    <div className="space-y-4 wrap-break-word leading-relaxed text-stone-700 dark:text-stone-300">
      {body.map((block, i) => (
        <Fragment key={i}>{draw(block)}</Fragment>
      ))}
    </div>
  );
}
