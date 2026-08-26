import { Injectable, NotFoundException } from "@nestjs/common";
import type { CopyAsset } from "../shared";
import { DbService, DbState } from "../db/db.service";
import { RequestContext } from "../db/request-context";
import { KeysService } from "../keys/keys.service";
import { composeCopyAssets } from "../domain/compose";
import { nowIso } from "../domain/time";
import { generateSeedCopy } from "../generation/llm-content";

@Injectable()
export class CopyService {
  constructor(
    private readonly db: DbService,
    private readonly keys: KeysService,
  ) {}

  private asset(assetId: string): CopyAsset {
    const asset = this.db.state.copyAssets.find((a) => a.id === assetId);
    if (!asset) throw new NotFoundException(`No copy asset ${assetId}`);
    return asset;
  }

  selectVariant(assetId: string, variantId: string): DbState {
    this.asset(assetId);
    return this.db.mutate((s) => ({
      ...s,
      copyAssets: s.copyAssets.map((a) =>
        a.id === assetId
          ? { ...a, selectedVariantId: variantId, updatedAt: nowIso() }
          : a,
      ),
    }));
  }

  updateText(assetId: string, text: string, reason: string): DbState {
    this.asset(assetId);
    return this.db.mutate((s) => ({
      ...s,
      copyAssets: s.copyAssets.map((a) => {
        if (a.id !== assetId) return a;
        const current = a.variants.find((v) => v.id === a.selectedVariantId);
        if (!current || current.text === text) return a;
        return {
          ...a,
          variants: a.variants.map((v) =>
            v.id === a.selectedVariantId ? { ...v, text } : v,
          ),
          history: [
            { text: current.text, savedAt: nowIso(), reason },
            ...a.history,
          ].slice(0, 10),
          updatedAt: nowIso(),
        };
      }),
    }));
  }

  restoreVersion(assetId: string, index: number): DbState {
    const asset = this.asset(assetId);
    const revision = asset.history[index];
    if (!revision) return this.db.state;
    return this.updateText(assetId, revision.text, "Restored a version");
  }

  /**
   * Regenerates through the same vision model that wrote the copy in the
   * first place — the photos and facts go back to the LLM. The template
   * composer is only the no-key/failure fallback, never a downgrade of
   * existing model output.
   */
  async regenerate(assetId: string): Promise<DbState> {
    const asset = this.asset(assetId);
    const project = this.db.state.projects.find(
      (p) => p.id === asset.projectId,
    );
    if (!project) return this.db.state;

    const photos = this.db.state.photos.filter(
      (p) => p.projectId === project.id && !p.hidden,
    );
    const apiKey = this.keys.resolve(RequestContext.current()?.userId, "openrouter");
    const llmCopy = (await generateSeedCopy(project, photos, apiKey)) ?? undefined;

    const fresh = composeCopyAssets(project, nowIso(), llmCopy).find(
      (a) => a.kind === asset.kind,
    );
    if (!fresh) return this.db.state;

    const current = asset.variants.find(
      (v) => v.id === asset.selectedVariantId,
    );
    const replacement =
      fresh.variants.find((v) => v.label === current?.label) ??
      fresh.variants[0];

    return this.updateText(assetId, replacement.text, "Regenerated");
  }
}
