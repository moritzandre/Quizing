/* A chat that has been told to sit out may play again. That is said in the show's panel (`chatOff`), and it stands from one
   game to the next, so the studio has a way out of it, too. */

import { Undo2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { chatDevice } from "../../../lib/model.js";
import { Button } from "../../ui.jsx";

/** @param {{login: string, room: object, className?: string}} props `login` = whose chat it is */
export default function BackIn({ login, room, className = "" }) {
  const { t } = useI18n();
  return (
    <Button
      type="button"
      variant="outline"
      className={`px-3 py-1.5 text-xs ${className}`}
      onClick={() => room.panel("chatOff", { id: chatDevice(login), off: false })}
    >
      <Undo2 size={14} /> {t("show.studio.chat.back")}
    </Button>
  );
}
