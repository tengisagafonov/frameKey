/**
 * Thin client for the FrameKey backend.
 *
 * Every mutation endpoint responds with the full state snapshot, so callers
 * apply what the server returns rather than predicting it locally.
 */

import { supabase } from "./supabase";

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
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
    try {
      const body = await res.json();
      if (typeof body?.message === "string") message = body.message;
      else if (Array.isArray(body?.message)) message = body.message.join("; ");
    } catch {
      // Non-JSON error body; the status line is all we have.
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function apiGet<T>(path: string): Promise<T> {
  return parse<T>(await fetch(`/api${path}`, { headers: await authHeaders() }));
}

export async function apiSend<T>(
  method: "POST" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = await authHeaders();
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return parse<T>(
    await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  return parse<T>(
    await fetch(`/api${path}`, {
      method: "POST",
      headers: await authHeaders(),
      body: form,
    }),
  );
}
