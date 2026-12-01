import { NextRequest, NextResponse } from 'next/server';
import {
  DEFAULT_STORE_SLUG,
  startNewBillReset,
} from '@/lib/server/display-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const reason =
      body.reason === 'auto_timeout' ? 'auto_timeout' : 'cashier_new_bill';
    const display = await startNewBillReset(
      body.store_slug || DEFAULT_STORE_SLUG,
      reason
    );
    return NextResponse.json({ display });
  } catch (err) {
    return handleApiError(err);
  }
}
