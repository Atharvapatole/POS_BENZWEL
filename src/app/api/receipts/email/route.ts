import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIdentifier } from '@/lib/server/rate-limit';

interface EmailReceiptBody {
  email?: string;
  customerName?: string;
  invoiceNumber?: string;
  grandTotal?: number;
  downloadUrl?: string;
  storeName?: string;
  consentGiven?: boolean;
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIdentifier(request);
    const rate = checkRateLimit(`receipt-email:${clientIp}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Email receipt rate limit reached. Try again shortly.' },
        { status: 429 }
      );
    }

    const body = (await request.json()) as EmailReceiptBody;
    const email = (body.email || '').trim();
    const customerName = body.customerName || 'Valued Customer';
    const invoiceNumber = body.invoiceNumber || 'INV';
    const grandTotal = Number(body.grandTotal || 0).toFixed(2);
    const downloadUrl = body.downloadUrl || 'https://posbenzwell.vercel.app/';
    const storeName = body.storeName || 'BENZWELL';

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid customer email is required.' }, { status: 400 });
    }

    if (!body.consentGiven) {
      return NextResponse.json(
        { error: 'Customer opt-in consent is required before sending digital email receipts.' },
        { status: 403 }
      );
    }

    const subject = `${storeName} Digital Receipt — ${invoiceNumber} (₹${grandTotal})`;
    const textBody = `Hello ${customerName},\n\nThank you for shopping at ${storeName}.\nInvoice: ${invoiceNumber}\nTotal Paid: ₹${grandTotal}\n\nDownload PDF Invoice: ${downloadUrl}\n`;
    const mailtoFallbackUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(textBody)}`;

    const resendKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.EMAIL_FROM_ADDRESS || 'receipts@benzwellpos.local';

    if (!resendKey) {
      return NextResponse.json({
        status: 'fallback_ready',
        configured: false,
        mailtoFallbackUrl,
        detail:
          'RESEND_API_KEY is not configured on the server. Use the mailto link fallback or add RESEND_API_KEY to enable automated email receipts.',
      });
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${storeName} POS <${fromEmail}>`,
        to: [email],
        subject,
        text: textBody,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        {
          status: 'failed',
          configured: true,
          mailtoFallbackUrl,
          error: data?.message || 'Email provider failed to send receipt.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      status: 'sent',
      configured: true,
      emailId: data?.id || null,
      mailtoFallbackUrl,
      detail: 'Email receipt sent successfully.',
    });
  } catch (err) {
    console.error('[Email Receipt API] Error:', err);
    return NextResponse.json(
      { error: 'Unable to send email receipt.' },
      { status: 500 }
    );
  }
}
