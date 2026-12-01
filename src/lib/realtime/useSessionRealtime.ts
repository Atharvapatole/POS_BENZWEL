'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { BillingSessionEventType, PublicBillingSessionView } from '@/types';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input.trim());
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface UseSessionRealtimeOptions {
  sessionToken: string | null;
  enabled?: boolean;
  onUpdate?: (session: PublicBillingSessionView, eventType?: BillingSessionEventType | 'INITIAL_STATE') => void;
  onError?: (err: { message: string; code?: string; status?: number }) => void;
}

export function useSessionRealtime({
  sessionToken,
  enabled = true,
  onUpdate,
  onError,
}: UseSessionRealtimeOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const onUpdateRef = useRef(onUpdate);
  const onErrorRef = useRef(onError);
  onUpdateRef.current = onUpdate;
  onErrorRef.current = onError;

  const fetchSnapshot = useCallback(async () => {
    if (!sessionToken) return;
    try {
      const res = await fetch(`/api/sessions/${encodeURIComponent(sessionToken)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        onErrorRef.current?.({
          message: json.error || 'Unable to load session',
          code: json.code,
          status: res.status,
        });
        return;
      }
      if (json.session) {
        onUpdateRef.current?.(json.session, 'INITIAL_STATE');
      }
    } catch {
      // Network interruption - keep existing UI intact
    }
  }, [sessionToken]);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const goOnline = () => {
      setIsOnline(true);
      fetchSnapshot();
    };
    const goOffline = () => setIsOnline(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [fetchSnapshot]);

  useEffect(() => {
    if (!sessionToken || !enabled) {
      setIsConnected(false);
      return;
    }

    let cancelled = false;
    let eventSource: EventSource | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let supabaseChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;

    // 1. Server-Sent Events stream (instant local / Node server updates)
    const connectSSE = () => {
      if (cancelled) return;
      try {
        eventSource = new EventSource(`/api/sessions/${encodeURIComponent(sessionToken)}/stream`);

        eventSource.addEventListener('open', () => {
          if (!cancelled) setIsConnected(true);
        });

        eventSource.addEventListener('session_update', (evt) => {
          if (cancelled) return;
          try {
            const parsed = JSON.parse((evt as MessageEvent).data) as {
              eventType?: BillingSessionEventType | 'INITIAL_STATE';
              session?: PublicBillingSessionView;
            };
            if (parsed.session) {
              setIsConnected(true);
              onUpdateRef.current?.(parsed.session, parsed.eventType);
            }
          } catch {
            // ignore malformed frame
          }
        });

        eventSource.onerror = () => {
          if (!cancelled) {
            setIsConnected(false);
          }
        };
      } catch {
        setIsConnected(false);
      }
    };

    connectSSE();

    // 2. Supabase Realtime Broadcast (multi-instance production Vercel support)
    if (isSupabaseConfigured && supabase) {
      sha256Hex(sessionToken).then((hash) => {
        if (cancelled || !supabase) return;
        supabaseChannel = supabase
          .channel(`benzwell-session:${hash}`)
          .on('broadcast', { event: 'session_update' }, (msg) => {
            if (cancelled) return;
            const payload = msg.payload as {
              eventType?: BillingSessionEventType;
              session?: PublicBillingSessionView;
            };
            if (payload?.session) {
              setIsConnected(true);
              onUpdateRef.current?.(payload.session, payload.eventType);
            }
          })
          .subscribe((status) => {
            if (status === 'SUBSCRIBED' && !cancelled) {
              setIsConnected(true);
            }
          });
      });
    }

    // 3. Reconcile snapshot on visibility change & background safety poll (every 3s)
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
    }, 3000);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (eventSource) {
        eventSource.close();
      }
      if (pollTimer) {
        clearInterval(pollTimer);
      }
      if (supabaseChannel && supabase) {
        supabase.removeChannel(supabaseChannel);
      }
    };
  }, [sessionToken, enabled, fetchSnapshot]);

  return {
    isConnected,
    isOnline,
    refresh: fetchSnapshot,
  };
}
