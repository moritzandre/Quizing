/* ====================================================================
   A QUIZ MADE BY AN AI
   --------------------------------------------------------------------
   The dialog of the home page, with a prompt that asks for what a chat can
   play (data/showPrompt.js) and a field for what it should be about. What the
   AI answers is full of solutions, so it can't be read here: this page may be
   on the stream.
   ==================================================================== */

import { useId, useState } from "react";
import { showPrompt } from "../../../data/showPrompt.js";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { hostSits } from "../../../lib/stream/studio.js";
import { AiModal } from "../../HomeDialogs.jsx";
import { inputCls } from "../../ui.jsx";
import { HOW } from "./looks.js";
import { Notice } from "./pieces.jsx";

/** @param {{studio: object, onClose: () => void}} props */
export default function AiQuiz({ studio, onClose }) {
  const { t, lang } = useI18n();
  const id = useId();
  const [topic, setTopic] = useState("");
  return (
    <AiModal
      title={t("show.studio.ai.title")}
      intro={t("show.studio.ai.intro")}
      prompt={showPrompt({ topic, lang })}
      hint={t("show.studio.ai.hint")}
      secret
      onImport={studio.take}
      onDone={onClose}
      onClose={onClose}
    >
      {hostSits(studio.settings) ? (
        <Notice>{t("show.studio.ai.you")}</Notice>
      ) : (
        <p className={HOW}>{t("show.studio.ai.check")}</p>
      )}
      <label htmlFor={id} className="mb-1.5 mt-3.5 block text-sm font-medium">
        {t("show.studio.ai.topic")}
      </label>
      <input
        id={id}
        type="text"
        value={topic}
        maxLength={200}
        placeholder={t("show.studio.ai.topic.hint")}
        onChange={(e) => setTopic(e.target.value)}
        className={`mb-3.5 ${inputCls}`}
      />
    </AiModal>
  );
}
