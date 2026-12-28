/* ====================================================================
   TO SAY AND TO COPY: what the viewers should know
   --------------------------------------------------------------------
   One sentence to say aloud, a line to pin in the chat, a text for the
   channel's panel (viewers have to be told what happens to their messages),
   what a bot answers, and rules for the chat. The texts come from
   data/showTexts.js and are right for the show as it is set up.
   ==================================================================== */

import { Bot, Megaphone, PanelBottom, Pin, ScrollText } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import ToCopy from "./ToCopy.jsx";
import { botText, panelText, pinText, rulesText } from "./later.js";
import { HOW } from "./looks.js";
import { Card } from "./pieces.jsx";

/** @param {object} props the studio, as useStudio makes it */
export default function SayThis({ studio, i }) {
  const { t } = useI18n();
  const { settings, me, about } = studio;
  const { way, names } = settings;
  const panel =
    panelText?.(about) ??
    t("show.studio.say.panel.text", { name: me.name, names: t(`show.studio.say.panel.names.${names}`) });

  return (
    <Card id="say" i={i} title={t("show.studio.say")}>
      <div className="mb-4 flex gap-3">
        <Megaphone size={22} className="mt-0.5 shrink-0 -rotate-6 text-indigo-600 dark:text-indigo-400" />
        <div className="min-w-0">
          <p key={way} className="qn-arrive font-semibold leading-snug">
            {t(`show.studio.say.aloud.${way}`)}
          </p>
          <p className={`mt-1 ${HOW}`}>
            {t(names === "asked" ? "show.studio.say.number.asked" : "show.studio.say.number")}
          </p>
        </div>
      </div>
      <ToCopy
        name="pin"
        icon={Pin}
        title={t("show.studio.say.pin")}
        text={pinText?.(about) ?? t("show.studio.say.pin.text")}
      />
      <ToCopy
        name="panel"
        icon={PanelBottom}
        title={t("show.studio.say.panel")}
        how={t("show.studio.say.panel.how")}
        text={panel}
      />
      {rulesText && (
        <ToCopy name="rules" icon={ScrollText} title={t("show.studio.say.rules")} text={rulesText(about)} />
      )}
      {botText && <ToCopy name="bot" icon={Bot} title={t("show.studio.say.bot")} text={botText(about)} />}
    </Card>
  );
}
