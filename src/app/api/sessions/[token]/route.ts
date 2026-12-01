import { NextRequest, NextResponse } from 'next/server';
import { getPublicSession } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const session = await getPublicSession(token);
    return NextResponse.json({ session }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
