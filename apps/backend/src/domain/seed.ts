import type {
  BrandKit,
  BrochureDoc,
  BrochurePage,
  BrochurePageKind,
  CopyAsset,
  CopyKind,
  EditRecord,
  ExportJob,
  GenerationJob,
  Photo,
  PhotoCategory,
  Project,
  SocialAsset,
  CarouselSlide,
} from "../shared";
import type { SeedCopy } from "./copywriting";
import {
  ELMFIELD_COPY,
  HARBOUR_LOFTS_COPY,
  NORTHBANK_COPY,
  OLD_DAIRY_COPY,
  SOVEREIGN_QUAY_COPY,
  WREN_STREET_COPY,
} from "./copywriting";

/**
 * Seed data for the prototype.
 *
 * Six real-looking UK instructions covering every project status, so each
 * screen has something truthful to render — including the unhappy ones: a
 * draft with too few photos, an underexposed low-resolution upload, and a
 * social asset whose generation failed.
 */

export interface SeedData {
  projects: Project[];
  photos: Photo[];
  copyAssets: CopyAsset[];
  socialAssets: SocialAsset[];
  brochures: BrochureDoc[];
  brandKit: BrandKit;
  exports: ExportJob[];
  jobs: GenerationJob[];
}

/* -------------------------------------------------------------------------- */
/* Photo pool                                                                  */
/* -------------------------------------------------------------------------- */

const IMG = {
  extDusk: "/mock/p106399.jpg",
  extWarm: "/mock/p1396122.jpg",
  extAutumn: "/mock/p210538.jpg",
  extLawn: "/mock/p259588.jpg",
  extApartment: "/mock/p439391.jpg",
  kitchen: "/mock/p1080721.jpg",
  livingBright: "/mock/p1571460.jpg",
  livingModern: "/mock/p1643383.jpg",
  livingUrban: "/mock/p1918291.jpg",
  livingMedia: "/mock/p271816.jpg",
  livingWarm: "/mock/p276724.jpg",
  bedroom: "/mock/p2062431.jpg",
  bathroom: "/mock/p342800.jpg",
  hallway: "/mock/p279607.jpg",
  floorPlan: "/mock/floorplan.svg",
} as const;

/* -------------------------------------------------------------------------- */
/* Time helpers — fixed dates keep the seed stable between reloads             */
/* -------------------------------------------------------------------------- */

const T = {
  wren: "2026-07-29T09:12:00.000Z",
  wrenUpdated: "2026-08-04T16:41:00.000Z",
  harbour: "2026-08-05T08:02:00.000Z",
  elmfield: "2026-08-01T11:30:00.000Z",
  elmfieldUpdated: "2026-08-03T14:05:00.000Z",
  dairy: "2026-08-04T17:55:00.000Z",
  quay: "2026-07-14T10:20:00.000Z",
  quayUpdated: "2026-07-21T15:10:00.000Z",
  northbank: "2026-05-06T13:45:00.000Z",
  northbankUpdated: "2026-06-18T09:30:00.000Z",
};

/* -------------------------------------------------------------------------- */
/* Builders                                                                    */
/* -------------------------------------------------------------------------- */

interface PhotoSpec {
  file: string;
  category: PhotoCategory;
  cover?: boolean;
  /** Whether a processed variant exists. */
  enhanced?: boolean;
  edits?: Array<Pick<EditRecord, "kind" | "label">>;
  width?: number;
  height?: number;
  warning?: string;
}

