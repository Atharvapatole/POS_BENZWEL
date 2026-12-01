import { NextRequest, NextResponse } from 'next/server';
import { createBillingSession } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body || !body.invoice_number || !body.shop) {
      return NextResponse.json(
        { error: 'Missing required fields: invoice_number and shop', code: 'INVALID_INPUT' },
        { status: 400 }
      );
    }

    const result = await createBillingSession({
      store_id: body.store_id || null,
      invoice_number: String(body.invoice_number),
      customer_name: body.customer_name,
      customer_phone: body.customer_phone,
      shop: body.shop,
      upi_vpa: body.upi_vpa || 'benzwell@upi',
      upi_merchant_name: body.upi_merchant_name || body.shop.business_name || 'BENZWELL STORE',
      upi_instructions: body.upi_instructions,
      created_by: body.created_by || 'Cashier',
      items: Array.isArray(body.items) ? body.items : [],
      discount_percent: Number(body.discount_percent) || 0,
      additional_charges: Number(body.additional_charges) || 0,
      ttl_minutes: Number(body.ttl_minutes) || 240,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
