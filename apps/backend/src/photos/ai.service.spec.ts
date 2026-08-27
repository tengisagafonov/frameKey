import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolveEditModel } from "./ai.service";

describe("resolveEditModel", () => {
  beforeEach(() => {
    delete process.env.FAL_EDIT_MODEL;
  });
  afterEach(() => {
    delete process.env.FAL_EDIT_MODEL;
  });

  it("prefers the project's chosen model", () => {
    process.env.FAL_EDIT_MODEL = "fal-ai/env-model";
    expect(resolveEditModel("fal-ai/flux-pro/kontext")).toBe(
      "fal-ai/flux-pro/kontext",
    );
  });

  it("falls back to the env model when no override is given", () => {
    process.env.FAL_EDIT_MODEL = "fal-ai/env-model";
    expect(resolveEditModel(undefined)).toBe("fal-ai/env-model");
  });

  it("falls back to the built-in default", () => {
    expect(resolveEditModel(undefined)).toBe("fal-ai/nano-banana/edit");
  });
});
