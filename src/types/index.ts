// =====================================================================
// BENZWELL POS - Comprehensive TypeScript Interfaces & Domain Models
// =====================================================================

export type UserRole = 'owner' | 'manager' | 'cashier';

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'split';

export type PaymentStatus = 'paid' | 'pending' | 'partially_paid' | 'failed' | 'refunded' | 'cancelled';

export type StockMovementType = 'sale' | 'purchase' | 'adjustment' | 'return' | 'initial_stock';

export type ThermalPrinterSize = '58mm' | '80mm' | 'A4';

export interface Store {
  id: string;
  name: string;
  trade_name?: string;
  slug: string;
  address: string;
  city: string;
  state: string;
  state_code: string;
  pincode?: string;
  phone: string;
  email?: string;
  gstin?: string;
  pan?: string;
  currency: string;
  currency_symbol: string;
  timezone: string;
  logo_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreSettings {
  id: string;
  store_id: string;
  business_name: string;
  trade_name: string;
  gstin: string;
  pan: string;
  address: string;
  city: string;
  state: string;
  state_code: string;
  phone: string;
  email: string;
  website: string;
  currency: string;
  currency_symbol: string;
  timezone: string;
  invoice_prefix: string;
  next_invoice_number: number;
  thermal_printer_size: ThermalPrinterSize;
  auto_print: boolean;
  upi_vpa: string;
  upi_merchant_name: string;
  upi_instructions: string;
  enable_upi: boolean;
  enable_cash: boolean;
  enable_card: boolean;
  scan_cooldown_ms: number;
  sound_on_scan: boolean;
  auto_add_product: boolean;
  allow_negative_stock: boolean;
  low_stock_threshold: number;
  terms_and_conditions: string;
  footer_note: string;
  // God-level upgrade settings (optional backwards-compatible)
  points_per_rupee?: number;
  point_value_inr?: number;
  min_redemption_points?: number;
  loyalty_expiry_days?: number;
  max_cashier_discount_pct?: number;
  promo_banners?: PromoBanner[];
  idle_welcome_note?: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  auth_user_id?: string;
  full_name: string;
  email: string;
  phone?: string;
  role: UserRole;
  avatar_url?: string;
  is_active: boolean;
  created_at: string;
}

export interface ProductCategory {
  id: string;
  store_id: string;
  name: string;
  slug: string;
  description?: string;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  category_id?: string;
  name: string;
  barcode: string;
  sku: string;
  brand?: string;
  description?: string;
  purchase_price: number;
  selling_price: number;
  mrp: number;
  gst_rate: number; // percentage, e.g. 18 for 18%
  hsn_code?: string;
  stock_quantity: number;
  min_stock_threshold: number;
  lead_time_days?: number;
  safety_stock?: number;
  reorder_quantity?: number;
  unit: string;
  status: 'active' | 'inactive' | 'discontinued';
  image_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  id: string; // product id
  product: Product;
  quantity: number;
  unit_price: number; // selling_price
  discount_amount: number;
  taxable_amount: number;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  total_amount: number;
}

export interface Customer {
  id: string;
  store_id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  gstin?: string;
  notes?: string;
  total_purchases: number;
  total_spent: number;
  last_purchase_at?: string;
  loyalty_points?: number;
  loyalty_tier?: LoyaltyTier;
  date_of_birth?: string;
  whatsapp_consent?: boolean;
  birthday_consent?: boolean;
  visit_count?: number;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  store_id: string;
  name: string;
  contact_person?: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  gstin?: string;
  notes?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  store_id: string;
  invoice_number: string;
  customer_id?: string;
  customer_name: string;
  customer_phone?: string;
  cashier_id?: string;
  cashier_name: string;
  invoice_date: string;
  subtotal: number;
  discount_amount: number;
  discount_percent: number;
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  round_off: number;
  grand_total: number;
  paid_amount: number;
  balance_due: number;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  notes?: string;
  loyalty_points_earned?: number;
  loyalty_points_redeemed?: number;
  print_count: number;
  is_cancelled: boolean;
  cancelled_at?: string;
  cancelled_reason?: string;
  created_at: string;
  updated_at: string;
  items?: InvoiceItem[];
  payments?: Payment[];
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  product_id?: string;
  product_name: string;
  barcode?: string;
  sku?: string;
  hsn_code?: string;
  quantity: number;
  unit_price: number;
  mrp: number;
  discount_amount: number;
  taxable_amount: number;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_amount: number;
  created_at: string;
}

export interface Payment {
  id: string;
  invoice_id: string;
  store_id: string;
  payment_method: PaymentMethod;
  amount: number;
  status: 'paid' | 'pending' | 'failed' | 'refunded';
  provider: 'cash' | 'direct_upi' | 'razorpay' | 'card_terminal';
  transaction_ref?: string;
  utr_number?: string;
  confirmation_method: 'cashier_verified' | 'automated_webhook' | 'gateway_signature' | 'cash_collected';
  confirmed_by?: string;
  confirmed_at: string;
  notes?: string;
  created_at: string;
}

export interface StockMovement {
  id: string;
  store_id: string;
  product_id: string;
  product_name?: string;
  movement_type: StockMovementType;
  quantity: number; // positive or negative
  previous_stock: number;
  new_stock: number;
  reference_type?: 'invoice' | 'purchase_order' | 'return' | 'manual_adjustment';
  reference_id?: string;
  notes?: string;
  created_by: string;
  created_at: string;
}

export interface Purchase {
  id: string;
  store_id: string;
  purchase_number: string;
  supplier_id?: string;
  supplier_name?: string;
  purchase_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  payment_status: 'paid' | 'pending' | 'partial';
  notes?: string;
  items?: PurchaseItem[];
  created_at: string;
}

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  product_id?: string;
  product_name: string;
  quantity: number;
  unit_cost: number;
  tax_rate: number;
  total_cost: number;
  created_at: string;
}

