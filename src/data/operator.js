/* ====================================================================
   WHO RUNS THIS PAGE
   --------------------------------------------------------------------
   Name, postal address and e-mail of whoever runs it, for the imprint and
   the privacy page. They come from the environment when the page is built
   (see .env.example and .github/workflows/deploy.yml) and are never
   written down here: the code is public, and an address in its history
   can never be taken back.
   ==================================================================== */

/** Where the details come from, in the order in which an imprint gives them. */
export const OPERATOR_VARIABLES = {
  name: "VITE_OPERATOR_NAME",
  address: "VITE_OPERATOR_ADDRESS",
  email: "VITE_OPERATOR_EMAIL",
};

/**
 * @param {{name?: string, address?: string, email?: string}} raw As they stand in the environment, the lines of the
 *   address with a "|" between them.
 * @returns {{name: string, address: string[], email: string, missing: string[]}} `missing` = the variables that aren't
 *   set, or don't hold what they should
 */
export function readOperator(raw) {
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const lines = text(raw.address)
    .split(/[|\n]/)
    .map((line) => line.trim())
    .filter(Boolean);
  const email = text(raw.email);
  const operator = {
    name: text(raw.name),
    address: lines,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "",
  };
  const missing = Object.keys(OPERATOR_VARIABLES).filter((part) => !operator[part].length);
  return { ...operator, missing: missing.map((part) => OPERATOR_VARIABLES[part]) };
}

export const OPERATOR = readOperator({
  name: import.meta.env?.VITE_OPERATOR_NAME,
  address: import.meta.env?.VITE_OPERATOR_ADDRESS,
  email: import.meta.env?.VITE_OPERATOR_EMAIL,
});

/**
 * May anybody host on this site, shows included? As long as it is false, the studio lies behind the same sign-in as all
 * hosting. (Players, guests, helpers and the picture for OBS never need one, and without a player database there is none.)
 */
export const OPEN_STUDIO = false;
