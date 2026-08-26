import type { SeedCopy } from "./copywriting";
import {
  buildBrochure,
  buildCopy,
  SEED_COPY_BY_PROJECT,
  slides,
} from "./seed";
import type {
  BrochureDoc,
  CopyAsset,
  EditRecord,
  Photo,
  Project,
  SocialAsset,
} from "../shared";
import {
  formatArea,
  formatProjectPrice,
  listToProse,
} from "../shared";
import {
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
} from "../shared";

/**
 * Turns a finished run into actual assets.
 *
 * There is no model here. For the six seeded properties this reaches for the
 * hand-written copy; for anything created through the wizard it composes
 * sentences from the fields the user filled in. Either way the result is
 * specific to the property rather than placeholder text.
 */

function bedroomPhrase(project: Project): string {
  const beds = project.bedrooms;
  const baths = project.bathrooms;
  const parts: string[] = [];
  if (beds > 0) parts.push(`${beds} bedroom${beds === 1 ? "" : "s"}`);
  if (baths > 0) parts.push(`${baths} bathroom${baths === 1 ? "" : "s"}`);
  return parts.join(", ");
}

/** Composes plausible copy from the property record. */
export function composeCopy(project: Project): SeedCopy {
  const type = PROPERTY_TYPE_LABELS[project.propertyType].toLowerCase();
  const listing = LISTING_TYPE_LABELS[project.listingType].toLowerCase();
  const area = project.floorAreaSqFt
    ? `, extending to approximately ${formatArea(project.floorAreaSqFt)}`
    : "";
  const features = project.keyFeatures.length
    ? listToProse(project.keyFeatures.map((f) => f.toLowerCase()))
    : "";
  const featureSentence = features
    ? ` The property benefits from ${features}.`
    : "";
  const rooms = bedroomPhrase(project);
  const roomSentence = rooms ? ` The accommodation comprises ${rooms}.` : "";

  // Internal notes never reach public-facing copy — they exist for the team,
  // and the wizard promises as much on the field itself.
  const standard =
    `A ${project.bedrooms}-bedroom ${type} at ${project.address}${area}, offered ${listing}.` +
    roomSentence +
    featureSentence;

  const premium =
    `A well-proportioned ${type}${area}, quietly positioned at ${project.address}.` +
    roomSentence +
    featureSentence +
    `\n\nOffered ${listing} at ${formatProjectPrice(project)}.`;

  const lifestyle =
    `${project.name} is the kind of ${type} that makes sense the moment you walk in.` +
    (rooms ? ` There is room here — ${rooms}.` : "") +
    (features ? ` What you notice first: ${features}.` : "") +
    `\n\n${project.address}. ${formatProjectPrice(project)}.`;

  const short =
    `${project.bedrooms}-bedroom ${type} at ${project.address}` +
    (project.floorAreaSqFt ? `, ${formatArea(project.floorAreaSqFt)}` : "") +
    (features ? `, with ${features}` : "") +
    ".";

  const highlights =
    (rooms ? `• ${rooms}\n` : "") +
    (project.floorAreaSqFt
      ? `• Approximately ${formatArea(project.floorAreaSqFt)}\n`
      : "") +
    project.keyFeatures.map((f) => `• ${f}`).join("\n");

  const portal =
    `${PROPERTY_TYPE_LABELS[project.propertyType].toUpperCase()} — ${project.address.toUpperCase()} — ${formatProjectPrice(project)}\n\n` +
    `${project.bedrooms} bedrooms | ${project.bathrooms} bathrooms` +
    (project.floorAreaSqFt ? ` | ${formatArea(project.floorAreaSqFt)}` : "") +
    `\n\n${standard}\n\nViewing strictly by appointment.`;

  const socialCaptions =
    `New to market — ${project.name}.\n\n` +
    short +
    `\n\n${formatProjectPrice(project)}. DM to arrange a viewing.`;

  const email =
    `Subject: New instruction — ${project.name}\n\nHello,\n\n` +
    `We have just taken instruction on ${project.name} at ${project.address}, and I thought of your search.\n\n` +
    standard +
    `\n\nGuide price is ${formatProjectPrice(project)}.\n\nWould you like me to arrange a viewing?\n\nBest regards`;

  const agentNotes =
    project.notes ||
    "No internal notes recorded yet. Add anything the team should know before viewings begin.";

  return {
    standard,
    premium,
    lifestyle,
    short,
    highlights,
    portal,
    socialCaptions,
    email,
    agentNotes,
  };
}

export function copyForProject(project: Project): SeedCopy {
  return SEED_COPY_BY_PROJECT[project.id] ?? composeCopy(project);
}

/* -------------------------------------------------------------------------- */
/* Assets                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Applies the "improve photos" stage: records a light-touch enhancement and
 * points the enhanced variant at a processed version. The original is left
 * exactly where it was.
 */