export interface ReturnOrder {
  id: string;
  store_id: string;
  invoice_id: string;
  invoice_number?: string;
  return_number: string;
  customer_id?: string;
  customer_name?: string;
  return_date: string;
  total_refund_amount: number;
  refund_method: 'cash' | 'upi' | 'store_credit';
  refund_status: 'completed' | 'pending' | 'rejected';
  reason?: string;
  created_by: string;
  items?: ReturnOrderItem[];
  created_at: string;
}

export interface ReturnOrderItem {
  id: string;
  return_id: string;
  product_id?: string;
  product_name: string;
  returned_quantity: number;
  unit_price: number;
  refund_amount: number;
  condition: 'good' | 'damaged' | 'expired';
  created_at: string;
}

export interface AuditLog {
  id: string;
  store_id?: string;
  user_id?: string;
  action: string;
  resource: string;
  resource_id?: string;
  metadata?: Record<string, unknown>;
  ip_address?: string;
  created_at: string;
}

// =====================================================================
// DUAL-SCREEN CUSTOMER LIVE SESSION & QR CHECKOUT TYPES
// =====================================================================

export type BillingSessionStatus =
  | 'CREATED'
  | 'CUSTOMER_CONNECTED'
  | 'BILLING_IN_PROGRESS'
  | 'CHECKOUT_REQUESTED'
  | 'CHECKOUT_APPROVED'
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'INVOICE_READY'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export type BillingSessionEventType =
  | 'BILL_STARTED'
  | 'CUSTOMER_CONNECTED'
  | 'CUSTOMER_DISCONNECTED'
  | 'CART_UPDATED'
  | 'PRODUCT_ADDED'
  | 'PRODUCT_REMOVED'
  | 'QUANTITY_UPDATED'
  | 'QUANTITY_CHANGED'
  | 'TOTAL_UPDATED'
  | 'CHECKOUT_REQUESTED'
  | 'CHECKOUT_STARTED'
  | 'CHECKOUT_APPROVED'
  | 'CHECKOUT_REJECTED'
  | 'PAYMENT_QR_GENERATED'
  | 'PAYMENT_QR_UPDATED'
  | 'PAYMENT_QR_INVALIDATED'
  | 'PAYMENT_CANCELLED'
  | 'PAYMENT_CONFIRMED'
  | 'INVOICE_READY'
  | 'BILL_COMPLETED'
  | 'DISPLAY_RESET'
  | 'BILL_CANCELLED'
  | 'SESSION_EXPIRED';

