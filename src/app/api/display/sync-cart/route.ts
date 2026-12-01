import { NextRequest, NextResponse } from 'next/server';
import {
  DEFAULT_STORE_SLUG,
  syncPermanentDisplayCart,
} from '@/lib/server/display-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body || !Array.isArray(body.items)) {
      return NextResponse.json(
        { error: 'items array is required', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }

    const display = await syncPermanentDisplayCart({
      store_slug: body.store_slug || DEFAULT_STORE_SLUG,
      invoice_number: String(body.invoice_number || 'BENZ-1001'),
      customer_name: body.customer_name,
      customer_phone: body.customer_phone,
      shop: body.shop,
      upi_vpa: body.upi_vpa,
      upi_merchant_name: body.upi_merchant_name,
      upi_instructions: body.upi_instructions,
      created_by: body.created_by,
      items: body.items,
      discount_percent: body.discount_percent,
      additional_charges: body.additional_charges,
    });

    return NextResponse.json({ display });
  } catch (err) {
    return handleApiError(err);
  }
}
