import { z } from "zod";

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

/** Splits the free-text features field into the list the record stores. */
export function parseFeatures(raw: string): string[] {
  return raw
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}
