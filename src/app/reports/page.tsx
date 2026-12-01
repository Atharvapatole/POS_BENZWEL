'use client';

// =====================================================================
// BENZWELL POS - Comprehensive Reports & Financial Analytics
// Real record calculations respecting stores and user permissions
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { 
  BarChart3, 
  TrendingUp, 
  Download, 
  Calendar, 
  DollarSign, 
  CreditCard, 
  QrCode, 
  Banknote,
  Users,
  Package
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Invoice, Product } from '@/types';
import { formatCurrency } from '@/lib/utils/format';

export default function ReportsPage() {
  const [invoices, setInvoices] = useState<Invoice[]>(benzwellStore.getInvoices());
  const [products, setProducts] = useState<Product[]>(benzwellStore.getProducts());
  const [timeFilter, setTimeFilter] = useState<'today' | '7days' | 'month' | 'all'>('all');

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setInvoices(benzwellStore.getInvoices());
      setProducts(benzwellStore.getProducts());
    });
    return () => unsub();
  }, []);

  // Filter invoices by time period
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const filteredInvoices = invoices.filter((inv) => {
    const invDate = new Date(inv.invoice_date);
    if (timeFilter === 'today') return inv.invoice_date.startsWith(todayStr);
    if (timeFilter === '7days') return invDate >= sevenDaysAgo;
    if (timeFilter === 'month') return invDate >= monthStart;
    return true;
  });

  // Financial aggregates
  const totalGross = filteredInvoices.reduce((acc, inv) => acc + inv.subtotal, 0);
  const totalDiscounts = filteredInvoices.reduce((acc, inv) => acc + inv.discount_amount, 0);
  const totalTaxCollected = filteredInvoices.reduce((acc, inv) => acc + inv.total_tax, 0);
  const totalNetSales = filteredInvoices.reduce((acc, inv) => acc + inv.grand_total, 0);

  // Collections by method
  const upiTotal = filteredInvoices.filter((i) => i.payment_method === 'upi').reduce((acc, i) => acc + i.grand_total, 0);
  const cashTotal = filteredInvoices.filter((i) => i.payment_method === 'cash').reduce((acc, i) => acc + i.grand_total, 0);
  const cardTotal = filteredInvoices.filter((i) => i.payment_method === 'card').reduce((acc, i) => acc + i.grand_total, 0);
  const splitTotal = filteredInvoices.filter((i) => i.payment_method === 'split').reduce((acc, i) => acc + i.grand_total, 0);

  // Cashier wise totals
  const cashierMap = filteredInvoices.reduce<Record<string, { count: number; total: number }>>((acc, inv) => {
    const name = inv.cashier_name || 'Cashier';
    if (!acc[name]) acc[name] = { count: 0, total: 0 };
    acc[name].count += 1;
    acc[name].total += inv.grand_total;
    return acc;
  }, {});

  // CSV Export of report
  const handleExportReportCSV = () => {
    const headers = ['Invoice Number', 'Date', 'Customer', 'Cashier', 'Subtotal', 'Discount', 'GST', 'Grand Total', 'Payment Method'];
    const rows = filteredInvoices.map((inv) => [
      inv.invoice_number,
      inv.invoice_date,
      `"${inv.customer_name}"`,
      `"${inv.cashier_name}"`,
      inv.subtotal,
      inv.discount_amount,
      inv.total_tax,
      inv.grand_total,
      inv.payment_method,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `BENZWELL_SalesReport_${timeFilter}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Business Intelligence & Reports
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Sales volume, collections by payment mode, and cashier audit.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            {/* Filter Selector */}
            <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setTimeFilter('today')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeFilter === 'today' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Today
              </button>
              <button
                onClick={() => setTimeFilter('7days')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeFilter === '7days' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                7 Days
              </button>
              <button
                onClick={() => setTimeFilter('month')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeFilter === 'month' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                This Month
              </button>
              <button
                onClick={() => setTimeFilter('all')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeFilter === 'all' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Time
              </button>
            </div>

            <button
              onClick={handleExportReportCSV}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center space-x-1.5 transition-all shadow-sm"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* METRICS ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Gross Sales</span>
            <p className="text-2xl font-black text-slate-900 mt-1 font-sans">{formatCurrency(totalGross)}</p>
            <p className="text-[11px] text-slate-400 mt-1">{filteredInvoices.length} invoices generated</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Discounts Given</span>
            <p className="text-2xl font-black text-emerald-600 mt-1 font-sans">{formatCurrency(totalDiscounts)}</p>
            <p className="text-[11px] text-slate-400 mt-1">Special & line discounts</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total GST Collected</span>
            <p className="text-2xl font-black text-blue-600 mt-1 font-sans">{formatCurrency(totalTaxCollected)}</p>
            <p className="text-[11px] text-slate-400 mt-1">CGST + SGST + IGST</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Net Sales Revenue</span>
            <p className="text-2xl font-black text-slate-900 mt-1 font-sans">{formatCurrency(totalNetSales)}</p>
            <p className="text-[11px] text-slate-400 mt-1">Real database records</p>
          </div>
        </div>

        {/* PAYMENT METHODS & CASHIER BREAKDOWN */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Payment Method Distribution */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">Payment Method Distribution</h3>
            
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span className="flex items-center space-x-1.5">
                    <QrCode size={14} className="text-blue-600" />
                    <span>Dynamic UPI QR</span>
                  </span>
                  <span>{formatCurrency(upiTotal)}</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${totalNetSales ? (upiTotal / totalNetSales) * 100 : 0}%` }}
                  ></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span className="flex items-center space-x-1.5">
                    <Banknote size={14} className="text-emerald-600" />
                    <span>Cash Counter</span>
                  </span>
                  <span>{formatCurrency(cashTotal)}</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full"
                    style={{ width: `${totalNetSales ? (cashTotal / totalNetSales) * 100 : 0}%` }}
                  ></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span className="flex items-center space-x-1.5">
                    <CreditCard size={14} className="text-purple-600" />
                    <span>Card Terminal</span>
                  </span>
                  <span>{formatCurrency(cardTotal)}</span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-600 rounded-full"
                    style={{ width: `${totalNetSales ? (cardTotal / totalNetSales) * 100 : 0}%` }}
                  ></div>
                </div>
              </div>

              {splitTotal > 0 && (
                <div>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>Split Payments</span>
                    <span>{formatCurrency(splitTotal)}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${totalNetSales ? (splitTotal / totalNetSales) * 100 : 0}%` }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Cashier Performance */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">Cashier Sales Performance</h3>

            <div className="space-y-3">
              {Object.keys(cashierMap).length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No sales in this date period.</p>
              ) : (
                Object.entries(cashierMap).map(([cashierName, data]) => (
                  <div key={cashierName} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{cashierName}</p>
                      <p className="text-[11px] text-slate-500">{data.count} bills finalized</p>
                    </div>
                    <span className="font-black text-slate-900 text-sm">{formatCurrency(data.total)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
