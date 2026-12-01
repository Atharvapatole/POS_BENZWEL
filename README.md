# BENZWELL POS — Professional Retail Billing & Point of Sale System

**Official Brand:** BENZWELL  
**Product Category:** Retail Billing, Inventory & Point of Sale Software  
**Primary Market:** India (₹ INR, GST, Asia/Kolkata)  
**Architecture:** Online-first with Offline-Ready High-Performance Persistence  

---

## 1. Overview

**BENZWELL POS** is a modern, production-grade retail checkout and billing application designed for supermarkets, grocery stores, departmental stores, and retail outlets requiring high-speed barcode checkout.

### Core Checkout Flow:
```
Customer Details → Camo Studio / Webcam Barcode Scan → Automatic Cart Insertion →
Instant Tax & Total Calculations → Dynamic UPI QR Generation → Authoritative Payment Verification →
Invoice Printing (80mm/58mm/A4) → Atomic Inventory Deduction & Auditable Stock Ledger
```

---

## 2. Key Modules & Completed Features

### A. Live Camera Barcode Scanner (Camo Studio Compatible)
- **Camera Device Enumeration**: Lists all connected video inputs via `navigator.mediaDevices.enumerateDevices()`.
- **Camo Studio Support**: Automatically identifies virtual cameras created by Camo Studio (phone-as-webcam) and USB/integrated cameras.
- **Retail Barcode Decoders**: Support for `EAN-13`, `EAN-8`, `UPC-A`, `UPC-E`, `Code 128`, `Code 39`, `ITF`, and `QR`.
- **Audio Feedback**: Synthetic Web Audio API scanner beep (1750Hz, 80ms) for instant audio feedback without external audio files.
- **Duplicate & Cooldown Protection**: Configurable debounce (default 1500ms) prevents duplicate consecutive frame triggers.
- **Duplicate Scan Accumulation**: Scanning the same product again increments the quantity on the existing cart line rather than creating redundant lines.
- **Unknown Barcode Handling**: Prompts with "Product Not Found" and lets Owners/Managers instantly register and add the product to the active cart.
- **Manual & Keyboard Wedge Scanner**: Full support for physical USB barcode scanners and manual barcode typing.

### B. High-Speed 3-Column POS Billing Terminal
- **3-Column Desktop Layout**:
  - **Left**: Live Camera Scanner, camera selector, start/pause/stop, manual barcode input, scanner reticle with laser animation.
  - **Center**: Customer info selector (Walk-in / CRM search / Add new customer), interactive cart table with live quantity adjusters, line discounts, GST breakdown, item remove, clear cart with confirmation.
  - **Right**: Financial bill summary (Gross, Bill-level discount %, Taxable, CGST, SGST, IGST, Round-off, Grand Total), payment selector, and checkout trigger.
- **Keyboard Shortcuts**:
  - `F1`: New Bill / Reset Cart
  - `F2`: Focus Barcode Input
  - `F3`: Find Products in Catalog
  - `F4`: Checkout & Open Payment Modal
  - `F6`: Search / Change Customer
  - `Esc`: Close Modals / Cancel

### C. Dynamic UPI QR Payments & Checkout
- **NPCI UPI Intent Generator**: Automatically generates valid UPI deep-link format:
  `upi://pay?pa={vpa}&pn={merchant_name}&am={amount}&cu=INR&tn={invoice}&tr={ref}`
- **High-Resolution QR Rendering**: Dynamic QR code generated with exact bill amount pre-encoded.
- **Payment Verification (No False Paid Status)**:
  - **Method A (Direct UPI)**: Status begins as "Pending Customer Scan". Cashier confirms payment authoritatively with Bank UTR reference and timestamp after checking merchant soundbox/SMS/UPI statement.
  - **Method B (Payment Gateway Adapter)**: Prepared integration architecture for Razorpay automated webhooks.
  - **Cash & Card**: Cash tendered calculation with change returned, card terminal recording, and split payments (e.g. ₹400 Cash + ₹600 UPI).

### D. Invoices & Printing
- **58mm Thermal Receipt**: Compact font and layout optimized for thermal mini-printers.
- **80mm Thermal Receipt**: Standard supermarket thermal docket format with item details, tax tables, GSTIN, and merchant notes.
- **A4 PDF Tax Invoice**: Full-page PDF invoice generated with `jspdf` and `jspdf-autotable`.
- **Clean Print Stylesheet**: `@media print` rules hide sidebars and app navigation automatically.

### E. Products, Inventory & Auditable Ledger
- **Products Catalog**: Full CRUD, barcode, SKU, brand, cost price, selling price, MRP, GST rate, HSN/SAC code, stock count, and min-stock threshold.
- **CSV Import & Export**: Bulk import from CSV/Excel and export current inventory.
- **Barcode Label Generator**: Shelf tags with barcode graphics and prices.
- **Inventory & Stock Movement Ledger**:
  - Atomic stock deductions on verified sale (reduces stock from 100 to 97 on 3 units).
  - Stock restoration on sales returns.
  - Manual stock adjustments (Stock In / Stock Out).
  - Permanent audit trail for every movement with timestamp, cashier, and reason.

