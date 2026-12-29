/* The small sign on a guest's own avatar: their camera is on. It is always in the same place, and never needs a look twice. */

import { Video, VideoOff } from "lucide-react";
import "../../i18n/show/camera.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";

const LOOKS = {
  on: "bg-red-600 text-white",
  starting: "bg-stone-500 text-white motion-safe:animate-pulse",
  stuck: "bg-amber-400 text-amber-950",
};

/** @param {{camera: ReturnType<typeof import("./useSeatCamera.js").useSeatCamera>}} props */
export default function CameraSign({ camera: { live, at } }) {
  const { t } = useI18n();
  if (!live) return null;
  const Icon = at === "stuck" ? VideoOff : Video;
  const says = t(`show.camera.${at}`);
  return (
    <span
      key={at}
      role="img"
      aria-label={says}
      title={says}
      className={`qn-pop absolute -bottom-1 -right-1.5 grid size-[1.375rem] place-items-center rounded-full ring-2 ring-white dark:ring-stone-900 ${LOOKS[at]}`}
    >
      <Icon size={13} strokeWidth={2.75} />
    </span>
  );
}
