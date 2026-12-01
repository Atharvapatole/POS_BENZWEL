-- =====================================================================
-- BENZWELL POS - Customer Live Screen & QR Checkout Migration
-- Preserves all existing tables and data. Adds dual-screen billing
-- sessions, real-time event audit, payment verifications, and
-- expiring invoice access tokens.
-- =====================================================================

-- 1. BILLING SESSIONS
CREATE TABLE IF NOT EXISTS public.billing_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    secure_session_token_hash TEXT UNIQUE NOT NULL,
    session_code VARCHAR(32) NOT NULL,
    sale_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
    status VARCHAR(40) NOT NULL DEFAULT 'CREATED' CHECK (
        status IN (
            'CREATED',
            'CUSTOMER_CONNECTED',
            'BILLING_IN_PROGRESS',
            'CHECKOUT_REQUESTED',
            'CHECKOUT_APPROVED',
            'PAYMENT_PENDING',
            'PAID',
            'INVOICE_READY',
            'COMPLETED',
            'CANCELLED',
            'EXPIRED'
        )
    ),
    customer_device_connected BOOLEAN NOT NULL DEFAULT false,
    customer_client_id TEXT,
    customer_name VARCHAR(255) NOT NULL DEFAULT 'Walk-in Customer',
    customer_phone VARCHAR(50),
    shop_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    cart_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_tax NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    additional_charges NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    round_off NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    invoice_number VARCHAR(100) NOT NULL DEFAULT '',
    payment_qr_version INTEGER NOT NULL DEFAULT 0,
    payment_upi_uri TEXT,
    upi_vpa VARCHAR(255),
    upi_merchant_name VARCHAR(255),
    upi_instructions TEXT,
    payment_method VARCHAR(50),
    utr_reference VARCHAR(120),
    payment_verified_at TIMESTAMPTZ,
    created_by VARCHAR(255) NOT NULL DEFAULT 'Cashier',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '4 hours')
);

-- 2. BILLING SESSION EVENTS (Audit & Real-time Event Trail)
CREATE TABLE IF NOT EXISTS public.billing_session_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.billing_sessions(id) ON DELETE CASCADE,
    event_type VARCHAR(60) NOT NULL CHECK (
        event_type IN (
            'CUSTOMER_CONNECTED',
            'CUSTOMER_DISCONNECTED',
            'CART_UPDATED',
            'PRODUCT_ADDED',
            'PRODUCT_REMOVED',
            'QUANTITY_UPDATED',
            'TOTAL_UPDATED',
            'CHECKOUT_REQUESTED',
            'CHECKOUT_APPROVED',
            'CHECKOUT_REJECTED',
            'PAYMENT_QR_GENERATED',
            'PAYMENT_QR_INVALIDATED',
            'PAYMENT_CONFIRMED',
            'INVOICE_READY',
            'BILL_CANCELLED',
            'SESSION_EXPIRED'
        )
    ),
    event_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PAYMENT VERIFICATIONS (Authoritative Manual & Gateway Records)
CREATE TABLE IF NOT EXISTS public.payment_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    session_id UUID NOT NULL REFERENCES public.billing_sessions(id) ON DELETE CASCADE,
    payment_method VARCHAR(50) NOT NULL CHECK (payment_method IN ('cash', 'upi', 'card', 'split')),
    amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
    utr_reference VARCHAR(120),
    verification_status VARCHAR(40) NOT NULL DEFAULT 'verified' CHECK (
        verification_status IN ('pending', 'verified', 'rejected')
    ),
    verified_by VARCHAR(255) NOT NULL,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(session_id)
);

-- 4. INVOICE ACCESS TOKENS (Expiring Unguessable Tokens for Customer PDF QR)
CREATE TABLE IF NOT EXISTS public.invoice_access_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE CASCADE,
    session_id UUID REFERENCES public.billing_sessions(id) ON DELETE SET NULL,
    token_hash TEXT UNIQUE NOT NULL,
    invoice_snapshot JSONB NOT NULL,
    shop_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ
);

-- =====================================================================
-- INDEXES
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_billing_sessions_token_hash
    ON public.billing_sessions(secure_session_token_hash);

CREATE INDEX IF NOT EXISTS idx_billing_sessions_store_status
    ON public.billing_sessions(store_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_billing_session_events_session
    ON public.billing_session_events(session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_verifications_session
    ON public.payment_verifications(session_id);

CREATE INDEX IF NOT EXISTS idx_invoice_access_tokens_hash
    ON public.invoice_access_tokens(token_hash)
    WHERE revoked_at IS NULL;

-- =====================================================================
-- ROW LEVEL SECURITY (STRICT SERVER-MEDIATED ACCESS)
-- Prevent direct anonymous reads/writes so customers cannot enumerate
-- other sessions or invoices. All customer/POS API operations run via
-- authenticated Next.js API Route Handlers using SUPABASE_SERVICE_ROLE_KEY.
-- =====================================================================
ALTER TABLE public.billing_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_session_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_access_tokens ENABLE ROW LEVEL SECURITY;

-- Deny direct public access; service_role bypasses RLS automatically
DROP POLICY IF EXISTS "Deny anon billing_sessions" ON public.billing_sessions;
CREATE POLICY "Deny anon billing_sessions"
    ON public.billing_sessions FOR ALL
    TO anon
    USING (false)
    WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon billing_session_events" ON public.billing_session_events;
CREATE POLICY "Deny anon billing_session_events"
    ON public.billing_session_events FOR ALL
    TO anon
    USING (false)
    WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon payment_verifications" ON public.payment_verifications;
CREATE POLICY "Deny anon payment_verifications"
    ON public.payment_verifications FOR ALL
    TO anon
    USING (false)
    WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon invoice_access_tokens" ON public.invoice_access_tokens;
CREATE POLICY "Deny anon invoice_access_tokens"
    ON public.invoice_access_tokens FOR ALL
    TO anon
    USING (false)
    WITH CHECK (false);
