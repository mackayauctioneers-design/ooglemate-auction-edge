# heartbeat-ingest edge function

Lets the VPS write `vps-*` heartbeats with a shared secret instead of the service-role key. No schema change.

## Files
- New: `supabase/functions/heartbeat-ingest/index.ts`
- Edit: `supabase/config.toml` — add `[functions.heartbeat-ingest]` / `verify_jwt = false` (same pattern as `sales-ingest`).
- Nothing else.

## Behaviour
1. `OPTIONS` -> 200 with CORS headers. Any method other than POST -> 405.
2. Read `HEARTBEAT_INGEST_SECRET`; missing or empty -> 500 `{error:"not_configured"}`, nothing written.
3. Header `x-heartbeat-secret` missing or wrong -> 401, nothing written. Constant-time compare: SHA-256 both values, then XOR-compare the fixed-length digests, so length differences leak nothing.
4. Parse JSON; bad JSON -> 400.
5. Delete mode: body exactly `{"delete": "<name>"}`. Only `lonnie-rls-test` is allowed, anything else -> 400. Deletes that one row and returns `{ok:true, deleted:"lonnie-rls-test", count}`.
6. Upsert mode: one object or an array of 1–50 rows (empty or more than 50 -> 400). A strict Zod schema per row:
   - `cron_name`: enum of the 9 allowed names (8 `vps-*` plus `lonnie-rls-test`)
   - `last_seen_at`: required string that `Date.parse` accepts, no more than 10 minutes ahead of server time; stored normalised as ISO
   - `last_ok`: boolean, default true
   - `note`: string, trimmed and cut to 500 chars; default null
   - `rows_inserted`, `unique_urls`, `states_failed`: non-negative integers, default 0
   - unknown keys rejected (`.strict()`)
   All rows are validated before any write. On failure -> 400 `{error:"validation_failed", errors:[{row, field, message}]}`.
   Duplicate `cron_name` in one batch -> 400, which keeps the upsert deterministic.
7. Write with a service-role client: one `upsert(rows, {onConflict:"cron_name"})` sending all 7 columns, so updates overwrite. Returns `{ok:true, upserted:[...names]}`. A database error -> 500 with a generic message.
8. Logging: only counts, names and error codes. The secret and header value are never logged or echoed. CORS headers go on every response.

## Verification after build
- Deploy, then curl: no header -> 401; wrong header -> 401; bad row -> 400 naming row/field; future time -> 400; upsert `lonnie-rls-test` -> 200; read the row back; `{"delete":"lonnie-rls-test"}` -> deleted; `{"delete":"vps-finder-pickles"}` -> 400; GET -> 405.
- Use secret-bearing curls only from a test that never prints the value.

## Adding the secret
- HEARTBEAT_INGEST_SECRET is a shared secret: the VPS has to hold the same value. So `generate_secret` won't work, because its value is never shown and couldn't be copied to the VPS.
- Option A (recommended): you create one with `openssl rand -hex 32`, put it in the VPS env, and I open the secure secret form with the `secrets--add_secret` tool so you can paste it. Yes, that is a form in the editor, and the value never goes through chat.
- Option B: add it yourself in Project Settings -> Secrets.
- Until it's set, the function correctly answers 500 and writes nothing.
