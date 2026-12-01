-- =====================================================================
-- BENZWELL POS - GOD LEVEL UPGRADE MIGRATION
-- Preserves all existing tables and data. Adds Loyalty, Promotions,
-- Multi-Store Transfers, Hardware Device Centre, WhatsApp Logs,
-- Fraud/Anomaly Detection, Notifications, AI Logs, and Analytics Fields.
-- =====================================================================

-- 1. Extend existing tables safely
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS lead_time_days INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN IF NOT EXISTS safety_stock INTEGER NOT NULL DEFAULT 10,
    ADD COLUMN IF NOT EXISTS reorder_quantity INTEGER NOT NULL DEFAULT 50;

ALTER TABLE public.customers
    ADD COLUMN IF NOT EXISTS loyalty_points INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS loyalty_tier VARCHAR(30) NOT NULL DEFAULT 'bronze' CHECK (loyalty_tier IN ('bronze', 'silver', 'gold', 'platinum')),
    ADD COLUMN IF NOT EXISTS date_of_birth DATE,
    ADD COLUMN IF NOT EXISTS whatsapp_consent BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS birthday_consent BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS visit_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.store_settings
    ADD COLUMN IF NOT EXISTS points_per_rupee NUMERIC(6, 2) NOT NULL DEFAULT 0.10,
    ADD COLUMN IF NOT EXISTS point_value_inr NUMERIC(6, 2) NOT NULL DEFAULT 1.00,
    ADD COLUMN IF NOT EXISTS min_redemption_points INTEGER NOT NULL DEFAULT 50,
    ADD COLUMN IF NOT EXISTS loyalty_expiry_days INTEGER NOT NULL DEFAULT 365,
    ADD COLUMN IF NOT EXISTS max_cashier_discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
    ADD COLUMN IF NOT EXISTS promo_banners JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS idle_welcome_note TEXT DEFAULT 'Ask our counter staff about today''s special combo offers!';

ALTER TABLE public.invoices
    ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(80),
    ADD COLUMN IF NOT EXISTS loyalty_points_earned INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS loyalty_points_redeemed INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS loyalty_discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00;

-- 2. LOYALTY TRANSACTIONS (Idempotent earn/redeem/reversal ledger)
CREATE TABLE IF NOT EXISTS public.loyalty_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    tx_type VARCHAR(30) NOT NULL CHECK (tx_type IN ('earn', 'redeem', 'reversal', 'bonus', 'expired')),
    points INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    idempotency_key VARCHAR(150) UNIQUE,
    description TEXT,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PROMOTIONS & DISCOUNTS ENGINE
CREATE TABLE IF NOT EXISTS public.promotions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    promo_type VARCHAR(40) NOT NULL CHECK (promo_type IN ('percentage', 'fixed_amount', 'bogo', 'min_purchase', 'loyalty_tier')),
    scope VARCHAR(40) NOT NULL DEFAULT 'cart' CHECK (scope IN ('cart', 'product', 'category', 'customer_tier')),
    target_id VARCHAR(120),
    coupon_code VARCHAR(80),
    discount_value NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    buy_qty INTEGER DEFAULT 1,
    get_qty INTEGER DEFAULT 1,
    min_purchase_amount NUMERIC(12, 2) DEFAULT 0.00,
    max_discount_amount NUMERIC(12, 2),
    stackable BOOLEAN NOT NULL DEFAULT false,
    priority INTEGER NOT NULL DEFAULT 10,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. MULTI-STORE TRANSFERS
CREATE TABLE IF NOT EXISTS public.store_transfers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_number VARCHAR(100) UNIQUE NOT NULL,
    from_store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
    to_store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
    status VARCHAR(30) NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'in_transit', 'completed', 'cancelled')),
    notes TEXT,
    created_by VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.store_transfer_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transfer_id UUID NOT NULL REFERENCES public.store_transfers(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    product_name VARCHAR(255) NOT NULL,
    barcode VARCHAR(100),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. HARDWARE DEVICE CENTRE
CREATE TABLE IF NOT EXISTS public.hardware_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    device_type VARCHAR(50) NOT NULL CHECK (
        device_type IN ('usb_scanner', 'bluetooth_scanner', 'thermal_printer', 'label_printer', 'weighing_scale', 'cash_drawer', 'customer_display', 'rfid_reader')
    ),
    connection_mode VARCHAR(50) NOT NULL DEFAULT 'browser_hid' CHECK (
        connection_mode IN ('keyboard_wedge', 'web_usb', 'web_serial', 'web_hid', 'network_websocket', 'local_connector', 'browser_print')
    ),
    status VARCHAR(30) NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error')),
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    last_connected_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. WHATSAPP RECEIPT DELIVERY LOGS
CREATE TABLE IF NOT EXISTS public.whatsapp_receipt_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
    invoice_number VARCHAR(100),
    recipient_phone VARCHAR(50) NOT NULL,
    customer_consent BOOLEAN NOT NULL DEFAULT false,
    template_name VARCHAR(120) NOT NULL DEFAULT 'benzwell_invoice_receipt',
    delivery_status VARCHAR(30) NOT NULL DEFAULT 'queued' CHECK (delivery_status IN ('queued', 'sent', 'delivered', 'failed', 'fallback_link')),
    provider_message_id VARCHAR(255),
    retry_count INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. FRAUD / ANOMALY ALERTS (Reviewable anomalies)
CREATE TABLE IF NOT EXISTS public.anomaly_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
    category VARCHAR(60) NOT NULL CHECK (
        category IN ('unusual_discount', 'bill_cancellation', 'repeated_refund', 'repeated_reprint', 'manual_price_change', 'unusual_stock_adjustment', 'failed_payment', 'login_failure')
    ),
    severity VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
    actor_name VARCHAR(255),
    actor_role VARCHAR(50),
    reference_type VARCHAR(50),
    reference_id VARCHAR(150),
    previous_value TEXT,
    new_value TEXT,
    summary TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
    reviewed_by VARCHAR(255),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. IN-APP NOTIFICATION CENTRE
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical', 'success')),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    action_href VARCHAR(255),
    target_roles TEXT[] NOT NULL DEFAULT ARRAY['owner', 'manager'],
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. AI QUERY AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.ai_query_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
    user_role VARCHAR(50) NOT NULL,
    question TEXT NOT NULL,
    provider VARCHAR(50) NOT NULL,
    response_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- INDEXES
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_loyalty_tx_customer ON public.loyalty_transactions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_promotions_store_active ON public.promotions(store_id, is_active);
CREATE INDEX IF NOT EXISTS idx_anomaly_alerts_store ON public.anomaly_alerts(store_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_store_read ON public.notifications(store_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_invoice ON public.whatsapp_receipt_logs(invoice_number, created_at DESC);

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
ALTER TABLE public.loyalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_transfer_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hardware_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_receipt_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anomaly_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_query_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow promotions read" ON public.promotions;
CREATE POLICY "Allow promotions read" ON public.promotions FOR SELECT USING (true);

DROP POLICY IF EXISTS "Deny anon whatsapp logs" ON public.whatsapp_receipt_logs;
CREATE POLICY "Deny anon whatsapp logs" ON public.whatsapp_receipt_logs FOR ALL TO anon USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon anomaly alerts" ON public.anomaly_alerts;
CREATE POLICY "Deny anon anomaly alerts" ON public.anomaly_alerts FOR ALL TO anon USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Deny anon ai logs" ON public.ai_query_logs;
CREATE POLICY "Deny anon ai logs" ON public.ai_query_logs FOR ALL TO anon USING (false) WITH CHECK (false);
