import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { EventEmitter } from 'events';
import {
  BillingSessionEventType,
  BillingSessionStatus,
  Invoice,
  PaymentMethod,
  PaymentVerificationRecord,
  PublicBillingSessionView,
  PublicInvoiceDownloadView,
  SanitizedShopInfo,
  SessionCartItem,
} from '@/types';
import {
  decryptSmallSecret,
  encryptSmallSecret,
  generateSecureToken,
  generateSessionCode,
  hashToken,
} from './crypto-utils';
import {
  canTransitionStatus,
  CartItemInput,
  isTerminalStatus,
  recalculateSessionTotals,
} from './session-state';
import { getSupabaseAdmin } from './supabase-admin';
import { buildUPIPaymentURI } from '@/lib/utils/upi';

export interface StoredBillingSession {
  id: string;
  secure_session_token_hash: string;
  session_code: string;
  sale_id?: string | null;
  store_id?: string | null;
  status: BillingSessionStatus;
  customer_device_connected: boolean;
  customer_client_id?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  shop_snapshot: SanitizedShopInfo;
  cart_snapshot: SessionCartItem[];
  subtotal: number;
  discount_percent: number;
  discount_amount: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  additional_charges: number;
  round_off: number;
  grand_total: number;
  invoice_number: string;
  payment_qr_version: number;
  payment_upi_uri?: string | null;
  upi_vpa?: string | null;
  upi_merchant_name?: string | null;
  upi_instructions?: string | null;
  payment_method?: PaymentMethod | null;
  utr_reference?: string | null;
  payment_verified_at?: string | null;
  invoice_token_encrypted?: string | null;
  invoice_token_expires_at?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

export interface StoredInvoiceToken {
  id: string;
  invoice_id?: string | null;
  session_id?: string | null;
  token_hash: string;
  invoice_snapshot: Invoice;
  shop_snapshot: SanitizedShopInfo;
  expires_at: string;
  created_at: string;
  revoked_at?: string | null;
}

export interface LocalPersistenceState {
  sessions: Record<string, StoredBillingSession>; // keyed by tokenHash
  events: Array<{
    id: string;
    session_id: string;
    event_type: BillingSessionEventType;
    event_payload: Record<string, unknown>;
    created_at: string;
  }>;
  verifications: Record<string, PaymentVerificationRecord>; // keyed by session_id
  invoiceTokens: Record<string, StoredInvoiceToken>; // keyed by token_hash
  activeDisplayByStore?: Record<string, string | null>; // store_slug -> active session tokenHash
}

export class SessionApiError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

// Shared global singleton for SSE & local persistent fallback across Next.js route workers
export const globalForBenzwell = globalThis as unknown as {
  __benzwellEmitter?: EventEmitter;
  __benzwellLocalState?: LocalPersistenceState;
};

if (!globalForBenzwell.__benzwellEmitter) {
  globalForBenzwell.__benzwellEmitter = new EventEmitter();
  globalForBenzwell.__benzwellEmitter.setMaxListeners(200);
}

const RUNTIME_DIR = path.join(process.cwd(), '.benzwell-runtime');
const RUNTIME_FILE = path.join(RUNTIME_DIR, 'sessions-db.json');

export function loadLocalState(): LocalPersistenceState {
  if (globalForBenzwell.__benzwellLocalState) {
    return globalForBenzwell.__benzwellLocalState;
  }

  let initial: LocalPersistenceState = {
    sessions: {},
    events: [],
    verifications: {},
    invoiceTokens: {},
    activeDisplayByStore: {},
  };

  try {
    if (fs.existsSync(RUNTIME_FILE)) {
      const raw = fs.readFileSync(RUNTIME_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalPersistenceState>;
      initial = {
        sessions: parsed.sessions || {},
        events: parsed.events || [],
        verifications: parsed.verifications || {},
        invoiceTokens: parsed.invoiceTokens || {},
        activeDisplayByStore: parsed.activeDisplayByStore || {},
      };
    }
  } catch {
    // Use empty initial state if file unreadable
  }

  globalForBenzwell.__benzwellLocalState = initial;
  return initial;
}

export function saveLocalState(state: LocalPersistenceState): void {
  globalForBenzwell.__benzwellLocalState = state;
  try {
    if (!fs.existsSync(RUNTIME_DIR)) {
      fs.mkdirSync(RUNTIME_DIR, { recursive: true });
    }
    fs.writeFileSync(RUNTIME_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // Ignore disk write issues on read-only serverless FS
  }
}

export function subscribeToSessionEvents(
  tokenHash: string,
  listener: (payload: { eventType: BillingSessionEventType; session: PublicBillingSessionView }) => void
): () => void {
  const emitter = globalForBenzwell.__benzwellEmitter!;
  const channel = `session:${tokenHash}`;
  emitter.on(channel, listener);
  return () => {
    emitter.off(channel, listener);
  };
}

async function publishSessionUpdate(
  tokenHash: string,
  eventType: BillingSessionEventType,
  publicView: PublicBillingSessionView
): Promise<void> {
  // 1. Emit to local SSE subscribers
  const emitter = globalForBenzwell.__benzwellEmitter!;
  emitter.emit(`session:${tokenHash}`, { eventType, session: publicView });

  // 2. Also broadcast via Supabase Realtime if configured (for serverless multi-instance Vercel)
  const admin = getSupabaseAdmin();
  if (admin) {
    try {
      const channel = admin.channel(`benzwell-session:${tokenHash}`);
      await channel.send({
        type: 'broadcast',
        event: 'session_update',
        payload: { eventType, session: publicView },
      });
      await admin.removeChannel(channel);
    } catch (err) {
      console.error('Supabase Realtime broadcast error:', err);
    }
  }
}

export function toPublicSessionView(session: StoredBillingSession): PublicBillingSessionView {
  const showPaymentQR =
    session.status === 'CHECKOUT_APPROVED' || session.status === 'PAYMENT_PENDING';
  const showInvoiceToken =
    session.status === 'PAID' ||
    session.status === 'INVOICE_READY' ||
    session.status === 'COMPLETED';

  let decryptedInvoiceToken: string | undefined;
  if (showInvoiceToken && session.invoice_token_encrypted) {
    decryptedInvoiceToken = decryptSmallSecret(session.invoice_token_encrypted) || undefined;
  }

  return {
    session_code: session.session_code,
    status: session.status,
    customer_device_connected: session.customer_device_connected,
    customer_name: session.customer_name || 'Walk-in Customer',
    shop: session.shop_snapshot,
    items: session.cart_snapshot || [],
    subtotal: Number(session.subtotal) || 0,
    discount_percent: Number(session.discount_percent) || 0,
    discount_amount: Number(session.discount_amount) || 0,
    taxable_amount: Number(session.taxable_amount) || 0,
    cgst_amount: Number(session.cgst_amount) || 0,
    sgst_amount: Number(session.sgst_amount) || 0,
    igst_amount: Number(session.igst_amount) || 0,
    total_tax: Number(session.total_tax) || 0,
    additional_charges: Number(session.additional_charges) || 0,
    round_off: Number(session.round_off) || 0,
    grand_total: Number(session.grand_total) || 0,
    invoice_number: session.invoice_number,
    payment_qr_version: session.payment_qr_version || 0,
    payment_upi_uri: showPaymentQR ? session.payment_upi_uri || undefined : undefined,
    upi_vpa: showPaymentQR ? session.upi_vpa || undefined : undefined,
    upi_instructions: showPaymentQR ? session.upi_instructions || undefined : undefined,
    payment_method: session.payment_method || undefined,
    payment_verified_at: session.payment_verified_at || undefined,
    utr_reference: session.utr_reference || undefined,
    invoice_download_token: decryptedInvoiceToken,
    invoice_token_expires_at: showInvoiceToken
      ? session.invoice_token_expires_at || undefined
      : undefined,
    updated_at: session.updated_at,
    expires_at: session.expires_at,
  };
}

// =====================================================================
// STORAGE ADAPTER HELPERS (Supabase PostgreSQL OR Local JSON Fallback)
// =====================================================================

async function getRawSessionByToken(rawToken: string): Promise<StoredBillingSession | null> {
  if (!rawToken || rawToken.length < 16) return null;
  const tokenHash = hashToken(rawToken);
  const admin = getSupabaseAdmin();

  let session: StoredBillingSession | null = null;

  if (admin) {
    const { data, error } = await admin
      .from('billing_sessions')
      .select('*')
      .eq('secure_session_token_hash', tokenHash)
      .maybeSingle();

    if (error) {
      throw new SessionApiError(`Database error: ${error.message}`, 500, 'DB_ERROR');
    }
    if (data) {
      // Unpack encrypted invoice token if saved inside shop_snapshot._meta or separate column
      const meta = (data.shop_snapshot as Record<string, unknown>)?._meta as
        | { invoice_token_encrypted?: string; invoice_token_expires_at?: string }
        | undefined;
      const cleanShop = { ...(data.shop_snapshot || {}) } as Record<string, unknown>;
      delete cleanShop._meta;

      session = {
        ...data,
        shop_snapshot: cleanShop as unknown as SanitizedShopInfo,
        invoice_token_encrypted: meta?.invoice_token_encrypted || null,
        invoice_token_expires_at: meta?.invoice_token_expires_at || null,
      } as StoredBillingSession;
    }
  } else {
    const state = loadLocalState();
    session = state.sessions[tokenHash] || null;
  }

  if (!session) return null;

  // Enforce expiration automatically
  if (
    !isTerminalStatus(session.status) &&
    new Date(session.expires_at).getTime() <= Date.now()
  ) {
    session = await persistSessionPatch(session, {
      status: 'EXPIRED',
      payment_upi_uri: null,
    });
    await appendSessionEvent(session.id, 'SESSION_EXPIRED', { reason: 'Session expired' });
    await publishSessionUpdate(tokenHash, 'SESSION_EXPIRED', toPublicSessionView(session));
  }

  return session;
}

export async function persistSessionInsert(session: StoredBillingSession): Promise<StoredBillingSession> {
  const admin = getSupabaseAdmin();

  if (admin) {
    const shopWithMeta = {
      ...session.shop_snapshot,
      ...(session.invoice_token_encrypted
        ? {
            _meta: {
              invoice_token_encrypted: session.invoice_token_encrypted,
              invoice_token_expires_at: session.invoice_token_expires_at,
            },
          }
        : {}),
    };

    const { data, error } = await admin
      .from('billing_sessions')
      .insert({
        id: session.id,
        secure_session_token_hash: session.secure_session_token_hash,
        session_code: session.session_code,
        sale_id: session.sale_id || null,
        store_id: session.store_id || null,
        status: session.status,
        customer_device_connected: session.customer_device_connected,
        customer_client_id: session.customer_client_id || null,
        customer_name: session.customer_name,
        customer_phone: session.customer_phone || null,
        shop_snapshot: shopWithMeta,
        cart_snapshot: session.cart_snapshot,
        subtotal: session.subtotal,
        discount_percent: session.discount_percent,
        discount_amount: session.discount_amount,
        taxable_amount: session.taxable_amount,
        cgst_amount: session.cgst_amount,
        sgst_amount: session.sgst_amount,
        igst_amount: session.igst_amount,
        total_tax: session.total_tax,
        additional_charges: session.additional_charges,
        round_off: session.round_off,
        grand_total: session.grand_total,
        invoice_number: session.invoice_number,
        payment_qr_version: session.payment_qr_version,
        payment_upi_uri: session.payment_upi_uri || null,
        upi_vpa: session.upi_vpa || null,
        upi_merchant_name: session.upi_merchant_name || null,
        upi_instructions: session.upi_instructions || null,
        payment_method: session.payment_method || null,
        utr_reference: session.utr_reference || null,
        payment_verified_at: session.payment_verified_at || null,
        created_by: session.created_by,
        created_at: session.created_at,
        updated_at: session.updated_at,
        expires_at: session.expires_at,
      })
      .select('*')
      .single();

    if (error) {
      throw new SessionApiError(`Failed to create session: ${error.message}`, 500, 'DB_ERROR');
    }
    return {
      ...data,
      shop_snapshot: session.shop_snapshot,
      invoice_token_encrypted: session.invoice_token_encrypted,
      invoice_token_expires_at: session.invoice_token_expires_at,
    } as StoredBillingSession;
  } else {
    const state = loadLocalState();
    state.sessions[session.secure_session_token_hash] = session;
    saveLocalState(state);
    return session;
  }
}

export async function persistSessionPatch(
  current: StoredBillingSession,
  patch: Partial<StoredBillingSession>
): Promise<StoredBillingSession> {
  const updated: StoredBillingSession = {
    ...current,
    ...patch,
    updated_at: new Date().toISOString(),
  };

  const admin = getSupabaseAdmin();
  if (admin) {
    const shopWithMeta = {
      ...updated.shop_snapshot,
      ...(updated.invoice_token_encrypted
        ? {
            _meta: {
              invoice_token_encrypted: updated.invoice_token_encrypted,
              invoice_token_expires_at: updated.invoice_token_expires_at,
            },
          }
        : {}),
    };

    const { error } = await admin
      .from('billing_sessions')
      .update({
        sale_id: updated.sale_id || null,
        status: updated.status,
        customer_device_connected: updated.customer_device_connected,
        customer_client_id: updated.customer_client_id || null,
        customer_name: updated.customer_name,
        customer_phone: updated.customer_phone || null,
        shop_snapshot: shopWithMeta,
        cart_snapshot: updated.cart_snapshot,
        subtotal: updated.subtotal,
        discount_percent: updated.discount_percent,
        discount_amount: updated.discount_amount,
        taxable_amount: updated.taxable_amount,
        cgst_amount: updated.cgst_amount,
        sgst_amount: updated.sgst_amount,
        igst_amount: updated.igst_amount,
        total_tax: updated.total_tax,
        additional_charges: updated.additional_charges,
        round_off: updated.round_off,
        grand_total: updated.grand_total,
        invoice_number: updated.invoice_number,
        payment_qr_version: updated.payment_qr_version,
        payment_upi_uri: updated.payment_upi_uri || null,
        upi_vpa: updated.upi_vpa || null,
        upi_merchant_name: updated.upi_merchant_name || null,
        upi_instructions: updated.upi_instructions || null,
        payment_method: updated.payment_method || null,
        utr_reference: updated.utr_reference || null,
        payment_verified_at: updated.payment_verified_at || null,
        updated_at: updated.updated_at,
      })
      .eq('id', updated.id);

    if (error) {
      throw new SessionApiError(`Failed to update session: ${error.message}`, 500, 'DB_ERROR');
    }
  } else {
    const state = loadLocalState();
    state.sessions[updated.secure_session_token_hash] = updated;
    saveLocalState(state);
  }

  return updated;
}

export async function appendSessionEvent(
  sessionId: string,
  eventType: BillingSessionEventType,
  payload: Record<string, unknown> = {}
): Promise<void> {
  const admin = getSupabaseAdmin();
  const createdAt = new Date().toISOString();

  if (admin) {
    await admin.from('billing_session_events').insert({
      session_id: sessionId,
      event_type: eventType,
      event_payload: payload,
      created_at: createdAt,
    });
  } else {
    const state = loadLocalState();
    state.events.unshift({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      session_id: sessionId,
      event_type: eventType,
      event_payload: payload,
      created_at: createdAt,
    });
    if (state.events.length > 500) state.events.length = 500;
    saveLocalState(state);
  }
}

// =====================================================================
// PUBLIC SESSION SERVICE OPERATIONS
// =====================================================================

export interface CreateSessionParams {
  store_id?: string | null;
  invoice_number: string;
  customer_name?: string;
  customer_phone?: string;
  shop: SanitizedShopInfo;
  upi_vpa: string;
  upi_merchant_name: string;
  upi_instructions?: string;
  created_by: string;
  items?: CartItemInput[];
  discount_percent?: number;
  additional_charges?: number;
  ttl_minutes?: number;
}

export async function createBillingSession(params: CreateSessionParams): Promise<{
  sessionToken: string;
  session: PublicBillingSessionView;
}> {
  const rawToken = generateSecureToken(24);
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const ttlMs = (params.ttl_minutes || 240) * 60 * 1000;
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();

  const totals = recalculateSessionTotals(
    params.items || [],
    params.discount_percent || 0,
    params.additional_charges || 0
  );

  const session: StoredBillingSession = {
    id: crypto.randomUUID(),
    secure_session_token_hash: tokenHash,
    session_code: generateSessionCode(),
    sale_id: null,
    store_id: params.store_id || null,
    status: totals.items.length > 0 ? 'BILLING_IN_PROGRESS' : 'CREATED',
    customer_device_connected: false,
    customer_client_id: null,
    customer_name: params.customer_name?.trim() || 'Walk-in Customer',
    customer_phone: params.customer_phone?.trim() || null,
    shop_snapshot: params.shop,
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
    upi_vpa: params.upi_vpa,
    upi_merchant_name: params.upi_merchant_name,
    upi_instructions:
      params.upi_instructions ||
      'Scan the QR code using any UPI application. After completing payment, please wait for the cashier to verify your payment.',
    payment_method: null,
    utr_reference: null,
    payment_verified_at: null,
    invoice_token_encrypted: null,
    invoice_token_expires_at: null,
    created_by: params.created_by || 'Cashier',
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    expires_at: expiresAt,
  };

  const saved = await persistSessionInsert(session);
  return {
    sessionToken: rawToken,
    session: toPublicSessionView(saved),
  };
}

export async function getPublicSession(rawToken: string): Promise<PublicBillingSessionView> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found or invalid.', 404, 'SESSION_NOT_FOUND');
  }
  return toPublicSessionView(session);
}

export async function connectCustomerDevice(
  rawToken: string,
  clientId: string
): Promise<PublicBillingSessionView> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found or invalid.', 404, 'SESSION_NOT_FOUND');
  }

  if (session.status === 'EXPIRED') {
    throw new SessionApiError('This billing session QR code has expired.', 410, 'SESSION_EXPIRED');
  }
  if (session.status === 'CANCELLED') {
    throw new SessionApiError('This bill was cancelled by the cashier.', 410, 'BILL_CANCELLED');
  }

  // Prevent a second unrelated customer from connecting to an occupied active session
  if (
    session.customer_device_connected &&
    session.customer_client_id &&
    session.customer_client_id !== clientId
  ) {
    throw new SessionApiError(
      'This billing session is already connected to another customer device.',
      409,
      'SESSION_OCCUPIED'
    );
  }

  const nextStatus: BillingSessionStatus =
    session.status === 'CREATED' ? 'CUSTOMER_CONNECTED' : session.status;

  const updated = await persistSessionPatch(session, {
    status: nextStatus,
    customer_device_connected: true,
    customer_client_id: clientId,
  });

  await appendSessionEvent(updated.id, 'CUSTOMER_CONNECTED', {
    reconnected: session.customer_client_id === clientId,
  });

  const publicView = toPublicSessionView(updated);
  await publishSessionUpdate(updated.secure_session_token_hash, 'CUSTOMER_CONNECTED', publicView);
  return publicView;
}

