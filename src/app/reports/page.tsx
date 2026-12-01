'use client';

// =====================================================================
// BENZWELL POS - Advanced Reports & Financial Exports (/reports)
// Sales, Product/Category, GST, Inventory Valuation, Purchases,
// Customers & Profitability reports with PDF, CSV & Excel exports (IST)
// =====================================================================

import React, { useEffect, useMemo, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import {
  BarChart3,
  Download,
  FileText,
  QrCode,
  Banknote,
  CreditCard,
  Calendar,
  Package,
  Users,
  ShieldAlert,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { benzwellStore, DEFAULT_SETTINGS } from '@/lib/storage/benzwell-store';
import { computeProfitabilityReport } from '@/lib/analytics/retail-intelligence';
import {
  Customer,
  Invoice,
  OperatingExpense,
  Product,
  ProductCategory,
  Profile,
  Purchase,
  Store,
  StoreSettings,
} from '@/types';
import { formatCurrency } from '@/lib/utils/format';

type ReportTab =
  | 'sales'
  | 'products'
  | 'gst'
  | 'valuation'
  | 'purchases'
  | 'customers'
  | 'profitability';

export default function ReportsPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [expenses, setExpenses] = useState<OperatingExpense[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [activeTab, setActiveTab] = useState<ReportTab>('sales');
  const [timeFilter, setTimeFilter] = useState<'today' | '7days' | 'month' | 'custom' | 'all'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [storeFilter, setStoreFilter] = useState('ALL');

  useEffect(() => {
    const sync = () => {
      setInvoices(benzwellStore.getInvoices());
      setProducts(benzwellStore.getProducts());
      setCategories(benzwellStore.getCategories());
      setPurchases(benzwellStore.getPurchases());
      setCustomers(benzwellStore.getCustomers());
      setExpenses(benzwellStore.getExpenses());
      setStores(benzwellStore.getStores());
      setSettings(benzwellStore.getSettings());
      setProfile(benzwellStore.getProfile());
    };
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  const filteredInvoices = useMemo(() => {
    const now = new Date();
    const todayIst = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const sevenAgo = new Date(now.getTime() - 7 * 86400000).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Kolkata',
    });
    const monthPrefix = todayIst.slice(0, 7);

    return invoices.filter((inv) => {
      if (inv.is_cancelled) return false;
      if (storeFilter !== 'ALL' && inv.store_id !== storeFilter) return false;
      const d = inv.invoice_date.slice(0, 10);
      if (timeFilter === 'today') return d === todayIst;
      if (timeFilter === '7days') return d >= sevenAgo;
      if (timeFilter === 'month') return d.startsWith(monthPrefix);
      if (timeFilter === 'custom') {
        if (startDate && d < startDate) return false;
        if (endDate && d > endDate) return false;
      }
      return true;
    });
  }, [invoices, timeFilter, startDate, endDate, storeFilter]);

  const totalGross = filteredInvoices.reduce((acc, inv) => acc + inv.subtotal, 0);
  const totalDiscounts = filteredInvoices.reduce((acc, inv) => acc + inv.discount_amount, 0);
  const totalTaxCollected = filteredInvoices.reduce((acc, inv) => acc + inv.total_tax, 0);
  const totalNetSales = filteredInvoices.reduce((acc, inv) => acc + inv.grand_total, 0);

  const upiTotal = filteredInvoices
    .filter((i) => i.payment_method === 'upi')
    .reduce((acc, i) => acc + i.grand_total, 0);
  const cashTotal = filteredInvoices
    .filter((i) => i.payment_method === 'cash')
    .reduce((acc, i) => acc + i.grand_total, 0);
  const cardTotal = filteredInvoices
    .filter((i) => i.payment_method === 'card')
    .reduce((acc, i) => acc + i.grand_total, 0);
  const splitTotal = filteredInvoices
    .filter((i) => i.payment_method === 'split')
    .reduce((acc, i) => acc + i.grand_total, 0);

  const cashierMap = useMemo(() => {
    return filteredInvoices.reduce<Record<string, { count: number; total: number }>>((acc, inv) => {
      const name = inv.cashier_name || 'Cashier';
      if (!acc[name]) acc[name] = { count: 0, total: 0 };
      acc[name].count += 1;
      acc[name].total += inv.grand_total;
      return acc;
    }, {});
  }, [filteredInvoices]);

  const profitReport = useMemo(
    () =>
      computeProfitabilityReport(
        products,
        categories,
        filteredInvoices,
        expenses,
        timeFilter === 'custom' ? startDate || undefined : undefined,
        timeFilter === 'custom' ? endDate || undefined : undefined
      ),
    [products, categories, filteredInvoices, expenses, timeFilter, startDate, endDate]
  );

  const gstSlabSummary = useMemo(() => {
    const slabs = new Map<number, { rate: number; taxable: number; cgst: number; sgst: number; totalTax: number }>();
    for (const inv of filteredInvoices) {
      for (const item of inv.items || []) {
        const rate = item.gst_rate ?? 0;
        const cur = slabs.get(rate) || { rate, taxable: 0, cgst: 0, sgst: 0, totalTax: 0 };
        cur.taxable += item.taxable_amount;
        cur.cgst += item.cgst_amount;
        cur.sgst += item.sgst_amount;
        cur.totalTax += item.cgst_amount + item.sgst_amount + item.igst_amount;
        slabs.set(rate, cur);
      }
    }
    return Array.from(slabs.values()).sort((a, b) => a.rate - b.rate);
  }, [filteredInvoices]);

  const totalInventoryCostValue = products.reduce(
    (s, p) => s + p.purchase_price * Math.max(0, p.stock_quantity),
    0
  );
  const totalInventoryRetailValue = products.reduce(
    (s, p) => s + p.selling_price * Math.max(0, p.stock_quantity),
    0
  );

  const handleExportCsvOrExcel = (isExcelBom: boolean) => {
    const headers = [
      'Invoice Number',
      'Date (IST)',
      'Customer',
      'Cashier',
      'Subtotal',
      'Discount',
      'GST',
      'Grand Total',
      'Payment Method',
    ];
    const rows = filteredInvoices.map((inv) => [
      inv.invoice_number,
      inv.invoice_date,
      `"${inv.customer_name.replace(/"/g, '""')}"`,
      `"${inv.cashier_name.replace(/"/g, '""')}"`,
      inv.subtotal.toFixed(2),
      inv.discount_amount.toFixed(2),
      inv.total_tax.toFixed(2),
      inv.grand_total.toFixed(2),
      inv.payment_method.toUpperCase(),
    ]);
    const csvBody = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const content = isExcelBom ? `\uFEFF${csvBody}` : csvBody;
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `BENZWELL_${activeTab.toUpperCase()}_${timeFilter}_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFontSize(15);
    doc.text(`${settings.business_name} — ${activeTab.toUpperCase()} REPORT`, 14, 16);
    doc.setFontSize(9);
    doc.text(
      `Period: ${timeFilter.toUpperCase()} | Generated: ${new Date().toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
      })} IST`,
      14,
      22
    );

    autoTable(doc, {
      startY: 28,
      head: [['Invoice #', 'Date', 'Customer', 'Cashier', 'GST', 'Total', 'Mode']],
      body: filteredInvoices.map((inv) => [
        inv.invoice_number,
        inv.invoice_date.slice(0, 10),
        inv.customer_name,
        inv.cashier_name,
        `Rs.${inv.total_tax.toFixed(2)}`,
        `Rs.${inv.grand_total.toFixed(2)}`,
        inv.payment_method.toUpperCase(),
      ]),
    });

    doc.save(`BENZWELL_Report_${activeTab}_${Date.now()}.pdf`);
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* Header & Export Toolbar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
              <BarChart3 size={20} className="text-blue-600" />
              <span>Comprehensive Retail Reports & Exports</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              IST-aligned analytics across Sales, Products, GST Tax Slabs, Inventory Valuation, Purchases, Customers & Profitability.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stores.length > 1 && (
              <select
                value={storeFilter}
                onChange={(e) => setStoreFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white font-semibold"
              >
                <option value="ALL">All Branches ({stores.length})</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}

            <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              {(['today', '7days', 'month', 'custom', 'all'] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setTimeFilter(tf)}
                  className={`px-2.5 py-1 rounded-lg capitalize ${
                    timeFilter === tf ? 'bg-blue-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tf === '7days' ? '7 Days' : tf === 'month' ? 'Month' : tf}
                </button>
              ))}
            </div>

            {timeFilter === 'custom' && (
              <div className="flex items-center space-x-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                <Calendar size={13} className="text-slate-400" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-xs focus:outline-none"
                />
                <span>-</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-xs focus:outline-none"
                />
              </div>
            )}

            <button
              onClick={handleExportPdf}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center space-x-1.5"
            >
              <FileText size={14} />
              <span>Export PDF</span>
            </button>
            <button
              onClick={() => handleExportCsvOrExcel(false)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center space-x-1.5"
            >
              <Download size={14} />
              <span>CSV</span>
            </button>
            <button
              onClick={() => handleExportCsvOrExcel(true)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center space-x-1.5"
            >
              <Download size={14} />
              <span>Excel CSV</span>
            </button>
          </div>
        </div>

        {/* Report Section Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'sales', label: 'Sales & Cashiers' },
            { id: 'products', label: 'Product & Category' },
            { id: 'gst', label: 'GST Tax Summary' },
            { id: 'valuation', label: 'Stock Valuation' },
            { id: 'purchases', label: 'Purchases & Suppliers' },
            { id: 'customers', label: 'Customer Spend' },
            { id: 'profitability', label: 'Profitability' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as ReportTab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase">Gross Sales</span>
            <p className="text-2xl font-black text-slate-900 mt-1">{formatCurrency(totalGross)}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{filteredInvoices.length} invoices</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase">Discounts</span>
            <p className="text-2xl font-black text-emerald-600 mt-1">{formatCurrency(totalDiscounts)}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase">GST Collected</span>
            <p className="text-2xl font-black text-blue-600 mt-1">{formatCurrency(totalTaxCollected)}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 uppercase">Net Collected</span>
            <p className="text-2xl font-black text-slate-900 mt-1">{formatCurrency(totalNetSales)}</p>
          </div>
        </div>

        {/* TAB 1: SALES, PAYMENTS & CASHIERS */}
        {activeTab === 'sales' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Payment Mode Split</h3>
              {[
                { label: 'Dynamic UPI QR', val: upiTotal, color: 'bg-blue-600', icon: QrCode },
                { label: 'Cash Counter', val: cashTotal, color: 'bg-emerald-600', icon: Banknote },
                { label: 'Card Terminal', val: cardTotal, color: 'bg-purple-600', icon: CreditCard },
                { label: 'Split Payments', val: splitTotal, color: 'bg-amber-500', icon: Banknote },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <div key={row.label}>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span className="flex items-center space-x-1.5">
                        <Icon size={14} />
                        <span>{row.label}</span>
                      </span>
                      <span className="font-mono">{formatCurrency(row.val)}</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${row.color} rounded-full`}
                        style={{ width: `${totalNetSales ? (row.val / totalNetSales) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Cashier Performance</h3>
              {Object.keys(cashierMap).length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No sales recorded for selected period.</p>
              ) : (
                Object.entries(cashierMap).map(([name, data]) => (
                  <div
                    key={name}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{name}</p>
                      <p className="text-[11px] text-slate-500">{data.count} finalized bills</p>
                    </div>
                    <span className="font-black font-mono text-slate-900">
                      {formatCurrency(data.total)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PRODUCT & CATEGORY REPORT */}
        {activeTab === 'products' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3 text-center">Units Sold</th>
                  <th className="py-3 px-3 text-right">Discounts</th>
                  <th className="py-3 px-4 text-right">Gross Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profitReport.products.map((p) => (
                  <tr key={p.product_id}>
                    <td className="py-2.5 px-4 font-bold text-slate-900">{p.product_name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{p.category_name}</td>
                    <td className="py-2.5 px-3 text-center font-bold">{p.units_sold}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                      {formatCurrency(p.discount_impact)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold">
                      {formatCurrency(p.gross_revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: GST TAX REPORT */}
        {activeTab === 'gst' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">GST Slab (%)</th>
                  <th className="py-3 px-3 text-right">Taxable Value</th>
                  <th className="py-3 px-3 text-right">CGST</th>
                  <th className="py-3 px-3 text-right">SGST</th>
                  <th className="py-3 px-4 text-right">Total GST</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gstSlabSummary.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-slate-400">
                      No taxable invoice lines in selected range.
                    </td>
                  </tr>
                ) : (
                  gstSlabSummary.map((s) => (
                    <tr key={s.rate}>
                      <td className="py-2.5 px-4 font-bold">{s.rate}% GST</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(s.taxable)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(s.cgst)}</td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(s.sgst)}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-blue-700">
                        {formatCurrency(s.totalTax)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: INVENTORY VALUATION */}
        {activeTab === 'valuation' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center space-x-3">
                <Package size={24} className="text-blue-600" />
                <div>
                  <span className="text-[11px] uppercase font-bold text-slate-500">Inventory Cost Value</span>
                  <p className="text-xl font-black text-slate-900 font-mono">
                    {formatCurrency(totalInventoryCostValue)}
                  </p>
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center space-x-3">
                <Package size={24} className="text-emerald-600" />
                <div>
                  <span className="text-[11px] uppercase font-bold text-slate-500">Potential Retail Value</span>
                  <p className="text-xl font-black text-emerald-700 font-mono">
                    {formatCurrency(totalInventoryRetailValue)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: PURCHASES REPORT */}
        {activeTab === 'purchases' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">PO #</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Supplier</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-slate-400">
                      No purchase orders recorded yet.
                    </td>
                  </tr>
                ) : (
                  purchases.map((po) => (
                    <tr key={po.id}>
                      <td className="py-2.5 px-4 font-mono font-bold text-blue-600">{po.purchase_number}</td>
                      <td className="py-2.5 px-3 text-slate-500">{po.purchase_date}</td>
                      <td className="py-2.5 px-3 font-semibold">{po.supplier_name || '-'}</td>
                      <td className="py-2.5 px-3 uppercase font-bold text-[10px]">{po.payment_status}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold">
                        {formatCurrency(po.total_amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 6: CUSTOMERS REPORT */}
        {activeTab === 'customers' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-3">Tier</th>
                  <th className="py-3 px-3 text-center">Orders</th>
                  <th className="py-3 px-3 text-right">Loyalty Points</th>
                  <th className="py-3 px-4 text-right">Total Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...customers]
                  .sort((a, b) => b.total_spent - a.total_spent)
                  .map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 px-4 font-bold text-slate-900 flex items-center space-x-1.5">
                        <Users size={13} className="text-slate-400" />
                        <span>{c.name}</span>
                      </td>
                      <td className="py-2.5 px-3 uppercase text-[10px] font-bold">{c.loyalty_tier || 'bronze'}</td>
                      <td className="py-2.5 px-3 text-center font-bold">{c.total_purchases}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-amber-700">{c.loyalty_points || 0}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold">
                        {formatCurrency(c.total_spent)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 7: PROFITABILITY REPORT */}
        {activeTab === 'profitability' && (
          profile?.role === 'cashier' ? (
            <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-xs text-slate-500 space-y-2">
              <ShieldAlert size={28} className="mx-auto text-rose-500" />
              <p>Profitability figures are restricted to Store Owners and Managers.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <span className="text-xs font-bold uppercase text-slate-500">Total COGS</span>
                <p className="text-2xl font-black text-slate-900 mt-1 font-mono">
                  {formatCurrency(profitReport.totals.totalCogs)}
                </p>
              </div>
              <div className="bg-emerald-50 p-5 rounded-xl border border-emerald-200">
                <span className="text-xs font-bold uppercase text-emerald-700">Gross Profit</span>
                <p className="text-2xl font-black text-emerald-900 mt-1 font-mono">
                  {formatCurrency(profitReport.totals.grossProfit)} ({profitReport.totals.grossMarginPct}%)
                </p>
              </div>
              <div className="bg-blue-50 p-5 rounded-xl border border-blue-200">
                <span className="text-xs font-bold uppercase text-blue-700">Net Profit (After OpEx)</span>
                <p className="text-2xl font-black text-blue-900 mt-1 font-mono">
                  {formatCurrency(profitReport.totals.netProfit)} ({profitReport.totals.netMarginPct}%)
                </p>
              </div>
            </div>
          )
        )}
      </div>
    </AppLayout>
  );
}
