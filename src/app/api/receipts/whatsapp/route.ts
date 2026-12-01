import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIdentifier } from '@/lib/server/rate-limit';

interface WhatsAppReceiptBody {
  invoiceNumber?: string;
  customerName?: string;
  phone?: string;
  grandTotal?: number;
  downloadUrl?: string;
  consentGiven?: boolean;
  storeName?: string;
}

function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIdentifier(request);
    const rate = checkRateLimit(`receipt-wa:${clientIp}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'WhatsApp receipt rate limit reached. Try again shortly.' },
        { status: 429 }
      );
    }

    const body = (await request.json()) as WhatsAppReceiptBody;
    const phone = normalizeIndianPhone(body.phone || '');
    const invoiceNumber = body.invoiceNumber || 'INV';
    const customerName = body.customerName || 'Valued Customer';
    const grandTotal = Number(body.grandTotal || 0).toFixed(2);
    const downloadUrl = body.downloadUrl || 'https://posbenzwell.vercel.app/';
    const storeName = body.storeName || 'BENZWELL';

    if (!phone || phone.length < 10) {
      return NextResponse.json(
        { error: 'A valid 10-digit customer mobile number is required.' },
        { status: 400 }
      );
    }

    if (!body.consentGiven) {
      return NextResponse.json(
        {
          error:
            'Customer opt-in consent is required before sending automated WhatsApp receipts.',
          consentRequired: true,
        },
        { status: 403 }
      );
    }

    const messageText = `Hello ${customerName}, thank you for shopping at ${storeName}! Your Invoice ${invoiceNumber} for Rs. ${grandTotal} is ready. Download digital receipt: ${downloadUrl}`;
    const waMeFallbackUrl = `https://wa.me/${phone}?text=${encodeURIComponent(messageText)}`;

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const templateName = process.env.WHATSAPP_TEMPLATE_NAME;

    if (!accessToken || !phoneNumberId) {
      return NextResponse.json({
        status: 'fallback_ready',
        configured: false,
        waMeFallbackUrl,
        messageText,
        detail:
          'Official WhatsApp Cloud API credentials (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID) are not configured on the server. Use the verified wa.me deep link to send from the store WhatsApp app.',
      });
    }

    const payload = templateName
      ? {
          messaging_product: 'whatsapp',
          to: phone,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: customerName },
                  { type: 'text', text: invoiceNumber },
                  { type: 'text', text: `₹${grandTotal}` },
                  { type: 'text', text: downloadUrl },
                ],
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          to: phone,
          type: 'text',
          text: { preview_url: true, body: messageText },
        };

    const metaRes = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }
    );

    const metaData = await metaRes.json().catch(() => ({}));
    if (!metaRes.ok) {
      return NextResponse.json(
        {
          status: 'failed',
          configured: true,
          waMeFallbackUrl,
          error: metaData?.error?.message || 'WhatsApp Cloud API delivery rejected.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      status: 'sent',
      configured: true,
      messageId: metaData?.messages?.[0]?.id || null,
      waMeFallbackUrl,
      detail: 'WhatsApp receipt delivered via Meta Cloud API.',
    });
  } catch (err) {
    console.error('[WhatsApp Receipt API] Error:', err);
    return NextResponse.json(
      { error: 'Unable to send WhatsApp receipt.' },
      { status: 500 }
    );
  }
}
