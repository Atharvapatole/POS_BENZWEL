'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { BillingSessionEventType, PermanentDisplayState } from '@/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

export interface UseDisplayRealtimeOptions {
  storeSlug?: string;
  enabled?: boolean;
  onUpdate?: (
    display: PermanentDisplayState,
    eventType?: BillingSessionEventType | 'INITIAL_STATE'
  ) => void;
}

export function useDisplayRealtime({
  storeSlug = 'benzwell-main',
  enabled = true,
  onUpdate,
}: UseDisplayRealtimeOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/display?store=${encodeURIComponent(storeSlug)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        setIsConnected(false);
        return;
      }
      const json = await res.json();
      if (json.display) {
        setIsConnected(true);
        setLastSyncedAt(new Date().toISOString());
        onUpdateRef.current?.(json.display, 'INITIAL_STATE');
      }
    } catch {
      setIsConnected(false);
    }
  }, [storeSlug]);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const goOnline = () => {
      setIsOnline(true);
      fetchSnapshot();
    };
    const goOffline = () => {
      setIsOnline(false);
      setIsConnected(false);
    };

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [fetchSnapshot]);

  useEffect(() => {
    if (!enabled) {
      setIsConnected(false);
      return;
    }

    let cancelled = false;
    let eventSource: EventSource | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let supabaseChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;

    // Fetch immediate initial snapshot
    fetchSnapshot();

    // 1. Server-Sent Events stream with auto-reconnect
    const connectSSE = () => {
      if (cancelled) return;
      try {
        eventSource = new EventSource(
          `/api/display/stream?store=${encodeURIComponent(storeSlug)}`
        );

        eventSource.addEventListener('open', () => {
          if (!cancelled) setIsConnected(true);
        });

        eventSource.addEventListener('display_update', (evt) => {
          if (cancelled) return;
          try {
            const parsed = JSON.parse((evt as MessageEvent).data) as {
              eventType?: BillingSessionEventType | 'INITIAL_STATE';
              display?: PermanentDisplayState;
            };
            if (parsed.display) {
              setIsConnected(true);
              setLastSyncedAt(new Date().toISOString());
              onUpdateRef.current?.(parsed.display, parsed.eventType);
            }
          } catch {
            // ignore malformed frame
          }
        });

        eventSource.onerror = () => {
          if (cancelled) return;
          setIsConnected(false);
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          reconnectTimeout = setTimeout(connectSSE, 3000);
        };
      } catch {
        setIsConnected(false);
      }
    };

    connectSSE();

    // 2. Supabase Realtime Broadcast (multi-instance production Vercel)
    if (isSupabaseConfigured && supabase) {
      supabaseChannel = supabase
        .channel(`benzwell-display:${storeSlug}`)
        .on('broadcast', { event: 'display_update' }, (msg) => {
          if (cancelled) return;
          const payload = msg.payload as {
            eventType?: BillingSessionEventType;
            display?: PermanentDisplayState;
          };
          if (payload?.display) {
            setIsConnected(true);
            setLastSyncedAt(new Date().toISOString());
            onUpdateRef.current?.(payload.display, payload.eventType);
          }
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED' && !cancelled) {
            setIsConnected(true);
          }
        });
    }

    // 3. Fast 2s safety reconciliation & visibility sync
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchSnapshot();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    pollTimer = setInterval(() => {
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        fetchSnapshot();
      }
    }, 2000);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (eventSource) eventSource.close();
      if (pollTimer) clearInterval(pollTimer);
      if (supabaseChannel && supabase) {
        supabase.removeChannel(supabaseChannel);
      }
    };
  }, [storeSlug, enabled, fetchSnapshot]);

  return {
    isConnected: isOnline && isConnected,
    isOnline,
    lastSyncedAt,
    refresh: fetchSnapshot,
  };
}
