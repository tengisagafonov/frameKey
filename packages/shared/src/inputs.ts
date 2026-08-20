import type { PhotoCategory, Project } from "./types";

/** Payload for creating a project through the wizard. */
export interface NewProjectInput {
  name: string;
  address: string;
  propertyType: Project["propertyType"];
  listingType: Project["listingType"];
  price: number;
  bedrooms: number;
  bathrooms: number;
  floorAreaSqFt: number;
  keyFeatures: string[];
  notes: string;
  package: Project["package"];
  outputs: Project["outputs"];
  settings: Partial<Project["settings"]>;
}

/** Per-file metadata sent alongside a photo upload. */
export interface PhotoUploadMeta {
  category: PhotoCategory;
  width: number;
  height: number;
  name: string;
  rotation?: 0 | 90 | 180 | 270;
}
