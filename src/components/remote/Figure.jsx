/* ====================================================================
   THE REMOTE: "Anythingle", where a character is guessed by its traits
   ==================================================================== */

import { ArrowRight } from "lucide-react";
import { ANYTHINGLE_DB } from "../../data/anythingle.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { CharacterField } from "../anythingleTraits.jsx";
import { Button, ON_SCENE } from "../ui.jsx";
import { BIG } from "./looks.js";

/** @param {{remote: object}} props What useRemote returns. */
export default function Figure({ remote: { naming, sendCtrl } }) {
  const { t } = useI18n();
  const [guess, setGuess] = naming;
  const send = (name) => {
    sendCtrl("anyGuess", { name });
    setGuess("");
  };
  return (
    <div className="col-span-2 flex flex-col gap-2.5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (guess.trim()) send(guess.trim());
        }}
      >
        <CharacterField
          entries={ANYTHINGLE_DB}
          value={guess}
          onChange={setGuess}
          onSelect={send}
          placeholder={t("play.anyGuessPlaceholder")}
          className="flex-1"
          showStatus
        />
        <Button type="submit" variant="accent" disabled={!guess.trim()} className="px-4 text-base">
          {t("play.anyGuess")}
        </Button>
      </form>
      <Button variant="outline" className={BIG} onClick={() => sendCtrl("anyAdvance")}>
        <ArrowRight size={18} /> {t("play.anyAdvance")}
      </Button>
      <p className={`text-center text-xs ${ON_SCENE}`}>{t("play.anyRemoteHint")}</p>
    </div>
  );
}
