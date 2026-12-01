import { NextRequest, NextResponse } from 'next/server';
import {
  confirmDisplayPaymentDone,
  DEFAULT_STORE_SLUG,
} from '@/lib/server/display-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const paymentMethod = ['cash', 'upi', 'card', 'split'].includes(body.payment_method)
      ? body.payment_method
      : 'upi';

    const verifierRole = ['owner', 'manager', 'cashier'].includes(body.verifier_role)
      ? body.verifier_role
      : 'cashier';

    const result = await confirmDisplayPaymentDone({
      store_slug: body.store_slug || DEFAULT_STORE_SLUG,
      confirmed: Boolean(body.confirmed),
      payment_method: paymentMethod,
      utr_reference: body.utr_reference,
      verified_by: String(body.verified_by || 'Cashier').trim(),
      verifier_role: verifierRole,
      invoice_number: body.invoice_number,
      items: Array.isArray(body.items) ? body.items : undefined,
      discount_percent: body.discount_percent,
      additional_charges: body.additional_charges,
      customer_name: body.customer_name,
      customer_phone: body.customer_phone,
      shop: body.shop,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
