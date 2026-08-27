/**
 * Thin client for the FrameKey backend.
 *
 * Every mutation endpoint responds with the full state snapshot, so callers
 * apply what the server returns rather than predicting it locally.
 */

import { supabase } from "./supabase";

/**
 * Same-origin `/api` by default (dev proxy / Netlify redirect). Set
 * VITE_API_BASE to a full backend URL to call it directly — the backend
 * must allow CORS in that case.
 */
const API_BASE: string = import.meta.env.VITE_API_BASE ?? "/api";

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 401) {
    // Only react when a live session was actually rejected. A 401 with no
    // local session is just a request that raced a sign-out — the route
    // guards decide where the user goes, not the API layer.
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      // Local scope: the token was already rejected, so a server round-trip
      // could fail and leave the dead session in place.
      await supabase.auth.signOut({ scope: "local" });
      const { pathname } = window.location;
      if (pathname !== "/login" && pathname !== "/register") {
        window.location.assign("/login");
      }
    }
    throw new Error("Session expired");
  }
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    let code: string | undefined;
    try {
      const body = await res.json();
      if (typeof body?.message === "string") message = body.message;
      else if (Array.isArray(body?.message)) message = body.message.join("; ");
      if (typeof body?.code === "string") code = body.code;
    } catch {
      // Non-JSON error body; the status line is all we have.
    }
    throw new ApiError(message, res.status, code);
  }
  return (await res.json()) as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  return parse<T>(await fetch(`${API_BASE}${path}`, { headers: await authHeaders() }));
}

export async function apiSend<T>(
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = await authHeaders();
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return parse<T>(
    await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

/** Fetches a binary endpoint and hands the browser a download. */
export async function apiDownload(
  path: string,
  fallbackName: string,
): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, { headers: await authHeaders() });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { message?: string };
      if (typeof body.message === "string") message = body.message;
    } catch {
      // Non-JSON error body; the status line is all we have.
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download =
    res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ??
    fallbackName;
  a.click();
  URL.revokeObjectURL(url);
}

export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  return parse<T>(
    await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: await authHeaders(),
      body: form,
    }),
  );
}
