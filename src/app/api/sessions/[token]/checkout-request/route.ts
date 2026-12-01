import { NextRequest, NextResponse } from 'next/server';
import { requestCustomerCheckout } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json().catch(() => ({}));
    const clientId = body.clientId ? String(body.clientId) : undefined;

    const session = await requestCustomerCheckout(token, clientId);
    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
