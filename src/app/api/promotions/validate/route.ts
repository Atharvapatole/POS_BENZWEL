import { NextResponse } from 'next/server';
import { evaluatePromotions } from '@/lib/analytics/retail-intelligence';
import { checkRateLimit, getClientIdentifier } from '@/lib/server/rate-limit';
import { CartItem, LoyaltyTier, Promotion } from '@/types';

interface ValidatePromoBody {
  cartItems?: CartItem[];
  grossSubtotal?: number;
  promotions?: Promotion[];
  couponCode?: string;
  customerTier?: LoyaltyTier;
}

export async function POST(request: Request) {
  try {
    const clientIp = getClientIdentifier(request);
    const rate = checkRateLimit(`promo-validate:${clientIp}`, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many promotion validation requests.' },
        { status: 429 }
      );
    }

    const body = (await request.json()) as ValidatePromoBody;
    const cartItems = Array.isArray(body.cartItems) ? body.cartItems : [];
    const grossSubtotal = Number(body.grossSubtotal || 0);
    const promotions = Array.isArray(body.promotions) ? body.promotions : [];
    const couponCode = body.couponCode?.trim() || undefined;
    const customerTier: LoyaltyTier = body.customerTier || 'bronze';

    if (grossSubtotal < 0) {
      return NextResponse.json({ error: 'Invalid subtotal amount.' }, { status: 400 });
    }

    const result = evaluatePromotions(
      cartItems,
      grossSubtotal,
      promotions,
      couponCode,
      customerTier
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error('[Promotions Validate API] Error:', err);
    return NextResponse.json(
      { error: 'Unable to evaluate promotions.' },
      { status: 500 }
    );
  }
}
