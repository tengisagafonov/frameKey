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
    // The session is gone or the token was rejected; drop the local session
    // and start over at the login page. Skip the reload when already on an
    // auth page, otherwise a stray 401 there reloads it in a loop.
    await supabase.auth.signOut();
    const { pathname } = window.location;
    if (pathname !== "/login" && pathname !== "/register") {
      window.location.assign("/login");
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
