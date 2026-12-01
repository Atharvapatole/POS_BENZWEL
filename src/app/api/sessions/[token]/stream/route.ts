import { NextRequest } from 'next/server';
import { hashToken } from '@/lib/server/crypto-utils';
import {
  getPublicSession,
  subscribeToSessionEvents,
} from '@/lib/server/session-repository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token || token.length < 16) {
    return new Response('Invalid session token', { status: 400 });
  }

  const tokenHash = hashToken(token);

  let initialSession;
  try {
    initialSession = await getPublicSession(token);
  } catch {
    return new Response('Session not found', { status: 404 });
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
      send('session_update', {
        eventType: 'INITIAL_STATE',
        session: initialSession,
      });

      const unsubscribe = subscribeToSessionEvents(tokenHash, (payload) => {
        send('session_update', payload);
      });

      // Keep-alive heartbeat every 20s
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
