/* ====================================================================
   THE HOST'S TWITCH CHANNEL, beside the game
   --------------------------------------------------------------------
   Most of what the host has switched on in the studio (TwitchAccount.jsx)
   happens by itself. The rest is here: when ads come, what hasn't worked,
   and once the final scores are up, a button for the clip and one for the
   guests' shout-outs. As long as there is nothing to say, there is nothing
   to see.
   ==================================================================== */

import { useEffect, useId, useState } from "react";
import { Clapperboard, Megaphone, PlugZap } from "lucide-react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import "../../i18n/show/account.js";
import { EXTRAS, isOn, troubleWith } from "../../lib/stream/herald.js";
import { adNews } from "../../lib/stream/ownChannel.js";
import { ticking } from "../../lib/ticker.js";
import Glide from "../Glide.jsx";
import { Button, cardCls } from "../ui.jsx";
import TwitchJob from "./TwitchJob.jsx";

const COMES = "qn-arrive [--after:0.18s]";
const TEXT = "text-[13px] leading-snug text-stone-600 dark:text-stone-300";

/** Something the host should see in the middle of a game. */
const Notice = ({ children, role = "status" }) => (
  <div
    role={role}
    className={`rounded-xl bg-amber-50 px-3 py-2.5 text-[13px] leading-snug text-amber-900 dark:bg-amber-500/10 dark:text-amber-200 ${COMES}`}
  >
    {children}
  </div>
);

/** When ads come. It only stands out when it is time to do something about it. */
function Ads({ ad }) {
  const { t, lang } = useI18n();
  const [now, setNow] = useState(Date.now);
  useEffect(() => ticking(5000, () => setNow(Date.now())), []);
  const { is, minutes } = adNews(ad, now);
  const span = (n, unit) => new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "long" }).format(n);
  const words = t(`account.ads.${is === "soon" && !ad.seconds ? "later" : is}`, {
    time: span(minutes, "minute"),
    length: ad.seconds % 60 ? span(ad.seconds, "second") : span(ad.seconds / 60, "minute"),
  });
  return is === "now" || is === "soon" ? <Notice>{words}</Notice> : <p className={`${TEXT} ${COMES}`}>{words}</p>;
}

/**
 * @param {object} props
 * @param {ReturnType<typeof import("./useTwitchAccount.js").useTwitchAccount>} props.twitch
 * @param {?object} props.game the show's, the same one that is handed to `twitch.watch`
 * @param {boolean} [props.rehearsal] the same: nothing happens on the channel then
 * @param {string[]} [props.guests] the channels of those who have come to the show
 */
export default function TwitchNow({ twitch, game, rehearsal = false, guests = [] }) {
  const { t, lang } = useI18n();
  const heading = useId();
  const { ready, who, asking, trouble, extras, notes, jobs, ad } = twitch;
  // Whoever has lost the connection is asked about it. Whoever has said no before the show isn't, all evening.
  const [lost, setLost] = useState(false);
  const gone = !who && (lost || trouble === "gone");
  if (gone !== lost) setLost(gone);
  if (!ready) return null;

  const waiting = asking && !trouble; // (for the small window)
  const again = gone && (waiting || trouble) && (
    <Notice key="again" role="alert">
      <p>{t(waiting ? "account.asking" : `account.trouble.${trouble}`)}</p>
      <Button type="button" variant="outline" className="mt-2 px-3 py-2 text-xs" onClick={() => twitch.logIn()}>
        {t(waiting ? "account.reopen" : "account.connect")}
      </Button>
    </Notice>
  );

  const wrong = Object.keys(EXTRAS)
    .filter((key) => notes[key] && isOn(extras, key))
    .map((key) => (
      <Notice key={`not ${key}`}>
        <span className="block font-semibold">{t(`account.${key}`)}</span>
        {t(troubleWith(key, notes[key]))}
      </Notice>
    ));

  const others = guests.filter((login) => login !== who?.login);
  const makeClip = (
    <Button
      key="makeClip"
      type="button"
      variant="outline"
      className={`w-full px-3 py-2.5 text-sm ${COMES}`}
      onClick={() => twitch.clip(game)}
    >
      <Clapperboard size={16} /> {t("account.clip.make")}
    </Button>
  );
  const shoutOut = others.length ? (
    <div key="shoutOut" className={`space-y-1.5 ${COMES}`}>
      <Button
        type="button"
        variant="outline"
        className="w-full px-3 py-2.5 text-sm"
        onClick={() => twitch.shoutOut(others)}
      >
        <Megaphone size={16} /> {t("account.shout.go")}
      </Button>
      <p className="text-center text-xs text-stone-500 wrap-anywhere dark:text-stone-400">
        {t("account.shout.for", { list: new Intl.ListFormat(lang).format(others) })}
      </p>
    </div>
  ) : (
    <p key="nobody" className={`${TEXT} ${COMES}`}>
      {t("account.shout.nobody")}
    </p>
  );
  /** A button at the end, and once it has been pressed, how far it is. What an older show has left is in the studio. */
  const atTheEnd = (key, button) => {
    const job = jobs[key];
    if (job && (job.busy || job.of === game?.id)) return <TwitchJob key={key} twitch={twitch} name={key} />;
    return game?.stage === "end" && twitch.can(key) && button;
  };

  const now = [ad && <Ads key="ads" ad={ad} />, ...wrong, atTheEnd("clip", makeClip), atTheEnd("shout", shoutOut)];
  const quiet = extras.on.length > 0 && (
    <p key="quiet" className={TEXT}>
      {t("account.now.rehearsal")}
    </p>
  );
  const lines = (who ? (rehearsal ? [quiet] : now) : [again]).filter(Boolean);
  if (!lines.length) return null;
  return (
    <section aria-labelledby={heading} className={`p-4 text-left shadow-sm ${cardCls}`}>
      <h3 id={heading} className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <PlugZap size={16} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
        {t("account.now")}
      </h3>
      <Glide className="flex flex-col gap-3">{lines}</Glide>
    </section>
  );
}
