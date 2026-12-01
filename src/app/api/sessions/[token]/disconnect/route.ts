import { NextRequest, NextResponse } from 'next/server';
import { disconnectCustomerDevice } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const session = await disconnectCustomerDevice(token);
    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
