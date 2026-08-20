import { z } from "zod";
import type { DraftPhotoInput } from "@/lib/store";
import type { OutputKey, OutputPackage } from "@/lib/types";

/**
 * Only the name is genuinely required.
 *
 * The brief is explicit that the user does not have to fill everything in, so
 * the schema stays permissive and the wizard warns about thin details later
 * rather than blocking on them.
 */
export const detailsSchema = z.object({
  name: z.string().trim().min(2, "Give the property a name"),
  address: z.string().trim().default(""),
  propertyType: z.enum([
    "house",
    "flat",
    "townhouse",
    "bungalow",
    "maisonette",
    "cottage",
    "new-build",
    "commercial",
  ]),
  listingType: z.enum(["sale", "rent", "short-term"]),
  price: z.coerce
    .number<number>()
    .min(0, "Price cannot be negative")
    .max(1_000_000_000, "That price looks like a typo"),
  bedrooms: z.coerce.number<number>().min(0).max(50),
  bathrooms: z.coerce.number<number>().min(0).max(50),
  floorAreaSqFt: z.coerce.number<number>().min(0).max(1_000_000),
  keyFeatures: z.string().default(""),
  notes: z.string().default(""),
});

export type DetailsValues = z.input<typeof detailsSchema>;
export type DetailsParsed = z.output<typeof detailsSchema>;

export interface WizardDraft {
  details: DetailsParsed;
  photos: DraftPhotoInput[];
  package: OutputPackage;
  outputs: OutputKey[];
  style: {
    language: string;
    tone: string;
    visualStyle: string;
    imageRatio: string;
    includeLogo: boolean;
    includeAgentDetails: boolean;
  };
}

/** Splits the free-text features field into the list the record stores. */
export function parseFeatures(raw: string): string[] {
  return raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Fields whose absence makes the generated copy noticeably vaguer. */
export function missingDetailFields(details: DetailsParsed): string[] {
  const missing: string[] = [];
  if (!details.address) missing.push("address");
  if (!details.price) missing.push("price");
  if (!details.bedrooms) missing.push("bedrooms");
  if (!details.floorAreaSqFt) missing.push("floor area");
  if (parseFeatures(details.keyFeatures).length === 0)
    missing.push("key features");
  return missing;
}
