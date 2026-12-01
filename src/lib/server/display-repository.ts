import crypto from 'crypto';
import {
  BillingSessionEventType,
  Invoice,
  PaymentMethod,
  PermanentDisplayState,
  PublicBillingSessionView,
  SanitizedShopInfo,
} from '@/types';
import {
  encryptSmallSecret,
  generateSecureToken,
  generateSessionCode,
  hashToken,
} from './crypto-utils';
import { CartItemInput, recalculateSessionTotals } from './session-state';
import {
  appendSessionEvent,
  globalForBenzwell,
  loadLocalState,
  persistSessionInsert,
  persistSessionPatch,
  saveLocalState,
  SessionApiError,
  StoredBillingSession,
  toPublicSessionView,
} from './session-repository';
import { getSupabaseAdmin } from './supabase-admin';
import { buildUPIPaymentURI } from '@/lib/utils/upi';

export const DEFAULT_STORE_SLUG = 'benzwell-main';
export const DEFAULT_STORE_ID = '00000000-0000-0000-0000-000000000001';
export const DEFAULT_AUTO_RESET_SECONDS = 120;

const DEFAULT_SHOP_INFO: SanitizedShopInfo = {
  business_name: 'BENZWELL SUPERMARKET',
  trade_name: 'BENZWELL RETAIL PVT LTD',
  address: 'Shop 101-102, Benzwell Plaza, High Street',
  city: 'Mumbai',
  state: 'Maharashtra',
  state_code: '27',
  phone: '+91 98765 43210',
  email: 'billing@benzwell.com',
  gstin: '27AABCU9603R1ZX',
  terms_and_conditions:
    '1. Goods once sold will be exchanged within 7 days with original invoice.\n2. Thank you for shopping with BENZWELL!',
  footer_note: 'BENZWELL POS - Built for Speed & Reliability',
};

export function subscribeToDisplayEvents(
  storeSlug: string,
  listener: (payload: {
    eventType: BillingSessionEventType;
    display: PermanentDisplayState;
  }) => void
): () => void {
  const emitter = globalForBenzwell.__benzwellEmitter!;
  const channel = `display:${storeSlug || DEFAULT_STORE_SLUG}`;
  emitter.on(channel, listener);
  return () => {
    emitter.off(channel, listener);
  };
}

async function publishDisplayUpdate(
  storeSlug: string,
  eventType: BillingSessionEventType,
  display: PermanentDisplayState
): Promise<void> {
  const slug = storeSlug || DEFAULT_STORE_SLUG;

  // 1. In-process SSE subscribers
  const emitter = globalForBenzwell.__benzwellEmitter!;
  emitter.emit(`display:${slug}`, { eventType, display });

  // 2. Supabase Realtime Broadcast channel scoped per store
  const admin = getSupabaseAdmin();
  if (admin) {
    try {
      const channel = admin.channel(`benzwell-display:${slug}`);
      await channel.send({
        type: 'broadcast',
        event: 'display_update',
        payload: { eventType, display },
      });
      await admin.removeChannel(channel);
    } catch (err) {
      console.error('Supabase display broadcast error:', err);
    }
  }
}

async function resolveStoreContext(storeSlug = DEFAULT_STORE_SLUG): Promise<{
  storeId: string | null;
  storeSlug: string;
  shop: SanitizedShopInfo;
  upiVpa: string;
  upiMerchantName: string;
  autoResetSeconds: number;
}> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return {
      storeId: DEFAULT_STORE_ID,
      storeSlug,
      shop: DEFAULT_SHOP_INFO,
      upiVpa: 'benzwell@upi',
      upiMerchantName: 'BENZWELL STORE',
      autoResetSeconds: DEFAULT_AUTO_RESET_SECONDS,
    };
  }

  // Look up store by slug or fallback to first active store
  let storeRow: Record<string, unknown> | null = null;
  const { data: bySlug } = await admin
    .from('stores')
    .select('*')
    .eq('slug', storeSlug)
    .maybeSingle();

  if (bySlug) {
    storeRow = bySlug;
  } else {
    const { data: firstStore } = await admin
      .from('stores')
      .select('*')
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();
    storeRow = firstStore || null;
  }

  const storeId = (storeRow?.id as string) || null;
  let settingsRow: Record<string, unknown> | null = null;

  if (storeId) {
    const { data: st } = await admin
      .from('store_settings')
      .select('*')
      .eq('store_id', storeId)
      .maybeSingle();
    settingsRow = st || null;
  }

  let autoResetSeconds = DEFAULT_AUTO_RESET_SECONDS;
  if (storeId) {
    const { data: dispRow, error: dispErr } = await admin
      .from('store_active_displays')
      .select('auto_reset_seconds')
      .eq('store_id', storeId)
      .maybeSingle();
    if (!dispErr && dispRow?.auto_reset_seconds) {
      autoResetSeconds = Number(dispRow.auto_reset_seconds) || DEFAULT_AUTO_RESET_SECONDS;
    }
  }

  const shop: SanitizedShopInfo = {
    business_name: String(
      settingsRow?.business_name || storeRow?.name || DEFAULT_SHOP_INFO.business_name
    ),
    trade_name: String(
      settingsRow?.trade_name || storeRow?.trade_name || DEFAULT_SHOP_INFO.trade_name
    ),
    address: String(settingsRow?.address || storeRow?.address || DEFAULT_SHOP_INFO.address),
    city: String(settingsRow?.city || storeRow?.city || DEFAULT_SHOP_INFO.city),
    state: String(settingsRow?.state || storeRow?.state || DEFAULT_SHOP_INFO.state),
    state_code: String(
      settingsRow?.state_code || storeRow?.state_code || DEFAULT_SHOP_INFO.state_code
    ),
    phone: String(settingsRow?.phone || storeRow?.phone || DEFAULT_SHOP_INFO.phone),
    email: String(settingsRow?.email || storeRow?.email || DEFAULT_SHOP_INFO.email),
    gstin: String(settingsRow?.gstin || storeRow?.gstin || DEFAULT_SHOP_INFO.gstin),
    terms_and_conditions: String(
      settingsRow?.terms_and_conditions || DEFAULT_SHOP_INFO.terms_and_conditions
    ),
    footer_note: String(settingsRow?.footer_note || DEFAULT_SHOP_INFO.footer_note),
  };

  return {
    storeId,
    storeSlug: String(storeRow?.slug || storeSlug),
    shop,
    upiVpa: String(settingsRow?.upi_vpa || 'benzwell@upi'),
    upiMerchantName: String(
      settingsRow?.upi_merchant_name || shop.business_name || 'BENZWELL STORE'
    ),
    autoResetSeconds,
  };
}

