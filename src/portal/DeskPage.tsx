import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deskApi, DeskApiError, deskNotConfigured } from "./desk-api";
import { DESK_POLL_MS, deskExamplesAllowed, exampleDesk, mergeDeskEvents, safeDeskCarUrl, type DeskEvent, type DeskSummary } from "./desk-model";

const COUNTERS: Array<[keyof DeskSummary, string]> = [
  ["scanned_today", "Scanned today"], ["matched_to_you", "Matched to you"], ["buy_ready", "Buy-ready"],
  ["stock_over_market", "Stock over market"], ["auctions_closing_today", "Auctions closing today"],
];
const sydneyTime = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Sydney", hour: "2-digit", minute: "2-digit", hour12: false });

function PendingPanel({ title, position }: { title: string; position: string }) {
  return <section className={`min-w-0 border-t border-border py-3 ${position}`} aria-label={title}>
    <h2 className="text-sm font-semibold">{title}</h2>
    <div role="status" aria-label={`${title} loading`} className="mt-5 min-h-24 space-y-3 motion-safe:animate-pulse">
      <div className="h-2 w-3/4 bg-muted" /><div className="h-2 w-full bg-muted" /><div className="h-2 w-1/2 bg-muted" />
      <span className="sr-only">Loading</span>
    </div>
  </section>;
}

export default function DeskPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<DeskSummary | null>(null);
  const [events, setEvents] = useState<DeskEvent[]>([]);
  const [example, setExample] = useState(false);
  const [setup, setSetup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState<number | null>(null);
  const [clock, setClock] = useState(Date.now());
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    document.title = "Desk | Carbitrage";
    const controller = new AbortController();
    let since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    let busy = false;
    async function poll() {
      if (busy) return;
      busy = true;
      const started = new Date().toISOString();
      try {
        const [totals, feed] = await Promise.all([deskApi.summary(controller.signal), deskApi.activity(since, controller.signal)]);
        if (controller.signal.aborted) return;
        setSummary(totals);
        setEvents((old) => mergeDeskEvents(old.filter((row) => !row.id.startsWith("example-")), feed.rows));
        since = started;
        setExample(false); setSetup(false); setError(null); setUpdated(Date.now());
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof DeskApiError && err.status === 401) {
          navigate("/portal/login?next=%2Fportal%2Fdesk", { replace: true }); return;
        }
        if (deskNotConfigured(err)) {
          const allowed = deskExamplesAllowed(window.location.hostname, import.meta.env.DEV || import.meta.env.MODE === "preview" || window.location.hostname.startsWith("id-preview"));
          setExample(allowed); setSetup(!allowed); setError(null);
          if (allowed) { const data = exampleDesk(Date.now()); setSummary(data.summary); setEvents(data.events); setUpdated(Date.now()); }
          else { setSummary(null); setEvents([]); }
        } else { setError("Desk could not update. Your last received activity is shown."); }
      } finally { busy = false; }
    }
    void poll();
    const timer = window.setInterval(() => { setClock(Date.now()); void poll(); }, DESK_POLL_MS);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [navigate, retry]);

  const minutes = updated === null ? null : Math.max(0, Math.floor((clock - updated) / 60_000));
  return <div className="text-foreground">
    <h1 className="mb-3 text-lg font-semibold">Desk</h1>
    {example && <p role="status" className="mb-3 border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">Example data: not your yard</p>}
    {setup && <p role="status" className="mb-3 border border-border bg-muted px-3 py-3 text-sm">Your desk is being set up</p>}
    {error && <div role="alert" className="mb-3 flex items-center justify-between gap-3 border border-border px-3 py-2 text-xs text-muted-foreground">
      <span>{error}</span><Button variant="ghost" size="sm" onClick={() => setRetry((v) => v + 1)}>Retry</Button>
    </div>}
    <dl aria-label="Live counters" className="grid grid-cols-2 border-y border-border sm:grid-cols-5">
      {COUNTERS.map(([key, label]) => <div key={key} className="min-w-0 border-r border-border px-3 py-3 last:border-r-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="mt-1 font-mono text-lg font-medium tabular-nums">{summary ? summary[key].toLocaleString("en-AU") : "—"}</dd>
      </div>)}
    </dl>
    <div className="mt-5 grid grid-cols-1 gap-x-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
      <PendingPanel title="Next cars to buy" position="order-1 lg:col-start-2 lg:row-start-1" />
      <section aria-label="Worker activity" className="order-2 min-w-0 border-t border-border py-3 lg:col-start-1 lg:row-start-1 lg:row-span-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold">Worker activity</h2>
          <span className="text-xs text-muted-foreground">{minutes === null ? "Awaiting update" : `Updated ${minutes} min ago`}</span>
        </div>
        <ol aria-live="polite" aria-relevant="additions" className="mt-3 divide-y divide-border">
          {events.map((event) => {
            const href = safeDeskCarUrl(event.car_url);
            return <li key={event.id} className="flex items-start gap-3 py-3 text-xs leading-5">
              <time dateTime={event.at} title="Sydney time" className="shrink-0 font-mono text-muted-foreground tabular-nums">{sydneyTime.format(new Date(event.at))}</time>
              <span className="min-w-0 flex-1 break-words">{event.text}</span>
              {href && (href.startsWith("/") ? <Link to={href} aria-label={`View car: ${event.text}`} className="shrink-0 py-0.5 text-muted-foreground hover:text-foreground"><ArrowUpRight size={16} /></Link> : <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`View car: ${event.text}`} className="shrink-0 py-0.5 text-muted-foreground hover:text-foreground"><ArrowUpRight size={16} /></a>)}
            </li>;
          })}
        </ol>
        {!events.length && <p role="status" className="py-5 text-xs text-muted-foreground">{setup ? "Awaiting worker activity" : updated ? "No activity in the last 24 hours" : error ? "Activity unavailable" : "Loading activity…"}</p>}
      </section>
      <PendingPanel title="Stock vs market" position="order-3 lg:col-start-3 lg:row-start-1" />
      <PendingPanel title="Your DNA" position="order-4 lg:col-start-2 lg:row-start-2" />
      <PendingPanel title="Auctions closing" position="order-5 lg:col-start-3 lg:row-start-2" />
      <PendingPanel title="Value a car" position="order-6 lg:col-start-2 lg:row-start-3 lg:col-span-2" />
    </div>
  </div>;
}