import { NextRequest, NextResponse } from 'next/server';
import { decideCheckout } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json();
    const action = body.action === 'reject' ? 'reject' : body.action === 'approve' ? 'approve' : null;

    if (!action) {
      return NextResponse.json(
        { error: 'action must be "approve" or "reject"', code: 'INVALID_ACTION' },
        { status: 400 }
      );
    }

    const session = await decideCheckout(token, action, {
      upi_vpa: body.upi_vpa,
      upi_merchant_name: body.upi_merchant_name,
      invoice_number: body.invoice_number,
    });

    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