export async function disconnectCustomerDevice(
  rawToken: string
): Promise<PublicBillingSessionView> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found.', 404, 'SESSION_NOT_FOUND');
  }

  const updated = await persistSessionPatch(session, {
    customer_device_connected: false,
    customer_client_id: null,
  });

  await appendSessionEvent(updated.id, 'CUSTOMER_DISCONNECTED', {});
  const publicView = toPublicSessionView(updated);
  await publishSessionUpdate(updated.secure_session_token_hash, 'CUSTOMER_DISCONNECTED', publicView);
  return publicView;
}

export interface UpdateCartParams {
  items: CartItemInput[];
  discount_percent?: number;
  additional_charges?: number;
  customer_name?: string;
  customer_phone?: string;
  invoice_number?: string;
  upi_vpa?: string;
  upi_merchant_name?: string;
  shop?: SanitizedShopInfo;
}

export async function updateSessionCart(
  rawToken: string,
  params: UpdateCartParams
): Promise<PublicBillingSessionView> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found.', 404, 'SESSION_NOT_FOUND');
  }

  if (
    session.status === 'PAID' ||
    session.status === 'INVOICE_READY' ||
    session.status === 'COMPLETED'
  ) {
    throw new SessionApiError(
      'Cannot modify cart after payment has been verified.',
      409,
      'ALREADY_PAID'
    );
  }
  if (session.status === 'CANCELLED' || session.status === 'EXPIRED') {
    throw new SessionApiError('Cannot modify a closed or expired session.', 410, 'SESSION_CLOSED');
  }

  const totals = recalculateSessionTotals(
    params.items,
    params.discount_percent ?? session.discount_percent,
    params.additional_charges ?? session.additional_charges
  );

  // CRITICAL: If cashier modifies bill after checkout request or payment QR generation,
  // invalidate previous QR and revert to BILLING_IN_PROGRESS
  const hadCheckoutOrQR =
    session.status === 'CHECKOUT_REQUESTED' ||
    session.status === 'CHECKOUT_APPROVED' ||
    session.status === 'PAYMENT_PENDING';

  let nextStatus: BillingSessionStatus = session.status;
  if (hadCheckoutOrQR) {
    nextStatus = 'BILLING_IN_PROGRESS';
  } else if (totals.items.length > 0) {
    nextStatus = 'BILLING_IN_PROGRESS';
  } else if (session.customer_device_connected) {
    nextStatus = 'CUSTOMER_CONNECTED';
  } else {
    nextStatus = 'CREATED';
  }

  const updated = await persistSessionPatch(session, {
    status: nextStatus,
    customer_name: params.customer_name?.trim() || session.customer_name,
    customer_phone: params.customer_phone?.trim() ?? session.customer_phone,
    invoice_number: params.invoice_number?.trim() || session.invoice_number,
    upi_vpa: params.upi_vpa?.trim() || session.upi_vpa,
    upi_merchant_name: params.upi_merchant_name?.trim() || session.upi_merchant_name,
    shop_snapshot: params.shop || session.shop_snapshot,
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
    payment_upi_uri: null, // Always invalidate old UPI QR on cart change
    payment_qr_version: hadCheckoutOrQR
      ? (session.payment_qr_version || 0) + 1
      : session.payment_qr_version,
  });

  if (hadCheckoutOrQR) {
    await appendSessionEvent(updated.id, 'PAYMENT_QR_INVALIDATED', {
      new_total: totals.grand_total,
    });
  }
  await appendSessionEvent(updated.id, 'CART_UPDATED', {
    item_count: totals.items.length,
    grand_total: totals.grand_total,
  });

  const publicView = toPublicSessionView(updated);
  await publishSessionUpdate(
    updated.secure_session_token_hash,
    hadCheckoutOrQR ? 'PAYMENT_QR_INVALIDATED' : 'CART_UPDATED',
    publicView
  );
  return publicView;
}

