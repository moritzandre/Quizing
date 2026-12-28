/* What is wrong with the show right now, without what somebody has read and put away. If it goes and comes back later, it
   is news again. */

import { useEffect } from "react";
import { troublesOf } from "../../../lib/stream/panel.js";
import { useKept } from "./useKept.js";

/**
 * @param {object} data `host.show`
 * @param {{status: string, where: string}} at see `troublesOf`
 * @returns {{bad: object[], others: object[], putAway: (id: string) => void}} `bad` = the show can't go on like that
 */
export function useTroubles(data, at) {
  const all = troublesOf(data, at);
  const [read, setRead] = useKept("read", []);
  const stays = read.filter((id) => all.some((one) => one.id === id));
  const isOver = stays.length < read.length;
  useEffect(() => {
    if (isOver) setRead(stays);
  }, [isOver]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = all.filter(({ id }) => !read.includes(id));
  return {
    bad: list.filter(({ tone }) => tone === "bad"),
    others: list.filter(({ tone }) => tone !== "bad"),
    putAway: (id) => setRead([...stays, id]),
  };
}
