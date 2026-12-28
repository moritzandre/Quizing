import { describe, expect, it } from "vitest";
import { readOperator } from "./operator.js";

describe("who runs this page", () => {
  it("is taken from the environment, the address line by line", () => {
    expect(
      readOperator({
        name: " Erika Mustermann ",
        address: "Beispielweg 1 | 12345 Musterstadt|",
        email: "erika@example.org",
      }),
    ).toEqual({
      name: "Erika Mustermann",
      address: ["Beispielweg 1", "12345 Musterstadt"],
      email: "erika@example.org",
      missing: [],
    });
  });

  it("is never pretended: whatever isn't there, or can't be right, is missing", () => {
    expect(readOperator({ name: undefined, address: " | ", email: "erika(at)example.org" })).toEqual({
      name: "",
      address: [],
      email: "",
      missing: ["VITE_OPERATOR_NAME", "VITE_OPERATOR_ADDRESS", "VITE_OPERATOR_EMAIL"],
    });
  });
});
