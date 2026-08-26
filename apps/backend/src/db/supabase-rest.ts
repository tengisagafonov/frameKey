import { Logger } from "@nestjs/common";

/**
 * Minimal PostgREST client. Every call runs with the caller's own JWT, so
 * row-level security scopes reads and writes to that user — the backend never
 * holds a service-role key.
 */
const logger = new Logger("SupabaseRest");

function config(): { url: string; apiKey: string } | null {
  const url = process.env.SUPABASE_URL;
  const apiKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  return url && apiKey ? { url, apiKey } : null;
}

export function restAvailable(): boolean {
  return config() !== null;
}

function headers(token: string, extra?: Record<string, string>) {
  const { apiKey } = config()!;
  return {
    apikey: apiKey,
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function restSelect<T>(
  token: string,
  table: string,
  query = "select=*",
): Promise<T[]> {
  const { url } = config()!;
  const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
    headers: headers(token),
  });
  if (!res.ok) {
    throw new Error(`select ${table}: ${res.status} ${await res.text()}`);
  }
  return (await res.json()) as T[];
}

export async function restUpsert(
  token: string,
  table: string,
  rows: unknown[],
  onConflict = "id",
): Promise<void> {
  if (rows.length === 0) return;
  const { url } = config()!;
  const res = await fetch(
    `${url}/rest/v1/${table}?on_conflict=${onConflict}`,
    {
      method: "POST",
      headers: headers(token, {
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify(rows),
    },
  );
  if (!res.ok) {
    throw new Error(`upsert ${table}: ${res.status} ${await res.text()}`);
  }
}

export async function restDelete(
  token: string,
  table: string,
  column: string,
  ids: string[],
): Promise<void> {
  if (ids.length === 0) return;
  const { url } = config()!;
  const list = ids.map((id) => `"${id.replace(/"/g, "")}"`).join(",");
  const res = await fetch(
    `${url}/rest/v1/${table}?${column}=in.(${encodeURIComponent(list)})`,
    { method: "DELETE", headers: headers(token) },
  );
  if (!res.ok) {
    // A failed cleanup must not lose the write that preceded it.
    logger.warn(`delete ${table}: ${res.status} ${await res.text()}`);
  }
}
