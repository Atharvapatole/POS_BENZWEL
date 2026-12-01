import { NextRequest, NextResponse } from 'next/server';
import { connectCustomerDevice } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json().catch(() => ({}));
    const clientId = String(body.clientId || '').trim();

    if (!clientId || clientId.length < 8) {
      return NextResponse.json(
        { error: 'Valid clientId is required to pair customer device.', code: 'INVALID_CLIENT' },
        { status: 400 }
      );
    }

    const session = await connectCustomerDevice(token, clientId);
    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