function unpackSupabaseSessionRow(data: Record<string, unknown>): StoredBillingSession {
  const rawShop = (data.shop_snapshot || {}) as Record<string, unknown>;
  const meta = rawShop._meta as
    | { invoice_token_encrypted?: string; invoice_token_expires_at?: string }
    | undefined;
  const cleanShop = { ...rawShop };
  delete cleanShop._meta;

  return {
    ...(data as unknown as StoredBillingSession),
    shop_snapshot: cleanShop as unknown as SanitizedShopInfo,
    invoice_token_encrypted: meta?.invoice_token_encrypted || null,
    invoice_token_expires_at: meta?.invoice_token_expires_at || null,
  };
}

async function getFinalizedInvoiceForSession(sessionId: string): Promise<Invoice | undefined> {
  const admin = getSupabaseAdmin();
  if (admin) {
    const { data } = await admin
      .from('invoice_access_tokens')
      .select('invoice_snapshot')
      .eq('session_id', sessionId)
      .is('revoked_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data?.invoice_snapshot) {
      const inv = data.invoice_snapshot as Invoice;
      return {
        ...inv,
        id: inv.invoice_number,
        store_id: 'BENZWELL',
        customer_id: undefined,
        cashier_id: undefined,
      };
    }
    return undefined;
  }

  const state = loadLocalState();
  const tok = Object.values(state.invoiceTokens).find(
    (t) => t.session_id === sessionId && !t.revoked_at
  );
  if (!tok) return undefined;
  const inv = tok.invoice_snapshot;
  return {
    ...inv,
    id: inv.invoice_number,
    store_id: 'BENZWELL',
    customer_id: undefined,
    cashier_id: undefined,
  };
}

