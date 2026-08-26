import { Injectable, Logger } from "@nestjs/common";
import { DbService, DbState } from "../db/db.service";

/**
 * Address → coordinates for the brochure map, via OpenStreetMap's Nominatim.
 * Results are cached per address; a miss is cached too so a bad address
 * doesn't get re-queried on every page view.
 */
const TIMEOUT_MS = 8_000;

interface Coords {
  lat: number;
  lon: number;
}

@Injectable()
export class GeoService {
  private readonly logger = new Logger(GeoService.name);
  private readonly cache = new Map<string, Coords | null>();

  /**
   * Progressively simplified queries: the full address rarely matches
   * verbatim (apartment suffixes, district names and postcodes throw
   * Nominatim off), so fall back to street + city, then the area alone.
   */
  private candidates(address: string): string[] {
    const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
    const stripUnit = (s: string) => s.replace(/\/.*$/, "").trim();
    const stripPostcode = (s: string) =>
      s
        .replace(/\b[A-Z]{1,2}\d[A-Z\d]?(\s*\d[A-Z]{2})?\b/g, "")
        .replace(/\b\d{4,5}\b/g, "")
        .replace(/\s{2,}/g, " ")
        .trim();

    const out = [address];
    if (parts.length > 1) {
      const street = stripUnit(parts[0]);
      const place = stripPostcode(parts[parts.length - 1]);
      if (place) out.push(`${street}, ${place}`);
      out.push(`${street}, ${parts.slice(1).join(", ")}`);
      out.push(parts.slice(1).join(", "));
    }
    return [...new Set(out.filter(Boolean))];
  }

  async geocode(address: string): Promise<Coords | null> {
    const key = address.trim().toLowerCase();
    if (!key) return null;
    if (this.cache.has(key)) return this.cache.get(key) ?? null;

    let coords: Coords | null = null;
    for (const query of this.candidates(address)) {
      coords = await this.lookup(query);
      if (coords) break;
      // Nominatim's usage policy: at most one request per second.
      await new Promise((r) => setTimeout(r, 1_100));
    }
    this.cache.set(key, coords);
    return coords;
  }

  private async lookup(query: string): Promise<Coords | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
        {
          signal: controller.signal,
          headers: { "User-Agent": "FrameKey/0.1 (property brochures)" },
        },
      );
      if (!res.ok) return null;
      const body = (await res.json()) as Array<{ lat: string; lon: string }>;
      return body[0]
        ? { lat: Number(body[0].lat), lon: Number(body[0].lon) }
        : null;
    } catch (error) {
      this.logger.warn(`geocode "${query}": ${(error as Error).message}`);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Resolves and stores a project's coordinates when they're missing. */
  async ensureCoords(projectId: string): Promise<DbState> {
    const project = this.db.state.projects.find((p) => p.id === projectId);
    if (!project || project.latitude !== undefined || !project.address) {
      return this.db.state;
    }
    const coords = await this.geocode(project.address);
    if (!coords) return this.db.state;
    return this.db.mutate((s) => ({
      ...s,
      projects: s.projects.map((p) =>
        p.id === projectId
          ? { ...p, latitude: coords.lat, longitude: coords.lon }
          : p,
      ),
    }));
  }

  constructor(private readonly db: DbService) {}
}