export interface SessionCartItem {
  product_id: string;
  product_name: string;
  barcode?: string;
  sku?: string;
  hsn_code?: string;
  image_url?: string;
  unit: string;
  quantity: number;
  unit_price: number;
  mrp: number;
  discount_amount: number;
  taxable_amount: number;
  gst_rate: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_tax: number;
  total_amount: number;
}

export interface SanitizedShopInfo {
  business_name: string;
  trade_name?: string;
  address: string;
  city: string;
  state: string;
  state_code: string;
  phone: string;
  email?: string;
  gstin?: string;
  terms_and_conditions?: string;
  footer_note?: string;
}

export interface PaymentVerificationRecord {
  id: string;
  sale_id?: string;
  session_id: string;
  payment_method: PaymentMethod;
  amount: number;
  utr_reference?: string;
  verification_status: 'pending' | 'verified' | 'rejected';
  verified_by: string;
  verified_at: string;
  created_at: string;
}

export interface PublicBillingSessionView {
  session_code: string;
  status: BillingSessionStatus;
  is_frozen?: boolean;
  customer_device_connected: boolean;
  customer_name: string;
  shop: SanitizedShopInfo;
  items: SessionCartItem[];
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
  payment_upi_uri?: string;
  upi_vpa?: string;
  upi_instructions?: string;
  payment_method?: PaymentMethod;
  payment_verified_at?: string;
  utr_reference?: string;
  invoice_download_token?: string;
  invoice_token_expires_at?: string;
  finalized_invoice?: Invoice;
  auto_reset_seconds?: number;
  updated_at: string;
  expires_at: string;
}

export interface PermanentDisplayState {
  store_slug: string;
  mode: 'WAITING' | 'BILLING' | 'PAYMENT_PENDING' | 'PAID_SUCCESS' | 'CANCELLED';
  shop: SanitizedShopInfo;
  session: PublicBillingSessionView | null;
  auto_reset_seconds: number;
  updated_at: string;
}

export interface PublicInvoiceDownloadView {
  invoice: Invoice;
  shop: SanitizedShopInfo;
  expires_at: string;
}

// =====================================================================
// GOD-LEVEL UPGRADE TYPES (AI, Loyalty, Promotions, Devices, Multi-Store, Fraud)
// =====================================================================

export type LoyaltyTier = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface PromoBanner {
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  active: boolean;
}

export interface LoyaltyTransaction {
  id: string;
  store_id: string;
  customer_id: string;
  customer_name?: string;
  invoice_id?: string;
  invoice_number?: string;
  tx_type: 'earn' | 'redeem' | 'reversal' | 'bonus' | 'expired';
  points: number;
  balance_after: number;
  idempotency_key?: string;
  description?: string;
  expires_at?: string;
  created_at: string;
}

export type PromotionType = 'percentage' | 'fixed_amount' | 'bogo' | 'min_purchase' | 'loyalty_tier';
export type PromotionScope = 'cart' | 'product' | 'category' | 'customer_tier';

export interface Promotion {
  id: string;
  store_id?: string;
  name: string;
  promo_type: PromotionType;
  scope: PromotionScope;
  target_id?: string;
  coupon_code?: string;
  discount_value: number;
  buy_qty?: number;
  get_qty?: number;
  min_purchase_amount?: number;
  max_discount_amount?: number;
  stackable: boolean;
  priority: number;
  starts_at?: string;
  ends_at?: string;
  is_active: boolean;
  created_at: string;
}

