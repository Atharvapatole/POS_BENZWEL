import { NextRequest, NextResponse } from 'next/server';
import { getPublicInvoiceByToken } from '@/lib/server/session-repository';
import { handleApiError } from '@/lib/server/api-response';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const data = await getPublicInvoiceByToken(token);
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
