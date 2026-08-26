import { Injectable, NotFoundException } from "@nestjs/common";
import type { NewProjectInput, Project, ProjectStatus } from "../shared";
import { DbService, DbState } from "../db/db.service";
import { nowIso } from "../domain/time";
import { GeoService } from "./geo.service";

@Injectable()
export class ProjectsService {
  constructor(
    private readonly db: DbService,
    private readonly geo: GeoService,
  ) {}

  async create(
    input: NewProjectInput,
  ): Promise<{ projectId: string; state: DbState }> {
    const id = this.db.uid("prj");
    const at = nowIso();
    const project: Project = {
      id,
      name: input.name,
      address: input.address,
      propertyType: input.propertyType,
      listingType: input.listingType,
      price: input.price,
      currency: "GBP",
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      floorAreaSqFt: input.floorAreaSqFt,
      keyFeatures: input.keyFeatures,
      notes: input.notes,
      status: "draft",
      package: input.package,
      outputs: input.outputs,
      settings: {
        language: input.settings.language ?? "English (UK)",
        tone: input.settings.tone ?? "professional",
        visualStyle: input.settings.visualStyle ?? "minimal",
        imageRatio: input.settings.imageRatio ?? "4:5",
        includeLogo: input.settings.includeLogo ?? true,
        includeAgentDetails: input.settings.includeAgentDetails ?? true,
        brandKitId: this.db.state.brandKit.id,
      },
      createdAt: at,
      updatedAt: at,
    };

    const state = this.db.mutate((s) => ({
      ...s,
      projects: [project, ...s.projects],
    }));
    // Resolve the address to map coordinates in the background.
    void this.geo.ensureCoords(id).catch(() => undefined);
    return { projectId: id, state };
  }

  update(id: string, patch: Partial<Project>): DbState {
    if (!this.db.state.projects.some((p) => p.id === id)) {
      throw new NotFoundException(`No project ${id}`);
    }
    // A changed address invalidates the geocode; re-resolve in the background.
    const reGeocode = patch.address !== undefined;
    const state = this.db.mutate((s) => ({
      ...s,
      projects: s.projects.map((p) =>
        p.id === id
          ? {
              ...p,
              ...patch,
              ...(reGeocode ? { latitude: undefined, longitude: undefined } : {}),
              updatedAt: nowIso(),
            }
          : p,
      ),
    }));
    if (reGeocode) void this.geo.ensureCoords(id).catch(() => undefined);
    return state;
  }

  setStatus(id: string, status: ProjectStatus): DbState {
    return this.update(id, { status });
  }

  delete(id: string): DbState {
    return this.db.mutate((s) => ({
      ...s,
      projects: s.projects.filter((p) => p.id !== id),
      photos: s.photos.filter((p) => p.projectId !== id),
      copyAssets: s.copyAssets.filter((c) => c.projectId !== id),
      socialAssets: s.socialAssets.filter((a) => a.projectId !== id),
      brochures: s.brochures.filter((b) => b.projectId !== id),
      exports: s.exports.filter((e) => e.projectId !== id),
      jobs: s.jobs.filter((j) => j.projectId !== id),
    }));
  }
}
