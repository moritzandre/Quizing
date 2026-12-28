/* ====================================================================
   A PAGE THAT LOOKS LIKE THE HOST'S
   --------------------------------------------------------------------
   The picture in OBS is for viewers, and belongs to the show: it wears the
   host's edition, by day or by night, and speaks the host's language,
   whatever the browser would like that shows it.
   ==================================================================== */

import { useLayoutEffect } from "react";
import { I18nProvider, useI18n } from "../../i18n/I18nProvider.jsx";
import { useFollowEdition } from "../EditionProvider.jsx";

/**
 * @param {object} props
 * @param {?{dark: boolean, lang: string}} props.show `state.show`; null = not known yet: the browser's own settings count
 * @param {?string} props.edition the host's
 * @param {import("react").ReactNode} props.children
 */
export default function HostLook({ show, edition, children }) {
  const { lang } = useI18n();
  useFollowEdition(edition);
  const dark = show?.dark;
  useLayoutEffect(() => {
    if (dark === undefined) return;
    const { classList } = document.documentElement;
    const before = classList.contains("dark");
    classList.toggle("dark", dark);
    return () => void classList.toggle("dark", before);
  }, [dark]);
  return <I18nProvider lang={show?.lang ?? lang}>{children}</I18nProvider>;
}
