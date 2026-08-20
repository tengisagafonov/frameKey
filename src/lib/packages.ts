import type { OutputKey, OutputPackage } from "@/lib/types";

/**
 * The ready-made output sets offered in step 3 of the wizard.
 *
 * The brief is firm that the system should propose a sensible set rather than
 * making the user assemble one, so Recommended is the default and Custom is
 * there for the minority who want to think about it.
 */
export interface PackageDefinition {
  key: OutputPackage;
  name: string;
  description: string;
  outputs: OutputKey[];
}

export const PACKAGES: PackageDefinition[] = [
  {
    key: "recommended",
    name: "Recommended package",
    description:
      "Everything most agents need to take a property to market in one go.",
    outputs: [
      "enhanced-photos",
      "main-description",
      "social-captions",
      "instagram-carousel",
      "instagram-stories",
      "social-posts",
      "brochure",
    ],
  },
  {
    key: "listing",
    name: "Listing package",
    description: "Photography and text for the portals, with nothing extra.",
    outputs: [
      "enhanced-photos",
      "main-description",
      "short-description",
      "highlights",
      "portal-listing",
    ],
  },
  {
    key: "social",
    name: "Social package",
    description:
      "Everything for the feed and stories, no brochure or portal text.",
    outputs: [
      "instagram-carousel",
      "instagram-stories",
      "reel-cover",
      "social-posts",
      "social-captions",
    ],
  },
  {
    key: "custom",
    name: "Custom",
    description: "Choose the individual formats yourself.",
    outputs: [],
  },
];

export const ALL_OUTPUTS: OutputKey[] = [
  "enhanced-photos",
  "main-description",
  "short-description",
  "highlights",
  "portal-listing",
  "social-captions",
  "instagram-carousel",
  "instagram-stories",
  "social-posts",
  "reel-cover",
  "email",
  "brochure",
];

export function packageByKey(key: OutputPackage): PackageDefinition {
  return PACKAGES.find((p) => p.key === key) ?? PACKAGES[0];
}
