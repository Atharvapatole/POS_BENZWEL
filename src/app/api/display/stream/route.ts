import { NextRequest } from 'next/server';
import {
  DEFAULT_STORE_SLUG,
  getPermanentDisplayState,
  subscribeToDisplayEvents,
} from '@/lib/server/display-repository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const storeSlug = req.nextUrl.searchParams.get('store') || DEFAULT_STORE_SLUG;
  let initialDisplay;
  try {
    initialDisplay = await getPermanentDisplayState(storeSlug);
  } catch {
    return new Response('Display store unavailable', { status: 500 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;

      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          closed = true;
        }
      };

      // Send initial snapshot immediately
      send('display_update', {
        eventType: 'INITIAL_STATE',
        display: initialDisplay,
      });

      const unsubscribe = subscribeToDisplayEvents(storeSlug, (payload) => {
        send('display_update', payload);
      });

      const heartbeat = setInterval(() => {
        send('ping', { ts: Date.now() });
      }, 20000);

      req.signal.addEventListener('abort', () => {
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
