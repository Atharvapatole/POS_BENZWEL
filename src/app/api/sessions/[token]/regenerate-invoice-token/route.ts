import { NextRequest, NextResponse } from 'next/server';
import { regenerateInvoiceAccessToken } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json().catch(() => ({}));
    const role = String(body.role || 'cashier');

    if (!['owner', 'manager', 'cashier'].includes(role)) {
      return NextResponse.json(
        { error: 'Unauthorized role', code: 'FORBIDDEN' },
        { status: 403 }
      );
    }

    const result = await regenerateInvoiceAccessToken(token);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
