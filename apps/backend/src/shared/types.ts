/**
 * FrameKey domain model.
 *
 * One property = one project. Everything else hangs off a project: the photos
 * that were uploaded, the copy that was written, the social assets that were
 * laid out, the brochure, and the exports.
 */

/* -------------------------------------------------------------------------- */
/* Billing                                                                     */
/* -------------------------------------------------------------------------- */

export interface BillingPurchase {
  sessionId: string;
  packKey: string;
  credits: number;
  at: string;
}

export interface BillingAccount {
  userId: string;
  credits: number;
  fulfilledSessionIds: string[];
  purchases: BillingPurchase[];
}

/**
 * Bring-your-own API keys. When set, generation runs on the user's own
 * OpenRouter / fal accounts instead of the app's default keys.
 */
export interface UserApiKeys {
  userId: string;
  openrouterKey?: string;
  falKey?: string;
}

/* -------------------------------------------------------------------------- */
/* Flow canvas (Nodes Pro)                                                     */
/* -------------------------------------------------------------------------- */

/** One node of the saved canvas; `data` is stored verbatim as jsonb. */
export interface FlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: Record<string, unknown>;
}

export interface FlowEdge {
  id: string;
  source: string;
  sourceHandle?: string | null;
  target: string;
  targetHandle?: string | null;
}

/** The saved node canvas — one graph per user. */
export interface FlowGraph {
  id: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  updatedAt: string;
}

export type ProjectStatus =
  | "draft"
  | "uploading"
  | "generating"
  | "ready"
  | "needs-review"
  | "exported"
  | "archived";

export type ListingType = "sale" | "rent" | "short-term";

export type PropertyType =
  | "house"
  | "flat"
  | "townhouse"
  | "bungalow"
  | "maisonette"
  | "cottage"
  | "new-build"
  | "commercial";

export type PhotoCategory =
  | "exterior"
  | "living-room"
  | "kitchen"
  | "bedroom"
  | "bathroom"
  | "garden"
  | "view"
  | "floor-plan"
  | "other";

export type Tone =
  | "professional"
  | "premium"
  | "friendly"
  | "minimal"
  | "lifestyle"
  | "investment";

export type VisualStyle =
  | "minimal"
  | "premium"
  | "editorial"
  | "modern"
  | "lifestyle"
  | "luxury"
  | "commercial";

/* -------------------------------------------------------------------------- */
/* Photos                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * What kind of change was made to an image.
 *
 * This drives the disclosure badge shown on the photo. `enhancement` is
 * exposure/white balance/perspective work and needs no loud label; `cleanup`
 * removes temporary objects and is disclosed as AI-edited; `virtual-staging`
 * adds furniture or changes the time of day and is always labelled.
 *
 * The original file is never replaced — only ever added to.
 */
export type EditKind = "enhancement" | "cleanup" | "virtual-staging";

export interface EditRecord {
  id: string;
  kind: EditKind;
  /** Human-readable action, e.g. "Adjust lighting". Never a prompt. */
  label: string;
  appliedAt: string;
  /**
   * The image this edit produced. The newest edit's file is what
   * `Photo.enhancedUrl` points at; absent for legacy simulated edits.
   */
  url?: string;
}

/** Named AI editor modules, mirroring the tools agents know from Nodalview. */
export type AiEditModule =
  | "magic-enhance"
  | "perspective-correction"
  | "magic-eraser"
  | "tidy"
  | "sky-replacement"
  | "empty-room"
  | "furnish-room";

export const AI_EDIT_MODULES: Record<
  AiEditModule,
  { label: string; kind: EditKind; bulk: boolean }
