/* ====================================================================
   SURVEY ANSWERS — what the chat says, the most frequent first
   --------------------------------------------------------------------
   The same list from the first answer to the finished board. While the chat
   is writing it only sorts itself, and shows what is in the lead. Then the
   host may lay hands on it (`edit`): the yellow ones with a number are the
   board as it will be in the round, below them is what didn't make it, and
   everything that is done to an answer shows at once where that leads.
   ==================================================================== */

import { useState } from "react";
import { ChevronDown, Combine, EyeOff, Pencil, Ungroup, X } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/survey.js";
import Glide from "../Glide.jsx";
import { AnimatedNumber, Button, FOCUS, IconButton, inputCls } from "../ui.jsx";
import { useClickGuard } from "../useClickGuard.js";

/** So many of those that didn't make it are shown at first, and so many more every time. */
const FEW = 12;
const MORE = 40;

const LOOK = {
  board: "border-yellow-400 bg-yellow-50 dark:border-yellow-500/50 dark:bg-yellow-500/10",
  other: "border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900",
};
const BAR = {
  board: "bg-yellow-200/70 dark:bg-yellow-400/20", // (not 500: at night, scene.css makes all of these the same)
  other: "bg-stone-100 dark:bg-stone-800",
};

/** The name of an answer while it is being changed. Whatever ends that keeps it, except for Escape. */
const NameField = ({ name, label, onDone }) => (
  <input
    autoFocus
    defaultValue={name}
    maxLength={40}
    aria-label={label}
    onFocus={(e) => e.target.select()}
    onBlur={(e) => onDone(e.target.value)}
    onKeyDown={(e) => {
      if (e.key === "Escape") {
        e.stopPropagation(); // (it would close the dialog)
        e.currentTarget.value = name;
      }
      if (["Enter", "Escape"].includes(e.key)) e.currentTarget.blur();
    }}
    className={`relative -my-1 -ml-1.5 min-w-0 flex-1 px-1.5 py-0.5 text-sm font-semibold ${inputCls}`}
  />
);

/**
 * @param {object} props
 * @param {object[]} props.groups `openSurvey().groups()`
 * @param {number} props.places So many of them get onto the board.
 * @param {React.ReactNode} props.children What stands above the list.
 * @param {string} [props.note] What there is to say about a list that is (nearly) empty.
 * @param {(change: (survey: object) => void) => void} [props.edit] Does something to the answers. Without it they can
 *   only be looked at, and only the first ones.
 */
