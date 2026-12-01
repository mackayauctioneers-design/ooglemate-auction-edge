import { apiUrl, authHeaders, portalSupabase } from "./runtime";
import type { DeskEvent, DeskSummary } from "./desk-model";

export class DeskApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export function deskNotConfigured(error: unknown): boolean {
  return error instanceof DeskApiError && (error.status === 404 || ["not_configured", "desk_not_configured"].includes(error.code));
}

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const bearer = await authHeaders();
  // The existing helper is cross-site only. Desk also uses Bearer on same-origin previews, never cookies.
  if (!bearer.authorization) {
    const client = await portalSupabase();
    const { data } = await client.auth.getSession();
    if (data.session?.access_token) bearer.authorization = `Bearer ${data.session.access_token}`;
  }
  const response = await fetch(apiUrl(`/api/carbitrage/desk/${path}`), {
    headers: { accept: "application/json", ...bearer }, credentials: "omit", signal,
  });
  const payload = await response.json().catch(() => null) as (T & { code?: string; message?: string }) | null;
  if (!response.ok) throw new DeskApiError(response.status, payload?.code ?? "error", payload?.message ?? "Desk could not update");
  // A missing relative API can return the SPA's HTML rather than a JSON 404.
  if (!payload) throw new DeskApiError(404, "not_configured", "Desk is not configured");
  return payload;
}

export const deskApi = {
  summary: (signal: AbortSignal) => get<DeskSummary>("summary", signal),
  activity: (since: string, signal: AbortSignal) => get<{ rows: DeskEvent[] }>(`activity?since=${encodeURIComponent(since)}`, signal),
};