export async function requestCustomerCheckout(
  rawToken: string,
  clientId?: string
): Promise<PublicBillingSessionView> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found.', 404, 'SESSION_NOT_FOUND');
  }

  if (
    session.customer_client_id &&
    clientId &&
    session.customer_client_id !== clientId
  ) {
    throw new SessionApiError('Unauthorized customer device.', 403, 'FORBIDDEN_DEVICE');
  }

  if (session.cart_snapshot.length === 0 || session.grand_total <= 0) {
    throw new SessionApiError('Cannot checkout an empty cart.', 400, 'EMPTY_CART');
  }

  if (!canTransitionStatus(session.status, 'CHECKOUT_REQUESTED')) {
    throw new SessionApiError(
      `Checkout cannot be requested in current status: ${session.status}`,
      409,
      'INVALID_TRANSITION'
    );
  }

  const updated = await persistSessionPatch(session, {
    status: 'CHECKOUT_REQUESTED',
  });

  await appendSessionEvent(updated.id, 'CHECKOUT_REQUESTED', {
    grand_total: updated.grand_total,
  });

  const publicView = toPublicSessionView(updated);
  await publishSessionUpdate(updated.secure_session_token_hash, 'CHECKOUT_REQUESTED', publicView);
  return publicView;
}

export async function decideCheckout(
  rawToken: string,
  action: 'approve' | 'reject',
  overrides?: { upi_vpa?: string; upi_merchant_name?: string; invoice_number?: string }
): Promise<PublicBillingSessionView> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found.', 404, 'SESSION_NOT_FOUND');
  }

  if (action === 'reject') {
    if (!canTransitionStatus(session.status, 'BILLING_IN_PROGRESS')) {
      throw new SessionApiError(
        `Cannot reject checkout from status ${session.status}`,
        409,
        'INVALID_TRANSITION'
      );
    }

    const updated = await persistSessionPatch(session, {
      status: 'BILLING_IN_PROGRESS',
      payment_upi_uri: null,
    });

    await appendSessionEvent(updated.id, 'CHECKOUT_REJECTED', {});
    const publicView = toPublicSessionView(updated);
    await publishSessionUpdate(updated.secure_session_token_hash, 'CHECKOUT_REJECTED', publicView);
    return publicView;
  }

  // Approve checkout & generate dynamic UPI QR URI using server-verified grand_total
  if (session.cart_snapshot.length === 0 || session.grand_total <= 0) {
    throw new SessionApiError('Cannot approve checkout for an empty cart.', 400, 'EMPTY_CART');
  }

  if (!canTransitionStatus(session.status, 'PAYMENT_PENDING')) {
    throw new SessionApiError(
      `Cannot approve checkout from status ${session.status}`,
      409,
      'INVALID_TRANSITION'
    );
  }

  const vpa = (overrides?.upi_vpa || session.upi_vpa || 'benzwell@upi').trim();
  const merchantName = (
    overrides?.upi_merchant_name ||
    session.upi_merchant_name ||
    session.shop_snapshot.business_name ||
    'BENZWELL STORE'
  ).trim();
  const invoiceNo = (overrides?.invoice_number || session.invoice_number).trim();
  const nextQrVersion = (session.payment_qr_version || 0) + 1;

  // Dynamic UPI URI with exact grand_total in INR and unique bill reference
  const billRef = `${invoiceNo}-V${nextQrVersion}`;
  const upiUri = buildUPIPaymentURI({
    vpa,
    merchantName,
    amount: session.grand_total,
    invoiceNumber: billRef,
    transactionNote: `BENZWELL Bill ${invoiceNo}`,
  });

  // Transition CHECKOUT_APPROVED -> PAYMENT_PENDING
  const approved = await persistSessionPatch(session, {
    status: 'CHECKOUT_APPROVED',
    upi_vpa: vpa,
    upi_merchant_name: merchantName,
    invoice_number: invoiceNo,
  });
  await appendSessionEvent(approved.id, 'CHECKOUT_APPROVED', {
    grand_total: approved.grand_total,
  });

  const paymentPending = await persistSessionPatch(approved, {
    status: 'PAYMENT_PENDING',
    payment_qr_version: nextQrVersion,
    payment_upi_uri: upiUri,
  });
  await appendSessionEvent(paymentPending.id, 'PAYMENT_QR_GENERATED', {
    qr_version: nextQrVersion,
    amount: paymentPending.grand_total,
    vpa,
  });

  const publicView = toPublicSessionView(paymentPending);
  await publishSessionUpdate(
    paymentPending.secure_session_token_hash,
    'PAYMENT_QR_GENERATED',
    publicView
  );
  return publicView;
}

