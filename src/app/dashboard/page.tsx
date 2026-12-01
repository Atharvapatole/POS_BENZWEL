'use client';

// =====================================================================
// BENZWELL POS - Executive Dashboard
// Real-time Metrics & Analytics Calculated from Database Records
// =====================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import { 
  TrendingUp, 
  Receipt, 
  Package, 
  Users, 
  AlertTriangle, 
  CreditCard, 
  Banknote, 
  QrCode, 
  ArrowUpRight, 
  ShoppingCart, 
  Boxes, 
  Eye, 
  Printer, 
  CheckCircle2, 
  Clock 
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';
import { Invoice } from '@/types';
import ThermalReceiptModal from '@/components/billing/ThermalReceiptModal';

export default function DashboardPage() {
  const [invoices, setInvoices] = useState(benzwellStore.getInvoices());
  const [products, setProducts] = useState(benzwellStore.getProducts());
  const [customers, setCustomers] = useState(benzwellStore.getCustomers());
  const [payments, setPayments] = useState(benzwellStore.getPayments());
  const [storeSettings] = useState(benzwellStore.getSettings());

  // Invoice viewer modal
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setInvoices(benzwellStore.getInvoices());
      setProducts(benzwellStore.getProducts());
      setCustomers(benzwellStore.getCustomers());
      setPayments(benzwellStore.getPayments());
    });
    return () => unsub();
  }, []);

  // Compute real metrics
  const todayStr = new Date().toISOString().split('T')[0];
  const todayInvoices = invoices.filter((inv) => inv.invoice_date.startsWith(todayStr));

  const todaySales = todayInvoices.reduce((sum, inv) => sum + inv.grand_total, 0);
  const totalInvoicesCount = todayInvoices.length;

  const totalInventoryValue = products.reduce(
    (sum, p) => sum + p.purchase_price * Math.max(0, p.stock_quantity),
    0
  );

  const lowStockCount = products.filter(
    (p) => p.stock_quantity > 0 && p.stock_quantity <= p.min_stock_threshold
  ).length;

  const outOfStockCount = products.filter((p) => p.stock_quantity <= 0).length;

  // Real payment method collections
  const todayCashCollections = todayInvoices
    .filter((inv) => inv.payment_method === 'cash')
    .reduce((sum, inv) => sum + inv.grand_total, 0);

  const todayUpiCollections = todayInvoices
    .filter((inv) => inv.payment_method === 'upi')
    .reduce((sum, inv) => sum + inv.grand_total, 0);

  const pendingPaymentsCount = invoices.filter((inv) => inv.payment_status === 'pending').length;

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Welcome & Fast Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Executive Dashboard
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time supermarket metrics, sales collections, and inventory levels.
            </p>
          </div>

          <Link
            href="/billing"
            className="inline-flex items-center space-x-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/30 transition-all shrink-0"
          >
            <ShoppingCart size={16} />
            <span>Open POS Billing (F1)</span>
          </Link>
        </div>

        {/* METRICS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Metric 1: Today's Sales */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Today's Sales</span>
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <TrendingUp size={18} />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2 font-sans">
              {formatCurrency(todaySales)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              {totalInvoicesCount} invoices generated today
            </p>
          </div>

          {/* Metric 2: UPI Collections */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">UPI Collections</span>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <QrCode size={18} />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2 font-sans">
              {formatCurrency(todayUpiCollections)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              Cash: {formatCurrency(todayCashCollections)}
            </p>
          </div>

          {/* Metric 3: Total Products & Value */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Inventory Value</span>
              <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                <Boxes size={18} />
              </div>
            </div>
            <p className="text-2xl font-black text-slate-900 mt-2 font-sans">
              {formatCurrency(totalInventoryValue)}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              {products.length} registered products
            </p>
          </div>

          {/* Metric 4: Low Stock Alerts */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Stock Alerts</span>
              <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                <AlertTriangle size={18} />
              </div>
            </div>
            <p className="text-2xl font-black text-amber-600 mt-2 font-sans">
              {lowStockCount + outOfStockCount}
            </p>
            <p className="text-[11px] text-slate-500 mt-1 font-medium">
              {lowStockCount} low stock • {outOfStockCount} out of stock
            </p>
          </div>
        </div>

        {/* SUMMARY CARDS: Top Products & Customers */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Top Selling Products List */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-800 text-sm">Product Catalog Overview</h3>
              <Link href="/products" className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center space-x-1">
                <span>View All Products</span>
                <ArrowUpRight size={14} />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-2.5 px-3">Product</th>
                    <th className="py-2.5 px-3">Barcode</th>
                    <th className="py-2.5 px-3 text-right">Selling Price</th>
                    <th className="py-2.5 px-3 text-center">Stock</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.slice(0, 5).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{p.name}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-500">{p.barcode}</td>
                      <td className="py-2.5 px-3 text-right font-medium text-slate-900 font-mono">
                        ₹{p.selling_price.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold">
                        <span className={p.stock_quantity <= p.min_stock_threshold ? 'text-amber-600' : 'text-slate-800'}>
                          {p.stock_quantity}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700">
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Store Stats Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h3 className="font-bold text-slate-800 text-sm">Store Configuration</h3>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Business:</span>
                <span className="font-bold text-slate-800">{storeSettings.business_name}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">GSTIN:</span>
                <span className="font-mono font-semibold text-slate-700">{storeSettings.gstin || 'Not registered'}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">UPI VPA:</span>
                <span className="font-mono font-semibold text-blue-600">{storeSettings.upi_vpa}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Receipt Format:</span>
                <span className="font-semibold text-slate-800 uppercase">{storeSettings.thermal_printer_size} Thermal</span>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-slate-500">Active Customers:</span>
                <span className="font-bold text-slate-800">{customers.length} registered</span>
              </div>
            </div>

            <Link
              href="/settings"
              className="block w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-center text-xs font-semibold rounded-lg transition-colors"
            >
              Configure Store Settings
            </Link>
          </div>
        </div>

        {/* RECENT INVOICES TABLE */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800 text-base">Recent Billing Transactions</h3>
              <p className="text-xs text-slate-500">All customer invoices and live payment statuses</p>
            </div>
            <Link href="/sales" className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center space-x-1">
              <span>Full Sales History</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          {invoices.length === 0 ? (
            <div className="text-center py-10 text-slate-400">
              <Receipt size={36} className="mx-auto mb-2 text-slate-300" />
              <p className="text-xs font-medium">No sales recorded yet.</p>
              <Link href="/billing" className="mt-2 inline-block text-xs font-bold text-blue-600 hover:underline">
                Create First Bill
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="py-3 px-3">Invoice #</th>
                    <th className="py-3 px-3">Customer</th>
                    <th className="py-3 px-3">Date & Time</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 px-3 text-center">Payment</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3">Cashier</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.slice(0, 8).map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-blue-600">
                        {inv.invoice_number}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {inv.customer_name}
                      </td>
                      <td className="py-3 px-3 text-slate-500">
                        {formatDateTime(inv.invoice_date)}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-slate-900 font-mono">
                        {formatCurrency(inv.grand_total)}
                      </td>
                      <td className="py-3 px-3 text-center uppercase font-bold text-[10px] text-slate-700">
                        {inv.payment_method}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700">
                          {inv.payment_status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 text-[11px]">
                        {inv.cashier_name}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => setSelectedInvoice(inv)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition-colors flex items-center space-x-1 mx-auto"
                        >
                          <Printer size={13} />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Invoice Viewer Modal */}
      {selectedInvoice && (
        <ThermalReceiptModal
          invoice={selectedInvoice}
          settings={storeSettings}
          onClose={() => setSelectedInvoice(null)}
          onNewBill={() => setSelectedInvoice(null)}
        />
      )}
    </AppLayout>
  );
}
