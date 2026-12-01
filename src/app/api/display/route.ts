import { NextRequest, NextResponse } from 'next/server';
import {
  DEFAULT_STORE_SLUG,
  getPermanentDisplayState,
} from '@/lib/server/display-repository';
import { handleApiError } from '@/lib/server/api-response';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const storeSlug = req.nextUrl.searchParams.get('store') || DEFAULT_STORE_SLUG;
    const display = await getPermanentDisplayState(storeSlug);
    return NextResponse.json(
      { display },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
