/* What a recap hands on to the housing that an edition brings for its minigames (the `Case` of its cabinet). */

import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n/I18nProvider.jsx";
import { playSound } from "../../lib/sound.js";
import ArcadeRecap from "./ArcadeRecap.jsx";

/** @returns {object} The props of the housing, after a round in which the second of two players has `won` so much. */
function handedOn({ won = 10, ...how }) {
  const Case = vi.fn(() => null);
  const entities = [0, won].map((points, i) => ({ id: `p${i}`, name: `Player ${i}`, from: 5, to: 5 + points }));
  renderToStaticMarkup(
    <I18nProvider>
      <ArcadeRecap
        cabinet={{ games: { invaders: {} }, ink: "ink", Case }}
        {...{ variant: "invaders", entities, round: 3, clock: () => 0, ...how }}
      />
    </I18nProvider>,
  );
  return Case.mock.calls[0][0];
}

it("lets the housing be heard on the host's page, but not on the TV beside it", () => {
  expect(handedOn({ present: false }).onSound).toBe(playSound);
  expect(handedOn({ present: true }).onSound).toBeNull();
});

it("tells the housing whether there is something to celebrate", () => {
  expect(handedOn({ won: 10 }).won).toBe(true);
  expect(handedOn({ won: 0 }).won).toBe(false);
});
