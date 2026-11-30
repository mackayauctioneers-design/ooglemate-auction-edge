import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { feedStates, sydneyTime, VPS_FEED_NAMES, type FeedState, type HeartbeatRow } from './vpsHeartbeats';

const stateStyle: Record<FeedState, { label: string; cls: string }> = {
  ok: { label: 'OK', cls: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30' },
  stale: { label: 'Stale', cls: 'bg-amber-500/10 text-amber-600 border-amber-500/30' },
  empty: { label: 'Empty', cls: 'bg-amber-500/10 text-amber-600 border-amber-500/30' },
  failed: { label: 'Failed', cls: 'bg-red-500/10 text-red-600 border-red-500/30' },
  waiting: { label: 'Waiting', cls: 'bg-muted text-muted-foreground' },
};

export function VpsFeedHeartbeats() {
  const q = useQuery({
    queryKey: ['vps-feed-heartbeats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cron_heartbeat')
        .select('cron_name,last_seen_at,last_ok,note,rows_inserted,unique_urls,states_failed')
        .in('cron_name', VPS_FEED_NAMES);
      if (error) throw error;
      return (data ?? []) as unknown as HeartbeatRow[];
    },
    refetchInterval: 60_000,
  });
  const entries = q.data ? feedStates(q.data, Date.now()) : [];

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-lg">VPS feeds (live)</CardTitle></CardHeader>
      <CardContent>
        {q.isLoading ? <p className="text-sm text-muted-foreground">Loading heartbeats…</p>
          : q.isError ? <p className="text-sm text-muted-foreground">Heartbeats unavailable</p>
          : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {entries.map((e) => (
                <div key={e.name} className="rounded-md border p-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm">{e.label}</span>
                    <Badge variant="outline" className={stateStyle[e.state].cls}>{stateStyle[e.state].label}</Badge>
                  </div>
                  {e.state === 'waiting' ? <p className="mt-1 text-muted-foreground">Waiting for first heartbeat</p> : (
                    <>
                      <p className="mt-1 text-muted-foreground">
                        {e.lastSeenAt ? `${formatDistanceToNow(new Date(e.lastSeenAt), { addSuffix: true })} · ${sydneyTime(e.lastSeenAt)} Sydney` : 'No time recorded'}
                      </p>
                      <p>Records {e.records ?? '—'} · Failures {e.failures ?? '—'}</p>
                      {e.note && <p className="truncate text-muted-foreground" title={e.note}>{e.note.slice(0, 80)}</p>}
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
      </CardContent>
    </Card>
  );
}
