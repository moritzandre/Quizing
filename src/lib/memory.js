/**
 * Something small that this browser remembers for us (as JSON). Without a storage, or with one that is full, it is
 * simply forgotten. Quizzes and games are kept elsewhere: see storage.js. Framework-free.
 * @param {"localStorage"|"sessionStorage"} where for all tabs and for ever, or only for this tab
 * @param {string} key
 * @returns {{read: () => any, write: (value: any) => void}} null = there is nothing
 */
export const memory = (where, key) => ({
  read() {
    try {
      return JSON.parse(globalThis[where].getItem(key));
    } catch {
      return null;
    }
  },
  write(value) {
    try {
      if (value == null) globalThis[where].removeItem(key);
      else globalThis[where].setItem(key, JSON.stringify(value));
    } catch {}
  },
});
