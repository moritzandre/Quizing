/* ====================================================================
   WHERE A CAMERA GOES IN OBS
   --------------------------------------------------------------------
   The picture has a hole for each camera, and the camera lies below it in
   OBS. Four numbers put it there; each of them is copied by a click, since
   OBS has a field for each.
   ==================================================================== */

import { useState } from "react";
import { Check } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { CANVASES, onCanvas } from "../../../lib/stream/intoObs.js";
import { FOCUS, Segments } from "../../ui.jsx";
import { HOW } from "./looks.js";
import { CopyButton, Fold } from "./pieces.jsx";
import { useCopy } from "./useCopy.js";

const SIDES = ["x", "y", "w", "h"];
const FACE = {
  copied: "border-emerald-700 bg-emerald-700 text-white",
  failed: "border-red-600 bg-red-600 text-white",
  null: "border-stone-300 bg-white hover:border-stone-500 dark:border-stone-600 dark:bg-stone-800 dark:hover:border-stone-400",
};

/** A number that a click copies. */
function CopyNumber({ n }) {
  const { t } = useI18n();
  const [went, copy] = useCopy();
  return (
    <>
      <button
        type="button"
        aria-label={t("show.studio.cams.copy", { n })}
        onClick={() => copy(String(n))}
        className={`relative w-full rounded-lg border px-2 py-1 text-left font-mono tabular-nums transition-colors duration-300 ${FOCUS} ${FACE[went]}`}
      >
        {n}
        {went === "copied" && (
          <Check size={13} strokeWidth={3.5} className="qn-pop absolute right-1.5 top-[calc(50%-6.5px)]" />
        )}
      </button>
      <span role="status" className="sr-only">
        {went && t(went === "copied" ? "show.studio.copied" : "show.studio.copyFailed.how")}
      </span>
    </>
  );
}

/**
 * @param {object} props
 * @param {object} props.layout of the picture (`layoutOf`)
 * @param {object[]} props.parties one for each of its tiles
 */
export default function CameraNumbers({ layout, parties }) {
  const { t } = useI18n();
  const [canvas, setCanvas] = useState(CANVASES[0]);
  // (whoever comes by VDO.Ninja is put into their place by the picture itself)
  const holes = parties
    .map(({ id, person, chat }, i) => ({ id, name: (person ?? chat).name, hole: layout.people[i]?.cam, person }))
    .filter(({ hole, person }) => hole && !person?.cam);
  const turned = layout.height > layout.width ? layout.height / layout.width : 1;
  const heights = CANVASES.map((height) => ({ key: String(height), label: String(Math.round(height * turned)) }));
  const rows = holes.map((one) => ({ ...one, at: onCanvas(one.hole, canvas * turned, layout.height) }));
  const asText = () =>
    rows
      .map(
        ({ name, at }) =>
          `${name}: ${t("show.studio.cams.position")} ${at.x} / ${at.y}, ${t("show.studio.cams.bounds")} ${at.w} × ${at.h}`,
      )
      .join("\n");

  return (
    <Fold open={rows.length > 0} className="flex flex-col gap-3">
      <p className={HOW}>
        {t(rows.length > 1 ? "show.studio.cams.holes" : "show.studio.cams.hole")} {t("show.studio.cams.where")}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <span className="text-sm font-medium">{t("show.studio.cams.canvas")}</span>
        <Segments
          label={t("show.studio.cams.canvas")}
          options={heights}
          value={String(canvas)}
          onChange={(key) => setCanvas(Number(key))}
          className="[&>button]:px-3 [&>button]:py-1.5 [&>button]:font-mono [&>button]:text-xs"
        />
      </div>
      <table className="w-full table-fixed text-sm">
        <thead className="text-xs text-stone-500 dark:text-stone-400">
          <tr>
            <td className="w-[26%]" />
            <th scope="colgroup" colSpan={2} className="pb-1 text-left font-medium">
              {t("show.studio.cams.position")}
            </th>
            <th scope="colgroup" colSpan={2} className="pb-1 text-left font-medium">
              {t("show.studio.cams.bounds")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, name, at }) => (
            <tr key={id}>
              <th scope="row" className="truncate pr-2 text-left font-semibold">
                {name}
              </th>
              {SIDES.map((side) => (
                <td key={side} className="py-0.5 pr-1">
                  <CopyNumber n={at[side]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <CopyButton text={asText} className="w-fit px-3 py-2 text-sm">
        {t("show.studio.cams.copyAll")}
      </CopyButton>
    </Fold>
  );
}
