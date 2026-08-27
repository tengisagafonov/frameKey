import { describe, expect, it } from "vitest";
import {
  imageExtension,
  nodeImagePath,
  parseChatText,
  parseFalImage,
  parseFalVideo,
  sanitizeRunParams,
} from "./playground.service";

describe("parseChatText", () => {
  it("extracts the assistant text", () => {
    expect(
      parseChatText({ choices: [{ message: { content: "A fine house." } }] }),
    ).toBe("A fine house.");
  });

  it("returns null when the shape is off", () => {
    expect(parseChatText({})).toBeNull();
    expect(parseChatText({ choices: [] })).toBeNull();
    expect(parseChatText({ choices: [{ message: {} }] })).toBeNull();
  });
});

describe("parseFalImage", () => {
  it("extracts the first image url", () => {
    expect(
      parseFalImage({ images: [{ url: "https://fal.media/a.png" }] }),
    ).toBe("https://fal.media/a.png");
  });

  it("falls back to a single image field", () => {
    expect(parseFalImage({ image: { url: "https://fal.media/b.png" } })).toBe(
      "https://fal.media/b.png",
    );
  });

  it("returns null when there is no image", () => {
    expect(parseFalImage({})).toBeNull();
    expect(parseFalImage({ images: [] })).toBeNull();
  });
});

describe("parseFalVideo", () => {
  it("extracts the video url", () => {
    expect(
      parseFalVideo({ video: { url: "https://fal.media/v.mp4" } }),
    ).toBe("https://fal.media/v.mp4");
  });

  it("falls back to a videos list", () => {
    expect(
      parseFalVideo({ videos: [{ url: "https://fal.media/v2.mp4" }] }),
    ).toBe("https://fal.media/v2.mp4");
  });

  it("returns null when there is no video", () => {
    expect(parseFalVideo({})).toBeNull();
  });
});

describe("imageExtension", () => {
  it("maps common content types", () => {
    expect(imageExtension("image/png")).toBe("png");
    expect(imageExtension("image/webp")).toBe("webp");
    expect(imageExtension("image/jpeg")).toBe("jpg");
  });

  it("maps video content types", () => {
    expect(imageExtension("video/mp4")).toBe("mp4");
    expect(imageExtension("video/webm")).toBe("webm");
  });

  it("defaults to jpg for unknown or missing types", () => {
    expect(imageExtension("application/octet-stream")).toBe("jpg");
    expect(imageExtension(null)).toBe("jpg");
  });
});

describe("sanitizeRunParams", () => {
  it("keeps primitive values", () => {
    expect(
      sanitizeRunParams({ aspect_ratio: "9:16", duration: "8s", hd: true, n: 2 }),
    ).toEqual({ aspect_ratio: "9:16", duration: "8s", hd: true, n: 2 });
  });

  it("drops objects, arrays and reserved keys", () => {
    expect(
      sanitizeRunParams({
        prompt: "injected",
        image_url: "x",
        image_urls: ["x"],
        nested: { a: 1 },
        list: [1],
        ok: "keep",
      }),
    ).toEqual({ ok: "keep" });
  });

  it("returns empty for non-objects", () => {
    expect(sanitizeRunParams(undefined)).toEqual({});
    expect(sanitizeRunParams("nope")).toEqual({});
    expect(sanitizeRunParams(null)).toEqual({});
  });
});

describe("nodeImagePath", () => {
  it("stores under the user's node-projects folder so RLS applies", () => {
    const path = nodeImagePath("user-1", "image/png");
    expect(path.startsWith("user-1/node-projects/")).toBe(true);
    expect(path.endsWith(".png")).toBe(true);
  });
});
