-- =====================================================================
-- BENZWELL POS - Permanent Customer Display Migration
-- Non-destructive upgrade: preserves all existing tables and data.
-- Adds single active display pointer per store + expanded event types.
-- =====================================================================

-- 1. Add lifecycle columns to billing_sessions
ALTER TABLE public.billing_sessions
    ADD COLUMN IF NOT EXISTS is_frozen BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- 2. Single Permanent Customer Display Registry (one active display per store)
CREATE TABLE IF NOT EXISTS public.store_active_displays (
    store_id UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
    active_session_id UUID REFERENCES public.billing_sessions(id) ON DELETE SET NULL,
    auto_reset_seconds INTEGER NOT NULL DEFAULT 120,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed pointer for default store if it exists
INSERT INTO public.store_active_displays (store_id, active_session_id, auto_reset_seconds)
SELECT id, NULL, 120 FROM public.stores
ON CONFLICT (store_id) DO NOTHING;

-- 3. Expand billing_session_events event_type check constraint safely
ALTER TABLE public.billing_session_events
    DROP CONSTRAINT IF EXISTS billing_session_events_event_type_check;

ALTER TABLE public.billing_session_events
    ADD CONSTRAINT billing_session_events_event_type_check CHECK (
        event_type IN (
            'BILL_STARTED',
            'CUSTOMER_CONNECTED',
            'CUSTOMER_DISCONNECTED',
            'CART_UPDATED',
            'PRODUCT_ADDED',
            'PRODUCT_REMOVED',
            'QUANTITY_UPDATED',
            'QUANTITY_CHANGED',
            'TOTAL_UPDATED',
            'CHECKOUT_REQUESTED',
            'CHECKOUT_STARTED',
            'CHECKOUT_APPROVED',
            'CHECKOUT_REJECTED',
            'PAYMENT_QR_GENERATED',
            'PAYMENT_QR_UPDATED',
            'PAYMENT_QR_INVALIDATED',
            'PAYMENT_CANCELLED',
            'PAYMENT_CONFIRMED',
            'INVOICE_READY',
            'BILL_COMPLETED',
            'DISPLAY_RESET',
            'BILL_CANCELLED',
            'SESSION_EXPIRED'
        )
    );

-- 4. Strict RLS on store_active_displays (server-mediated via service_role)
ALTER TABLE public.store_active_displays ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny anon store_active_displays" ON public.store_active_displays;
CREATE POLICY "Deny anon store_active_displays"
    ON public.store_active_displays FOR ALL
    TO anon
    USING (false)
    WITH CHECK (false);