export default function SurveyAnswers({ groups, places, children, note, edit }) {
  const { t } = useI18n();
  const [picked, setPicked] = useState(null); // the key of the one whose twin is wanted
  const [naming, setNaming] = useState(null); // the key of the one that gets another name
  const [many, setMany] = useState(FEW);

  const shown = groups.filter((g) => !g.hidden);
  const others = shown.length - places;
  const listed = shown.slice(0, places + (edit ? many : 0));
  const more = shown.length - listed.length;
  const one = edit && shown.find((g) => g.key === picked);
  // (whoever double-clicks on "leave out" doesn't mean the next one, which has just moved up)
  const guard = useClickGuard(listed.map((g) => g.key).join());

  const row = (group, i) => {
    const { key, said, people, spellings, merged } = group;
    const kind = i < places ? "board" : "other";
    const tool = (what, Icon, act) => (
      <IconButton
        label={t(`survey.${what}`, { name: said })}
        onClick={act}
        className="text-stone-500 hover:text-stone-900 max-sm:px-1.5 dark:text-stone-300 dark:hover:text-white"
      >
        <Icon size={16} />
      </IconButton>
    );
    return (
      <div
        key={key}
        className={`qn-pop relative flex h-9 shrink-0 items-center gap-2.5 overflow-hidden rounded-xl border pl-1.5 pr-3 transition-colors duration-300 ${LOOK[kind]} ${
          group === one ? "ring-2 ring-indigo-500" : ""
        }`}
      >
        <span
          aria-hidden
          className={`absolute inset-y-0 left-0 transition-[width,background-color] duration-500 ease-glide ${BAR[kind]}`}
          style={{ width: `${(100 * people) / shown[0].people}%` }}
        />
        <span
          className={`relative inline-flex size-7 shrink-0 items-center justify-center rounded-full font-pixel text-[10px] ${
            i < places ? "bg-yellow-400 text-yellow-950" : "text-stone-500 dark:text-stone-400"
          }`}
        >
          {i + 1}
        </span>
        {naming === key ? (
          <NameField
            name={said}
            label={t("survey.rename", { name: said })}
            onDone={(name) => {
              setNaming(null);
              edit((survey) => survey.rename(key, name));
            }}
          />
        ) : (
          <span className="relative min-w-0 flex-1 truncate text-sm">
            <span className="font-semibold">{said}</span>
            {edit && spellings.length > 0 && (
              <span className="ml-2 text-xs text-stone-600 max-sm:hidden dark:text-stone-200">
                {t("survey.with", { names: spellings.join(", ") })}
              </span>
            )}
          </span>
        )}
        {edit && naming !== key && (
          <span className={`relative flex shrink-0 items-center ${one ? "invisible" : ""}`}>
            {merged && tool("split", Ungroup, () => edit((survey) => survey.split(key)))}
            {tool("merge", Combine, () => setPicked(key))}
            {tool("rename", Pencil, () => setNaming(key))}
            {tool("hide", EyeOff, () => edit((survey) => survey.hide(key)))}
          </span>
        )}
        <AnimatedNumber
          value={people}
          className="relative min-w-9 shrink-0 text-right font-pixel text-[11px] tabular-nums"
        />
        {one && group !== one && (
          <button
            aria-label={t("survey.mergeTwo", { a: one.said, b: said })}
            onClick={() => {
              edit((survey) => survey.merge(picked, key));
              setPicked(null);
            }}
            className={`absolute inset-0 rounded-xl transition hover:bg-indigo-500/15 ${FOCUS}`}
          />
        )}
      </div>
    );
  };

  return (
    <div
      className="flex h-full min-h-0 flex-col"
      onClickCapture={guard}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !one) return;
        e.stopPropagation(); // (it would close the dialog)
        setPicked(null);
      }}
    >
      {one ? (
        // (as high as the heading in its place: the list mustn't move while somebody is about to tap on it)
        <div className="qn-arrive sticky -top-1 z-10 -mt-1 mb-0.5 flex h-8.5 shrink-0 items-center justify-between gap-2 rounded-xl bg-indigo-600 pl-3 text-sm font-semibold text-white">
          <span className="truncate">{t("survey.pick", { name: one.said })}</span>
          <IconButton
            autoFocus // so that Escape gets here
            label={t("common.cancel")}
            onClick={() => setPicked(null)}
            className="text-white hover:bg-white/20 dark:hover:bg-white/20"
          >
            <X size={18} />
          </IconButton>
        </div>
      ) : (
        <div className="mb-3 shrink-0">{children}</div>
      )}
      <Glide className="qn-scroll -mx-1.5 flex min-h-0 flex-col gap-1.5 px-1.5 py-0.5 md:flex-1 md:overflow-y-auto">
        {listed.slice(0, places).map(row)}
        {note && (
          <p key="note" className="qn-arrive py-3 text-center text-sm text-stone-500 dark:text-stone-400">
            {note}
          </p>
        )}
        {edit && others > 0 && (
          <p
            key="the line"
            className="mt-2 flex items-center gap-3 text-xs font-medium text-stone-500 before:h-px before:flex-1 before:bg-stone-200 after:h-px after:flex-1 after:bg-stone-200 dark:text-stone-400 dark:before:bg-stone-700 dark:after:bg-stone-700"
          >
            {t("survey.offBoard")}
          </p>
        )}
        {listed.slice(places).map((group, i) => row(group, places + i))}
        {more > 0 &&
          (edit ? (
            <Button
              key="more"
              variant="ghost"
              className="shrink-0 self-center px-3 py-1.5"
              onClick={() => setMany(many + MORE)}
            >
              <ChevronDown size={16} /> {t("survey.showMore", { n: Math.min(more, MORE) })}
            </Button>
          ) : (
            <p key="more" className="py-1 text-center text-sm text-stone-500 dark:text-stone-400">
              {t(more === 1 ? "survey.otherOne" : "survey.otherMany", { n: more })}
            </p>
          ))}
      </Glide>
    </div>
  );
}
