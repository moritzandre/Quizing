/* ====================================================================
   THE HOST'S TWITCH ACCOUNT, as a card of the studio
   --------------------------------------------------------------------
   TwitchAccount.jsx knows nothing of a show. Here it gets the quiz as it
   will be played, and who will play it, so that every text looks like it
   will in the chat.
   ==================================================================== */

import { useMemo } from "react";
import { useI18n } from "../../i18n/I18nProvider.jsx";
import { rundownOf } from "../../lib/stream/rundown.js";
import { useEdition } from "../EditionProvider.jsx";
import { useStore } from "../useStore.js";
import TwitchAccount from "./TwitchAccount.jsx";
import { useShowQuizzes } from "./quizzes.js";
import { tableOf } from "./table.js";
import { useTwitchAccount } from "./useTwitchAccount.js";

/**
 * @param {object} props
 * @param {object} props.show the conductor of the chats
 * @param {object} props.room what useHostRoom returns
 * @param {object[]} props.quizzes as the home screen lists them
 */
export default function ShowAccount({ show, room, quizzes: given }) {
  const { t } = useI18n();
  const { edition } = useEdition();
  const { settings } = useStore(show);
  const quizzes = useShowQuizzes(given);
  const twitch = useTwitchAccount({ extras: settings.twitch });
  const { quizId, way, seconds, rights } = settings;
  const quiz = quizzes.find(({ id }) => id === quizId);
  const played = useMemo(() => quiz && rundownOf(quiz, { way, seconds, rights }).quiz, [quiz, way, seconds, rights]);
  return (
    <TwitchAccount
      twitch={twitch}
      onExtras={(extras) => show.set({ twitch: extras })}
      quiz={played}
      players={tableOf(settings, room.guests, { t, edition })}
      channel={settings.channel}
    />
  );
}