export interface StoreTransfer {
  id: string;
  transfer_number: string;
  from_store_id: string;
  from_store_name: string;
  to_store_id: string;
  to_store_name: string;
  status: 'pending' | 'in_transit' | 'completed' | 'cancelled';
  notes?: string;
  created_by: string;
  items: Array<{
    product_id: string;
    product_name: string;
    barcode: string;
    quantity: number;
  }>;
  created_at: string;
  completed_at?: string;
}

export type HardwareDeviceType =
  | 'usb_scanner'
  | 'bluetooth_scanner'
  | 'thermal_printer'
  | 'label_printer'
  | 'weighing_scale'
  | 'cash_drawer'
  | 'customer_display'
  | 'rfid_reader';

export type HardwareConnectionMode =
  | 'keyboard_wedge'
  | 'web_usb'
  | 'web_serial'
  | 'web_hid'
  | 'network_websocket'
  | 'local_connector'
  | 'browser_print';

export interface HardwareDevice {
  id: string;
  store_id: string;
  name: string;
  device_type: HardwareDeviceType;
  connection_mode: HardwareConnectionMode;
  status: 'connected' | 'disconnected' | 'error';
  config: Record<string, unknown>;
  last_connected_at?: string;
  notes?: string;
  created_at: string;
}

export interface WhatsAppReceiptLog {
  id: string;
  store_id?: string;
  invoice_id?: string;
  invoice_number: string;
  recipient_phone: string;
  customer_consent: boolean;
  template_name: string;
  delivery_status: 'queued' | 'sent' | 'delivered' | 'failed' | 'fallback_link';
  provider_message_id?: string;
  retry_count: number;
  error_message?: string;
  created_at: string;
}

export type AnomalyCategory =
  | 'unusual_discount'
  | 'bill_cancellation'
  | 'repeated_refund'
  | 'repeated_reprint'
  | 'manual_price_change'
  | 'unusual_stock_adjustment'
  | 'failed_payment'
  | 'login_failure';

export interface AnomalyAlert {
  id: string;
  store_id: string;
  category: AnomalyCategory;
  severity: 'low' | 'medium' | 'high';
  actor_name: string;
  actor_role: UserRole;
  reference_type?: string;
  reference_id?: string;
  previous_value?: string;
  new_value?: string;
  summary: string;
  status: 'open' | 'reviewed' | 'dismissed';
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  store_id: string;
  category: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  message: string;
  action_href?: string;
  target_roles: UserRole[];
  is_read: boolean;
  created_at: string;
}

export interface OperatingExpense {
  id: string;
  store_id: string;
  title: string;
  category: string;
  amount: number;
  payment_method: string;
  expense_date: string;
  notes?: string;
  created_at: string;
}

export interface InventoryPrediction {
  product_id: string;
  product_name: string;
  barcode: string;
  current_stock: number;
  min_threshold: number;
  safety_stock: number;
  lead_time_days: number;
  avg_daily_sales: number;
  total_sold_period: number;
  days_remaining: number | null;
  predicted_stockout_date: string | null;
  velocity_class: 'fast_moving' | 'steady' | 'slow_moving' | 'dead_stock';
  trend: 'spike' | 'declining' | 'stable';
  recommended_reorder_qty: number;
  needs_reorder: boolean;
  stock_health: 'healthy' | 'warning' | 'critical' | 'overstock';
  confidence: 'high' | 'medium' | 'low';
  confidence_note: string;
}

export interface ProductProfitMetric {
  product_id: string;
  product_name: string;
  category_name: string;
  purchase_cost: number;
  selling_price: number;
  units_sold: number;
  gross_revenue: number;
  discount_impact: number;
  tax_collected: number;
  cogs: number;
  gross_profit: number;
  gross_margin_pct: number;
  is_selling_at_loss: boolean;
}


