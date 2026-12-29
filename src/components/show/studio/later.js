/* ====================================================================
   WHAT THE STUDIO HAS FROM OTHER PARTS OF A SHOW
   --------------------------------------------------------------------
   Where everything lies in the picture (lib/stream/layouts.js, made for the
   page in OBS), which names the host's own words hide (lib/stream/names.js),
   texts to copy that say what happens to the viewers' data
   (data/showTexts.js), and the quiz that is made for streams
   (show/quizzes.js). The parts of a show are built side by side, so the
   studio takes them if they are there, and makes do without them.
   ==================================================================== */

const parts = Object.assign(
  {},
  ...Object.values(
    import.meta.glob(
      ["../../../lib/stream/layouts.js", "../../../lib/stream/names.js", "../../../data/showTexts.js", "../quizzes.js"],
      { eager: true },
    ),
  ),
);

const box = (x, y, w, h) => ({ x, y, w, h });

/** Only the question and the chat's line, with nobody around them. */
const plainLayout = ({ upright }) =>
  upright
    ? { width: 1080, height: 1920, stage: box(40, 152, 1000, 940), line: box(40, 1120, 1000, 148), people: [] }
    : { width: 1920, height: 1080, stage: box(96, 132, 1728, 700), line: box(96, 856, 1728, 104), people: [] };

/** Where everything lies, see lib/stream/layouts.js. */
export const layoutOf = parts.layoutOf ?? plainLayout;
/** Who shares a tile there. */
export const partiesOf = parts.partiesOf ?? (() => []);

/** The words to hide -> (name) => is it hidden? null = not there. */
export const ownWords = parts.ownWords ?? null;

/** The quizzes to choose from, with the one that is made for streams in front. */
export const useQuizzes = parts.useShowQuizzes ?? ((quizzes) => quizzes);

/**
 * What stands in the chat and below a stream, what a bot answers to "!quiz", the rules for the chat, and what is sent to
 * the guests. Each is a function of the show, see data/showTexts.js. null = not there.
 */
export const { pinText = null, panelText = null, botText = null, rulesText = null, guestText = null } = parts;
