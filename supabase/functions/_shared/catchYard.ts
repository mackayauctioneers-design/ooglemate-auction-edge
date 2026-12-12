// Yard tag for a finder catch: which yard's chat it was alerted to (finder_catches.alerted_to).
// Pure module (no Deno/npm imports): used by operator-desk to scope yard_catches. The desk page keeps an
// identical copy in src/components/trading-desk/finderMerge.ts; server/carbitrage/desk-finder-merge.test.ts checks they agree.

export type YardAccount = { id: string; display_name: string };

// Yard tags seen in alerted_to ("Macka/Vassy", "Macka (Carby)") that don't spell the yard's display name.
const YARD_TAG_ALIASES: Record<string, string> = { macka: 'mackay traders', vassy: 'mackay traders' };

/** The yard a catch is tagged to (from alerted_to), or null when untagged or the tag matches no known yard. */
export function catchYardAccountId(c: { alerted_to?: string | null }, accounts: YardAccount[]): string | null {
  const tag = (c.alerted_to ?? '').trim().toLowerCase();
  if (!tag) return null;
  const byName = (name: string) => accounts.find((a) => (a.display_name ?? '').trim().toLowerCase() === name)?.id ?? null;
  for (const [alias, name] of Object.entries(YARD_TAG_ALIASES)) {
    if (tag.includes(alias)) { const id = byName(name); if (id) return id; }
  }
  return accounts.find((a) => { const n = (a.display_name ?? '').trim().toLowerCase(); return n.length > 0 && tag.includes(n); })?.id ?? null;
}