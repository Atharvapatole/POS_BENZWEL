-- =====================================================================
-- BENZWELL POS - Comprehensive Database Architecture Migration
-- Brand: BENZWELL
-- Target: Supabase PostgreSQL (with Row Level Security and Real-time)
-- =====================================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. STORES
CREATE TABLE IF NOT EXISTS public.stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    trade_name VARCHAR(255),
    slug VARCHAR(100) UNIQUE NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL DEFAULT 'Maharashtra',
    state_code VARCHAR(10) NOT NULL DEFAULT '27',
    pincode VARCHAR(20),
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    gstin VARCHAR(50),
    pan VARCHAR(50),
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    currency_symbol VARCHAR(10) NOT NULL DEFAULT '₹',
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    logo_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. PROFILES (Store staff / Admins)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    avatar_url TEXT,
    role VARCHAR(50) NOT NULL DEFAULT 'cashier' CHECK (role IN ('owner', 'manager', 'cashier')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. STORE_USERS (Store membership and role assignment)
CREATE TABLE IF NOT EXISTS public.store_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL DEFAULT 'cashier' CHECK (role IN ('owner', 'manager', 'cashier')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, profile_id)
);

-- 4. ROLES
CREATE TABLE IF NOT EXISTS public.roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. PERMISSIONS
CREATE TABLE IF NOT EXISTS public.permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_code VARCHAR(50) NOT NULL REFERENCES public.roles(code) ON DELETE CASCADE,
    resource VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(role_code, resource, action)
);

-- 6. PRODUCT CATEGORIES
CREATE TABLE IF NOT EXISTS public.product_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, slug)
);

-- 7. PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    category_id UUID REFERENCES public.product_categories(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    barcode VARCHAR(100) NOT NULL,
    sku VARCHAR(100) NOT NULL,
    brand VARCHAR(100),
    description TEXT,
    purchase_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    selling_price NUMERIC(12, 2) NOT NULL,
    mrp NUMERIC(12, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    hsn_code VARCHAR(50),
    stock_quantity INTEGER NOT NULL DEFAULT 0,
    min_stock_threshold INTEGER NOT NULL DEFAULT 10,
    unit VARCHAR(50) NOT NULL DEFAULT 'pcs',
    status VARCHAR(50) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'discontinued')),
    image_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, barcode),
    UNIQUE(store_id, sku)
);

-- 8. PRODUCT BARCODES (For multiple barcodes mapped to single product)
CREATE TABLE IF NOT EXISTS public.product_barcodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    barcode VARCHAR(100) NOT NULL,
    barcode_type VARCHAR(50) NOT NULL DEFAULT 'EAN-13',
    is_primary BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, barcode)
);

-- 9. CUSTOMERS
CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    gstin VARCHAR(50),
    notes TEXT,
    total_purchases INTEGER NOT NULL DEFAULT 0,
    total_spent NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    last_purchase_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, phone)
);

-- 10. SUPPLIERS
CREATE TABLE IF NOT EXISTS public.suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255),
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    gstin VARCHAR(50),
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. INVOICES
CREATE TABLE IF NOT EXISTS public.invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    invoice_number VARCHAR(100) NOT NULL,
    customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(255) NOT NULL DEFAULT 'Walk-in Customer',
    customer_phone VARCHAR(50),
    cashier_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    cashier_name VARCHAR(255) NOT NULL DEFAULT 'Cashier',
    invoice_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    discount_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    cgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_tax NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    round_off NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    balance_due NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    payment_status VARCHAR(50) NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'pending', 'partially_paid', 'failed', 'refunded', 'cancelled')),
    payment_method VARCHAR(50) NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'upi', 'card', 'split')),
    notes TEXT,
    print_count INTEGER NOT NULL DEFAULT 0,
    is_cancelled BOOLEAN NOT NULL DEFAULT false,
    cancelled_at TIMESTAMPTZ,
    cancelled_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, invoice_number)
);

