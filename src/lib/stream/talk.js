/* ====================================================================
   WHAT ELSE A CHAT SAYS
   --------------------------------------------------------------------
   Whoever plays a quiz has no eyes for their chat, and at every question
   most of it is votes. So the last lines that were none stand beside the
   game, for the host alone to read and to answer.

   They are never written down and never leave the host's page. Whoever
   doesn't want to be part of the show, or is thrown out, is gone from here
   as well.

   A host who plays along mustn't be told the answer. So what is written
   during a question waits until it is over.

   Pure and framework-free.
   ==================================================================== */

import { chatDevice } from "../model.js";
import { cleanName } from "./names.js";

/** So many lines are there at the most, and so much of each. */
const LINES = 40;
const LONGEST = 200;

export function createTalk({ now = Date.now } = {}) {
  let lines = []; // { message, login, during, at }, the newest one last

  return {
    /**
     * @param {{key: string, user: string, login: string, name: string, text: string}} message see `chatMessage`
     * @param {string} login of the channel in whose chat it was
     * @param {?string} during the key of the question that is open
     */
    add(message, login, during) {
      if (message.text.startsWith("!")) return; // (that is for some other bot)
      lines = [...lines, { message, login, during, at: now() }].slice(-LINES);
    },
    /** Somebody, one message, or everything that was written in a chat. */
    remove({ user, key, channel }) {
      lines = lines.filter(({ message, login }) => message.user !== user && message.key !== key && login !== channel);
    },
    /**
     * @param {(key: string) => boolean} isSecret must nobody read yet what was written during this question?
     * @returns {Array<{id: string, user: string, name: string, chat: string, text: string, at: number}>}
     */
    list: (isSecret) =>
      lines
        .filter(({ during }) => !during || !isSecret(during))
        .map(({ message, login, at }) => ({
          id: message.key,
          user: message.user,
          name: cleanName(message.name) || message.login,
          chat: chatDevice(login),
          text: cleanName(message.text, LONGEST),
          at,
        }))
        .filter(({ text }) => text),
  };
}
