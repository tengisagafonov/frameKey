import { Injectable, Logger } from "@nestjs/common";

/**
 * Supabase Storage client for the private `photos` bucket.
 *
 * Uploads run with the caller's own JWT so the bucket's owner policies
 * (path prefix = auth.uid()) do the access control — the backend holds no
 * service-role key. When the project isn't configured the service reports
 * itself unavailable and photos fall back to the local uploads directory.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly baseUrl = process.env.SUPABASE_URL;
  private readonly apiKey = process.env.SUPABASE_PUBLISHABLE_KEY;

  /** Signed URLs live this long; the prototype has no refresh flow yet. */
  static readonly SIGN_TTL_SECONDS = 60 * 60 * 24 * 365;

  get available(): boolean {
    return Boolean(this.baseUrl && this.apiKey);
  }

  private headers(token: string): Record<string, string> {
    return { Authorization: `Bearer ${token}`, apikey: this.apiKey! };
  }

  /** Uploads a file and returns a long-lived signed URL, or null on failure. */
  async upload(
    token: string,
    path: string,
    body: Buffer,
    contentType: string,
  ): Promise<string | null> {
    if (!this.available) return null;
    try {
      const res = await fetch(
        `${this.baseUrl}/storage/v1/object/photos/${encodeURI(path)}`,
        {
          method: "POST",
          headers: {
            ...this.headers(token),
            "Content-Type": contentType,
            "x-upsert": "true",
          },
          body: new Uint8Array(body),
        },
      );
      if (!res.ok) {
        this.logger.warn(`upload ${path}: ${res.status} ${await res.text()}`);
        return null;
      }
      return await this.sign(token, path);
    } catch (error) {
      this.logger.warn(`upload ${path}: ${(error as Error).message}`);
      return null;
    }
  }

  async sign(token: string, path: string): Promise<string | null> {
    if (!this.available) return null;
    try {
      const res = await fetch(
        `${this.baseUrl}/storage/v1/object/sign/photos/${encodeURI(path)}`,
        {
          method: "POST",
          headers: {
            ...this.headers(token),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ expiresIn: StorageService.SIGN_TTL_SECONDS }),
        },
      );
      if (!res.ok) return null;
      const data = (await res.json()) as { signedURL?: string };
      return data.signedURL ? `${this.baseUrl}/storage/v1${data.signedURL}` : null;
    } catch {
      return null;
    }
  }

  async remove(token: string, path: string): Promise<void> {
    if (!this.available) return;
    await fetch(`${this.baseUrl}/storage/v1/object/photos/${encodeURI(path)}`, {
      method: "DELETE",
      headers: this.headers(token),
    }).catch(() => undefined);
  }

  /** Extracts the bucket path from a signed URL produced by `sign`. */
  storagePath(url: string): string | null {
    const match = url.match(/\/storage\/v1\/object\/sign\/photos\/([^?]+)/);
    return match ? decodeURI(match[1]) : null;
  }
}