function buildPhotos(
  projectId: string,
  specs: PhotoSpec[],
  createdAt: string,
): Photo[] {
  return specs.map((spec, i) => ({
    id: `${projectId}-ph${i + 1}`,
    projectId,
    name: spec.file.split("/").pop() ?? `photo-${i + 1}`,
    originalUrl: spec.file,
    enhancedUrl: spec.enhanced ? spec.file : undefined,
    category: spec.category,
    isCover: spec.cover ?? i === 0,
    favorite: false,
    hidden: false,
    sortOrder: i,
    status: "ready" as const,
    rotation: 0 as const,
    quality: {
      width: spec.width ?? 1400,
      height: spec.height ?? 933,
      warning: spec.warning,
    },
    edits: (spec.edits ?? []).map((e, j) => ({
      id: `${projectId}-ph${i + 1}-e${j + 1}`,
      kind: e.kind,
      label: e.label,
      appliedAt: createdAt,
    })),
    createdAt,
  }));
}

const COPY_KINDS: CopyKind[] = [
  "main-description",
  "short-description",
  "highlights",
  "portal-listing",
  "social-captions",
  "email",
  "agent-notes",
];

function buildCopy(
  projectId: string,
  copy: SeedCopy,
  updatedAt: string,
): CopyAsset[] {
  const single = (kind: CopyKind, text: string): CopyAsset => ({
    id: `${projectId}-copy-${kind}`,
    projectId,
    kind,
    variants: [{ id: `${projectId}-${kind}-v1`, label: "standard", text }],
    selectedVariantId: `${projectId}-${kind}-v1`,
    history: [],
    status: "complete",
    updatedAt,
  });

  const main: CopyAsset = {
    id: `${projectId}-copy-main-description`,
    projectId,
    kind: "main-description",
    variants: [
      {
        id: `${projectId}-main-standard`,
        label: "standard",
        text: copy.standard,
      },
      {
        id: `${projectId}-main-premium`,
        label: "premium",
        text: copy.premium,
      },
      {
        id: `${projectId}-main-lifestyle`,
        label: "lifestyle",
        text: copy.lifestyle,
      },
    ],
    selectedVariantId: `${projectId}-main-standard`,
    history: [],
    status: "complete",
    updatedAt,
  };

  const byKind: Record<Exclude<CopyKind, "main-description">, string> = {
    "short-description": copy.short,
    highlights: copy.highlights,
    "portal-listing": copy.portal,
    "social-captions": copy.socialCaptions,
    email: copy.email,
    "agent-notes": copy.agentNotes,
  };

  return [
    main,
    ...COPY_KINDS.filter((k) => k !== "main-description").map((k) =>
      single(k, byKind[k as Exclude<CopyKind, "main-description">]),
    ),
  ];
}

function slides(
  projectId: string,
  photoIds: string[],
  lines: Array<[string, string]>,
): CarouselSlide[] {
  return lines.map(([headline, subline], i) => ({
    id: `${projectId}-slide-${i + 1}`,
    photoId: photoIds[i % photoIds.length],
    headline,
    subline,
  }));
}

const BROCHURE_PAGE_TITLES: Record<BrochurePageKind, string> = {
  cover: "Cover",
  overview: "Property overview",
  gallery: "Gallery",
  features: "Features",
  location: "Location",
  agent: "Agent details",
};

function buildBrochure(
  projectId: string,
  photoIds: string[],
  template: BrochureDoc["template"],
  status: BrochureDoc["status"],
): BrochureDoc {
  const kinds: BrochurePageKind[] = [
    "cover",
    "overview",
    "gallery",
    "features",
    "location",
    "agent",
  ];
  const pages: BrochurePage[] = kinds.map((kind) => ({
    id: `${projectId}-page-${kind}`,
    kind,
    title: BROCHURE_PAGE_TITLES[kind],
    included: true,
    photoIds:
      kind === "cover"
        ? photoIds.slice(0, 1)
        : kind === "gallery"
          ? photoIds.slice(1, 5)
          : kind === "overview"
            ? photoIds.slice(1, 2)
            : [],
  }));
  return { projectId, template, pages, status };
}

/* -------------------------------------------------------------------------- */
/* Brand kit                                                                   */
/* -------------------------------------------------------------------------- */

