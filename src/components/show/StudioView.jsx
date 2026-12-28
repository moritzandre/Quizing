/* ====================================================================
   THE STUDIO: where a show is prepared
   ==================================================================== */

/**
 * @param {object} props
 * @param {object[]} props.quizzes
 * @param {object} props.show the conductor of the chats (lib/stream/chats.js)
 * @param {object} props.room what useHostRoom returns
 * @param {?object} props.game a show that has been started already
 * @param {(show: {quiz: object, players: object[], show: object}) => void} props.onStart
 * @param {() => void} props.onResume
 * @param {() => void} props.onBack
 * @param {() => void} props.onEnd
 */
export default function StudioView() {
  return <p>Studio</p>;
}
