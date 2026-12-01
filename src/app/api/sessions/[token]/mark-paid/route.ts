import { NextRequest, NextResponse } from 'next/server';
import { markSessionPaid } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json();

    if (!body.confirmed) {
      return NextResponse.json(
        {
          error: 'Explicit cashier payment confirmation is required before marking as PAID.',
          code: 'CONFIRMATION_REQUIRED',
        },
        { status: 400 }
      );
    }

    const paymentMethod = ['cash', 'upi', 'card', 'split'].includes(body.payment_method)
      ? body.payment_method
      : 'upi';

    const verifierRole = ['owner', 'manager', 'cashier'].includes(body.verifier_role)
      ? body.verifier_role
      : 'cashier';

    const result = await markSessionPaid(token, {
      payment_method: paymentMethod,
      utr_reference: body.utr_reference,
      verified_by: String(body.verified_by || 'Cashier').trim(),
      verifier_role: verifierRole,
      invoice_number: body.invoice_number,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
