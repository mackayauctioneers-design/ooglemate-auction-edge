# heartbeat-ingest: reuse the VPS ingest token

Only file: `supabase/functions/heartbeat-ingest/index.ts`. No new secret, no config change, no other files.

## Auth change
- Add `const TOKEN_SHA256 = "9fc1d44899fabf8047b8a3ac6d0d8fed18b580e49dfac4ac3c16173d71639651";`, copied from sales-ingest line 9.
- Replace the digest/safeEqual helpers with:
  - `sha256Hex(s)`: the lowercase hex SHA-256 of the value.
  - `safeEqual(a, b)`: a constant-time string compare. It returns false when the lengths differ, otherwise it XORs every char code.
- Remove the `HEARTBEAT_INGEST_SECRET` read and the `not_configured` 500 branch.
- Read the header `x-ingest-token`. Missing, or `sha256Hex(header) !== TOKEN_SHA256` under the constant-time compare, returns 401 `{error:"unauthorized"}` and writes nothing. The header is never logged.

## Unchanged
OPTIONS/CORS; POST only, else 405; JSON parse 400; delete mode only for `lonnie-rls-test`; the strict Zod row; the 9 cron_names; 1–50 rows; the 10-minute future check; the duplicate-name 400; validate everything before writing; the service-role upsert with `onConflict` on `cron_name` and all 7 columns; the response shapes.

## After build
Redeploy. Then: GET returns 405; POST `{}` with no header returns 401; a wrong token returns 401.
