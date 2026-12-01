import { NextRequest, NextResponse } from 'next/server';
import {
  cancelActiveBillOnDisplay,
  DEFAULT_STORE_SLUG,
} from '@/lib/server/display-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const display = await cancelActiveBillOnDisplay(
      body.store_slug || DEFAULT_STORE_SLUG,
      body.reason
    );
    return NextResponse.json({ display });
  } catch (err) {
    return handleApiError(err);
  }
}
