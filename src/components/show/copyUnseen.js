/**
 * Copies something that nobody is to see. (The usual way for pages without https goes through a field on the page; here
 * it goes straight into the clipboard, so a stream or a screenshot can't catch it.)
 * @param {string} text
 * @returns {Promise<boolean>} false = this browser doesn't allow it
 */
export async function copyUnseen(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* the old way, then */
  }
  let done = false;
  const put = (e) => {
    e.clipboardData.setData("text/plain", text);
    e.preventDefault();
    done = true;
  };
  document.addEventListener("copy", put, { once: true });
  document.execCommand("copy");
  document.removeEventListener("copy", put);
  return done;
}
