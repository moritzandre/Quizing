/* ====================================================================
   OPERATOR CARD — who runs this page, with an address
   --------------------------------------------------------------------
   The details come with the build (data/operator.js). What is missing is
   said out loud: to readers, that this isn't complete, and to whoever runs
   the page, what to put where.
   ==================================================================== */

import { OPERATOR_VARIABLES } from "../../data/operator.js";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import Prose from "./Prose.jsx";

const VARIABLES = Object.entries(OPERATOR_VARIABLES);

/** @param {{operator: ReturnType<typeof import("../../data/operator.js").readOperator>}} props */
export default function OperatorCard({ operator }) {
  const { t } = useI18n();
  const { name, address, email, missing } = operator;
  const nothing = missing.length === VARIABLES.length;
  const gaps = VARIABLES.filter(([, variable]) => missing.includes(variable));
  return (
    <div className="space-y-4">
      {!nothing && (
        <address className="not-italic leading-relaxed text-stone-900 dark:text-stone-50">
          {name && <strong className="block text-lg font-semibold">{name}</strong>}
          {address.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      )}
      {email && <Prose body={[`[${email}](mailto:${email})`]} />}
      {missing.length > 0 && (
        <Prose
          body={[
            {
              tone: "careful",
              title: t(nothing ? "legal.missing.all" : "legal.missing.some"),
              box: [
                t("legal.missing.readers"),
                t("legal.missing.owner"),
                { list: gaps.map(([part, variable]) => `\`${variable}\` ${t(`legal.missing.${part}`)}`) },
                t("legal.missing.then"),
              ],
            },
          ]}
        />
      )}
    </div>
  );
}
