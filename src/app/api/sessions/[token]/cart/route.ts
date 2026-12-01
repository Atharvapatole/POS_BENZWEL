import { NextRequest, NextResponse } from 'next/server';
import { updateSessionCart } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json();

    if (!Array.isArray(body.items)) {
      return NextResponse.json(
        { error: 'items array is required', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }

    const session = await updateSessionCart(token, {
      items: body.items,
      discount_percent: body.discount_percent,
      additional_charges: body.additional_charges,
      customer_name: body.customer_name,
      customer_phone: body.customer_phone,
      invoice_number: body.invoice_number,
      upi_vpa: body.upi_vpa,
      upi_merchant_name: body.upi_merchant_name,
      shop: body.shop,
    });

    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
