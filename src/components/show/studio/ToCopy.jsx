/* ====================================================================
   A TEXT TO COPY
   --------------------------------------------------------------------
   For the chat, for a panel, for the guests. What these texts say goes by
   how the show is set up. So when something has been changed since a text
   was copied, its button says that it has to be copied again: otherwise
   something wrong stays below the stream.
   ==================================================================== */

import { useState } from "react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { HOW } from "./looks.js";
import { CopyButton, Fold, Row } from "./pieces.jsx";

/** What has been copied since this page was loaded, as it was then: the text's name -> what it said. */
const taken = new Map();
const isOld = (name, now) => taken.has(name) && taken.get(name) !== now;

/**
 * What it is, a button that copies it, and the whole of it for whoever wants to read it first.
 * @param {object} props
 * @param {string} props.name to tell it from the others
 * @param {React.ElementType} props.icon
 * @param {string} props.title
 * @param {?string} [props.how] what it is good for
 * @param {string} props.text as it is shown here
 * @param {() => string} [props.whole] what is really copied, if there is something in it that nobody should see here
 * @param {?string} [props.link] that something: when it changes, the text has to be copied again as well
 * @param {?string} [props.then] what is still to be done with it, said as soon as it has been copied
 */
export default function ToCopy({ name, icon, title, how, text, whole = () => text, link = "", then }) {
  const { t } = useI18n();
  const now = `${link} ${text}`;
  const [, setTaken] = useState(taken.get(name));
  const old = isOld(name, now);
  const word = t(old ? "show.studio.copyAgain" : "show.studio.copy");
  return (
    <>
      <Row
        icon={icon}
        title={title}
        aside={
          <CopyButton
            text={whole}
            onCopied={() => {
              taken.set(name, now);
              setTaken(now);
            }}
            variant={old ? "accent" : "outline"}
            aria-label={`${title}: ${word}`}
            className="px-3 py-1.5 text-xs"
          >
            {word}
          </CopyButton>
        }
      >
        {how && <p className={HOW}>{how}</p>}
        <p className="whitespace-pre-line rounded-xl bg-stone-100/80 p-3 text-sm leading-snug wrap-anywhere dark:bg-stone-800/60">
          {text}
        </p>
      </Row>
      {then && (
        <div role="status">
          <Fold open={taken.has(name)} className="pb-3">
            <p className={HOW}>{then}</p>
          </Fold>
        </div>
      )}
    </>
  );
}
