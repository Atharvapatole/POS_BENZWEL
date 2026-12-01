import { NextRequest, NextResponse } from 'next/server';
import { cancelBillingSession } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json().catch(() => ({}));
    const session = await cancelBillingSession(token, body.reason);
    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