export function enhancePhoto(photo: Photo, at: string): Photo {
  if (photo.enhancedUrl) return photo;
  if (photo.category === "floor-plan") return photo;

  const edit: EditRecord = {
    id: `${photo.id}-e-auto`,
    kind: "enhancement",
    label: "Adjust lighting",
    appliedAt: at,
  };

  return {
    ...photo,
    enhancedUrl: photo.originalUrl,
    edits: [...photo.edits, edit],
  };
}

export function composeCopyAssets(
  project: Project,
  at: string,
  copy: SeedCopy = copyForProject(project),
): CopyAsset[] {
  return buildCopy(project.id, copy, at);
}

export function composeSocialAssets(
  project: Project,
  photos: Photo[],
  at: string,
  copy: SeedCopy = copyForProject(project),
): SocialAsset[] {
  const ids = photos.map((p) => p.id);
  if (ids.length === 0) return [];

  const cover = photos.find((p) => p.isCover)?.id ?? ids[0];
  const assets: SocialAsset[] = [];
  const wants = (key: string) => project.outputs.includes(key as never);

  if (wants("instagram-carousel") && ids.length >= 3) {
    assets.push({
      id: `${project.id}-soc-carousel`,
      projectId: project.id,
      platform: "instagram",
      format: "carousel",
      ratio: "4/5",
      caption: copy.socialCaptions,
      slides: slides(
        project.id,
        ids.slice(0, 5),
        [
          ["New to market", project.address.split(",")[0]],
          [
            `${project.bedrooms} bedrooms`,
            project.floorAreaSqFt ? formatArea(project.floorAreaSqFt) : "",
          ],
          [
            project.keyFeatures[0] ?? "Recently updated",
            project.keyFeatures[1] ?? "",
          ],
          [formatProjectPrice(project), LISTING_TYPE_LABELS[project.listingType]],
        ].slice(0, Math.min(5, ids.length)) as Array<[string, string]>,
      ),
      status: "complete",
      updatedAt: at,
    });
  }

  if (wants("social-posts") || wants("social-captions")) {
    assets.push({
      id: `${project.id}-soc-post`,
      projectId: project.id,
      platform: "instagram",
      format: "post",
      ratio: "4/5",
      photoId: cover,
      headline: `${formatProjectPrice(project)} — ${project.address.split(",")[0]}`,
      caption: copy.socialCaptions,
      status: "complete",
      updatedAt: at,
    });
    assets.push({
      id: `${project.id}-soc-fb`,
      projectId: project.id,
      platform: "facebook",
      format: "post",
      ratio: "1/1",
      photoId: ids[1] ?? cover,
      headline: `New instruction — ${project.address.split(",").pop()?.trim()}`,
      caption: copy.short,
      status: "complete",
      updatedAt: at,
    });
    assets.push({
      id: `${project.id}-soc-li`,
      projectId: project.id,
      platform: "linkedin",
      format: "post",
      ratio: "16/9",
      photoId: cover,
      headline: `New instruction — ${project.name}`,
      caption: copy.short,
      status: "complete",
      updatedAt: at,
    });
  }

  if (wants("instagram-stories")) {
    photos.slice(0, 2).forEach((photo, i) => {
      const tooSmall = photo.quality.width < 1080;
      assets.push({
        id: `${project.id}-soc-story-${i + 1}`,
        projectId: project.id,
        platform: "instagram",
        format: "story",
        ratio: "9/16",
        photoId: photo.id,
        headline: i === 0 ? "Book a viewing" : project.keyFeatures[0] ?? "Inside",
        caption: tooSmall ? "" : copy.short,
        status: tooSmall ? "failed" : "complete",
        error: tooSmall
          ? `The source photo is ${photo.quality.width} × ${photo.quality.height}, below the minimum for a 9:16 story.`
          : undefined,
        updatedAt: at,
      });
    });
  }

  if (wants("reel-cover")) {
    assets.push({
      id: `${project.id}-soc-reel`,
      projectId: project.id,
      platform: "instagram",
      format: "reel-cover",
      ratio: "9/16",
      photoId: cover,
      headline: `Inside ${project.name}`,
      caption: "Full tour in sixty seconds.",
      status: "complete",
      updatedAt: at,
    });
  }

  return assets;
}

/** The location page's fallback prose when the LLM hasn't written one. */
function composeLocationText(project: Project): string {
  return (
    `Situated at ${project.address || project.name}. ` +
    "The immediate area offers local amenities and transport connections — ask the agent for a detailed area guide."
  );
}

export function composeBrochure(
  project: Project,
  photos: Photo[],
  copy?: SeedCopy,
): BrochureDoc {
  const ids = photos.filter((p) => p.category !== "floor-plan").map((p) => p.id);
  const doc = buildBrochure(
    project.id,
    ids.length ? ids : photos.map((p) => p.id),
    project.settings.visualStyle,
    "complete",
  );
  const locationText = copy?.location || composeLocationText(project);
  return {
    ...doc,
    pages: doc.pages.map((p) =>
      p.kind === "location" ? { ...p, text: locationText } : p,
    ),
  };
}