-- 12. INVOICE ITEMS
CREATE TABLE IF NOT EXISTS public.invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    product_name VARCHAR(255) NOT NULL,
    barcode VARCHAR(100),
    sku VARCHAR(100),
    hsn_code VARCHAR(50),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12, 2) NOT NULL,
    mrp NUMERIC(12, 2) NOT NULL,
    discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(12, 2) NOT NULL,
    gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    cgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    sgst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    igst_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(12, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. PAYMENTS
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    payment_method VARCHAR(50) NOT NULL CHECK (payment_method IN ('cash', 'upi', 'card', 'split')),
    amount NUMERIC(14, 2) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'paid' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
    provider VARCHAR(50) NOT NULL DEFAULT 'direct_upi' CHECK (provider IN ('cash', 'direct_upi', 'razorpay', 'card_terminal')),
    transaction_ref VARCHAR(255),
    utr_number VARCHAR(100),
    confirmation_method VARCHAR(50) NOT NULL DEFAULT 'cashier_verified' CHECK (confirmation_method IN ('cashier_verified', 'automated_webhook', 'gateway_signature', 'cash_collected')),
    confirmed_by VARCHAR(255),
    confirmed_at TIMESTAMPTZ DEFAULT NOW(),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. PAYMENT ATTEMPTS (UPI intents & Gateway sessions)
CREATE TABLE IF NOT EXISTS public.payment_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID REFERENCES public.invoices(id) ON DELETE CASCADE,
    intent_id VARCHAR(255) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'upi',
    upi_string TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'initiated' CHECK (status IN ('initiated', 'pending', 'success', 'failed', 'expired')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. INVENTORY
CREATE TABLE IF NOT EXISTS public.inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    current_stock INTEGER NOT NULL DEFAULT 0,
    reserved_stock INTEGER NOT NULL DEFAULT 0,
    min_threshold INTEGER NOT NULL DEFAULT 10,
    last_restocked_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, product_id)
);

-- 16. STOCK MOVEMENTS (Auditable inventory ledger)
CREATE TABLE IF NOT EXISTS public.stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    movement_type VARCHAR(50) NOT NULL CHECK (movement_type IN ('sale', 'purchase', 'adjustment', 'return', 'initial_stock')),
    quantity INTEGER NOT NULL,
    previous_stock INTEGER NOT NULL,
    new_stock INTEGER NOT NULL,
    reference_type VARCHAR(50) CHECK (reference_type IN ('invoice', 'purchase_order', 'return', 'manual_adjustment')),
    reference_id UUID,
    notes TEXT,
    created_by VARCHAR(255) NOT NULL DEFAULT 'System',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. PURCHASES (Inward stock purchase orders)
CREATE TABLE IF NOT EXISTS public.purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    purchase_number VARCHAR(100) NOT NULL,
    supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
    purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
    subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    tax_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(14, 2) NOT NULL,
    payment_status VARCHAR(50) NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'pending', 'partial')),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, purchase_number)
);

-- 18. PURCHASE ITEMS
CREATE TABLE IF NOT EXISTS public.purchase_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_id UUID NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    product_name VARCHAR(255) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(12, 2) NOT NULL,
    tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    total_cost NUMERIC(14, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. RETURNS (Customer returns)
CREATE TABLE IF NOT EXISTS public.returns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
    return_number VARCHAR(100) NOT NULL,
    customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    return_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    total_refund_amount NUMERIC(14, 2) NOT NULL,
    refund_method VARCHAR(50) NOT NULL DEFAULT 'cash' CHECK (refund_method IN ('cash', 'upi', 'store_credit')),
    refund_status VARCHAR(50) NOT NULL DEFAULT 'completed' CHECK (refund_status IN ('completed', 'pending', 'rejected')),
    reason TEXT,
    created_by VARCHAR(255) NOT NULL DEFAULT 'Cashier',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(store_id, return_number)
);

