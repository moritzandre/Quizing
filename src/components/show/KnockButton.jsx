import { DoorOpen, Loader2 } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { fmtClock } from "../../lib/model.js";
import { Button } from "../ui.jsx";
import { useUntil } from "./useUntil.js";

/**
 * "Ask to come in". Mostly the host's page answers within a moment, so nothing flies away before that: the button says
 * what is going on.
 * @param {object} props What `Button` takes, and besides:
 * @param {boolean} props.busy They have asked.
 * @param {?number} [props.deaf] Until then (ms since 1970) nobody would hear them.
 */
export default function KnockButton({ busy, deaf = null, className = "", children, ...rest }) {
  const { t } = useI18n();
  const left = useUntil(deaf);
  return (
    <Button
      variant="accent"
      className={`w-full px-6 py-3.5 text-base ${className}`}
      disabled={busy || left > 0}
      {...rest}
    >
      {busy ? (
        <>
          <Loader2 size={20} className="animate-spin motion-reduce:animate-none" />
          {t("show.seat.notice.knocking")}
        </>
      ) : (
        <>
          <DoorOpen size={20} />
          {children}
          {left > 0 && <span className="tabular-nums">({fmtClock(left)})</span>}
        </>
      )}
    </Button>
  );
}
