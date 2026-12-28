import { Loader2 } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { Button } from "../ui.jsx";

/**
 * "Ask to come in". Mostly the host's page answers within a moment, so nothing flies away before that: the button says
 * what is going on.
 * @param {object} props What `Button` takes, and besides:
 * @param {boolean} props.busy They have asked.
 */
export default function KnockButton({ busy, disabled, className = "", children, ...rest }) {
  const { t } = useI18n();
  return (
    <Button
      variant="accent"
      className={`w-full px-6 py-3.5 text-base ${className}`}
      disabled={busy || disabled}
      {...rest}
    >
      {busy ? (
        <>
          <Loader2 size={20} className="animate-spin motion-reduce:animate-none" />
          {t("show.seat.notice.knocking")}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