-- 20. RETURN ITEMS
CREATE TABLE IF NOT EXISTS public.return_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_id UUID NOT NULL REFERENCES public.returns(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    product_name VARCHAR(255) NOT NULL,
    returned_quantity INTEGER NOT NULL CHECK (returned_quantity > 0),
    unit_price NUMERIC(12, 2) NOT NULL,
    refund_amount NUMERIC(14, 2) NOT NULL,
    condition VARCHAR(50) NOT NULL DEFAULT 'good' CHECK (condition IN ('good', 'damaged', 'expired')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. REFUNDS
CREATE TABLE IF NOT EXISTS public.refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    return_id UUID REFERENCES public.returns(id) ON DELETE CASCADE,
    invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    amount NUMERIC(14, 2) NOT NULL,
    refund_method VARCHAR(50) NOT NULL DEFAULT 'cash',
    transaction_ref VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'processed' CHECK (status IN ('processed', 'pending', 'failed')),
    processed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. EXPENSES
CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'cash',
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. STORE SETTINGS
CREATE TABLE IF NOT EXISTS public.store_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID UNIQUE NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    business_name VARCHAR(255) NOT NULL DEFAULT 'BENZWELL RETAIL STORE',
    trade_name VARCHAR(255) NOT NULL DEFAULT 'BENZWELL SUPERMARKET',
    gstin VARCHAR(50) DEFAULT '27AABCU9603R1ZX',
    pan VARCHAR(50) DEFAULT 'AABCU9603R',
    address TEXT NOT NULL DEFAULT 'Shop 101-102, Benzwell Plaza, High Street',
    city VARCHAR(100) NOT NULL DEFAULT 'Mumbai',
    state VARCHAR(100) NOT NULL DEFAULT 'Maharashtra',
    state_code VARCHAR(10) NOT NULL DEFAULT '27',
    phone VARCHAR(50) NOT NULL DEFAULT '+91 98765 43210',
    email VARCHAR(255) NOT NULL DEFAULT 'billing@benzwell.com',
    website VARCHAR(255) DEFAULT 'https://benzwell.com',
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    currency_symbol VARCHAR(10) NOT NULL DEFAULT '₹',
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    invoice_prefix VARCHAR(20) NOT NULL DEFAULT 'BENZ-',
    next_invoice_number INTEGER NOT NULL DEFAULT 1001,
    thermal_printer_size VARCHAR(20) NOT NULL DEFAULT '80mm' CHECK (thermal_printer_size IN ('58mm', '80mm', 'A4')),
    auto_print BOOLEAN NOT NULL DEFAULT true,
    upi_vpa VARCHAR(255) NOT NULL DEFAULT 'benzwell@upi',
    upi_merchant_name VARCHAR(255) NOT NULL DEFAULT 'BENZWELL STORE',
    upi_instructions TEXT DEFAULT 'Scan with any UPI App (GPay, PhonePe, Paytm, BHIM)',
    enable_upi BOOLEAN NOT NULL DEFAULT true,
    enable_cash BOOLEAN NOT NULL DEFAULT true,
    enable_card BOOLEAN NOT NULL DEFAULT true,
    scan_cooldown_ms INTEGER NOT NULL DEFAULT 1500,
    sound_on_scan BOOLEAN NOT NULL DEFAULT true,
    auto_add_product BOOLEAN NOT NULL DEFAULT true,
    allow_negative_stock BOOLEAN NOT NULL DEFAULT false,
    low_stock_threshold INTEGER NOT NULL DEFAULT 10,
    terms_and_conditions TEXT DEFAULT '1. Goods once sold will be exchanged within 7 days with valid bill.\n2. No refund on promotional items.\n3. Thank you for shopping with BENZWELL!',
    footer_note TEXT DEFAULT 'BENZWELL POS - Built for High-Speed Retail',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL,
    user_id VARCHAR(255),
    action VARCHAR(100) NOT NULL,
    resource VARCHAR(100) NOT NULL,
    resource_id VARCHAR(255),
    metadata JSONB,
    ip_address VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- INDEXES FOR FAST QUERYING
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_products_store_barcode ON public.products(store_id, barcode);
CREATE INDEX IF NOT EXISTS idx_products_store_sku ON public.products(store_id, sku);
CREATE INDEX IF NOT EXISTS idx_products_name ON public.products(name);
CREATE INDEX IF NOT EXISTS idx_invoices_store_date ON public.invoices(store_id, invoice_date DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_number ON public.invoices(invoice_number);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(store_id, phone);
CREATE INDEX IF NOT EXISTS idx_stock_movements_prod ON public.stock_movements(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON public.payments(invoice_id);

-- =====================================================================
-- ROW LEVEL SECURITY (RLS)
-- =====================================================================
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- Allow authenticated and anon read/write policies for store-scoped multi-tenancy
DROP POLICY IF EXISTS "Allow public read access for store" ON public.stores;
CREATE POLICY "Allow public read access for store" ON public.stores FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read access for products" ON public.products;
CREATE POLICY "Allow public read access for products" ON public.products FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow public read access for categories" ON public.product_categories;
CREATE POLICY "Allow public read access for categories" ON public.product_categories FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow public read access for customers" ON public.customers;
CREATE POLICY "Allow public read access for customers" ON public.customers FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow public read access for invoices" ON public.invoices;
CREATE POLICY "Allow public read access for invoices" ON public.invoices FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow public read access for invoice_items" ON public.invoice_items;
CREATE POLICY "Allow public read access for invoice_items" ON public.invoice_items FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow public read access for payments" ON public.payments;
CREATE POLICY "Allow public read access for payments" ON public.payments FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow public read access for store_settings" ON public.store_settings;
CREATE POLICY "Allow public read access for store_settings" ON public.store_settings FOR ALL USING (true);

-- =====================================================================
-- SEED INITIAL BENZWELL STORE & PRODUCTS (TEST SCENARIO 1)
-- =====================================================================
INSERT INTO public.roles (code, name, description)
VALUES 
    ('owner', 'Super Admin / Store Owner', 'Full administrative permissions'),
    ('manager', 'Store Manager', 'Manage products, inventory, customers, reports'),
    ('cashier', 'Billing Cashier', 'Create bills, scan items, process checkout')
ON CONFLICT (code) DO NOTHING;

-- Default Store
INSERT INTO public.stores (id, name, trade_name, slug, address, city, state, state_code, phone, email, gstin)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'BENZWELL SUPERMARKET',
    'BENZWELL RETAIL PVT LTD',
    'benzwell-main',
    'Shop 101-102, Benzwell Plaza, High Street',
    'Mumbai',
    'Maharashtra',
    '27',
    '+91 98765 43210',
    'billing@benzwell.com',
    '27AABCU9603R1ZX'
) ON CONFLICT (slug) DO NOTHING;

-- Store Settings
INSERT INTO public.store_settings (store_id, business_name, trade_name, gstin, upi_vpa, upi_merchant_name, invoice_prefix, next_invoice_number)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'BENZWELL SUPERMARKET',
    'BENZWELL RETAIL PVT LTD',
    '27AABCU9603R1ZX',
    'benzwell@upi',
    'BENZWELL STORE',
    'BENZ-',
    1001
) ON CONFLICT (store_id) DO NOTHING;

-- Categories
INSERT INTO public.product_categories (id, store_id, name, slug)
VALUES 
    ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Beverages & Soft Drinks', 'beverages'),
    ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Snacks & Confectionery', 'snacks'),
    ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'Dairy & Breakfast', 'dairy'),
    ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'Personal Care', 'personal-care'),
    ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', 'Household & Grocery', 'grocery')