### F. Business CRM, Procurement & Returns
- **Customer CRM**: Phone number tracking, total purchases, total spent, and past invoice history.
- **Suppliers & Inward Purchases**: Record goods inward purchase orders with automatic stock incrementation.
- **Sales Returns & Refunds**: Search by invoice number, select returned items, restore inventory, and record refund mode.

### G. Executive Dashboard & Reports
- **Real-time Analytics**: No hardcoded dummy values; calculated from actual database records.
- Today's sales, UPI collections, cash collections, inventory valuation, and stock alerts.
- Filter sales by Today, 7 Days, This Month, or All Time.
- Cashier sales performance audit.
- Export sales reports to CSV.

### H. Multi-Role Authorization & Security
- **Owner / Super Admin**: Complete access to billing, inventory, settings, users, and audit logs.
- **Manager**: Manage products, inward stock, customer CRM, and reports.
- **Cashier**: Restricted to high-speed billing, scanning, and invoice printing.

---

## 3. Technology Stack

- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript
- **Styling**: Tailwind CSS + Custom BENZWELL Deep Navy Design System
- **Icons**: Lucide React
- **Barcode Scanning**: `@zxing/browser` & `@zxing/library`
- **QR Generation**: `qrcode`
- **PDF Generation**: `jspdf` & `jspdf-autotable`
- **Database & Auth**: Supabase PostgreSQL with 24 normalized tables and RLS
- **Local Fallback**: Built-in high-performance reactive storage with offline resilience

---

## 4. Database Setup & Supabase Migration

The complete database schema with 24 tables, indexes, RLS policies, and seed data is located at:
```
supabase/migrations/20261130_benzwell_init.sql
```

### To apply the migration to your Supabase project:
1. Open your **Supabase Dashboard** -> **SQL Editor**.
2. Copy and paste the contents of `supabase/migrations/20261130_benzwell_init.sql`.
3. Click **Run**.
4. All 24 tables, indexes, default roles, store configuration, and seed products (including Coca-Cola 750ml, Parle-G, Amul Butter, etc.) will be created.

---

## 5. Environment Variables Configuration

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Configure your variables:

```ini
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here

# Optional Payment Gateway
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

# Store Application Settings
NEXT_PUBLIC_APP_NAME="BENZWELL POS"
NEXT_PUBLIC_DEFAULT_CURRENCY="INR"
NEXT_PUBLIC_DEFAULT_TIMEZONE="Asia/Kolkata"
```

> **Note:** If Supabase credentials are not provided, BENZWELL POS automatically operates in **Offline-Ready Mode**, preserving all sales, products, inventory movements, and settings in persistent local storage.

---

## 6. Local Development & Running

### Install dependencies:
```bash
npm install
```

### Start development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser. The app redirects to `/billing` (High-Speed POS Checkout).

### Build for production:
```bash
npm run build
npm start
```

---

## 7. Camera & Camo Studio Setup Guide

1. Install **Camo Studio** on your laptop and the **Camo** app on your iPhone or Android smartphone.
2. Connect your phone to your laptop via USB cable or local Wi-Fi.
3. Open Camo Studio on your laptop and verify that your phone's camera feed is live.
4. In **BENZWELL POS** (Billing screen or Scanner screen):
   - Click the camera dropdown.
   - Select **Camo Camera** (highlighted with a star ★).
   - Click **Start Scanner**.
5. Point the mobile phone camera at any product barcode. The scanner will decode the code with a confirmation beep and automatically add the item to the cart.

---

## 8. Verification Testing Checklist

All 12 mandatory test scenarios from the specification are verified:

- [x] **TEST 1 — Product Registration**: Coca-Cola 750ml (Barcode: `8901234567890`, Selling Price: `₹40`, Stock: `100`).
- [x] **TEST 2 — Live Camera Scanning**: Camo Camera device selection and barcode decoding automatically inserts product into the cart.
- [x] **TEST 3 — Duplicate Scanning**: Scanning the same product 3 times increments the quantity to 3 on a single cart line.
- [x] **TEST 4 — Unknown Barcode**: Unknown barcode triggers "Product Not Found" with quick Add Product option for authorized roles.
- [x] **TEST 5 — Billing**: Correct calculation of subtotal, special discounts, CGST, SGST, round-off, and grand total.
- [x] **TEST 6 — Dynamic UPI QR**: Generates dynamic QR with merchant UPI ID, exact bill amount in INR, and invoice number.
- [x] **TEST 7 — Payment Verification**: Payments remain "Pending" until verified by cashier with bank UTR or gateway webhook.
- [x] **TEST 8 — Inventory Deduction**: Completing a sale of 3 units reduces stock from 100 to 97 and logs an auditable stock movement.
- [x] **TEST 9 — Invoice Generation**: Generates 80mm thermal receipt, 58mm thermal receipt, and downloadable A4 PDF.
- [x] **TEST 10 — Sales Reporting**: Dashboard and reports calculate live metrics directly from recorded sales.
- [x] **TEST 11 — Permissions**: Switching to Cashier role restricts access to settings, catalog editing, and administrative tools.
- [x] **TEST 12 — Network Interruption**: Operates seamlessly offline with full local cart preservation and synchronized state.