const BRAND_KIT: BrandKit = {
  id: "bk-default",
  companyName: "Marlow & Finch",
  logoText: "M&F",
  primaryColor: "#20211F",
  secondaryColor: "#D9F45B",
  fontPreference: "Geist",
  website: "marlowfinch.co.uk",
  phone: "020 7946 0813",
  email: "hello@marlowfinch.co.uk",
  agentName: "Rosa Whitfield",
  agentInitials: "RW",
  legalDisclaimer:
    "These particulars are believed to be correct but their accuracy is not guaranteed and they do not form part of any contract. Photographs marked as edited have been digitally altered; originals are available on request.",
};

const DEFAULT_SETTINGS = {
  language: "English (UK)",
  imageRatio: "4:5",
  includeLogo: true,
  includeAgentDetails: true,
  brandKitId: BRAND_KIT.id,
};

const FULL_OUTPUTS = [
  "enhanced-photos",
  "main-description",
  "short-description",
  "highlights",
  "portal-listing",
  "social-captions",
  "instagram-carousel",
  "instagram-stories",
  "social-posts",
  "brochure",
] as const;

/* -------------------------------------------------------------------------- */
/* The seed                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Hand-written copy for the seeded projects, keyed by project id.
 *
 * The generation simulator prefers this when a seeded project finishes a run,
 * so Harbour Lofts settles into its real copy rather than something composed
 * from its fields. Projects created through the wizard have no entry here and
 * fall back to `composeCopy`.
 */
export const SEED_COPY_BY_PROJECT: Record<string, SeedCopy> = {
  "prj-wren-street": WREN_STREET_COPY,
  "prj-harbour-lofts": HARBOUR_LOFTS_COPY,
  "prj-elmfield-road": ELMFIELD_COPY,
  "prj-old-dairy": OLD_DAIRY_COPY,
  "prj-sovereign-quay": SOVEREIGN_QUAY_COPY,
  "prj-northbank-terrace": NORTHBANK_COPY,
};

export { buildCopy, buildBrochure, slides };

