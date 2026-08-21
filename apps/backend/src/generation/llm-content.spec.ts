import { describe, expect, it } from "vitest";
import { parseSeedCopy } from "./llm-content";

const FULL = {
  standard: "A house.",
  premium: "A fine house.",
  lifestyle: "Imagine the house.",
  short: "House.",
  highlights: "• House",
  portal: "HOUSE — £1",
  socialCaptions: "New to market.",
  email: "Subject: House",
};

describe("parseSeedCopy", () => {
  it("accepts a plain JSON object", () => {
    const copy = parseSeedCopy(JSON.stringify(FULL), "notes");
    expect(copy?.standard).toBe("A house.");
    expect(copy?.agentNotes).toBe("notes");
  });

  it("strips markdown code fences", () => {
    const copy = parseSeedCopy(
      "```json\n" + JSON.stringify(FULL) + "\n```",
      "",
    );
    expect(copy?.premium).toBe("A fine house.");
  });

  it("extracts the object from surrounding prose", () => {
    const copy = parseSeedCopy(
      "Here is the copy you asked for:\n" + JSON.stringify(FULL) + "\nDone!",
      "",
    );
    expect(copy?.short).toBe("House.");
  });

  it("rejects a payload with a missing field", () => {
    const { portal: _portal, ...incomplete } = FULL;
    expect(parseSeedCopy(JSON.stringify(incomplete), "")).toBeNull();
  });

  it("rejects non-JSON text", () => {
    expect(parseSeedCopy("Sorry, I cannot help with that.", "")).toBeNull();
  });
});
