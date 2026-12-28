/* ====================================================================
   SKIP FLIGHT — for those who can't wait (host and remote)
   --------------------------------------------------------------------
   Appears a moment after the start: the second half of a double press on
   the big button isn't meant for this one, and the host wouldn't count it.
   ==================================================================== */

import { useEffect, useState } from "react";
import { SkipForward } from "lucide-react";
import { NO_SKIP } from "../lib/launch.js";
import { useI18n } from "../i18n/I18nProvider.jsx";
import { useEdition } from "./EditionProvider.jsx";
import { Button } from "./ui.jsx";

export default function SkipFlight({ className = "", onSkip }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), NO_SKIP);
    return () => clearTimeout(id);
  }, []);
  if (!ready) return null;
  return (
    <Button
      variant="outline"
      className={`qn-arrive px-3.5 py-2.5 text-sm opacity-80 hover:opacity-100 ${className}`}
      onClick={onSkip}
    >
      <SkipForward size={16} /> {t(`start.skip.${edition}`)}
    </Button>
  );
}
