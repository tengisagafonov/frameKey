import type {
  BrandKit,
  BrochureDoc,
  CopyAsset,
  ExportJob,
  FlowGraph,
  GenerationJob,
  Photo,
  Project,
  SocialAsset,
} from "../shared";
import type { DbState } from "./db.service";

/**
 * Maps the in-memory DbState to Supabase rows and back. Nested structures the
 * app only ever reads whole (edits, variants, history, slides, pages,
 * settings, quality) travel as jsonb.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export function projectToRow(p: Project, userId: string): Row {
  return {
    id: p.id,
    user_id: userId,
    name: p.name,
    address: p.address,
    latitude: p.latitude ?? null,
    longitude: p.longitude ?? null,
    property_type: p.propertyType,
    listing_type: p.listingType,
    price: p.price,
    currency: p.currency,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    floor_area_sq_ft: p.floorAreaSqFt,
    key_features: p.keyFeatures,
    notes: p.notes,
    status: p.status,
    package: p.package,
    outputs: p.outputs,
    settings: p.settings,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  };
}

export function rowToProject(r: Row): Project {
  return {
    id: r.id,
    name: r.name,
    address: r.address,
    latitude: r.latitude ?? undefined,
    longitude: r.longitude ?? undefined,
    propertyType: r.property_type,
    listingType: r.listing_type,
    price: Number(r.price),
    currency: r.currency,
    bedrooms: r.bedrooms,
    bathrooms: r.bathrooms,
    floorAreaSqFt: r.floor_area_sq_ft,
    keyFeatures: r.key_features ?? [],
    notes: r.notes,
    status: r.status,
    package: r.package,
    outputs: r.outputs ?? [],
    settings: r.settings ?? {},
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function photoToRow(p: Photo): Row {
  return {
    id: p.id,
    project_id: p.projectId,
    name: p.name,
    original_url: p.originalUrl,
    enhanced_url: p.enhancedUrl ?? null,
    category: p.category,
    is_cover: p.isCover,
    favorite: p.favorite,
    hidden: p.hidden,
    sort_order: p.sortOrder,
    status: p.status,
    error: p.error ?? null,
    rotation: p.rotation,
    quality: p.quality,
    edits: p.edits,
    created_at: p.createdAt,
  };
}

export function rowToPhoto(r: Row): Photo {
  return {
    id: r.id,
    projectId: r.project_id,
    name: r.name,
    originalUrl: r.original_url,
    enhancedUrl: r.enhanced_url ?? undefined,
    category: r.category,
    isCover: r.is_cover,
    favorite: r.favorite,
    hidden: r.hidden,
    sortOrder: r.sort_order,
    status: r.status,
    error: r.error ?? undefined,
    rotation: r.rotation,
    quality: r.quality ?? { width: 0, height: 0 },
    edits: r.edits ?? [],
    createdAt: r.created_at,
  };
}

export function copyToRow(c: CopyAsset): Row {
  return {
    id: c.id,
    project_id: c.projectId,
    kind: c.kind,
    variants: c.variants,
    selected_variant_id: c.selectedVariantId,
    history: c.history,
    status: c.status,
    updated_at: c.updatedAt,
  };
}

export function rowToCopy(r: Row): CopyAsset {
  return {
    id: r.id,
    projectId: r.project_id,
    kind: r.kind,
    variants: r.variants ?? [],
    selectedVariantId: r.selected_variant_id,
    history: r.history ?? [],
    status: r.status,
    updatedAt: r.updated_at,
  };
}

export function socialToRow(s: SocialAsset): Row {
  return {
    id: s.id,
    project_id: s.projectId,
    platform: s.platform,
    format: s.format,
    ratio: s.ratio,
    photo_id: s.photoId ?? null,
    headline: s.headline ?? null,
    caption: s.caption,
    slides: s.slides ?? null,
    status: s.status,
    error: s.error ?? null,
    updated_at: s.updatedAt,
  };
}

export function rowToSocial(r: Row): SocialAsset {
  return {
    id: r.id,
    projectId: r.project_id,
    platform: r.platform,
    format: r.format,
    ratio: r.ratio,
    photoId: r.photo_id ?? undefined,
    headline: r.headline ?? undefined,
    caption: r.caption,
    slides: r.slides ?? undefined,
    status: r.status,
    error: r.error ?? undefined,
    updatedAt: r.updated_at,
  };
}

export function brochureToRow(b: BrochureDoc): Row {
  return {
    project_id: b.projectId,
    template: b.template,
    pages: b.pages,
    status: b.status,
  };
}

export function rowToBrochure(r: Row): BrochureDoc {
  return {
    projectId: r.project_id,
    template: r.template,
    pages: r.pages ?? [],
    status: r.status,
  };
}

export function exportToRow(e: ExportJob): Row {
  return {
    id: e.id,
    project_id: e.projectId,
    selection: e.selection,
    formats: e.formats,
    status: e.status,
    share_token: e.shareToken,
    size_label: e.sizeLabel,
    file_count: e.fileCount,
    created_at: e.createdAt,
  };
}

export function rowToExport(r: Row): ExportJob {
  return {
    id: r.id,
    projectId: r.project_id,
    selection: r.selection ?? [],
    formats: r.formats ?? [],
    status: r.status,
    shareToken: r.share_token,
    sizeLabel: r.size_label,
    fileCount: r.file_count,
    createdAt: r.created_at,
  };
}

export function jobToRow(j: GenerationJob): Row {
  return {
    id: j.id,
    project_id: j.projectId,
    started_at: j.startedAt,
    settled_at: j.settledAt ?? null,
    fail_stage: j.failStage ?? null,
  };
}

export function rowToJob(r: Row): GenerationJob {
  return {
    id: r.id,
    projectId: r.project_id,
    startedAt: r.started_at,
    settledAt: r.settled_at ?? undefined,
    failStage: r.fail_stage ?? undefined,
  };
}

export function brandKitToRow(b: BrandKit, userId: string): Row {
  return {
    id: b.id,
    user_id: userId,
    company_name: b.companyName,
    logo_text: b.logoText,
    primary_color: b.primaryColor,
    secondary_color: b.secondaryColor,
    font_preference: b.fontPreference,
    website: b.website,
    phone: b.phone,
    email: b.email,
    agent_name: b.agentName,
    agent_initials: b.agentInitials,
    legal_disclaimer: b.legalDisclaimer,
  };
}

export function rowToBrandKit(r: Row): BrandKit {
  return {
    id: r.id,
    companyName: r.company_name,
    logoText: r.logo_text,
    primaryColor: r.primary_color,
    secondaryColor: r.secondary_color,
    fontPreference: r.font_preference,
    website: r.website,
    phone: r.phone,
    email: r.email,
    agentName: r.agent_name,
    agentInitials: r.agent_initials,
    legalDisclaimer: r.legal_disclaimer,
  };
}

export function flowToRow(f: FlowGraph, userId: string): Row {
  return {
    id: f.id,
    user_id: userId,
    nodes: f.nodes,
    edges: f.edges,
    updated_at: f.updatedAt,
  };
}

export function rowToFlow(r: Row): FlowGraph {
  return {
    id: r.id,
    nodes: r.nodes ?? [],
    edges: r.edges ?? [],
    updatedAt: r.updated_at,
  };
}

/** Ids per table, used to compute which rows a save must delete. */
export interface TableIds {
  projects: string[];
  photos: string[];
  copyAssets: string[];
  socialAssets: string[];
  brochures: string[];
  exports: string[];
  jobs: string[];
  flows: string[];
}

export function collectIds(state: DbState): TableIds {
  return {
    projects: state.projects.map((p) => p.id),
    photos: state.photos.map((p) => p.id),
    copyAssets: state.copyAssets.map((c) => c.id),
    socialAssets: state.socialAssets.map((s) => s.id),
    brochures: state.brochures.map((b) => b.projectId),
    exports: state.exports.map((e) => e.id),
    jobs: state.jobs.map((j) => j.id),
    flows: state.flows.map((f) => f.id),
  };
}
