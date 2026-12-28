/* ====================================================================
   THE PANEL OF A SHOW: beside the host's game, on a helper's page, as a dock in OBS
   ==================================================================== */

/**
 * @param {{data: ?object, names?: ?object, act: (action: string, args?: object) => void, where: "host"|"helper"|"dock"}}
 *   props `data` = `host.show` (lib/stream/payload.js), `names` = the conductor's, only on the host's own page
 */
export default function ShowPanel() {
  return <aside>Panel</aside>;
}