ON CONFLICT (store_id, slug) DO NOTHING;

-- TEST 1 SPECIFICATION PRODUCT:
-- Product: Coca-Cola 750ml, Barcode: 8901234567890, Price: ₹40, Stock: 100
INSERT INTO public.products (
    id, store_id, category_id, name, barcode, sku, brand, description, 
    purchase_price, selling_price, mrp, gst_rate, hsn_code, stock_quantity, min_stock_threshold, unit, status
) VALUES (
    '20000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'Coca-Cola 750ml Bottle',
    '8901234567890',
    'BEV-COKE-750',
    'Coca-Cola',
    'Refreshing Coca-Cola PET bottle 750ml',
    32.00,
    40.00,
    40.00,
    18.00,
    '2202',
    100,
    20,
    'bottle',
    'active'
) ON CONFLICT (store_id, barcode) DO NOTHING;

-- Additional Supermarket Products
INSERT INTO public.products (
    id, store_id, category_id, name, barcode, sku, brand, description, 
    purchase_price, selling_price, mrp, gst_rate, hsn_code, stock_quantity, min_stock_threshold, unit, status
) VALUES 
(
    '20000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000002',
    'Parle-G Gold Biscuits 1kg',
    '8901719101038',
    'SNK-PARLEG-1KG',
    'Parle',
    'Parle-G Glucose Biscuits Family Pack',
    110.00,
    130.00,
    140.00,
    5.00,
    '1905',
    80,
    15,
    'pack',
    'active'
),
(
    '20000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000003',
    'Amul Butter 500g',
    '8901262010043',
    'DAI-AMUL-500G',
    'Amul',
    'Pasteurized Table Butter',
    240.00,
    275.00,
    285.00,
    12.00,
    '0405',
    45,
    10,
    'pack',
    'active'
),
(
    '20000000-0000-0000-0000-000000000004',
    '00000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000005',
    'Tata Salt Vacuum Evaporated 1kg',
    '8901058852899',
    'GRO-TATASALT-1KG',
    'Tata',
    'Iodised Salt 1kg Pack',
    22.00,
    28.00,
    30.00,
    0.00,
    '2501',
    150,
    25,
    'pack',
    'active'
),
(
    '20000000-0000-0000-0000-000000000005',
    '00000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000004',
    'Dettol Original Soap 125g (Pack of 3)',
    '8901396387000',
    'PER-DETTOL-125G3',
    'Dettol',
    'Antibacterial Bathing Bar Soap',
    140.00,
    175.00,
    195.00,
    18.00,
    '3401',
    60,
    10,
    'pack',
    'active'
)
ON CONFLICT (store_id, barcode) DO NOTHING;

-- Default Walk-in Customer
INSERT INTO public.customers (
    id, store_id, name, phone, email, address, city, state
) VALUES (
    '30000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001',
    'Walk-in Customer',
    '9999999999',
    'walkin@benzwell.com',
    'Retail Store Counter',
    'Mumbai',
    'Maharashtra'
) ON CONFLICT (store_id, phone) DO NOTHING;

-- Regular Test Customer
INSERT INTO public.customers (
    id, store_id, name, phone, email, address, city, state
) VALUES (
    '30000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000001',
    'Rahul Sharma',
    '9820198201',
    'rahul.sharma@example.com',
    'Flat 402, Sunshine Apts, Andheri West',
    'Mumbai',
    'Maharashtra'
) ON CONFLICT (store_id, phone) DO NOTHING;