export function buildSeed(): SeedData {
  const projects: Project[] = [];
  const photos: Photo[] = [];
  const copyAssets: CopyAsset[] = [];
  const socialAssets: SocialAsset[] = [];
  const brochures: BrochureDoc[] = [];
  const exports: ExportJob[] = [];
  const jobs: GenerationJob[] = [];

  /* --- 1. Wren Street — the finished flagship ---------------------------- */

  const wren = "prj-wren-street";
  projects.push({
    id: wren,
    name: "14 Wren Street",
    address: "Wren Street, Bloomsbury, London WC1X",
    propertyType: "townhouse",
    listingType: "sale",
    price: 1250000,
    currency: "GBP",
    bedrooms: 3,
    bathrooms: 2,
    floorAreaSqFt: 1420,
    keyFeatures: [
      "South-facing garden",
      "Renovated kitchen",
      "Original fireplaces",
      "Close to transport",
    ],
    notes:
      "Vendor is chain-free and would prefer completion before the end of the quarter.",
    status: "ready",
    package: "recommended",
    outputs: [...FULL_OUTPUTS],
    settings: {
      ...DEFAULT_SETTINGS,
      tone: "premium",
      visualStyle: "editorial",
    },
    createdAt: T.wren,
    updatedAt: T.wrenUpdated,
  });

  photos.push(
    ...buildPhotos(
      wren,
      [
        {
          file: IMG.extDusk,
          category: "exterior",
          cover: true,
          enhanced: true,
          edits: [{ kind: "enhancement", label: "Adjust lighting" }],
        },
        {
          file: IMG.livingBright,
          category: "living-room",
          enhanced: true,
          edits: [
            { kind: "enhancement", label: "Correct perspective" },
            { kind: "cleanup", label: "Remove clutter" },
          ],
        },
        {
          file: IMG.livingModern,
          category: "living-room",
          enhanced: true,
          edits: [{ kind: "enhancement", label: "Adjust lighting" }],
        },
        {
          file: IMG.kitchen,
          category: "kitchen",
          enhanced: true,
          edits: [{ kind: "enhancement", label: "Adjust lighting" }],
        },
        {
          file: IMG.bedroom,
          category: "bedroom",
          enhanced: true,
          edits: [{ kind: "virtual-staging", label: "Add furniture" }],
        },
        {
          file: IMG.bathroom,
          category: "bathroom",
          enhanced: true,
          edits: [{ kind: "enhancement", label: "Adjust lighting" }],
        },
        { file: IMG.hallway, category: "other", enhanced: true },
        {
          file: IMG.livingWarm,
          category: "living-room",
          enhanced: true,
          edits: [{ kind: "cleanup", label: "Remove clutter" }],
        },
        {
          file: IMG.extLawn,
          category: "garden",
          enhanced: true,
          edits: [{ kind: "enhancement", label: "Replace sky" }],
        },
        {
          file: IMG.floorPlan,
          category: "floor-plan",
          width: 1400,
          height: 933,
        },
      ],
      T.wren,
    ),
  );

  copyAssets.push(...buildCopy(wren, WREN_STREET_COPY, T.wrenUpdated));

  const wrenPhotoIds = [
    `${wren}-ph1`,
    `${wren}-ph2`,
    `${wren}-ph4`,
    `${wren}-ph5`,
    `${wren}-ph9`,
  ];

  socialAssets.push(
    {
      id: `${wren}-soc-carousel`,
      projectId: wren,
      platform: "instagram",
      format: "carousel",
      ratio: "4/5",
      caption: WREN_STREET_COPY.socialCaptions,
      slides: slides(wren, wrenPhotoIds, [
        ["New to market", "Bloomsbury WC1X"],
        ["Four floors", "1,420 sq ft"],
        ["Full-width kitchen", "Renovated throughout"],
        ["Principal suite", "Entire second floor"],
        ["South-facing garden", "Approx. 40 feet"],
      ]),
      status: "complete",
      updatedAt: T.wrenUpdated,
    },
    {
      id: `${wren}-soc-post`,
      projectId: wren,
      platform: "instagram",
      format: "post",
      ratio: "4/5",
      photoId: `${wren}-ph1`,
      headline: "£1,250,000 — Bloomsbury",
      caption: WREN_STREET_COPY.socialCaptions,
      status: "complete",
      updatedAt: T.wrenUpdated,
    },
    {
      id: `${wren}-soc-story-1`,
      projectId: wren,
      platform: "instagram",
      format: "story",
      ratio: "9/16",
      photoId: `${wren}-ph2`,
      headline: "Swipe up to book a viewing",
      caption: "New instruction — 14 Wren Street, WC1X.",
      status: "complete",
      updatedAt: T.wrenUpdated,
    },
    {
      id: `${wren}-soc-story-2`,
      projectId: wren,
      platform: "instagram",
      format: "story",
      ratio: "9/16",
      photoId: `${wren}-ph9`,
      headline: "South-facing garden",
      caption: "Approximately 40 feet, sun from midday.",
      status: "complete",
      updatedAt: T.wrenUpdated,
    },
    {
      id: `${wren}-soc-fb`,
      projectId: wren,
      platform: "facebook",
      format: "post",
      ratio: "1/1",
      photoId: `${wren}-ph4`,
      headline: "Just listed in Bloomsbury",
      caption: WREN_STREET_COPY.short,
      status: "complete",
      updatedAt: T.wrenUpdated,
    },
    {
      id: `${wren}-soc-li`,
      projectId: wren,
      platform: "linkedin",
      format: "post",
      ratio: "16/9",
      photoId: `${wren}-ph1`,
      headline: "New instruction — WC1X",
      caption: WREN_STREET_COPY.short,
      status: "complete",
      updatedAt: T.wrenUpdated,
    },
    {
      id: `${wren}-soc-reel`,
      projectId: wren,
      platform: "instagram",
      format: "reel-cover",
      ratio: "9/16",
      photoId: `${wren}-ph5`,
      headline: "Inside a Bloomsbury townhouse",
      caption: "Four floors in sixty seconds.",
      status: "complete",
      updatedAt: T.wrenUpdated,
    },
  );

  brochures.push(buildBrochure(wren, wrenPhotoIds, "editorial", "complete"));

  /* --- 2. Harbour Lofts — mid-generation --------------------------------- */

  const harbour = "prj-harbour-lofts";
  projects.push({
    id: harbour,
    name: "Flat 8, Harbour Lofts",
    address: "Gaol Ferry Steps, Floating Harbour, Bristol BS1",
    propertyType: "flat",
    listingType: "sale",
    price: 395000,
    currency: "GBP",
    bedrooms: 2,
    bathrooms: 2,
    floorAreaSqFt: 780,
    keyFeatures: [
      "Warehouse conversion",
      "Water views",
      "Secure parking",
      "Exposed brick",
    ],
    notes: "Chain-free. Lift in the north core replaced last year.",
    status: "generating",
    package: "recommended",
    outputs: [...FULL_OUTPUTS],
    settings: {
      ...DEFAULT_SETTINGS,
      tone: "lifestyle",
      visualStyle: "modern",
    },
    createdAt: T.harbour,
    updatedAt: T.harbour,
  });

  photos.push(
    ...buildPhotos(
      harbour,
      [
        { file: IMG.extApartment, category: "exterior", cover: true },
        { file: IMG.livingUrban, category: "living-room" },
        { file: IMG.kitchen, category: "kitchen" },
        { file: IMG.bedroom, category: "bedroom" },
        { file: IMG.bathroom, category: "bathroom" },
      ],
      T.harbour,
    ),
  );

  // A live run: started a moment ago, so the progress screen has something to
  // show on first load. Progress is derived from this timestamp.
  jobs.push({
    id: `${harbour}-job`,
    projectId: harbour,
    startedAt: new Date().toISOString(),
  });

  /* --- 3. Elmfield Road — generated, but something needs attention ------- */

  const elmfield = "prj-elmfield-road";
  projects.push({
    id: elmfield,
    name: "27 Elmfield Road",
    address: "Elmfield Road, Didsbury, Manchester M20",
    propertyType: "house",
    listingType: "sale",
    price: 625000,
    currency: "GBP",
    bedrooms: 4,
    bathrooms: 2,
    floorAreaSqFt: 1850,
    keyFeatures: [
      "Extended kitchen and family room",
      "West-facing garden",
      "Loft conversion",
      "Off-street parking",
    ],
    notes: "Vendors relocating with a fixed date. No weekday morning viewings.",
    status: "needs-review",
    package: "recommended",
    outputs: [...FULL_OUTPUTS],
    settings: {
      ...DEFAULT_SETTINGS,
      tone: "friendly",
      visualStyle: "modern",
    },
    createdAt: T.elmfield,
    updatedAt: T.elmfieldUpdated,
  });

  photos.push(
    ...buildPhotos(
      elmfield,
      [
        {
          file: IMG.extWarm,
          category: "exterior",
          cover: true,
          enhanced: true,
          edits: [{ kind: "enhancement", label: "Adjust lighting" }],
        },
        {
          file: IMG.livingMedia,
          category: "living-room",
          enhanced: true,
          edits: [{ kind: "enhancement", label: "Adjust lighting" }],
        },
        { file: IMG.kitchen, category: "kitchen", enhanced: true },
        {
          // Deliberately below the quality bar, so the warning state is real.
          file: IMG.bedroom,
          category: "bedroom",
          width: 640,
          height: 427,
          warning: "This photo may be too small for high-quality output.",
        },
        { file: IMG.extAutumn, category: "exterior", enhanced: true },
        { file: IMG.bathroom, category: "bathroom", enhanced: true },
      ],
      T.elmfield,
    ),
  );

  copyAssets.push(...buildCopy(elmfield, ELMFIELD_COPY, T.elmfieldUpdated));

  const elmfieldPhotoIds = [
    `${elmfield}-ph1`,
    `${elmfield}-ph2`,
    `${elmfield}-ph3`,
    `${elmfield}-ph5`,
  ];

  socialAssets.push(
    {
      id: `${elmfield}-soc-carousel`,
      projectId: elmfield,
      platform: "instagram",
      format: "carousel",
      ratio: "4/5",
      caption: ELMFIELD_COPY.socialCaptions,
      slides: slides(elmfield, elmfieldPhotoIds, [
        ["Extended and finished", "Didsbury M20"],
        ["Full-width kitchen", "Bi-folds to the garden"],
        ["Four bedrooms", "Across three floors"],
        ["West-facing garden", "Approx. 60 feet"],
      ]),
      status: "complete",
      updatedAt: T.elmfieldUpdated,
    },
    {
      id: `${elmfield}-soc-post`,
      projectId: elmfield,
      platform: "instagram",
      format: "post",
      ratio: "4/5",
      photoId: `${elmfield}-ph1`,
      headline: "£625,000 — Didsbury",
      caption: ELMFIELD_COPY.socialCaptions,
      status: "complete",
      updatedAt: T.elmfieldUpdated,
    },
    {
      // The failure case from brief §17, so the error state is reachable.
      id: `${elmfield}-soc-story-1`,
      projectId: elmfield,
      platform: "instagram",
      format: "story",
      ratio: "9/16",
      photoId: `${elmfield}-ph4`,
      headline: "Four bedrooms",
      caption: "",
      status: "failed",
      error:
        "The source photo is 640 × 427, below the minimum for a 9:16 story.",
      updatedAt: T.elmfieldUpdated,
    },
    {
      id: `${elmfield}-soc-fb`,
      projectId: elmfield,
      platform: "facebook",
      format: "post",
      ratio: "1/1",
      photoId: `${elmfield}-ph2`,
      headline: "New in M20",
      caption: ELMFIELD_COPY.short,
      status: "complete",
      updatedAt: T.elmfieldUpdated,
    },
  );

  brochures.push(
    buildBrochure(elmfield, elmfieldPhotoIds, "modern", "complete"),
  );

  /* --- 4. The Old Dairy — a draft, not enough photos --------------------- */

  const dairy = "prj-old-dairy";
  projects.push({
    id: dairy,
    name: "The Old Dairy",
    address: "Church Lane, near Chipping Norton, Oxfordshire OX7",
    propertyType: "cottage",
    listingType: "sale",
    price: 780000,
    currency: "GBP",
    bedrooms: 3,
    bathrooms: 2,
    floorAreaSqFt: 1610,
    keyFeatures: [
      "Stone barn conversion",
      "Vaulted living room",
      "Third of an acre",
      "Countryside views",
    ],
    notes:
      "Awaiting EPC and written confirmation of the guide price. Do not publish.",
    status: "draft",
    package: "custom",
    outputs: ["enhanced-photos", "main-description", "portal-listing"],
    settings: {
      ...DEFAULT_SETTINGS,
      tone: "premium",
      visualStyle: "editorial",
    },
    createdAt: T.dairy,
    updatedAt: T.dairy,
  });

  photos.push(
    ...buildPhotos(
      dairy,
      [
        { file: IMG.extAutumn, category: "exterior", cover: true },
        { file: IMG.livingWarm, category: "living-room" },
        { file: IMG.hallway, category: "other" },
      ],
      T.dairy,
    ),
  );

  /* --- 5. Sovereign Quay — a rental, already exported -------------------- */

  const quay = "prj-sovereign-quay";
  projects.push({
    id: quay,
    name: "12 Sovereign Quay",
    address: "Sovereign Quay, Cardiff Bay, Cardiff CF10",
    propertyType: "flat",
    listingType: "rent",
    price: 1450,
    currency: "GBP",
    bedrooms: 2,
    bathrooms: 2,
    floorAreaSqFt: 690,
    keyFeatures: [
      "Water-facing balcony",
      "Furnished",
      "Allocated parking",
      "Residents' gym",
    ],
    notes: "Landlord will not accept pets. Package already signed off.",
    status: "exported",
    package: "listing",
    outputs: [
      "enhanced-photos",
      "main-description",
      "short-description",
      "highlights",
      "portal-listing",
      "social-posts",
    ],
    settings: {
      ...DEFAULT_SETTINGS,
      tone: "friendly",
      visualStyle: "minimal",
    },
    createdAt: T.quay,
    updatedAt: T.quayUpdated,
  });

  photos.push(
    ...buildPhotos(
      quay,
      [
        {
          file: IMG.extApartment,
          category: "exterior",
          cover: true,
          enhanced: true,
          edits: [{ kind: "enhancement", label: "Adjust lighting" }],
        },
        { file: IMG.livingModern, category: "living-room", enhanced: true },
        { file: IMG.kitchen, category: "kitchen", enhanced: true },
        { file: IMG.bedroom, category: "bedroom", enhanced: true },
      ],
      T.quay,
    ),
  );

  copyAssets.push(...buildCopy(quay, SOVEREIGN_QUAY_COPY, T.quayUpdated));

  socialAssets.push({
    id: `${quay}-soc-post`,
    projectId: quay,
    platform: "instagram",
    format: "post",
    ratio: "4/5",
    photoId: `${quay}-ph1`,
    headline: "£1,450 pcm — Cardiff Bay",
    caption: SOVEREIGN_QUAY_COPY.socialCaptions,
    status: "complete",
    updatedAt: T.quayUpdated,
  });

  exports.push({
    id: `${quay}-exp-1`,
    projectId: quay,
    selection: [
      "enhanced-photos",
      "listing-copy",
      "social-posts",
      "original-photos",
    ],
    formats: ["zip", "jpg", "txt"],
    status: "ready",
    createdAt: T.quayUpdated,
    shareToken: "fk-2f8c41ba",
    sizeLabel: "38.2 MB",
    fileCount: 14,
  });

  /* --- 6. Northbank Terrace — archived ----------------------------------- */

  const northbank = "prj-northbank-terrace";
  projects.push({
    id: northbank,
    name: "5 Northbank Terrace",
    address: "Northbank Terrace, Leith, Edinburgh EH6",
    propertyType: "townhouse",
    listingType: "sale",
    price: 540000,
    currency: "GBP",
    bedrooms: 3,
    bathrooms: 1,
    floorAreaSqFt: 1290,
    keyFeatures: [
      "Three floors",
      "Enclosed garden",
      "Scope to modernise",
      "Walk to the Shore",
    ],
    notes:
      "Vendor withdrew to relist in the spring. Two parties want first refusal.",
    status: "archived",
    package: "listing",
    outputs: ["enhanced-photos", "main-description", "portal-listing"],
    settings: {
      ...DEFAULT_SETTINGS,
      tone: "professional",
      visualStyle: "minimal",
    },
    createdAt: T.northbank,
    updatedAt: T.northbankUpdated,
  });

  photos.push(
    ...buildPhotos(
      northbank,
      [
        {
          file: IMG.extLawn,
          category: "exterior",
          cover: true,
          enhanced: true,
        },
        { file: IMG.livingBright, category: "living-room", enhanced: true },
      ],
      T.northbank,
    ),
  );

  copyAssets.push(...buildCopy(northbank, NORTHBANK_COPY, T.northbankUpdated));

  return {
    projects,
    photos,
    copyAssets,
    socialAssets,
    brochures,
    brandKit: BRAND_KIT,
    exports,
    jobs,
  };
}
