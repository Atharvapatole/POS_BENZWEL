import { NextResponse } from 'next/server';
import { SessionApiError } from './session-repository';

export function handleApiError(err: unknown) {
  if (err instanceof SessionApiError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.statusCode }
    );
  }
  console.error('Unhandled API Error:', err);
  return NextResponse.json(
    { error: 'Internal server error', code: 'INTERNAL_ERROR' },
    { status: 500 }
  );
}
