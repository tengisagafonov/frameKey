import { Injectable, NotFoundException } from "@nestjs/common";
import type { SocialAsset } from "@framekey/shared";
import { DbService, DbState } from "../db/db.service";
import { nowIso } from "../domain/time";

@Injectable()
export class SocialService {
  constructor(private readonly db: DbService) {}

  private asset(assetId: string): SocialAsset {
    const asset = this.db.state.socialAssets.find((a) => a.id === assetId);
    if (!asset) throw new NotFoundException(`No social asset ${assetId}`);
    return asset;
  }

  reorderSlides(assetId: string, from: number, to: number): DbState {
    this.asset(assetId);
    return this.db.mutate((s) => ({
      ...s,
      socialAssets: s.socialAssets.map((a) => {
        if (a.id !== assetId || !a.slides) return a;
        const next = [...a.slides];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return { ...a, slides: next, updatedAt: nowIso() };
      }),
    }));
  }

  removeSlide(assetId: string, slideId: string): DbState {
    this.asset(assetId);
    return this.db.mutate((s) => ({
      ...s,
      socialAssets: s.socialAssets.map((a) =>
        a.id === assetId && a.slides
          ? {
              ...a,
              slides: a.slides.filter((sl) => sl.id !== slideId),
              updatedAt: nowIso(),
            }
          : a,
      ),
    }));
  }

  updateSlide(
    assetId: string,
    slideId: string,
    patch: { headline?: string; subline?: string; photoId?: string },
  ): DbState {
    this.asset(assetId);
    return this.db.mutate((s) => ({
      ...s,
      socialAssets: s.socialAssets.map((a) =>
        a.id === assetId && a.slides
          ? {
              ...a,
              slides: a.slides.map((sl) =>
                sl.id === slideId ? { ...sl, ...patch } : sl,
              ),
              updatedAt: nowIso(),
            }
          : a,
      ),
    }));
  }

  /**
   * Retrying only succeeds if the underlying reason is gone — a story that
   * failed because its photo is too small keeps failing until a bigger
   * photo is chosen.
   */
  retry(assetId: string): DbState {
    const asset = this.asset(assetId);
    const photo = this.db.state.photos.find((p) => p.id === asset.photoId);
    const stillTooSmall = !!photo && photo.quality.width < 1080;

    return this.db.mutate((s) => ({
      ...s,
      socialAssets: s.socialAssets.map((a) =>
        a.id === assetId
          ? {
              ...a,
              status: stillTooSmall ? "failed" : "complete",
              error: stillTooSmall ? a.error : undefined,
              updatedAt: nowIso(),
            }
          : a,
      ),
    }));
  }
}