> = {
  "magic-enhance": { label: "Magic enhance", kind: "enhancement", bulk: true },
  "perspective-correction": {
    label: "Correct perspective",
    kind: "enhancement",
    bulk: true,
  },
  "magic-eraser": { label: "Remove clutter", kind: "cleanup", bulk: false },
  tidy: { label: "Tidy room", kind: "cleanup", bulk: true },
  "sky-replacement": {
    label: "Replace sky",
    kind: "virtual-staging",
    bulk: false,
  },
  "empty-room": { label: "Empty the room", kind: "virtual-staging", bulk: false },
  "furnish-room": {
    label: "Furnish room",
    kind: "virtual-staging",
    bulk: false,
  },
};

export interface PhotoQuality {
  width: number;
  height: number;
  /** Set when the source is too small to produce good output. */
  warning?: string;
}

export interface Photo {
  id: string;
  projectId: string;
  /** Original file name, editable like Nodalview's photo name. */
  name: string;
  /** Path to the untouched upload. Always kept. */
  originalUrl: string;
  /**
   * Present once the photo has an applied edit: the newest edit's output.
   * AI modules write real files; legacy simulated edits reuse the original
   * rendered through a CSS filter.
   */
  enhancedUrl?: string;
  category: PhotoCategory;
  isCover: boolean;
  favorite: boolean;
  /** Hidden photos stay in the library but are excluded from outputs. */
  hidden: boolean;
  /** Manual gallery position within the project (drag-to-reorder). */
  sortOrder: number;
  /** processing while an AI module runs; failed keeps `error` for retry UI. */
  status: "processing" | "ready" | "failed";
  error?: string;
  rotation: 0 | 90 | 180 | 270;
  quality: PhotoQuality;
  edits: EditRecord[];
  createdAt: string;
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                        */
/* -------------------------------------------------------------------------- */

export type CopyKind =
  | "main-description"
  | "short-description"
  | "highlights"
  | "portal-listing"
  | "social-captions"
  | "email"
  | "agent-notes";

export type CopyVariantLabel = "standard" | "premium" | "lifestyle";

export interface CopyVariant {
  id: string;
  label: CopyVariantLabel;
  text: string;
}

export interface CopyRevision {
  text: string;
  savedAt: string;
  /** What produced this revision, e.g. "Shortened", "Edited by you". */
  reason: string;
}

export interface CopyAsset {
  id: string;
  projectId: string;
  kind: CopyKind;
  variants: CopyVariant[];
  selectedVariantId: string;
  /** Newest first. Powers "Restore previous version". */
  history: CopyRevision[];
  status: AssetStatus;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/* Social                                                                      */
/* -------------------------------------------------------------------------- */

export type SocialPlatform =
  | "instagram"
  | "facebook"
  | "linkedin"
  | "tiktok";

export type SocialFormat =
  | "post"
  | "carousel"
  | "story"
  | "reel-cover";

export interface CarouselSlide {
  id: string;
  photoId: string;
  headline: string;
  subline?: string;
}

export interface SocialAsset {
  id: string;
  projectId: string;
  platform: SocialPlatform;
  format: SocialFormat;
  /** Aspect ratio as a CSS-friendly string, e.g. "4/5". */
  ratio: string;
  photoId?: string;
  headline?: string;
  caption: string;
  /** Only for carousels. */
  slides?: CarouselSlide[];
  status: AssetStatus;
  /** Set when generation failed, so the UI can offer Try again. */
  error?: string;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/* Brochure                                                                    */
/* -------------------------------------------------------------------------- */

export type BrochurePageKind =
  | "cover"
  | "overview"
  | "gallery"
  | "features"
  | "location"
  | "agent";

export interface BrochurePage {
  id: string;
  kind: BrochurePageKind;
  title: string;
  included: boolean;
  photoIds: string[];
  /** Page-specific prose, e.g. the location page's neighbourhood paragraph. */
  text?: string;
}

export interface BrochureDoc {
  projectId: string;
  template: VisualStyle;
  pages: BrochurePage[];
  status: AssetStatus;
}

/* -------------------------------------------------------------------------- */
/* Brand                                                                       */
/* -------------------------------------------------------------------------- */

export interface BrandKit {
  id: string;
  companyName: string;
  logoText: string;
  primaryColor: string;
  secondaryColor: string;
  fontPreference: string;
  website: string;
  phone: string;
  email: string;
  agentName: string;
  agentInitials: string;
  legalDisclaimer: string;
}

/* -------------------------------------------------------------------------- */
/* Generation                                                                  */
/* -------------------------------------------------------------------------- */

export type AssetStatus = "waiting" | "processing" | "complete" | "failed";

/** The seven stages the user is shown while a campaign is being built (§16). */
export type GenerationStageKey =
  | "analyse"
  | "review-images"
  | "improve-photos"
  | "write-copy"
  | "social-assets"
  | "brochure"
  | "final-review";

export interface GenerationStage {
  key: GenerationStageKey;
  label: string;
  /** Seconds this stage takes in the simulation. */
  duration: number;
}

export interface GenerationJob {
  id: string;
  projectId: string;
  /**
   * Progress is derived from this timestamp rather than counted in a component,
   * so the user can leave the screen and come back to a correct state.
   */
  startedAt: string;
  /** Set once the run has been reconciled into the project's assets. */
  settledAt?: string;
  /** Stage that is made to fail, so failure states are real and reachable. */
  failStage?: GenerationStageKey;
}

/* -------------------------------------------------------------------------- */
/* Export                                                                      */
/* -------------------------------------------------------------------------- */

export type ExportSelectionKey =
  | "enhanced-photos"
  | "original-photos"
  | "listing-copy"
  | "social-posts"
  | "carousel"
  | "stories"
  | "brochure";

export type ExportFormat = "zip" | "pdf" | "jpg" | "png" | "txt" | "docx";

export interface ExportJob {
  id: string;
  projectId: string;
  selection: ExportSelectionKey[];
  formats: ExportFormat[];
  status: "preparing" | "ready";
  createdAt: string;
  /** Fake but stable, so the share link looks real and can be copied. */
  shareToken: string;
  sizeLabel: string;
  fileCount: number;
}

/* -------------------------------------------------------------------------- */
/* Project                                                                     */
/* -------------------------------------------------------------------------- */

export type OutputPackage = "recommended" | "listing" | "social" | "custom";

export type OutputKey =
  | "enhanced-photos"
  | "main-description"
  | "short-description"
  | "highlights"
  | "portal-listing"
  | "social-captions"
  | "instagram-carousel"
  | "instagram-stories"
  | "social-posts"
  | "reel-cover"
  | "email"
  | "brochure";

export interface ProjectSettings {
  language: string;
  tone: Tone;
  visualStyle: VisualStyle;
  imageRatio: string;
  includeLogo: boolean;
  includeAgentDetails: boolean;
  brandKitId: string;
}

/** Model overrides chosen on the pro flow; absent fields use the app default. */
export interface ProjectModels {
  text?: string;
  image?: string;
}

export interface Project {
  id: string;
  name: string;
  address: string;
  /** Geocoded from the address for the brochure map; absent until resolved. */
  latitude?: number;
  longitude?: number;
  propertyType: PropertyType;
  listingType: ListingType;
  /** Whole pounds. Rentals are per calendar month. */
  price: number;
  currency: "GBP";
  bedrooms: number;
  bathrooms: number;
  floorAreaSqFt: number;
  keyFeatures: string[];
  notes: string;
  status: ProjectStatus;
  package: OutputPackage;
  outputs: OutputKey[];
  settings: ProjectSettings;
  models?: ProjectModels;
  createdAt: string;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/* Billing                                                                     */
/* -------------------------------------------------------------------------- */

export type Plan = "free" | "starter" | "standard" | "agency";

/** null = unlimited. */
export const PLAN_PROJECT_LIMITS: Record<Plan, number | null> = {
  free: 2,
  starter: 10,
  standard: 50,
  agency: null,
};

export const PLAN_LABELS: Record<Plan, string> = {
  free: "Free",
  starter: "Starter",
  standard: "Standard",
  agency: "Agency",
};

export interface PlanPrice {
  /** Minor units, e.g. pence. */
  amount: number;
  currency: string;
  interval: string;
}

export interface BillingStatus {
  plan: Plan;
  /** Stripe subscription status when subscribed, e.g. "active". */
  subscriptionStatus?: string;
  currentPeriodEnd?: string;
  projectLimit: number | null;
  projectCount: number;
  /** Advertised prices for the paid plans, when Stripe is configured. */
  prices: Partial<Record<Exclude<Plan, "free">, PlanPrice>>;
}

/* -------------------------------------------------------------------------- */
/* Display helpers                                                             */
/* -------------------------------------------------------------------------- */

export const PHOTO_CATEGORY_LABELS: Record<PhotoCategory, string> = {
  exterior: "Exterior",
  "living-room": "Living room",
  kitchen: "Kitchen",
  bedroom: "Bedroom",
  bathroom: "Bathroom",
  garden: "Garden",
  view: "View",
  "floor-plan": "Floor plan",
  other: "Other",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: "Draft",
  uploading: "Uploading",
  generating: "Generating",
  ready: "Ready",
  "needs-review": "Needs review",
  exported: "Exported",
  archived: "Archived",
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  house: "House",
  flat: "Flat",
  townhouse: "Townhouse",
  bungalow: "Bungalow",
  maisonette: "Maisonette",
  cottage: "Cottage",
  "new-build": "New build",
  commercial: "Commercial",
};

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  sale: "For sale",
  rent: "To rent",
  "short-term": "Short-term let",
};

export const TONE_LABELS: Record<Tone, string> = {
  professional: "Professional",
  premium: "Premium",
  friendly: "Friendly",
  minimal: "Minimal",
  lifestyle: "Lifestyle",
  investment: "Investment-focused",
};

export const VISUAL_STYLE_LABELS: Record<VisualStyle, string> = {
  minimal: "Minimal",
  premium: "Premium",
  editorial: "Editorial",
  modern: "Modern",
  lifestyle: "Lifestyle",
  luxury: "Luxury",
  commercial: "Commercial",
};

export const COPY_KIND_LABELS: Record<CopyKind, string> = {
  "main-description": "Main description",
  "short-description": "Short description",
  highlights: "Property highlights",
  "portal-listing": "Portal listing",
  "social-captions": "Social captions",
  email: "Email copy",
  "agent-notes": "Agent notes",
};

export const SOCIAL_PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
};

export const SOCIAL_FORMAT_LABELS: Record<SocialFormat, string> = {
  post: "Post",
  carousel: "Carousel",
  story: "Story",
  "reel-cover": "Reel cover",
};

export const OUTPUT_LABELS: Record<OutputKey, string> = {
  "enhanced-photos": "Enhanced property photos",
  "main-description": "Property description",
  "short-description": "Short description",
  highlights: "Feature highlights",
  "portal-listing": "Portal-ready text",
  "social-captions": "Listing captions",
  "instagram-carousel": "Instagram carousel",
  "instagram-stories": "Instagram stories",
  "social-posts": "Social posts",
  "reel-cover": "Reel cover",
  email: "Email copy",
  brochure: "PDF brochure",
};

export const EXPORT_SELECTION_LABELS: Record<ExportSelectionKey, string> = {
  "enhanced-photos": "Enhanced photos",
  "original-photos": "Original photos",
  "listing-copy": "Listing copy",
  "social-posts": "Social posts",
  carousel: "Instagram carousel",
  stories: "Stories",
  brochure: "PDF brochure",
};

/** Disclosure shown on a photo, derived from what was actually done to it. */
export function disclosureFor(photo: Photo): string | null {
  if (photo.edits.some((e) => e.kind === "virtual-staging")) {
    return "Virtually staged";
  }
  if (photo.edits.some((e) => e.kind === "cleanup")) {
    return "AI-edited image";
  }
  return null;
}
