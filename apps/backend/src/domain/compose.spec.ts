import { describe, expect, it } from "vitest";
import type { Photo, Project } from "../shared";
import { composeCopyAssets, composeSocialAssets, enhancePhoto } from "./compose";

const project: Project = {
  id: "prj-test",
  name: "1 Test Lane",
  address: "Test Lane, London N1",
  propertyType: "house",
  listingType: "sale",
  price: 500000,
  currency: "GBP",
  bedrooms: 3,
  bathrooms: 2,
  floorAreaSqFt: 1200,
  keyFeatures: ["Garden"],
  notes: "",
  status: "generating",
  package: "recommended",
  outputs: [
    "enhanced-photos",
    "main-description",
    "social-captions",
    "instagram-carousel",
    "instagram-stories",
    "social-posts",
    "brochure",
  ],
  settings: {
    language: "English (UK)",
    tone: "professional",
    visualStyle: "minimal",
    imageRatio: "4:5",
    includeLogo: true,
    includeAgentDetails: true,
    brandKitId: "bk-default",
  },
  createdAt: "2026-08-20T10:00:00.000Z",
  updatedAt: "2026-08-20T10:00:00.000Z",
};

function photo(id: string, overrides: Partial<Photo> = {}): Photo {
  return {
    id,
    projectId: project.id,
    name: `${id}.jpg`,
    originalUrl: `/uploads/${id}.jpg`,
    category: "exterior",
    isCover: id.endsWith("1"),
    favorite: false,
    hidden: false,
    sortOrder: 0,
    status: "ready",
    rotation: 0,
    quality: { width: 1400, height: 933 },
    edits: [],
    createdAt: project.createdAt,
    ...overrides,
  };
}

describe("compose", () => {
  it("composes copy assets for a wizard-created project", () => {
    const assets = composeCopyAssets(project, "2026-08-20T10:01:00.000Z");
    const main = assets.find((a) => a.kind === "main-description");
    expect(main?.variants).toHaveLength(3);
    expect(main?.variants[0].text).toContain("Test Lane");
  });

  it("enhancePhoto records an enhancement and keeps the original", () => {
    const p = photo("ph1");
    const enhanced = enhancePhoto(p, "2026-08-20T10:01:00.000Z");
    expect(enhanced.enhancedUrl).toBe(p.originalUrl);
    expect(enhanced.edits.map((e) => e.kind)).toContain("enhancement");
    expect(enhanced.originalUrl).toBe(p.originalUrl);
  });

  it("stories fail for photos under 1080px wide", () => {
    const photos = [
      photo("ph1", { quality: { width: 640, height: 427 } }),
      photo("ph2"),
      photo("ph3"),
    ];
    const social = composeSocialAssets(project, photos, "2026-08-20T10:01:00.000Z");
    const stories = social.filter((s) => s.format === "story");
    expect(stories[0].status).toBe("failed");
    expect(stories[1].status).toBe("complete");
  });
});
