export const DESK_POLL_MS = 60_000;

export interface DeskSummary {
  scanned_today: number;
  matched_to_you: number;
  buy_ready: number;
  stock_over_market: number;
  auctions_closing_today: number;
}

export interface DeskEvent {
  id: string;
  at: string;
  text: string;
  car_url?: string | null;
}

/** Explicit host allowlist: a development build on a live domain must never show examples. */
export function deskExamplesAllowed(host: string, previewMode: boolean): boolean {
  if (["carbitrage.com.au", "www.carbitrage.com.au", "ooglemate-auction-edge.lovable.app"].includes(host)) return false;
  return previewMode && (
    host === "localhost" || host === "127.0.0.1" ||
    /^(?:id-preview(?:-\d+)?--)92b962ba-8cbd-4e77-b734-dd01c5a9be50\.lovable(?:project)?\.(?:app|com)$/.test(host)
  );
}

export function deskLanding(previous: string, current: string, requestedNext: string | null): boolean {
  return previous === "/portal/login" && current === "/portal/wholesale/start" && !requestedNext;
}

export function mergeDeskEvents(existing: DeskEvent[], incoming: DeskEvent[]): DeskEvent[] {
  const rows = new Map(existing.map((row) => [row.id, row]));
  incoming.forEach((row) => rows.set(row.id, row));
  return [...rows.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 200);
}

export function safeDeskCarUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.startsWith("/portal/") && !value.includes("\\")) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

export function exampleDesk(now: number) {
  return {
    summary: { scanned_today: 1240, matched_to_you: 18, buy_ready: 4, stock_over_market: 3, auctions_closing_today: 6 } satisfies DeskSummary,
    events: [
      { id: "example-scan", at: new Date(now - 60_000).toISOString(), text: "Scanned 1,240 new Carsales ads" },
      { id: "example-match", at: new Date(now - 4 * 60_000).toISOString(), text: "Matched 2019 Hilux SR5 to your DNA" },
      { id: "example-sale", at: new Date(now - 9 * 60_000).toISOString(), text: "Sold-feed: you sold a Ranger XLT yesterday, profile updated" },
      { id: "example-auction", at: new Date(now - 14 * 60_000).toISOString(), text: "Pickles lot 48 closing 2pm matches a winner" },
    ] satisfies DeskEvent[],
  };
}