/* ====================================================================
   TWITCH IS ON IT: how far the clip is, or the shout-outs
   --------------------------------------------------------------------
   Both take minutes, and the host may have gone back to the studio by then.
   So this stands beside the game (TwitchNow.jsx) and in the studio's card
   (TwitchAccount.jsx).
   ==================================================================== */

import { Check, Loader2 } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/account.js";
import { Button } from "../ui.jsx";
import OutLink from "./OutLink.jsx";

/**
 * @param {object} props
 * @param {ReturnType<typeof import("./useTwitchAccount.js").useTwitchAccount>} props.twitch
 * @param {"clip"|"shout"} props.name which of its `jobs`; there has to be one
 */
export default function TwitchJob({ twitch, name }) {
  const { t, lang } = useI18n();
  const { busy, url, edit, left = [] } = twitch.jobs[name];
  const links = [
    [url, "watch"],
    [edit, "trim"],
  ].filter(([href]) => href);
  const Icon = busy ? Loader2 : Check;
  return (
    <div role="status" className="qn-arrive flex items-start gap-2.5 text-[13px] leading-snug [--after:0.18s]">
      <Icon
        size={16}
        className={`mt-px shrink-0 ${busy ? "animate-spin text-indigo-600 dark:text-indigo-400" : "text-emerald-600 dark:text-emerald-400"}`}
      />
      <div className="min-w-0 flex-1">
        <p className="wrap-anywhere">
          {t(`account.${name}.${busy ? "busy" : "done"}`, { list: new Intl.ListFormat(lang).format(left) })}
        </p>
        {links.length > 0 && (
          <p className="flex flex-wrap gap-x-4">
            {links.map(([href, what]) => (
              <OutLink key={what} href={href} className="py-1">
                {t(`account.clip.${what}`)}
              </OutLink>
            ))}
          </p>
        )}
        {busy && name === "shout" && (
          <Button type="button" variant="outline" className="mt-1.5 px-3 py-1.5 text-xs" onClick={twitch.stopShouts}>
            {t("account.shout.stop")}
          </Button>
        )}
      </div>
    </div>
  );
}
