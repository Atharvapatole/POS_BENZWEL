'use client';

// =====================================================================
// BENZWELL POS - High-Performance Reactive Store & Persistence Layer
// Handles online-first operations with full offline capability
// =====================================================================

import { 
  Store, 
  StoreSettings, 
  Profile, 
  Product, 
  ProductCategory, 
  Customer, 
  Invoice, 
  Payment, 
  StockMovement, 
  Supplier, 
  Purchase, 
  ReturnOrder, 
  AuditLog, 
  UserRole,
  LoyaltyTransaction,
  LoyaltyTier,
  Promotion,
  StoreTransfer,
  HardwareDevice,
  WhatsAppReceiptLog,
  AnomalyAlert,
  AppNotification,
  OperatingExpense
} from '@/types';
import { soundManager } from '@/lib/utils/sound';

// Key identifiers
const STORAGE_PREFIX = 'BENZWELL_POS_';
const KEYS = {
  STORE: `${STORAGE_PREFIX}STORE`,
  STORES: `${STORAGE_PREFIX}STORES`,
  ACTIVE_STORE_ID: `${STORAGE_PREFIX}ACTIVE_STORE_ID`,
  SETTINGS: `${STORAGE_PREFIX}SETTINGS`,
  PROFILE: `${STORAGE_PREFIX}PROFILE`,
  PRODUCTS: `${STORAGE_PREFIX}PRODUCTS`,
  CATEGORIES: `${STORAGE_PREFIX}CATEGORIES`,
  CUSTOMERS: `${STORAGE_PREFIX}CUSTOMERS`,
  INVOICES: `${STORAGE_PREFIX}INVOICES`,
  PAYMENTS: `${STORAGE_PREFIX}PAYMENTS`,
  STOCK_MOVEMENTS: `${STORAGE_PREFIX}MOVEMENTS`,
  SUPPLIERS: `${STORAGE_PREFIX}SUPPLIERS`,
  PURCHASES: `${STORAGE_PREFIX}PURCHASES`,
  RETURNS: `${STORAGE_PREFIX}RETURNS`,
  AUDIT_LOGS: `${STORAGE_PREFIX}AUDIT_LOGS`,
  LOYALTY_TX: `${STORAGE_PREFIX}LOYALTY_TX`,
  PROMOTIONS: `${STORAGE_PREFIX}PROMOTIONS`,
  TRANSFERS: `${STORAGE_PREFIX}TRANSFERS`,
  DEVICES: `${STORAGE_PREFIX}DEVICES`,
  WHATSAPP_LOGS: `${STORAGE_PREFIX}WHATSAPP_LOGS`,
  ANOMALIES: `${STORAGE_PREFIX}ANOMALIES`,
  NOTIFICATIONS: `${STORAGE_PREFIX}NOTIFICATIONS`,
  EXPENSES: `${STORAGE_PREFIX}EXPENSES`,
};