export interface MarkPaidParams {
  payment_method: PaymentMethod;
  utr_reference?: string;
  verified_by: string;
  verifier_role: 'owner' | 'manager' | 'cashier';
  invoice_number?: string;
}

export async function markSessionPaid(
  rawToken: string,
  params: MarkPaidParams
): Promise<{
  session: PublicBillingSessionView;
  invoice: Invoice;
  invoiceDownloadToken: string;
}> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found.', 404, 'SESSION_NOT_FOUND');
  }

  // Prevent duplicate payment confirmation
  if (
    session.status === 'PAID' ||
    session.status === 'INVOICE_READY' ||
    session.status === 'COMPLETED'
  ) {
    throw new SessionApiError(
      'Payment has already been verified for this billing session.',
      409,
      'ALREADY_PAID'
    );
  }

  if (session.status === 'CANCELLED' || session.status === 'EXPIRED') {
    throw new SessionApiError('Cannot pay a cancelled or expired session.', 410, 'SESSION_CLOSED');
  }

  if (session.cart_snapshot.length === 0 || session.grand_total <= 0) {
    throw new SessionApiError('Cannot mark an empty cart as paid.', 400, 'EMPTY_CART');
  }

  // Verify role authorization on server
  if (!['owner', 'manager', 'cashier'].includes(params.verifier_role)) {
    throw new SessionApiError('Unauthorized role for payment confirmation.', 403, 'FORBIDDEN');
  }

  // Allow direct payment confirmation from PAYMENT_PENDING or CHECKOUT_APPROVED (or cashier direct F4 checkout)
  if (
    !canTransitionStatus(session.status, 'PAID') &&
    session.status !== 'CHECKOUT_REQUESTED' &&
    session.status !== 'BILLING_IN_PROGRESS' &&
    session.status !== 'CUSTOMER_CONNECTED' &&
    session.status !== 'CREATED'
  ) {
    throw new SessionApiError(
      `Invalid payment confirmation transition from ${session.status}`,
      409,
      'INVALID_TRANSITION'
    );
  }

  const nowIso = new Date().toISOString();
  const finalInvoiceNumber = (params.invoice_number || session.invoice_number).trim();
  const invoiceId = crypto.randomUUID();

  const finalizedInvoice: Invoice = {
    id: invoiceId,
    store_id: session.store_id || '00000000-0000-0000-0000-000000000001',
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
    payment_method: params.payment_method,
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
        store_id: session.store_id || '00000000-0000-0000-0000-000000000001',
        payment_method: params.payment_method,
        amount: session.grand_total,
        status: 'paid',
        provider:
          params.payment_method === 'upi'
            ? 'direct_upi'
            : params.payment_method === 'cash'
            ? 'cash'
            : 'card_terminal',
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

  // Generate SECOND random, unguessable expiring invoice access token (24h expiry)
  const rawInvoiceToken = generateSecureToken(24);
  const invoiceTokenHash = hashToken(rawInvoiceToken);
  const invoiceExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const encryptedInvoiceToken = encryptSmallSecret(rawInvoiceToken);

  const admin = getSupabaseAdmin();
  if (admin) {
    // 1. Insert finalized invoice into invoices + invoice_items + payments if store exists
    if (session.store_id) {
      await admin.from('invoices').insert({
        id: finalizedInvoice.id,
        store_id: finalizedInvoice.store_id,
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

    // 2. Record authoritative payment verification
    const { error: verifErr } = await admin.from('payment_verifications').insert({
      sale_id: session.store_id ? finalizedInvoice.id : null,
      session_id: session.id,
      payment_method: params.payment_method,
      amount: session.grand_total,
      utr_reference: params.utr_reference?.trim() || null,
      verification_status: 'verified',
      verified_by: params.verified_by,
      verified_at: nowIso,
    });
    if (verifErr) {
      throw new SessionApiError(
        `Payment already verified or DB error: ${verifErr.message}`,
        409,
        'ALREADY_PAID'
      );
    }

    // 3. Store hashed expiring invoice access token
    await admin.from('invoice_access_tokens').insert({
      invoice_id: session.store_id ? finalizedInvoice.id : null,
      session_id: session.id,
      token_hash: invoiceTokenHash,
      invoice_snapshot: finalizedInvoice,
      shop_snapshot: session.shop_snapshot,
      expires_at: invoiceExpiresAt,
    });
  } else {
    const state = loadLocalState();
    state.verifications[session.id] = {
      id: crypto.randomUUID(),
      sale_id: finalizedInvoice.id,
      session_id: session.id,
      payment_method: params.payment_method,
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
      shop_snapshot: session.shop_snapshot,
      expires_at: invoiceExpiresAt,
      created_at: nowIso,
      revoked_at: null,
    };
    saveLocalState(state);
  }

  // Transition PAID -> INVOICE_READY
  const paidSession = await persistSessionPatch(session, {
    sale_id: session.store_id ? finalizedInvoice.id : null,
    status: 'PAID',
    invoice_number: finalInvoiceNumber,
    payment_method: params.payment_method,
    utr_reference: params.utr_reference?.trim() || null,
    payment_verified_at: nowIso,
    payment_upi_uri: null,
  });
  await appendSessionEvent(paidSession.id, 'PAYMENT_CONFIRMED', {
    payment_method: params.payment_method,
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

  const publicView = toPublicSessionView(readySession);
  await publishSessionUpdate(readySession.secure_session_token_hash, 'PAYMENT_CONFIRMED', publicView);
  await publishSessionUpdate(readySession.secure_session_token_hash, 'INVOICE_READY', publicView);

  return {
    session: publicView,
    invoice: finalizedInvoice,
    invoiceDownloadToken: rawInvoiceToken,
  };
}

export async function regenerateInvoiceAccessToken(
  rawToken: string
): Promise<{ session: PublicBillingSessionView; invoiceDownloadToken: string }> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found.', 404, 'SESSION_NOT_FOUND');
  }

  if (
    session.status !== 'PAID' &&
    session.status !== 'INVOICE_READY' &&
    session.status !== 'COMPLETED'
  ) {
    throw new SessionApiError(
      'Invoice QR can only be generated after payment is confirmed.',
      409,
      'NOT_PAID'
    );
  }

  const prevToken = session.invoice_token_encrypted
    ? decryptSmallSecret(session.invoice_token_encrypted)
    : null;

  const newRawInvoiceToken = generateSecureToken(24);
  const newTokenHash = hashToken(newRawInvoiceToken);
  const newExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const encryptedInvoiceToken = encryptSmallSecret(newRawInvoiceToken);
  const nowIso = new Date().toISOString();

  const admin = getSupabaseAdmin();
  if (admin) {
    // Get previous snapshot before revoking
    const { data: prevRows } = await admin
      .from('invoice_access_tokens')
      .select('invoice_id, invoice_snapshot, shop_snapshot')
      .eq('session_id', session.id)
      .order('created_at', { ascending: false })
      .limit(1);

    await admin
      .from('invoice_access_tokens')
      .update({ revoked_at: nowIso })
      .eq('session_id', session.id)
      .is('revoked_at', null);

    const prevSnap = prevRows?.[0];
    if (prevSnap) {
      await admin.from('invoice_access_tokens').insert({
        invoice_id: prevSnap.invoice_id,
        session_id: session.id,
        token_hash: newTokenHash,
        invoice_snapshot: prevSnap.invoice_snapshot,
        shop_snapshot: prevSnap.shop_snapshot,
        expires_at: newExpiresAt,
      });
    }
  } else {
    const state = loadLocalState();
    let prevSnapshot: Invoice | null = null;
    if (prevToken) {
      const prevHash = hashToken(prevToken);
      const oldRecord = state.invoiceTokens[prevHash];
      if (oldRecord) {
        oldRecord.revoked_at = nowIso;
        prevSnapshot = oldRecord.invoice_snapshot;
      }
    }
    if (!prevSnapshot) {
      const existing = Object.values(state.invoiceTokens).find(
        (t) => t.session_id === session.id
      );
      if (existing) {
        existing.revoked_at = nowIso;
        prevSnapshot = existing.invoice_snapshot;
      }
    }

    if (prevSnapshot) {
      state.invoiceTokens[newTokenHash] = {
        id: crypto.randomUUID(),
        invoice_id: session.sale_id || prevSnapshot.id,
        session_id: session.id,
        token_hash: newTokenHash,
        invoice_snapshot: prevSnapshot,
        shop_snapshot: session.shop_snapshot,
        expires_at: newExpiresAt,
        created_at: nowIso,
        revoked_at: null,
      };
      saveLocalState(state);
    }
  }

  const updated = await persistSessionPatch(session, {
    status: 'INVOICE_READY',
    invoice_token_encrypted: encryptedInvoiceToken,
    invoice_token_expires_at: newExpiresAt,
  });

  await appendSessionEvent(updated.id, 'INVOICE_READY', {
    regenerated: true,
    expires_at: newExpiresAt,
  });

  const publicView = toPublicSessionView(updated);
  await publishSessionUpdate(updated.secure_session_token_hash, 'INVOICE_READY', publicView);

  return { session: publicView, invoiceDownloadToken: newRawInvoiceToken };
}

export async function cancelBillingSession(
  rawToken: string,
  reason?: string
): Promise<PublicBillingSessionView> {
  const session = await getRawSessionByToken(rawToken);
  if (!session) {
    throw new SessionApiError('Billing session not found.', 404, 'SESSION_NOT_FOUND');
  }

  if (
    session.status === 'PAID' ||
    session.status === 'INVOICE_READY' ||
    session.status === 'COMPLETED'
  ) {
    throw new SessionApiError(
      'Cannot cancel an already paid bill. Use Returns & Refunds instead.',
      409,
      'ALREADY_PAID'
    );
  }

  const updated = await persistSessionPatch(session, {
    status: 'CANCELLED',
    payment_upi_uri: null,
  });

  await appendSessionEvent(updated.id, 'BILL_CANCELLED', {
    reason: reason || 'Cancelled by cashier',
  });

  const publicView = toPublicSessionView(updated);
  await publishSessionUpdate(updated.secure_session_token_hash, 'BILL_CANCELLED', publicView);
  return publicView;
}

export async function getPublicInvoiceByToken(
  rawInvoiceToken: string
): Promise<PublicInvoiceDownloadView> {
  if (!rawInvoiceToken || rawInvoiceToken.length < 16) {
    throw new SessionApiError('Invalid invoice download link.', 404, 'INVALID_TOKEN');
  }

  const tokenHash = hashToken(rawInvoiceToken);
  const admin = getSupabaseAdmin();
  let record: StoredInvoiceToken | null = null;

  if (admin) {
    const { data, error } = await admin
      .from('invoice_access_tokens')
      .select('*')
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (error) {
      throw new SessionApiError('Unable to verify invoice token.', 500, 'DB_ERROR');
    }
    record = (data as StoredInvoiceToken) || null;
  } else {
    const state = loadLocalState();
    record = state.invoiceTokens[tokenHash] || null;
  }

  if (!record) {
    throw new SessionApiError(
      'Invoice link is invalid or does not exist.',
      404,
      'INVOICE_NOT_FOUND'
    );
  }

  if (record.revoked_at) {
    throw new SessionApiError(
      'This invoice QR code has been revoked by the store.',
      410,
      'TOKEN_REVOKED'
    );
  }

  if (new Date(record.expires_at).getTime() <= Date.now()) {
    throw new SessionApiError(
      'This invoice QR code has expired. Please request a fresh invoice link from the store.',
      410,
      'TOKEN_EXPIRED'
    );
  }

  // Strip internal DB IDs before returning public view
  const rawInv = record.invoice_snapshot;
  const sanitizedInvoice: Invoice = {
    ...rawInv,
    id: rawInv.invoice_number, // Never expose raw UUID
    store_id: 'BENZWELL',
    customer_id: undefined,
    cashier_id: undefined,
  };

  return {
    invoice: sanitizedInvoice,
    shop: record.shop_snapshot,
    expires_at: record.expires_at,
  };
}
