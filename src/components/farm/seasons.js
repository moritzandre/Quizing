/* ====================================================================
   SEASONS — the farm's calendar: every round is another day of the year
   --------------------------------------------------------------------
   Framework-free data that all pieces of the Farm Edition share. The valley
   (farmScene.js) shows the season a round is played in; what grows, what
   drifts through the air and what rains down at the end follow it.
   ==================================================================== */

/**
 * @typedef {object} Season
 * @property {string} key Its name.
 * @property {"spring"|"summer"|"autumn"|"winter"} time What <html data-season> says while it lasts.
 * @property {"petals"|"pollen"|"leaves"|"snow"|"rain"|"chaff"|"mist"|"glitter"} air What is in the air.
 * @property {string[]} crops What grows in the beds (keys of CROPS in crops.js).
 */

/** @type {Season[]} */
export const SEASONS = [
  { key: "blossom", time: "spring", air: "petals", crops: ["radish", "strawberry"] },
  { key: "sunflower", time: "summer", air: "pollen", crops: ["sunflower", "tomato"] },
  { key: "harvest", time: "autumn", air: "leaves", crops: ["pumpkin", "corn"] },
  { key: "snow", time: "winter", air: "snow", crops: ["cabbage", "leek"] },
  { key: "rain", time: "spring", air: "rain", crops: ["carrot", "pea"] },
  { key: "wheat", time: "summer", air: "chaff", crops: ["wheat", "melon"] },
  { key: "mist", time: "autumn", air: "mist", crops: ["grape", "mushroom"] },
  { key: "frost", time: "winter", air: "glitter", crops: ["sprouts", "hellebore"] },
];

/** The season a round (0-based) is played in; after the last one the year begins again. */
export const seasonAt = (n) => SEASONS[((n % SEASONS.length) + SEASONS.length) % SEASONS.length];