// Initial Seed Data matching prompt specifications
export const DEFAULT_STORE: Store = {
  id: '00000000-0000-0000-0000-000000000001',
  name: 'BENZWELL SUPERMARKET',
  trade_name: 'BENZWELL RETAIL PVT LTD',
  slug: 'benzwell-main',
  address: 'Shop 101-102, Benzwell Plaza, High Street',
  city: 'Mumbai',
  state: 'Maharashtra',
  state_code: '27',
  pincode: '400001',
  phone: '+91 98765 43210',
  email: 'billing@benzwell.com',
  gstin: '27AABCU9603R1ZX',
  pan: 'AABCU9603R',
  currency: 'INR',
  currency_symbol: '₹',
  timezone: 'Asia/Kolkata',
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const DEFAULT_SETTINGS: StoreSettings = {
  id: '00000000-0000-0000-0000-000000000002',
  store_id: DEFAULT_STORE.id,
  business_name: 'BENZWELL SUPERMARKET',
  trade_name: 'BENZWELL RETAIL PVT LTD',
  gstin: '27AABCU9603R1ZX',
  pan: 'AABCU9603R',
  address: 'Shop 101-102, Benzwell Plaza, High Street',
  city: 'Mumbai',
  state: 'Maharashtra',
  state_code: '27',
  phone: '+91 98765 43210',
  email: 'billing@benzwell.com',
  website: 'https://benzwell.com',
  currency: 'INR',
  currency_symbol: '₹',
  timezone: 'Asia/Kolkata',
  invoice_prefix: 'BENZ-',
  next_invoice_number: 1001,
  thermal_printer_size: '80mm',
  auto_print: true,
  upi_vpa: 'benzwell@upi',
  upi_merchant_name: 'BENZWELL STORE',
  upi_instructions: 'Scan with any UPI App (GPay, PhonePe, Paytm, BHIM)',
  enable_upi: true,
  enable_cash: true,
  enable_card: true,
  scan_cooldown_ms: 1500,
  sound_on_scan: true,
  auto_add_product: true,
  allow_negative_stock: false,
  low_stock_threshold: 10,
  terms_and_conditions: '1. Goods once sold will be exchanged within 7 days with original invoice.\n2. In case of issues, contact support@benzwell.com.\n3. Thank you for shopping with BENZWELL!',
  footer_note: 'BENZWELL POS - Built for Speed & Reliability',
  points_per_rupee: 0.1,
  point_value_inr: 1,
  min_redemption_points: 50,
  loyalty_expiry_days: 365,
  max_cashier_discount_pct: 10,
  promo_banners: [
    {
      id: 'banner-1',
      title: 'Welcome to BENZWELL Supermarket',
      subtitle: 'Earn Loyalty Points on every ₹100 spent! Ask cashier to link your mobile.',
      badge: 'LOYALTY REWARDS',
      active: true,
    },
    {
      id: 'banner-2',
      title: 'Instant UPI & Digital Bills',
      subtitle: 'Scan & Pay via any UPI app and download your tax invoice directly to your phone.',
      badge: 'FAST CHECKOUT',
      active: true,
    },
  ],
  idle_welcome_note: 'Ask our counter staff about today’s special combo offers!',
  updated_at: new Date().toISOString(),
};

export const DEFAULT_PROFILE: Profile = {
  id: 'user-owner-001',
  full_name: 'Store Owner (Admin)',
  email: 'owner@benzwell.com',
  phone: '+91 98765 00001',
  role: 'owner',
  is_active: true,
  created_at: new Date().toISOString(),
};

const DEFAULT_CATEGORIES: ProductCategory[] = [
  { id: 'cat-1', store_id: DEFAULT_STORE.id, name: 'Beverages & Soft Drinks', slug: 'beverages', is_active: true, created_at: new Date().toISOString() },
  { id: 'cat-2', store_id: DEFAULT_STORE.id, name: 'Snacks & Biscuits', slug: 'snacks', is_active: true, created_at: new Date().toISOString() },
  { id: 'cat-3', store_id: DEFAULT_STORE.id, name: 'Dairy & Breakfast', slug: 'dairy', is_active: true, created_at: new Date().toISOString() },
  { id: 'cat-4', store_id: DEFAULT_STORE.id, name: 'Personal Care', slug: 'personal-care', is_active: true, created_at: new Date().toISOString() },
  { id: 'cat-5', store_id: DEFAULT_STORE.id, name: 'Household & Staples', slug: 'staples', is_active: true, created_at: new Date().toISOString() },
];

// MANDATORY TEST 1 PRODUCT:
// Barcode: 8901234567890, Price: ₹40, Stock: 100
export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 'prod-001',
    store_id: DEFAULT_STORE.id,
    category_id: 'cat-1',
    name: 'Coca-Cola 750ml Bottle',
    barcode: '8901234567890',
    sku: 'BEV-COKE-750',
    brand: 'Coca-Cola',
    description: 'Refreshing Coca-Cola PET bottle 750ml',
    purchase_price: 32,
    selling_price: 40,
    mrp: 40,
    gst_rate: 18,
    hsn_code: '2202',
    stock_quantity: 100,
    min_stock_threshold: 20,
    unit: 'bottle',
    status: 'active',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'prod-002',
    store_id: DEFAULT_STORE.id,
    category_id: 'cat-2',
    name: 'Parle-G Gold Biscuits 1kg',
    barcode: '8901719101038',
    sku: 'SNK-PARLEG-1KG',
    brand: 'Parle',
    description: 'Parle-G Glucose Biscuits Family Pack',
    purchase_price: 110,
    selling_price: 130,
    mrp: 140,
    gst_rate: 5,
    hsn_code: '1905',
    stock_quantity: 80,
    min_stock_threshold: 15,
    unit: 'pack',
    status: 'active',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'prod-003',
    store_id: DEFAULT_STORE.id,
    category_id: 'cat-3',
    name: 'Amul Butter 500g',
    barcode: '8901262010043',
    sku: 'DAI-AMUL-500G',
    brand: 'Amul',
    description: 'Pasteurized Table Butter',
    purchase_price: 240,
    selling_price: 275,
    mrp: 285,
    gst_rate: 12,
    hsn_code: '0405',
    stock_quantity: 45,
    min_stock_threshold: 10,
    unit: 'pack',
    status: 'active',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'prod-004',
    store_id: DEFAULT_STORE.id,
    category_id: 'cat-5',
    name: 'Tata Salt Vacuum Evaporated 1kg',
    barcode: '8901058852899',
    sku: 'GRO-TATASALT-1KG',
    brand: 'Tata',
    description: 'Iodised Salt 1kg Pack',
    purchase_price: 22,
    selling_price: 28,
    mrp: 30,
    gst_rate: 0,
    hsn_code: '2501',
    stock_quantity: 150,
    min_stock_threshold: 25,
    unit: 'pack',
    status: 'active',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'prod-005',
    store_id: DEFAULT_STORE.id,
    category_id: 'cat-4',
    name: 'Dettol Original Soap 125g (Pack of 3)',
    barcode: '8901396387000',
    sku: 'PER-DETTOL-125G3',
    brand: 'Dettol',
    description: 'Antibacterial Bathing Bar Soap',
    purchase_price: 140,
    selling_price: 175,
    mrp: 195,
    gst_rate: 18,
    hsn_code: '3401',
    stock_quantity: 60,
    min_stock_threshold: 10,
    unit: 'pack',
    status: 'active',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const DEFAULT_CUSTOMERS: Customer[] = [
  {
    id: 'cust-walkin',
    store_id: DEFAULT_STORE.id,
    name: 'Walk-in Customer',
    phone: '9999999999',
    email: 'walkin@benzwell.com',
    city: 'Mumbai',
    state: 'Maharashtra',
    total_purchases: 0,
    total_spent: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'cust-002',
    store_id: DEFAULT_STORE.id,
    name: 'Rahul Sharma',
    phone: '9820198201',
    email: 'rahul.sharma@example.com',
    address: 'Flat 402, Sunshine Apts, Andheri West',
    city: 'Mumbai',
    state: 'Maharashtra',
    total_purchases: 2,
    total_spent: 1250,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'cust-003',
    store_id: DEFAULT_STORE.id,
    name: 'Priya Patel',
    phone: '9833456789',
    email: 'priya.patel@example.com',
    address: 'B-14, Green Valley, Borivali',
    city: 'Mumbai',
    state: 'Maharashtra',
    total_purchases: 1,
    total_spent: 850,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const DEFAULT_SUPPLIERS: Supplier[] = [
  {
    id: 'supp-001',
    store_id: DEFAULT_STORE.id,
    name: 'Hindustan Coca-Cola Beverages Pvt Ltd',
    contact_person: 'Sanjay Deshmukh',
    phone: '+91 98210 11223',
    email: 'orders@hccb.co.in',
    city: 'Mumbai',
    state: 'Maharashtra',
    gstin: '27AAACH0001M1Z1',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'supp-002',
    store_id: DEFAULT_STORE.id,
    name: 'Amul Dairy Federation',
    contact_person: 'Vikram Joshi',
    phone: '+91 98220 33445',
    email: 'supply@amuldairy.com',
    city: 'Anand',
    state: 'Gujarat',
    gstin: '24AAACA0002N1Z2',
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const DEFAULT_PROMOTIONS: Promotion[] = [
  {
    id: 'promo-welcome5',
    name: 'Welcome 5% Off (Code: WELCOME5)',
    promo_type: 'percentage',
    scope: 'cart',
    coupon_code: 'WELCOME5',
    discount_value: 5,
    min_purchase_amount: 100,
    max_discount_amount: 200,
    stackable: false,
    priority: 1,
    is_active: true,
    created_at: new Date().toISOString(),
  },
  {
    id: 'promo-bev-bogo',
    name: 'Beverages Buy 2 Get 1 Free',
    promo_type: 'bogo',
    scope: 'category',
    target_id: 'cat-1',
    discount_value: 0,
    buy_qty: 2,
    get_qty: 1,
    stackable: true,
    priority: 5,
    is_active: false,
    created_at: new Date().toISOString(),
  },
  {
    id: 'promo-gold10',
    name: 'Gold & Platinum Tier 5% Reward',
    promo_type: 'loyalty_tier',
    scope: 'customer_tier',
    target_id: 'gold',
    discount_value: 5,
    max_discount_amount: 300,
    stackable: false,
    priority: 3,
    is_active: true,
    created_at: new Date().toISOString(),
  },
];

const DEFAULT_DEVICES: HardwareDevice[] = [
  {
    id: 'dev-scanner-1',
    store_id: DEFAULT_STORE.id,
    name: 'USB Barcode Scanner (Keyboard Wedge)',
    device_type: 'usb_scanner',
    connection_mode: 'keyboard_wedge',
    status: 'connected',
    config: { enterSuffix: true, minLength: 4 },
    last_connected_at: new Date().toISOString(),
    notes: 'Active automatically on /billing barcode input field',
    created_at: new Date().toISOString(),
  },
  {
    id: 'dev-display-1',
    store_id: DEFAULT_STORE.id,
    name: 'Permanent Counter Customer Display',
    device_type: 'customer_display',
    connection_mode: 'network_websocket',
    status: 'connected',
    config: { route: '/customer-screen', storeSlug: 'benzwell-main' },
    last_connected_at: new Date().toISOString(),
    notes: 'Synced in real time via SSE & Supabase Realtime',
    created_at: new Date().toISOString(),
  },
  {
    id: 'dev-printer-1',
    store_id: DEFAULT_STORE.id,
    name: 'Thermal Receipt Printer (80mm)',
    device_type: 'thermal_printer',
    connection_mode: 'browser_print',
    status: 'connected',
    config: { paperWidth: '80mm', autoCut: true },
    last_connected_at: new Date().toISOString(),
    notes: 'Browser print CSS or Local ESC/POS Bridge ws://127.0.0.1:9100',
    created_at: new Date().toISOString(),
  },
];

function computeLoyaltyTier(totalSpent: number): LoyaltyTier {
  if (totalSpent >= 50000) return 'platinum';
  if (totalSpent >= 15000) return 'gold';
  if (totalSpent >= 5000) return 'silver';
  return 'bronze';
}

// In-Memory & LocalStorage Synchronizer
class BenzwellStorage {
  private listeners: Set<() => void> = new Set();

  private get<T>(key: string, fallback: T): T {
    if (typeof window === 'undefined') return fallback;
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : fallback;
    } catch {
      return fallback;
    }
  }

  private set<T>(key: string, value: T): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
      this.notify();
    } catch (e) {
      console.error('Storage write error:', e);
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((cb) => cb());
  }

  // --- STORE & SETTINGS ---
  getStore(): Store {
    return this.get(KEYS.STORE, DEFAULT_STORE);
  }

  getSettings(): StoreSettings {
    return this.get(KEYS.SETTINGS, DEFAULT_SETTINGS);
  }

  updateSettings(updates: Partial<StoreSettings>): StoreSettings {
    const current = this.getSettings();
    const updated = { ...current, ...updates, updated_at: new Date().toISOString() };
    this.set(KEYS.SETTINGS, updated);
    this.addAuditLog('update', 'store_settings', updated.id, updates);
    return updated;
  }

  // --- USER PROFILE & ROLE ---
  getProfile(): Profile {
    return this.get(KEYS.PROFILE, DEFAULT_PROFILE);
  }

  setProfileRole(role: UserRole): Profile {
    const profile = this.getProfile();
    const names: Record<UserRole, string> = {
      owner: 'Store Owner (Admin)',
      manager: 'Rajesh Verma (Manager)',
      cashier: 'Amit Kadam (Cashier)',
    };
    const updated: Profile = {
      ...profile,
      role,
      full_name: names[role],
    };
    this.set(KEYS.PROFILE, updated);
    return updated;
  }

  // --- PRODUCTS ---
  getProducts(): Product[] {
    return this.get(KEYS.PRODUCTS, DEFAULT_PRODUCTS);
  }

  getProductById(id: string): Product | undefined {
    return this.getProducts().find((p) => p.id === id);
  }

  getProductByBarcode(barcode: string): Product | undefined {
    const trimmed = barcode.trim();
    return this.getProducts().find((p) => p.barcode === trimmed);
  }

  addProduct(productData: Omit<Product, 'id' | 'store_id' | 'created_at' | 'updated_at'>): Product {
    const products = this.getProducts();
    const store = this.getStore();
    const newProduct: Product = {
      ...productData,
      id: `prod-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      store_id: store.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    products.push(newProduct);
    this.set(KEYS.PRODUCTS, products);

    // Initial stock movement
    if (newProduct.stock_quantity > 0) {
      this.recordStockMovement({
        product_id: newProduct.id,
        product_name: newProduct.name,
        movement_type: 'initial_stock',
        quantity: newProduct.stock_quantity,
        previous_stock: 0,
        new_stock: newProduct.stock_quantity,
        notes: 'Initial inventory entry upon product creation',
        created_by: this.getProfile().full_name,
      });
    }

    this.addAuditLog('create', 'product', newProduct.id, { name: newProduct.name, barcode: newProduct.barcode });
    return newProduct;
  }

  updateProduct(id: string, updates: Partial<Product>): Product | null {
    const products = this.getProducts();
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const oldProduct = products[idx];
    const updated: Product = {
      ...oldProduct,
      ...updates,
      updated_at: new Date().toISOString(),
    };

    // If stock adjusted manually
    if (updates.stock_quantity !== undefined && updates.stock_quantity !== oldProduct.stock_quantity) {
      const diff = updates.stock_quantity - oldProduct.stock_quantity;
      this.recordStockMovement({
        product_id: updated.id,
        product_name: updated.name,
        movement_type: 'adjustment',
        quantity: diff,
        previous_stock: oldProduct.stock_quantity,
        new_stock: updates.stock_quantity,
        notes: 'Manual inventory adjustment',
        created_by: this.getProfile().full_name,
      });

      if (Math.abs(diff) >= 25) {
        this.addAnomalyAlert({
          category: 'unusual_stock_adjustment',
          severity: Math.abs(diff) >= 100 ? 'high' : 'medium',
          reference_type: 'product',
          reference_id: updated.name,
          previous_value: `${oldProduct.stock_quantity} ${oldProduct.unit}`,
          new_value: `${updates.stock_quantity} ${updated.unit}`,
          summary: `Large manual stock adjustment (${diff > 0 ? '+' : ''}${diff}) on ${updated.name}`,
        });
      }
    }

    // Detect manual selling price change for audit monitoring
    if (
      updates.selling_price !== undefined &&
      updates.selling_price !== oldProduct.selling_price
    ) {
      this.addAnomalyAlert({
        category: 'manual_price_change',
        severity: updates.selling_price < updated.purchase_price ? 'high' : 'low',
        reference_type: 'product',
        reference_id: updated.name,
        previous_value: `₹${oldProduct.selling_price}`,
        new_value: `₹${updates.selling_price}`,
        summary: `Selling price changed for ${updated.name} (₹${oldProduct.selling_price} → ₹${updates.selling_price})`,
      });
    }

    products[idx] = updated;
    this.set(KEYS.PRODUCTS, products);
    this.addAuditLog('update', 'product', id, updates);
    return updated;
  }

  deleteProduct(id: string): boolean {
    const products = this.getProducts();
    const filtered = products.filter((p) => p.id !== id);
    if (filtered.length !== products.length) {
      this.set(KEYS.PRODUCTS, filtered);
      this.addAuditLog('delete', 'product', id, {});
      return true;
    }
    return false;
  }

  // --- CATEGORIES ---
  getCategories(): ProductCategory[] {
    return this.get(KEYS.CATEGORIES, DEFAULT_CATEGORIES);
  }

  addCategory(name: string, description?: string): ProductCategory {
    const categories = this.getCategories();
    const newCat: ProductCategory = {
      id: `cat-${Date.now()}`,
      store_id: this.getStore().id,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    categories.push(newCat);
    this.set(KEYS.CATEGORIES, categories);
    return newCat;
  }

  // --- CUSTOMERS ---
  getCustomers(): Customer[] {
    return this.get(KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
  }

  getCustomerByPhone(phone: string): Customer | undefined {
    const clean = phone.replace(/[^0-9]/g, '');
    return this.getCustomers().find((c) => c.phone.replace(/[^0-9]/g, '') === clean);
  }

  addCustomer(data: Omit<Customer, 'id' | 'store_id' | 'total_purchases' | 'total_spent' | 'created_at' | 'updated_at'>): Customer {
    const customers = this.getCustomers();
    const newCust: Customer = {
      ...data,
      id: `cust-${Date.now()}`,
      store_id: this.getStore().id,
      total_purchases: 0,
      total_spent: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    customers.push(newCust);
    this.set(KEYS.CUSTOMERS, customers);
    this.addAuditLog('create', 'customer', newCust.id, { name: newCust.name, phone: newCust.phone });
    return newCust;
  }

  // --- INVOICES & ATOMIC BILLING CHECKOUT ---
  getInvoices(): Invoice[] {
    return this.get(KEYS.INVOICES, []);
  }

  getInvoiceById(id: string): Invoice | undefined {
    return this.getInvoices().find((inv) => inv.id === id);
  }

  getInvoiceByNumber(invoiceNumber: string): Invoice | undefined {
    return this.getInvoices().find((inv) => inv.invoice_number === invoiceNumber);
  }

  /**
   * Finalizes an invoice and atomically decrements inventory with full audit tracking.
   * TEST 8: Decrement stock from 100 to 97 on 3 units sale.
   */
  createInvoice(invoiceData: Omit<Invoice, 'id' | 'store_id' | 'created_at' | 'updated_at'>): Invoice {
    const store = this.getStore();
    const settings = this.getSettings();
    const products = this.getProducts();

    // Verify stock availability if negative stock not allowed
    if (!settings.allow_negative_stock && invoiceData.items) {
      for (const item of invoiceData.items) {
        if (item.product_id) {
          const product = products.find((p) => p.id === item.product_id);
          if (product && product.stock_quantity < item.quantity) {
            throw new Error(`Insufficient stock for "${item.product_name}". Available: ${product.stock_quantity}, Requested: ${item.quantity}`);
          }
        }
      }
    }

    const newInvoice: Invoice = {
      ...invoiceData,
      id: `inv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      store_id: store.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Increment invoice sequence
    this.updateSettings({ next_invoice_number: settings.next_invoice_number + 1 });

    // Deduct stock for each item atomically and record stock movements
    if (newInvoice.items) {
      newInvoice.items.forEach((item) => {
        if (item.product_id) {
          const pIndex = products.findIndex((p) => p.id === item.product_id);
          if (pIndex !== -1) {
            const currentStock = products[pIndex].stock_quantity;
            const newStock = currentStock - item.quantity;
            products[pIndex].stock_quantity = newStock;
            products[pIndex].updated_at = new Date().toISOString();

            // Record movement
            this.recordStockMovement({
              product_id: item.product_id,
              product_name: item.product_name,
              movement_type: 'sale',
              quantity: -item.quantity,
              previous_stock: currentStock,
              new_stock: newStock,
              reference_type: 'invoice',
              reference_id: newInvoice.id,
              notes: `Sold on invoice ${newInvoice.invoice_number}`,
              created_by: newInvoice.cashier_name,
            });
          }
        }
      });
      this.set(KEYS.PRODUCTS, products);
    }

    // Update customer stats + Loyalty points (idempotent per invoice_number)
    if (newInvoice.customer_id) {
      const customers = this.getCustomers();
      const cIndex = customers.findIndex((c) => c.id === newInvoice.customer_id);
      if (cIndex !== -1) {
        const cust = customers[cIndex];
        cust.total_purchases += 1;
        cust.total_spent += newInvoice.grand_total;
        cust.visit_count = (cust.visit_count || 0) + 1;
        cust.last_purchase_at = newInvoice.invoice_date;
        cust.loyalty_tier = computeLoyaltyTier(cust.total_spent);

        // Award loyalty points only to identified customers (skip Walk-in 9999999999)
        if (cust.phone !== '9999999999') {
          const ptsPerRupee = settings.points_per_rupee ?? 0.1;
          const redeemed = newInvoice.loyalty_points_redeemed || 0;
          const earned = Math.floor(newInvoice.grand_total * ptsPerRupee);
          const currentPts = cust.loyalty_points || 0;

          if (redeemed > 0) {
            const afterRedeem = Math.max(0, currentPts - redeemed);
            const ok = this.recordLoyaltyTransaction({
              customer_id: cust.id,
              customer_name: cust.name,
              invoice_id: newInvoice.id,
              invoice_number: newInvoice.invoice_number,
              tx_type: 'redeem',
              points: -redeemed,
              balance_after: afterRedeem,
              idempotency_key: `redeem:${newInvoice.invoice_number}`,
              description: `Redeemed on invoice ${newInvoice.invoice_number}`,
            });
            if (ok) cust.loyalty_points = afterRedeem;
          }

          if (earned > 0) {
            const nextBal = (cust.loyalty_points || 0) + earned;
            const expiryDays = settings.loyalty_expiry_days ?? 365;
            const ok = this.recordLoyaltyTransaction({
              customer_id: cust.id,
              customer_name: cust.name,
              invoice_id: newInvoice.id,
              invoice_number: newInvoice.invoice_number,
              tx_type: 'earn',
              points: earned,
              balance_after: nextBal,
              idempotency_key: `earn:${newInvoice.invoice_number}`,
              description: `Earned on invoice ${newInvoice.invoice_number}`,
              expires_at: new Date(Date.now() + expiryDays * 86400000).toISOString(),
            });
            if (ok) {
              cust.loyalty_points = nextBal;
              newInvoice.loyalty_points_earned = earned;
            }
          }
        }

        cust.updated_at = new Date().toISOString();
        this.set(KEYS.CUSTOMERS, customers);
      }
    }

    // Check unusual discount anomaly & low-stock notifications
    const maxCashierDisc = settings.max_cashier_discount_pct ?? 10;
    if (newInvoice.discount_percent > maxCashierDisc) {
      this.addAnomalyAlert({
        category: 'unusual_discount',
        severity: newInvoice.discount_percent >= 25 ? 'high' : 'medium',
        reference_type: 'invoice',
        reference_id: newInvoice.invoice_number,
        previous_value: `Limit ${maxCashierDisc}%`,
        new_value: `${newInvoice.discount_percent}% (-₹${newInvoice.discount_amount})`,
        summary: `High discount (${newInvoice.discount_percent}%) applied on bill ${newInvoice.invoice_number}`,
      });
      this.addNotification({
        category: 'discount_alert',
        severity: 'warning',
        title: `High Discount on ${newInvoice.invoice_number}`,
        message: `${newInvoice.discount_percent}% discount applied by ${newInvoice.cashier_name}. Review in Audit Centre.`,
        action_href: '/audit',
        target_roles: ['owner', 'manager'],
      });
    }

    // Low stock notifications for sold items
    if (newInvoice.items) {
      newInvoice.items.forEach((it) => {
        const prod = products.find((p) => p.id === it.product_id);
        if (prod && prod.stock_quantity <= prod.min_stock_threshold) {
          this.addNotification({
            category: prod.stock_quantity <= 0 ? 'out_of_stock' : 'low_stock',
            severity: prod.stock_quantity <= 0 ? 'critical' : 'warning',
            title:
              prod.stock_quantity <= 0
                ? `Out of Stock: ${prod.name}`
                : `Low Stock Alert: ${prod.name}`,
            message: `${prod.stock_quantity} ${prod.unit} remaining (threshold: ${prod.min_stock_threshold}).`,
            action_href: '/inventory',
            target_roles: ['owner', 'manager'],
          });
        }
      });
    }

    // Save invoice
    const invoices = this.getInvoices();
    invoices.unshift(newInvoice);
    this.set(KEYS.INVOICES, invoices);

    // Save payment record
    if (newInvoice.payments && newInvoice.payments.length > 0) {
      const allPayments = this.getPayments();
      newInvoice.payments.forEach((p) => {
        allPayments.unshift({
          ...p,
          invoice_id: newInvoice.id,
          store_id: store.id,
          created_at: new Date().toISOString(),
        });
      });
      this.set(KEYS.PAYMENTS, allPayments);
    }

    this.addAuditLog('create', 'invoice', newInvoice.id, {
      invoice_number: newInvoice.invoice_number,
      grand_total: newInvoice.grand_total,
      payment_method: newInvoice.payment_method,
      items_count: newInvoice.items?.length || 0,
    });

    soundManager.playPaymentSuccess();
    return newInvoice;
  }

  // --- PAYMENTS ---
  getPayments(): Payment[] {
    return this.get(KEYS.PAYMENTS, []);
  }

  // --- STOCK MOVEMENTS ---
  getStockMovements(): StockMovement[] {
    return this.get(KEYS.STOCK_MOVEMENTS, []);
  }

  recordStockMovement(data: Omit<StockMovement, 'id' | 'store_id' | 'created_at'>): StockMovement {
    const movements = this.getStockMovements();
    const newMovement: StockMovement = {
      ...data,
      id: `mvt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      store_id: this.getStore().id,
      created_at: new Date().toISOString(),
    };
    movements.unshift(newMovement);
    this.set(KEYS.STOCK_MOVEMENTS, movements);
    return newMovement;
  }

  // --- SUPPLIERS & PURCHASES ---
  getSuppliers(): Supplier[] {
    return this.get(KEYS.SUPPLIERS, DEFAULT_SUPPLIERS);
  }

  addSupplier(data: Omit<Supplier, 'id' | 'store_id' | 'created_at' | 'updated_at'>): Supplier {
    const suppliers = this.getSuppliers();
    const newSupp: Supplier = {
      ...data,
      id: `supp-${Date.now()}`,
      store_id: this.getStore().id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    suppliers.push(newSupp);
    this.set(KEYS.SUPPLIERS, suppliers);
    return newSupp;
  }

  getPurchases(): Purchase[] {
    return this.get(KEYS.PURCHASES, []);
  }

  createPurchase(purchaseData: Omit<Purchase, 'id' | 'store_id' | 'created_at'>): Purchase {
    const purchases = this.getPurchases();
    const products = this.getProducts();
    const store = this.getStore();

    const newPurchase: Purchase = {
      ...purchaseData,
      id: `purch-${Date.now()}`,
      store_id: store.id,
      created_at: new Date().toISOString(),
    };

    // Inward stock update
    if (newPurchase.items) {
      newPurchase.items.forEach((item) => {
        if (item.product_id) {
          const idx = products.findIndex((p) => p.id === item.product_id);
          if (idx !== -1) {
            const prev = products[idx].stock_quantity;
            const next = prev + item.quantity;
            products[idx].stock_quantity = next;
            products[idx].updated_at = new Date().toISOString();

            this.recordStockMovement({
              product_id: item.product_id,
              product_name: item.product_name,
              movement_type: 'purchase',
              quantity: item.quantity,
              previous_stock: prev,
              new_stock: next,
              reference_type: 'purchase_order',
              reference_id: newPurchase.id,
              notes: `Purchase inward order ${newPurchase.purchase_number}`,
              created_by: this.getProfile().full_name,
            });
          }
        }
      });
      this.set(KEYS.PRODUCTS, products);
    }

    purchases.unshift(newPurchase);
    this.set(KEYS.PURCHASES, purchases);
    return newPurchase;
  }

  // --- RETURNS & REFUNDS ---
  getReturns(): ReturnOrder[] {
    return this.get(KEYS.RETURNS, []);
  }

  createReturn(returnData: Omit<ReturnOrder, 'id' | 'store_id' | 'created_at'>): ReturnOrder {
    const returns = this.getReturns();
    const products = this.getProducts();

    const newReturn: ReturnOrder = {
      ...returnData,
      id: `ret-${Date.now()}`,
      store_id: this.getStore().id,
      created_at: new Date().toISOString(),
    };

    // Restore stock if condition is good
    if (newReturn.items) {
      newReturn.items.forEach((item) => {
        if (item.product_id && item.condition === 'good') {
          const idx = products.findIndex((p) => p.id === item.product_id);
          if (idx !== -1) {
            const prev = products[idx].stock_quantity;
            const next = prev + item.returned_quantity;
            products[idx].stock_quantity = next;
            products[idx].updated_at = new Date().toISOString();

            this.recordStockMovement({
              product_id: item.product_id,
              product_name: item.product_name,
              movement_type: 'return',
              quantity: item.returned_quantity,
              previous_stock: prev,
              new_stock: next,
              reference_type: 'return',
              reference_id: newReturn.id,
              notes: `Returned item from invoice ${newReturn.invoice_number}`,
              created_by: newReturn.created_by,
            });
          }
        }
      });
      this.set(KEYS.PRODUCTS, products);
    }

    returns.unshift(newReturn);
    this.set(KEYS.RETURNS, returns);

    // Reverse proportional loyalty points if customer earned points on original invoice
    if (newReturn.customer_id && newReturn.invoice_number) {
      const customers = this.getCustomers();
      const cIdx = customers.findIndex((c) => c.id === newReturn.customer_id);
      const settings = this.getSettings();
      if (cIdx !== -1 && customers[cIdx].phone !== '9999999999') {
        const ptsPerRupee = settings.points_per_rupee ?? 0.1;
        const pointsToReverse = Math.floor(newReturn.total_refund_amount * ptsPerRupee);
        if (pointsToReverse > 0) {
          const curPts = customers[cIdx].loyalty_points || 0;
          const nextBal = Math.max(0, curPts - pointsToReverse);
          const ok = this.recordLoyaltyTransaction({
            customer_id: customers[cIdx].id,
            customer_name: customers[cIdx].name,
            invoice_id: newReturn.invoice_id,
            invoice_number: newReturn.invoice_number,
            tx_type: 'reversal',
            points: -pointsToReverse,
            balance_after: nextBal,
            idempotency_key: `reversal:${newReturn.return_number}`,
            description: `Points reversed for return ${newReturn.return_number}`,
          });
          if (ok) {
            customers[cIdx].loyalty_points = nextBal;
            this.set(KEYS.CUSTOMERS, customers);
          }
        }
      }
    }

    // Track return/refund in anomaly log if multiple returns today
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const todayReturns = returns.filter((r) => r.return_date.startsWith(todayPrefix));
    if (todayReturns.length >= 2) {
      this.addAnomalyAlert({
        category: 'repeated_refund',
        severity: todayReturns.length >= 4 ? 'high' : 'medium',
        reference_type: 'return',
        reference_id: newReturn.return_number,
        previous_value: `${todayReturns.length - 1} prior today`,
        new_value: `₹${newReturn.total_refund_amount}`,
        summary: `Multiple refunds processed today (${todayReturns.length} total, latest ${newReturn.return_number})`,
      });
    }

    this.addAuditLog('create', 'return', newReturn.id, { return_number: newReturn.return_number, amount: newReturn.total_refund_amount });
    return newReturn;
  }

  // --- MULTI-STORE MANAGEMENT ---
  getStores(): Store[] {
    const stores = this.get<Store[]>(KEYS.STORES, []);
    if (stores.length === 0) {
      return [this.getStore()];
    }
    return stores;
  }

  getActiveStoreId(): string {
    return this.get<string>(KEYS.ACTIVE_STORE_ID, DEFAULT_STORE.id);
  }

  setActiveStoreId(storeId: string): void {
    const stores = this.getStores();
    const target = stores.find((s) => s.id === storeId);
    if (target) {
      this.set(KEYS.ACTIVE_STORE_ID, storeId);
      this.set(KEYS.STORE, target);
    }
  }

  addStore(data: Omit<Store, 'id' | 'created_at' | 'updated_at'>): Store {
    const stores = this.getStores();
    const created: Store = {
      ...data,
      id: `store-${Date.now()}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    stores.push(created);
    this.set(KEYS.STORES, stores);
    this.addAuditLog('create', 'store', created.id, { name: created.name, slug: created.slug });
    return created;
  }

  getStoreTransfers(): StoreTransfer[] {
    return this.get<StoreTransfer[]>(KEYS.TRANSFERS, []);
  }

  createStoreTransfer(
    data: Omit<StoreTransfer, 'id' | 'transfer_number' | 'created_at' | 'completed_at'>
  ): StoreTransfer {
    const transfers = this.getStoreTransfers();
    const products = this.getProducts();

    const transfer: StoreTransfer = {
      ...data,
      id: `trf-${Date.now()}`,
      transfer_number: `TRF-${Date.now().toString().slice(-6)}`,
      created_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
    };

    // Record stock movement for active store
    const activeId = this.getActiveStoreId();
    transfer.items.forEach((item) => {
      const idx = products.findIndex((p) => p.id === item.product_id);
      if (idx !== -1) {
        const prev = products[idx].stock_quantity;
        const delta =
          transfer.from_store_id === activeId
            ? -item.quantity
            : transfer.to_store_id === activeId
            ? item.quantity
            : 0;
        if (delta !== 0) {
          const next = Math.max(0, prev + delta);
          products[idx].stock_quantity = next;
          this.recordStockMovement({
            product_id: item.product_id,
            product_name: item.product_name,
            movement_type: 'adjustment',
            quantity: delta,
            previous_stock: prev,
            new_stock: next,
            notes: `Branch transfer ${transfer.transfer_number} (${transfer.from_store_name} → ${transfer.to_store_name})`,
            created_by: transfer.created_by,
          });
        }
      }
    });
    this.set(KEYS.PRODUCTS, products);
    transfers.unshift(transfer);
    this.set(KEYS.TRANSFERS, transfers);
    this.addAuditLog('create', 'store_transfer', transfer.id, { transfer_number: transfer.transfer_number });
    return transfer;
  }

  // --- LOYALTY LEDGER ---
  getLoyaltyTransactions(): LoyaltyTransaction[] {
    return this.get<LoyaltyTransaction[]>(KEYS.LOYALTY_TX, []);
  }

  recordLoyaltyTransaction(
    data: Omit<LoyaltyTransaction, 'id' | 'store_id' | 'created_at'>
  ): boolean {
    const txs = this.getLoyaltyTransactions();
    if (data.idempotency_key && txs.some((t) => t.idempotency_key === data.idempotency_key)) {
      return false; // Idempotent guard
    }
    const created: LoyaltyTransaction = {
      ...data,
      id: `loy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      store_id: this.getStore().id,
      created_at: new Date().toISOString(),
    };
    txs.unshift(created);
    this.set(KEYS.LOYALTY_TX, txs);
    return true;
  }

  updateCustomer(id: string, updates: Partial<Customer>): Customer | null {
    const customers = this.getCustomers();
    const idx = customers.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    customers[idx] = { ...customers[idx], ...updates, updated_at: new Date().toISOString() };
    this.set(KEYS.CUSTOMERS, customers);
    return customers[idx];
  }

  // --- PROMOTIONS ENGINE ---
  getPromotions(): Promotion[] {
    return this.get<Promotion[]>(KEYS.PROMOTIONS, DEFAULT_PROMOTIONS);
  }

  addPromotion(data: Omit<Promotion, 'id' | 'created_at'>): Promotion {
    const promos = this.getPromotions();
    const created: Promotion = {
      ...data,
      id: `promo-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    promos.unshift(created);
    this.set(KEYS.PROMOTIONS, promos);
    return created;
  }

  togglePromotion(id: string): void {
    const promos = this.getPromotions().map((p) =>
      p.id === id ? { ...p, is_active: !p.is_active } : p
    );
    this.set(KEYS.PROMOTIONS, promos);
  }

  deletePromotion(id: string): void {
    const promos = this.getPromotions().filter((p) => p.id !== id);
    this.set(KEYS.PROMOTIONS, promos);
  }

  // --- HARDWARE DEVICE CENTRE ---
  getDevices(): HardwareDevice[] {
    return this.get<HardwareDevice[]>(KEYS.DEVICES, DEFAULT_DEVICES);
  }

  addDevice(data: Omit<HardwareDevice, 'id' | 'store_id' | 'created_at'>): HardwareDevice {
    const devices = this.getDevices();
    const created: HardwareDevice = {
      ...data,
      id: `dev-${Date.now()}`,
      store_id: this.getStore().id,
      created_at: new Date().toISOString(),
    };
    devices.push(created);
    this.set(KEYS.DEVICES, devices);
    return created;
  }

  updateDeviceStatus(
    id: string,
    status: HardwareDevice['status'],
    notes?: string
  ): void {
    const devices = this.getDevices().map((d) =>
      d.id === id
        ? {
            ...d,
            status,
            last_connected_at: status === 'connected' ? new Date().toISOString() : d.last_connected_at,
            notes: notes ?? d.notes,
          }
        : d
    );
    this.set(KEYS.DEVICES, devices);
    if (status === 'disconnected' || status === 'error') {
      const target = devices.find((d) => d.id === id);
      if (target) {
        this.addNotification({
          category: 'device_disconnected',
          severity: 'warning',
          title: `Device Disconnected: ${target.name}`,
          message: notes || 'Check USB/Serial/Network connection in Device Centre.',
          action_href: '/devices',
          target_roles: ['owner', 'manager', 'cashier'],
        });
      }
    }
  }

  // --- WHATSAPP RECEIPT LOGS ---
  getWhatsAppLogs(): WhatsAppReceiptLog[] {
    return this.get<WhatsAppReceiptLog[]>(KEYS.WHATSAPP_LOGS, []);
  }

  addWhatsAppLog(log: Omit<WhatsAppReceiptLog, 'id' | 'created_at'>): WhatsAppReceiptLog {
    const logs = this.getWhatsAppLogs();
    const created: WhatsAppReceiptLog = {
      ...log,
      id: `wa-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    logs.unshift(created);
    this.set(KEYS.WHATSAPP_LOGS, logs);
    return created;
  }

  // --- OPERATING EXPENSES (Gross vs Net Profit) ---
  getExpenses(): OperatingExpense[] {
    return this.get<OperatingExpense[]>(KEYS.EXPENSES, []);
  }

  addExpense(data: Omit<OperatingExpense, 'id' | 'store_id' | 'created_at'>): OperatingExpense {
    const exps = this.getExpenses();
    const created: OperatingExpense = {
      ...data,
      id: `exp-${Date.now()}`,
      store_id: this.getStore().id,
      created_at: new Date().toISOString(),
    };
    exps.unshift(created);
    this.set(KEYS.EXPENSES, exps);
    return created;
  }

  // --- FRAUD / ANOMALY ALERTS & REPRINT TRACKING ---
  getAnomalyAlerts(): AnomalyAlert[] {
    return this.get<AnomalyAlert[]>(KEYS.ANOMALIES, []);
  }

  addAnomalyAlert(
    data: Omit<AnomalyAlert, 'id' | 'store_id' | 'actor_name' | 'actor_role' | 'status' | 'created_at'>
  ): AnomalyAlert {
    const alerts = this.getAnomalyAlerts();
    const profile = this.getProfile();
    const created: AnomalyAlert = {
      ...data,
      id: `anom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      store_id: this.getStore().id,
      actor_name: profile.full_name,
      actor_role: profile.role,
      status: 'open',
      created_at: new Date().toISOString(),
    };
    alerts.unshift(created);
    if (alerts.length > 200) alerts.pop();
    this.set(KEYS.ANOMALIES, alerts);
    return created;
  }

  reviewAnomalyAlert(id: string, status: 'reviewed' | 'dismissed'): void {
    const profile = this.getProfile();
    if (profile.role === 'cashier') return; // Cashiers cannot alter anomaly/audit status
    const alerts = this.getAnomalyAlerts().map((a) =>
      a.id === id
        ? {
            ...a,
            status,
            reviewed_by: profile.full_name,
            reviewed_at: new Date().toISOString(),
          }
        : a
    );
    this.set(KEYS.ANOMALIES, alerts);
  }

  recordInvoiceReprint(invoiceNumber: string): void {
    const invoices = this.getInvoices();
    const idx = invoices.findIndex((i) => i.invoice_number === invoiceNumber);
    if (idx !== -1) {
      invoices[idx].print_count = (invoices[idx].print_count || 1) + 1;
      this.set(KEYS.INVOICES, invoices);
      if (invoices[idx].print_count >= 3) {
        this.addAnomalyAlert({
          category: 'repeated_reprint',
          severity: 'medium',
          reference_type: 'invoice',
          reference_id: invoiceNumber,
          previous_value: `${invoices[idx].print_count - 1} prints`,
          new_value: `${invoices[idx].print_count} prints`,
          summary: `Invoice ${invoiceNumber} reprinted ${invoices[idx].print_count} times`,
        });
      }
    }
  }

  // --- NOTIFICATION CENTRE ---
  getNotifications(): AppNotification[] {
    return this.get<AppNotification[]>(KEYS.NOTIFICATIONS, []);
  }

  addNotification(
    data: Omit<AppNotification, 'id' | 'store_id' | 'is_read' | 'created_at'>
  ): AppNotification {
    const list = this.getNotifications();
    const created: AppNotification = {
      ...data,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      store_id: this.getStore().id,
      is_read: false,
      created_at: new Date().toISOString(),
    };
    list.unshift(created);
    if (list.length > 100) list.pop();
    this.set(KEYS.NOTIFICATIONS, list);
    return created;
  }

  markNotificationRead(id: string): void {
    const list = this.getNotifications().map((n) =>
      n.id === id ? { ...n, is_read: true } : n
    );
    this.set(KEYS.NOTIFICATIONS, list);
  }

  markAllNotificationsRead(): void {
    const list = this.getNotifications().map((n) => ({ ...n, is_read: true }));
    this.set(KEYS.NOTIFICATIONS, list);
  }

  // --- AUDIT LOGS ---
  getAuditLogs(): AuditLog[] {
    return this.get(KEYS.AUDIT_LOGS, []);
  }

  addAuditLog(action: string, resource: string, resourceId?: string, metadata?: Record<string, unknown>) {
    const logs = this.getAuditLogs();
    const newLog: AuditLog = {
      id: `log-${Date.now()}`,
      store_id: this.getStore().id,
      user_id: this.getProfile().id,
      action,
      resource,
      resource_id: resourceId,
      metadata,
      created_at: new Date().toISOString(),
    };
    logs.unshift(newLog);
    // Keep max 200 logs locally
    if (logs.length > 200) logs.pop();
    this.set(KEYS.AUDIT_LOGS, logs);
  }

  // Reset to initial test state
  resetToFactoryDefaults() {
    if (typeof window === 'undefined') return;
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    this.notify();
  }
}

export const benzwellStore = new BenzwellStorage();
