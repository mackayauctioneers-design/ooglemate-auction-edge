import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const ALLOWED = [
  "vps-memo23-carsales", "vps-memo23-autotrader", "vps-memo23-gumtree",
  "vps-finder-pickles", "vps-finder-grays", "vps-finder-slattery",
  "vps-finder-easyauto", "vps-finder-catches-push", "lonnie-rls-test",
] as const;
const DELETABLE = "lonnie-rls-test";
const MAX_ROWS = 50;
const FUTURE_MS = 10 * 60 * 1000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function digest(s: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const count = z.number().int().nonnegative().default(0);
const Row = z.object({
  cron_name: z.enum(ALLOWED),
  last_seen_at: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "unparseable timestamp")
    .refine((v) => Date.parse(v) <= Date.now() + FUTURE_MS, "more than 10 minutes in the future"),
  last_ok: z.boolean().default(true),
  note: z.string().nullable().optional(),
  rows_inserted: count,
  unique_urls: count,
  states_failed: count,
}).strict();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const secret = Deno.env.get("HEARTBEAT_INGEST_SECRET");
  if (!secret) {
    console.error("heartbeat-ingest: not configured");
    return json({ error: "not_configured" }, 500);
  }
  const provided = req.headers.get("x-heartbeat-secret");
  if (!provided || !(await safeEqual(provided, secret))) return json({ error: "unauthorized" }, 401);

  let body: unknown;
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  if (body && typeof body === "object" && !Array.isArray(body) && "delete" in body) {
    const keys = Object.keys(body);
    const name = (body as Record<string, unknown>).delete;
    if (keys.length !== 1 || name !== DELETABLE) {
      return json({ error: "delete_not_allowed", allowed: DELETABLE }, 400);
    }
    const { error, count: n } = await db.from("cron_heartbeat").delete({ count: "exact" }).eq("cron_name", DELETABLE);
    if (error) { console.error("heartbeat-ingest: delete failed", error.code); return json({ error: "write_failed" }, 500); }
    return json({ ok: true, deleted: DELETABLE, count: n ?? 0 });
  }

  const input = Array.isArray(body) ? body : [body];
  if (input.length < 1 || input.length > MAX_ROWS) {
    return json({ error: "validation_failed", errors: [{ row: null, field: null, message: `expected 1-${MAX_ROWS} rows` }] }, 400);
  }

  const errors: { row: number; field: string | null; message: string }[] = [];
  const rows: Record<string, unknown>[] = [];
  const seen = new Set<string>();
  input.forEach((raw, i) => {
    const r = Row.safeParse(raw);
    if (!r.success) {
      for (const iss of r.error.issues) {
        const field = iss.code === "unrecognized_keys" ? iss.keys.join(",") : (iss.path.join(".") || null);
        errors.push({ row: i, field, message: iss.message });
      }
      return;
    }
    const d = r.data;
    if (seen.has(d.cron_name)) { errors.push({ row: i, field: "cron_name", message: "duplicate cron_name in batch" }); return; }
    seen.add(d.cron_name);
    const note = d.note == null ? null : d.note.trim().slice(0, 500);
    rows.push({
      cron_name: d.cron_name,
      last_seen_at: new Date(d.last_seen_at).toISOString(),
      last_ok: d.last_ok,
      note,
      rows_inserted: d.rows_inserted,
      unique_urls: d.unique_urls,
      states_failed: d.states_failed,
    });
  });
  if (errors.length) return json({ error: "validation_failed", errors }, 400);

  const { error } = await db.from("cron_heartbeat").upsert(rows, { onConflict: "cron_name" });
  if (error) { console.error("heartbeat-ingest: upsert failed", error.code); return json({ error: "write_failed" }, 500); }
  console.log("heartbeat-ingest: upserted", rows.length);
  return json({ ok: true, upserted: rows.map((r) => r.cron_name) });
});
