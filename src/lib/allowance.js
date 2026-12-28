/**
 * So much of something in a second, and for a moment a little more (framework-free). For everything that others can ask
 * of us: whoever does it all the time gets no more than that.
 * @param {number} perSecond
 * @param {number} atOnce
 * @returns {() => boolean} whether there is something left; then it takes one
 */
export function allowance(perSecond, atOnce) {
  let left = atOnce;
  let since = performance.now();
  return () => {
    const now = performance.now();
    left = Math.min(atOnce, left + ((now - since) / 1000) * perSecond);
    since = now;
    if (left < 1) return false;
    left -= 1;
    return true;
  };
}
