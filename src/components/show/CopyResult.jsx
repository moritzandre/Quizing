/* ====================================================================
   THE RESULT, to take along (host's page, below the podium)
   --------------------------------------------------------------------
   The dialog that ends a show has it as well. But that one is about deleting
   everything, and nobody looks for something to keep in there.
   ==================================================================== */

import { useI18n } from "../../i18n/I18nProvider.jsx";
import { useStore } from "../useStore.js";
import { CopyButton } from "./studio/pieces.jsx";
import { useResult } from "./useResult.js";

/** @param {{show: object, game: object}} props the conductor of the chats, and the game that is over */
export default function CopyResult({ show, game }) {
  const { t } = useI18n();
  const { named, usual } = useResult(useStore(show), game);
  const texts = { result: usual, resultNamed: named === usual ? "" : named };
  return Object.keys(texts)
    .filter((key) => texts[key])
    .map((key) => (
      <CopyButton key={key} text={texts[key]} className="px-4 py-3">
        {t(`show.copy.${key}`)}
      </CopyButton>
    ));
}
