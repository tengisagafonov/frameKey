import type { ListingType, Project } from "@/lib/types";

const gbp = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

/** Rentals read as a monthly figure, sales as a capital sum. */
export function formatPrice(price: number, listingType: ListingType): string {
  if (listingType === "rent") return `${gbp.format(price)} pcm`;
  if (listingType === "short-term") return `${gbp.format(price)} per week`;
  return gbp.format(price);
}

export function formatProjectPrice(project: Project): string {
  return formatPrice(project.price, project.listingType);
}

export function formatArea(sqft: number): string {
  return `${new Intl.NumberFormat("en-GB").format(sqft)} sq ft`;
}

/** "2 hours ago", "yesterday", "12 June" — whichever is most readable. */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const diffMs = now.getTime() - then.getTime();
  const minutes = Math.round(diffMs / 60000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;

  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;

  return then.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Joins with commas and a final "and", the way copy reads. */
export function listToProse(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
