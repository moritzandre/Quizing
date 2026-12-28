/**
 * A text with a number in it: "1 point" has a text of its own (`<key>.one`), all others share one.
 * @param {(key: string, vars?: object) => string} t
 * @param {string} key
 * @param {number} n
 * @param {object} [vars]
 */
export const counted = (t, key, n, vars) => {
  const one = `${key}.one`;
  const says = n === 1 ? t(one, { n, ...vars }) : one;
  return says === one ? t(key, { n, ...vars }) : says; // (most texts are the same for one)
};
