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
  UserRole
} from '@/types';
import { soundManager } from '@/lib/utils/sound';

// Key identifiers
const STORAGE_PREFIX = 'BENZWELL_POS_';
const KEYS = {
  STORE: `${STORAGE_PREFIX}STORE`,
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

    // Update customer stats
    if (newInvoice.customer_id) {
      const customers = this.getCustomers();
      const cIndex = customers.findIndex((c) => c.id === newInvoice.customer_id);
      if (cIndex !== -1) {
        customers[cIndex].total_purchases += 1;
        customers[cIndex].total_spent += newInvoice.grand_total;
        customers[cIndex].last_purchase_at = newInvoice.invoice_date;
        customers[cIndex].updated_at = new Date().toISOString();
        this.set(KEYS.CUSTOMERS, customers);
      }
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
    this.addAuditLog('create', 'return', newReturn.id, { return_number: newReturn.return_number, amount: newReturn.total_refund_amount });
    return newReturn;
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
