/* ====================================================================
   RECAP BOARD — the standings at the end of a recap
   --------------------------------------------------------------------
   First as they were before the round. A moment later the points come in,
   and everybody climbs or drops to their new place. With reduced motion they
   are there from the start. Pure props.
   ==================================================================== */

import { useEffect, useState } from "react";
import PodiumClimb from "../PodiumClimb.jsx";
import { prefersReducedMotion } from "../ui.jsx";
import { rankRecap } from "./recapShared.js";

const BEFORE = 1200; // ms

/** How many have more, by the score before (`from`) or after (`to`) the round. */
const placeBy = (entities, key) => (e) => entities.filter((other) => other[key] > e[key]).length;

/**
 * @param {object} props
 * @param {Array<{id:string,name:string,color?:string,emoji?:string,from:number,to:number}>} props.entities
 * @param {boolean} [props.present] Larger sizing for the TV.
 */
export default function RecapBoard({ entities = [], present = false }) {
  const [counted, setCounted] = useState(prefersReducedMotion);
  useEffect(() => {
    const timer = setTimeout(() => setCounted(true), BEFORE);
    return () => clearTimeout(timer);
  }, []);

  const { topMoverId } = rankRecap(entities);
  const before = placeBy(entities, "from");
  const after = placeBy(entities, "to");
  const first = entities.every((e) => e.from === entities[0].from); // nobody had a place yet
  return (
    <PodiumClimb
      present={present}
      room={present ? 0.6 : 0.55}
      standings={entities.map(({ from, to, ...e }) => ({
        ...e,
        score: counted ? to : from,
        gain: counted ? Math.round(to - from) : 0,
        climbed: counted && !first ? before({ from }) - after({ to }) : 0,
        best: counted && e.id === topMoverId,
      }))}
    />
  );
}
