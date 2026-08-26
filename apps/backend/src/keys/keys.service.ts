import { Injectable } from "@nestjs/common";
import type { UserApiKeys } from "../shared";
import { DbService } from "../db/db.service";

export type KeyKind = "openrouter" | "fal";

export interface KeyStatus {
  /** True when the user has stored their own key. */
  custom: boolean;
  /** Last four characters of the custom key, for recognition only. */
  last4?: string;
  /** True when the app has a default key configured in the environment. */
  defaultAvailable: boolean;
}

/**
 * Bring-your-own API keys. Stored in the process-global file store (like
 * billing accounts): keyed by userId, must survive restarts, and never
 * belong in the per-user Supabase rows.
 */
@Injectable()
export class KeysService {
  constructor(private readonly db: DbService) {}

  /** The user's own key when set, otherwise the app default from env. */
  resolve(userId: string | undefined, kind: KeyKind): string | undefined {
    const own = userId ? this.entry(userId) : undefined;
    const custom = kind === "openrouter" ? own?.openrouterKey : own?.falKey;
    if (custom) return custom;
    return kind === "openrouter"
      ? process.env.OPENROUTER_API_KEY
      : process.env.FAL_KEY;
  }

  /** Masked view for the UI — the full key never leaves the server. */
  status(userId: string): Record<KeyKind, KeyStatus> {
    const own = this.entry(userId);
    return {
      openrouter: {
        custom: Boolean(own?.openrouterKey),
        last4: own?.openrouterKey?.slice(-4),
        defaultAvailable: Boolean(process.env.OPENROUTER_API_KEY),
      },
      fal: {
        custom: Boolean(own?.falKey),
        last4: own?.falKey?.slice(-4),
        defaultAvailable: Boolean(process.env.FAL_KEY),
      },
    };
  }

  /**
   * Stores the given keys. An empty string clears a key back to the app
   * default; an omitted field is left untouched.
   */
  set(
    userId: string,
    patch: { openrouterKey?: string; falKey?: string },
  ): Record<KeyKind, KeyStatus> {
    this.db.mutateGlobal((s) => {
      const existing = s.userKeys.find((k) => k.userId === userId) ?? {
        userId,
      };
      const next: UserApiKeys = { ...existing };
      if (patch.openrouterKey !== undefined) {
        const trimmed = patch.openrouterKey.trim();
        if (trimmed) next.openrouterKey = trimmed;
        else delete next.openrouterKey;
      }
      if (patch.falKey !== undefined) {
        const trimmed = patch.falKey.trim();
        if (trimmed) next.falKey = trimmed;
        else delete next.falKey;
      }
      return {
        ...s,
        userKeys: [...s.userKeys.filter((k) => k.userId !== userId), next],
      };
    });
    return this.status(userId);
  }

  private entry(userId: string): UserApiKeys | undefined {
    return this.db.globalState.userKeys.find((k) => k.userId === userId);
  }
}