async function getActiveSessionForStore(
  storeSlug = DEFAULT_STORE_SLUG,
  storeId: string | null
): Promise<StoredBillingSession | null> {
  const admin = getSupabaseAdmin();
  let session: StoredBillingSession | null = null;

  if (admin) {
    // 1. Check store_active_displays pointer if available
    if (storeId) {
      const { data: ptr, error: ptrErr } = await admin
        .from('store_active_displays')
        .select('active_session_id')
        .eq('store_id', storeId)
        .maybeSingle();

      if (!ptrErr && ptr) {
        if (!ptr.active_session_id) {
          return null;
        }
        const { data: sess } = await admin
          .from('billing_sessions')
          .select('*')
          .eq('id', ptr.active_session_id)
          .maybeSingle();
        if (sess) {
          session = unpackSupabaseSessionRow(sess as Record<string, unknown>);
        }
      } else {
        // Fallback before store_active_displays migration is applied:
        // Pick latest non-completed/non-expired session for store
        const { data: latest } = await admin
          .from('billing_sessions')
          .select('*')
          .eq('store_id', storeId)
          .not('status', 'in', '("COMPLETED","EXPIRED")')
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (latest) {
          session = unpackSupabaseSessionRow(latest as Record<string, unknown>);
        }
      }
    }
  } else {
    const state = loadLocalState();
    const tokenHash = state.activeDisplayByStore?.[storeSlug];
    if (tokenHash) {
      session = state.sessions[tokenHash] || null;
    }
  }

  if (!session) return null;

  // Auto-expire stale sessions (but keep INVOICE_READY until NEW BILL / auto-reset)
  if (
    !['PAID', 'INVOICE_READY', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(session.status) &&
    new Date(session.expires_at).getTime() <= Date.now()
  ) {
    session = await persistSessionPatch(session, {
      status: 'EXPIRED',
      payment_upi_uri: null,
    });
    return null;
  }

  if (session.status === 'COMPLETED' || session.status === 'EXPIRED') {
    return null;
  }

  return session;
}

async function setActiveDisplayPointer(
  storeSlug: string,
  storeId: string | null,
  session: StoredBillingSession | null
): Promise<void> {
  const admin = getSupabaseAdmin();
  if (admin) {
    if (storeId) {
      await admin
        .from('store_active_displays')
        .upsert(
          {
            store_id: storeId,
            active_session_id: session ? session.id : null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'store_id' }
        )
        .then(() => {});
    }
  } else {
    const state = loadLocalState();
    if (!state.activeDisplayByStore) state.activeDisplayByStore = {};
    state.activeDisplayByStore[storeSlug] = session ? session.secure_session_token_hash : null;
    saveLocalState(state);
  }
}

export async function buildPermanentDisplayState(
  storeSlug: string,
  defaultShop: SanitizedShopInfo,
  session: StoredBillingSession | null,
  autoResetSeconds = DEFAULT_AUTO_RESET_SECONDS
): Promise<PermanentDisplayState> {
  if (!session || session.status === 'COMPLETED' || session.status === 'EXPIRED') {
    return {
      store_slug: storeSlug,
      mode: 'WAITING',
      shop: defaultShop,
      session: null,
      auto_reset_seconds: autoResetSeconds,
      updated_at: new Date().toISOString(),
    };
  }

  const publicSession: PublicBillingSessionView = toPublicSessionView(session);
  publicSession.is_frozen =
    session.status === 'PAYMENT_PENDING' || session.status === 'CHECKOUT_APPROVED';
  publicSession.auto_reset_seconds = autoResetSeconds;

  let mode: PermanentDisplayState['mode'] = 'WAITING';

  if (session.status === 'CANCELLED') {
    mode = 'CANCELLED';
  } else if (session.status === 'PAID' || session.status === 'INVOICE_READY') {
    mode = 'PAID_SUCCESS';
    publicSession.finalized_invoice = await getFinalizedInvoiceForSession(session.id);
  } else if (session.status === 'PAYMENT_PENDING' || session.status === 'CHECKOUT_APPROVED') {
    mode = 'PAYMENT_PENDING';
  } else if (session.cart_snapshot && session.cart_snapshot.length > 0) {
    mode = 'BILLING';
  } else {
    // Active empty bill still shows WAITING welcome screen until first item is scanned
    mode = 'WAITING';
  }

  return {
    store_slug: storeSlug,
    mode,
    shop: session.shop_snapshot?.business_name ? session.shop_snapshot : defaultShop,
    session: publicSession,
    auto_reset_seconds: autoResetSeconds,
    updated_at: session.updated_at || new Date().toISOString(),
  };
}

// =====================================================================
// PUBLIC PERMANENT DISPLAY OPERATIONS
// =====================================================================

export async function getPermanentDisplayState(
  storeSlug = DEFAULT_STORE_SLUG
): Promise<PermanentDisplayState> {
  const ctx = await resolveStoreContext(storeSlug);
  const session = await getActiveSessionForStore(ctx.storeSlug, ctx.storeId);
  return buildPermanentDisplayState(ctx.storeSlug, ctx.shop, session, ctx.autoResetSeconds);
}

export interface SyncCartDisplayParams {
  store_slug?: string;
  invoice_number: string;
  customer_name?: string;
  customer_phone?: string;
  shop?: SanitizedShopInfo;
  upi_vpa?: string;
  upi_merchant_name?: string;
  upi_instructions?: string;
  created_by?: string;
  items: CartItemInput[];
  discount_percent?: number;
  additional_charges?: number;
}

export async function syncPermanentDisplayCart(
  params: SyncCartDisplayParams
): Promise<PermanentDisplayState> {
  const ctx = await resolveStoreContext(params.store_slug || DEFAULT_STORE_SLUG);
  let session = await getActiveSessionForStore(ctx.storeSlug, ctx.storeId);

  // If previous session was already paid/cancelled, start a fresh session automatically when new items arrive
  if (
    session &&
    ['PAID', 'INVOICE_READY', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(session.status)
  ) {
    if (!params.items || params.items.length === 0) {
      return buildPermanentDisplayState(ctx.storeSlug, ctx.shop, session, ctx.autoResetSeconds);
    }
    session = null;
  }

  // Freeze rule: do not silently mutate cart while PAYMENT_PENDING
  if (
    session &&
    (session.status === 'PAYMENT_PENDING' || session.status === 'CHECKOUT_APPROVED')
  ) {
    throw new SessionApiError(
      'Bill is frozen for UPI payment. Cancel the pending payment request before modifying items.',
      409,
      'PAYMENT_FROZEN'
    );
  }

  const totals = recalculateSessionTotals(
    params.items || [],
    params.discount_percent || 0,
    params.additional_charges || 0
  );

  const shopSnapshot = params.shop || ctx.shop;
  const upiVpa = params.upi_vpa?.trim() || ctx.upiVpa;
  const upiMerchantName = params.upi_merchant_name?.trim() || ctx.upiMerchantName;

  if (!session) {
    // Do not persist an empty session unless needed; return WAITING
    if (totals.items.length === 0) {
      return {
        store_slug: ctx.storeSlug,
        mode: 'WAITING',
        shop: shopSnapshot,
        session: null,
        auto_reset_seconds: ctx.autoResetSeconds,
        updated_at: new Date().toISOString(),
      };
    }

    const now = new Date();
    const rawToken = generateSecureToken(24);
    const newSession: StoredBillingSession = {
      id: crypto.randomUUID(),
      secure_session_token_hash: hashToken(rawToken),
      session_code: generateSessionCode(),
      sale_id: null,
      store_id: ctx.storeId,
      status: 'BILLING_IN_PROGRESS',
      customer_device_connected: true,
      customer_client_id: 'permanent-counter-display',
      customer_name: params.customer_name?.trim() || 'Walk-in Customer',
      customer_phone: params.customer_phone?.trim() || null,
      shop_snapshot: shopSnapshot,
      cart_snapshot: totals.items,
      subtotal: totals.subtotal,
      discount_percent: totals.discount_percent,
      discount_amount: totals.discount_amount,
      taxable_amount: totals.taxable_amount,
      cgst_amount: totals.cgst_amount,
      sgst_amount: totals.sgst_amount,
      igst_amount: totals.igst_amount,
      total_tax: totals.total_tax,
      additional_charges: totals.additional_charges,
      round_off: totals.round_off,
      grand_total: totals.grand_total,
      invoice_number: params.invoice_number,
      payment_qr_version: 0,
      payment_upi_uri: null,
      upi_vpa: upiVpa,
      upi_merchant_name: upiMerchantName,
      upi_instructions:
        params.upi_instructions ||
        'Scan the QR code using any UPI application to complete your payment.',
      payment_method: null,
      utr_reference: null,
      payment_verified_at: null,
      invoice_token_encrypted: null,
      invoice_token_expires_at: null,
      created_by: params.created_by || 'Cashier',
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
      expires_at: new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(),
    };

    const saved = await persistSessionInsert(newSession);
    await setActiveDisplayPointer(ctx.storeSlug, ctx.storeId, saved);
    await appendSessionEvent(saved.id, 'BILL_STARTED', {
      invoice_number: saved.invoice_number,
    });
    await appendSessionEvent(saved.id, 'CART_UPDATED', {
      item_count: totals.items.length,
      grand_total: totals.grand_total,
    });

    const display = await buildPermanentDisplayState(
      ctx.storeSlug,
      ctx.shop,
      saved,
      ctx.autoResetSeconds
    );
    await publishDisplayUpdate(ctx.storeSlug, 'BILL_STARTED', display);
    return display;
  }

  const nextStatus = totals.items.length > 0 ? 'BILLING_IN_PROGRESS' : 'CREATED';
  const updated = await persistSessionPatch(session, {
    status: nextStatus,
    customer_name: params.customer_name?.trim() || session.customer_name,
    customer_phone: params.customer_phone?.trim() ?? session.customer_phone,
    invoice_number: params.invoice_number?.trim() || session.invoice_number,
    shop_snapshot: shopSnapshot,
    upi_vpa: upiVpa,
    upi_merchant_name: upiMerchantName,
    cart_snapshot: totals.items,
    subtotal: totals.subtotal,
    discount_percent: totals.discount_percent,
    discount_amount: totals.discount_amount,
    taxable_amount: totals.taxable_amount,
    cgst_amount: totals.cgst_amount,
    sgst_amount: totals.sgst_amount,
    igst_amount: totals.igst_amount,
    total_tax: totals.total_tax,
    additional_charges: totals.additional_charges,
    round_off: totals.round_off,
    grand_total: totals.grand_total,
    payment_upi_uri: null,
  });

  await setActiveDisplayPointer(ctx.storeSlug, ctx.storeId, updated);
  await appendSessionEvent(updated.id, 'CART_UPDATED', {
    item_count: totals.items.length,
    grand_total: totals.grand_total,
  });

  const display = await buildPermanentDisplayState(
    ctx.storeSlug,
    ctx.shop,
    updated,
    ctx.autoResetSeconds
  );
  await publishDisplayUpdate(ctx.storeSlug, 'CART_UPDATED', display);
  return display;
}

export async function proceedDisplayToCheckout(
  params: SyncCartDisplayParams
): Promise<PermanentDisplayState> {
  const ctx = await resolveStoreContext(params.store_slug || DEFAULT_STORE_SLUG);
  let session = await getActiveSessionForStore(ctx.storeSlug, ctx.storeId);

  if (
    session &&
    (session.status === 'PAID' || session.status === 'INVOICE_READY')
  ) {
    throw new SessionApiError(
      'This bill is already paid. Click NEW BILL to start the next bill.',
      409,
      'ALREADY_PAID'
    );
  }

  // Ensure cart is synced & validated on server first
  const totals = recalculateSessionTotals(
    params.items || [],
    params.discount_percent || 0,
    params.additional_charges || 0
  );

  if (totals.items.length === 0 || totals.grand_total <= 0) {
    throw new SessionApiError('Add at least one item before proceeding to checkout.', 400, 'EMPTY_CART');
  }

  const shopSnapshot = params.shop || ctx.shop;
  const upiVpa = (params.upi_vpa || session?.upi_vpa || ctx.upiVpa).trim();
  const upiMerchantName = (
    params.upi_merchant_name ||
    session?.upi_merchant_name ||
    ctx.upiMerchantName ||
    shopSnapshot.business_name
  ).trim();
  const invoiceNo = (params.invoice_number || session?.invoice_number || 'BENZ-1001').trim();

  if (!session || session.status === 'CANCELLED') {
    const now = new Date();
    const rawToken = generateSecureToken(24);
    session = await persistSessionInsert({
      id: crypto.randomUUID(),
      secure_session_token_hash: hashToken(rawToken),
      session_code: generateSessionCode(),
      sale_id: null,
      store_id: ctx.storeId,
      status: 'BILLING_IN_PROGRESS',
      customer_device_connected: true,
      customer_client_id: 'permanent-counter-display',
      customer_name: params.customer_name?.trim() || 'Walk-in Customer',
      customer_phone: params.customer_phone?.trim() || null,
      shop_snapshot: shopSnapshot,
      cart_snapshot: totals.items,
      subtotal: totals.subtotal,
      discount_percent: totals.discount_percent,
      discount_amount: totals.discount_amount,
      taxable_amount: totals.taxable_amount,
      cgst_amount: totals.cgst_amount,
      sgst_amount: totals.sgst_amount,
      igst_amount: totals.igst_amount,
      total_tax: totals.total_tax,
      additional_charges: totals.additional_charges,
      round_off: totals.round_off,
      grand_total: totals.grand_total,
      invoice_number: invoiceNo,
      payment_qr_version: 0,
      payment_upi_uri: null,
      upi_vpa: upiVpa,
      upi_merchant_name: upiMerchantName,
      upi_instructions:
        'Scan the QR code using any UPI application to complete your payment.',
      payment_method: null,
      utr_reference: null,
      payment_verified_at: null,
      invoice_token_encrypted: null,
      invoice_token_expires_at: null,
      created_by: params.created_by || 'Cashier',
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
      expires_at: new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(),
    });
  }

  const nextQrVersion = (session.payment_qr_version || 0) + 1;
  const billRef = `${invoiceNo}-QR${nextQrVersion}`;
  const upiUri = buildUPIPaymentURI({
    vpa: upiVpa,
    merchantName: upiMerchantName,
    amount: totals.grand_total,
    invoiceNumber: billRef,
    transactionNote: `BENZWELL Bill ${invoiceNo}`,
  });

  const updated = await persistSessionPatch(session, {
    status: 'PAYMENT_PENDING',
    customer_name: params.customer_name?.trim() || session.customer_name,
    customer_phone: params.customer_phone?.trim() ?? session.customer_phone,
    invoice_number: invoiceNo,
    shop_snapshot: shopSnapshot,
    cart_snapshot: totals.items,
    subtotal: totals.subtotal,
    discount_percent: totals.discount_percent,
    discount_amount: totals.discount_amount,
    taxable_amount: totals.taxable_amount,
    cgst_amount: totals.cgst_amount,
    sgst_amount: totals.sgst_amount,
    igst_amount: totals.igst_amount,
    total_tax: totals.total_tax,
    additional_charges: totals.additional_charges,
    round_off: totals.round_off,
    grand_total: totals.grand_total,
    upi_vpa: upiVpa,
    upi_merchant_name: upiMerchantName,
    payment_qr_version: nextQrVersion,
    payment_upi_uri: upiUri,
  });

  await setActiveDisplayPointer(ctx.storeSlug, ctx.storeId, updated);
  await appendSessionEvent(updated.id, 'CHECKOUT_STARTED', {
    grand_total: updated.grand_total,
    invoice_number: invoiceNo,
  });
  await appendSessionEvent(updated.id, 'PAYMENT_QR_UPDATED', {
    qr_version: nextQrVersion,
    amount: updated.grand_total,
    vpa: upiVpa,
  });

  const display = await buildPermanentDisplayState(
    ctx.storeSlug,
    ctx.shop,
    updated,
    ctx.autoResetSeconds
  );
  await publishDisplayUpdate(ctx.storeSlug, 'CHECKOUT_STARTED', display);
  return display;
}

export async function cancelPendingPaymentOnDisplay(
  storeSlug = DEFAULT_STORE_SLUG
): Promise<PermanentDisplayState> {
  const ctx = await resolveStoreContext(storeSlug);
  const session = await getActiveSessionForStore(ctx.storeSlug, ctx.storeId);

  if (!session) {
    return buildPermanentDisplayState(ctx.storeSlug, ctx.shop, null, ctx.autoResetSeconds);
  }

  if (session.status === 'PAID' || session.status === 'INVOICE_READY') {
    throw new SessionApiError('Payment is already confirmed.', 409, 'ALREADY_PAID');
  }

  const updated = await persistSessionPatch(session, {
    status: 'BILLING_IN_PROGRESS',
    payment_upi_uri: null,
    payment_qr_version: (session.payment_qr_version || 0) + 1,
  });

  await appendSessionEvent(updated.id, 'PAYMENT_CANCELLED', {});
  const display = await buildPermanentDisplayState(
    ctx.storeSlug,
    ctx.shop,
    updated,
    ctx.autoResetSeconds
  );
  await publishDisplayUpdate(ctx.storeSlug, 'PAYMENT_CANCELLED', display);
  return display;
}

export interface ConfirmPaymentDoneParams {
  store_slug?: string;
  confirmed: boolean;
  payment_method: PaymentMethod;
  utr_reference?: string;
  verified_by: string;
  verifier_role: 'owner' | 'manager' | 'cashier';
  invoice_number?: string;
  items?: CartItemInput[];
  discount_percent?: number;
  additional_charges?: number;
  customer_name?: string;
  customer_phone?: string;
  shop?: SanitizedShopInfo;
}

export async function confirmDisplayPaymentDone(
  params: ConfirmPaymentDoneParams
): Promise<{
  display: PermanentDisplayState;
  invoice: Invoice;
  invoiceDownloadToken: string;
}> {
  if (!params.confirmed) {
    throw new SessionApiError(
      'Explicit cashier confirmation is required before marking payment done.',
      400,
      'CONFIRMATION_REQUIRED'
    );
  }

  if (!['owner', 'manager', 'cashier'].includes(params.verifier_role)) {
    throw new SessionApiError('Unauthorized role for payment confirmation.', 403, 'FORBIDDEN');
  }

  const ctx = await resolveStoreContext(params.store_slug || DEFAULT_STORE_SLUG);
  let session = await getActiveSessionForStore(ctx.storeSlug, ctx.storeId);

  if (
    session &&
    (session.status === 'PAID' ||
      session.status === 'INVOICE_READY' ||
      session.status === 'COMPLETED')
  ) {
    throw new SessionApiError(
      'Payment has already been verified and recorded for this bill.',
      409,
      'ALREADY_PAID'
    );
  }

  // If cashier paid directly from POS modal without clicking Proceed to Checkout first
  if (!session && params.items && params.items.length > 0) {
    const pre = await syncPermanentDisplayCart({
      store_slug: ctx.storeSlug,
      invoice_number: params.invoice_number || 'BENZ-1001',
      customer_name: params.customer_name,
      customer_phone: params.customer_phone,
      shop: params.shop,
      created_by: params.verified_by,
      items: params.items,
      discount_percent: params.discount_percent,
      additional_charges: params.additional_charges,
    });
    if (pre.session) {
      session = await getActiveSessionForStore(ctx.storeSlug, ctx.storeId);
    }
  }

  if (!session || session.cart_snapshot.length === 0 || session.grand_total <= 0) {
    throw new SessionApiError('No active bill items to finalize.', 400, 'EMPTY_CART');
  }

  const nowIso = new Date().toISOString();
  const finalInvoiceNumber = (params.invoice_number || session.invoice_number).trim();
  const invoiceId = crypto.randomUUID();
  const shopSnapshot = params.shop || session.shop_snapshot || ctx.shop;

  const finalizedInvoice: Invoice = {
    id: invoiceId,
    store_id: ctx.storeId || DEFAULT_STORE_ID,
    invoice_number: finalInvoiceNumber,
    customer_name: session.customer_name,
    customer_phone: session.customer_phone || undefined,
    cashier_name: params.verified_by,
    invoice_date: nowIso,
    subtotal: session.subtotal,
    discount_amount: session.discount_amount,
    discount_percent: session.discount_percent,
    taxable_amount: session.taxable_amount,
    cgst_amount: session.cgst_amount,
    sgst_amount: session.sgst_amount,
    igst_amount: session.igst_amount,
    total_tax: session.total_tax,
    round_off: session.round_off,
    grand_total: session.grand_total,
    paid_amount: session.grand_total,
    balance_due: 0,
    payment_status: 'paid',
    payment_method: params.payment_method || 'upi',
    print_count: 0,
    is_cancelled: false,
    created_at: nowIso,
    updated_at: nowIso,
    items: session.cart_snapshot.map((it) => ({
      id: crypto.randomUUID(),
      invoice_id: invoiceId,
      product_id: it.product_id,
      product_name: it.product_name,
      barcode: it.barcode,
      sku: it.sku,
      hsn_code: it.hsn_code,
      quantity: it.quantity,
      unit_price: it.unit_price,
      mrp: it.mrp,
      discount_amount: it.discount_amount,
      taxable_amount: it.taxable_amount,
      gst_rate: it.gst_rate,
      cgst_amount: it.cgst_amount,
      sgst_amount: it.sgst_amount,
      igst_amount: it.igst_amount,
      total_amount: it.total_amount,
      created_at: nowIso,
    })),
    payments: [
      {
        id: crypto.randomUUID(),
        invoice_id: invoiceId,
        store_id: ctx.storeId || DEFAULT_STORE_ID,
        payment_method: params.payment_method || 'upi',
        amount: session.grand_total,
        status: 'paid',
        provider:
          params.payment_method === 'cash'
            ? 'cash'
            : params.payment_method === 'card'
            ? 'card_terminal'
            : 'direct_upi',
        transaction_ref: finalInvoiceNumber,
        utr_number: params.utr_reference?.trim() || undefined,
        confirmation_method:
          params.payment_method === 'cash' ? 'cash_collected' : 'cashier_verified',
        confirmed_by: params.verified_by,
        confirmed_at: nowIso,
        created_at: nowIso,
      },
    ],
  };

  // Generate SECOND random unguessable expiring invoice access token (24h expiry)
  const rawInvoiceToken = generateSecureToken(24);
  const invoiceTokenHash = hashToken(rawInvoiceToken);
  const invoiceExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const encryptedInvoiceToken = encryptSmallSecret(rawInvoiceToken);

  const admin = getSupabaseAdmin();
  if (admin) {
    if (ctx.storeId) {
      await admin.from('invoices').insert({
        id: finalizedInvoice.id,
        store_id: ctx.storeId,
        invoice_number: finalizedInvoice.invoice_number,
        customer_name: finalizedInvoice.customer_name,
        customer_phone: finalizedInvoice.customer_phone || null,
        cashier_name: finalizedInvoice.cashier_name,
        invoice_date: finalizedInvoice.invoice_date,
        subtotal: finalizedInvoice.subtotal,
        discount_amount: finalizedInvoice.discount_amount,
        discount_percent: finalizedInvoice.discount_percent,
        taxable_amount: finalizedInvoice.taxable_amount,
        cgst_amount: finalizedInvoice.cgst_amount,
        sgst_amount: finalizedInvoice.sgst_amount,
        igst_amount: finalizedInvoice.igst_amount,
        total_tax: finalizedInvoice.total_tax,
        round_off: finalizedInvoice.round_off,
        grand_total: finalizedInvoice.grand_total,
        paid_amount: finalizedInvoice.paid_amount,
        balance_due: 0,
        payment_status: 'paid',
        payment_method: finalizedInvoice.payment_method,
      });

      if (finalizedInvoice.items && finalizedInvoice.items.length > 0) {
        await admin.from('invoice_items').insert(finalizedInvoice.items);
      }

      if (finalizedInvoice.payments && finalizedInvoice.payments.length > 0) {
        await admin.from('payments').insert(finalizedInvoice.payments);
      }
    }

    const { error: verifErr } = await admin.from('payment_verifications').insert({
      sale_id: ctx.storeId ? finalizedInvoice.id : null,
      session_id: session.id,
      payment_method: params.payment_method || 'upi',
      amount: session.grand_total,
      utr_reference: params.utr_reference?.trim() || null,
      verification_status: 'verified',
      verified_by: params.verified_by,
      verified_at: nowIso,
    });
    if (verifErr) {
      throw new SessionApiError(
        `Payment already confirmed or DB conflict: ${verifErr.message}`,
        409,
        'ALREADY_PAID'
      );
    }

    await admin.from('invoice_access_tokens').insert({
      invoice_id: ctx.storeId ? finalizedInvoice.id : null,
      session_id: session.id,
      token_hash: invoiceTokenHash,
      invoice_snapshot: finalizedInvoice,
      shop_snapshot: shopSnapshot,
      expires_at: invoiceExpiresAt,
    });
  } else {
    const state = loadLocalState();
    state.verifications[session.id] = {
      id: crypto.randomUUID(),
      sale_id: finalizedInvoice.id,
      session_id: session.id,
      payment_method: params.payment_method || 'upi',
      amount: session.grand_total,
      utr_reference: params.utr_reference?.trim() || undefined,
      verification_status: 'verified',
      verified_by: params.verified_by,
      verified_at: nowIso,
      created_at: nowIso,
    };
    state.invoiceTokens[invoiceTokenHash] = {
      id: crypto.randomUUID(),
      invoice_id: finalizedInvoice.id,
      session_id: session.id,
      token_hash: invoiceTokenHash,
      invoice_snapshot: finalizedInvoice,
      shop_snapshot: shopSnapshot,
      expires_at: invoiceExpiresAt,
      created_at: nowIso,
      revoked_at: null,
    };
    saveLocalState(state);
  }

  const paidSession = await persistSessionPatch(session, {
    sale_id: ctx.storeId ? finalizedInvoice.id : null,
    status: 'PAID',
    invoice_number: finalInvoiceNumber,
    shop_snapshot: shopSnapshot,
    payment_method: params.payment_method || 'upi',
    utr_reference: params.utr_reference?.trim() || null,
    payment_verified_at: nowIso,
    payment_upi_uri: null,
  });

  await appendSessionEvent(paidSession.id, 'PAYMENT_CONFIRMED', {
    payment_method: params.payment_method || 'upi',
    amount: session.grand_total,
    utr_reference: params.utr_reference?.trim() || null,
    verified_by: params.verified_by,
  });

  const readySession = await persistSessionPatch(paidSession, {
    status: 'INVOICE_READY',
    invoice_token_encrypted: encryptedInvoiceToken,
    invoice_token_expires_at: invoiceExpiresAt,
  });

  await appendSessionEvent(readySession.id, 'INVOICE_READY', {
    invoice_number: finalInvoiceNumber,
    expires_at: invoiceExpiresAt,
  });

  await setActiveDisplayPointer(ctx.storeSlug, ctx.storeId, readySession);

  const display = await buildPermanentDisplayState(
    ctx.storeSlug,
    ctx.shop,
    readySession,
    ctx.autoResetSeconds
  );
  display.session!.finalized_invoice = {
    ...finalizedInvoice,
    id: finalizedInvoice.invoice_number,
    store_id: 'BENZWELL',
    customer_id: undefined,
    cashier_id: undefined,
  };

  await publishDisplayUpdate(ctx.storeSlug, 'PAYMENT_CONFIRMED', display);
  await publishDisplayUpdate(ctx.storeSlug, 'INVOICE_READY', display);

  return {
    display,
    invoice: finalizedInvoice,
    invoiceDownloadToken: rawInvoiceToken,
  };
}

export async function startNewBillReset(
  storeSlug = DEFAULT_STORE_SLUG,
  reason: 'cashier_new_bill' | 'auto_timeout' = 'cashier_new_bill'
): Promise<PermanentDisplayState> {
  const ctx = await resolveStoreContext(storeSlug);
  const current = await getActiveSessionForStore(ctx.storeSlug, ctx.storeId);

  if (current) {
    // Only auto-reset if the customer screen is already on INVOICE_READY or CANCELLED
    if (
      reason === 'auto_timeout' &&
      current.status !== 'INVOICE_READY' &&
      current.status !== 'PAID' &&
      current.status !== 'CANCELLED'
    ) {
      return buildPermanentDisplayState(ctx.storeSlug, ctx.shop, current, ctx.autoResetSeconds);
    }

    const nextStatus =
      current.status === 'PAID' || current.status === 'INVOICE_READY'
        ? 'COMPLETED'
        : current.status === 'CANCELLED'
        ? 'CANCELLED'
        : 'COMPLETED';

    const completed = await persistSessionPatch(current, {
      status: nextStatus,
      payment_upi_uri: null,
    });

    if (ctx.storeId) {
      const admin = getSupabaseAdmin();
      if (admin) {
        await admin
          .from('billing_sessions')
          .update({ completed_at: new Date().toISOString() })
          .eq('id', completed.id)
          .then(() => {});
      }
    }

    await appendSessionEvent(completed.id, 'BILL_COMPLETED', { reason });
    await appendSessionEvent(completed.id, 'DISPLAY_RESET', { reason });
  }

  // Clear active display pointer so /customer-screen resets cleanly to WELCOME!
  await setActiveDisplayPointer(ctx.storeSlug, ctx.storeId, null);

  const resetDisplay: PermanentDisplayState = {
    store_slug: ctx.storeSlug,
    mode: 'WAITING',
    shop: ctx.shop,
    session: null,
    auto_reset_seconds: ctx.autoResetSeconds,
    updated_at: new Date().toISOString(),
  };

  await publishDisplayUpdate(ctx.storeSlug, 'DISPLAY_RESET', resetDisplay);
  return resetDisplay;
}

export async function cancelActiveBillOnDisplay(
  storeSlug = DEFAULT_STORE_SLUG,
  reason = 'Cancelled by cashier'
): Promise<PermanentDisplayState> {
  const ctx = await resolveStoreContext(storeSlug);
  const current = await getActiveSessionForStore(ctx.storeSlug, ctx.storeId);

  if (!current) {
    return buildPermanentDisplayState(ctx.storeSlug, ctx.shop, null, ctx.autoResetSeconds);
  }

  if (current.status === 'PAID' || current.status === 'INVOICE_READY') {
    throw new SessionApiError('Cannot cancel an already paid invoice.', 409, 'ALREADY_PAID');
  }

  const cancelled = await persistSessionPatch(current, {
    status: 'CANCELLED',
    payment_upi_uri: null,
  });

  await appendSessionEvent(cancelled.id, 'BILL_CANCELLED', { reason });

  const display = await buildPermanentDisplayState(
    ctx.storeSlug,
    ctx.shop,
    cancelled,
    ctx.autoResetSeconds
  );
  await publishDisplayUpdate(ctx.storeSlug, 'BILL_CANCELLED', display);
  return display;
}
