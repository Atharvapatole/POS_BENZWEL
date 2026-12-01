'use client';

// =====================================================================
// BENZWELL POS - Product Profitability Engine (/profitability)
// Purchase cost, selling price, gross profit, margin %, COGS & net profit
// =====================================================================

import React, { useEffect, useMemo, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Plus,
  Download,
  AlertTriangle,
  ShieldAlert,
  Calendar,
  Tag,
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { computeProfitabilityReport } from '@/lib/analytics/retail-intelligence';
import {
  Invoice,
  OperatingExpense,
  Product,
  ProductCategory,
  Profile,
} from '@/types';
import { formatCurrency } from '@/lib/utils/format';

export default function ProfitabilityPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<OperatingExpense[]>([]);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'all' | 'top' | 'low_margin' | 'loss'>('all');

  // Operating expense modal/form
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expCategory, setExpCategory] = useState('Rent');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');

  useEffect(() => {
    const sync = () => {
      setProducts(benzwellStore.getProducts());
      setCategories(benzwellStore.getCategories());
      setInvoices(benzwellStore.getInvoices());
      setExpenses(benzwellStore.getExpenses());
      setCurrentUser(benzwellStore.getProfile());
    };
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  const report = useMemo(
    () =>
      computeProfitabilityReport(
        products,
        categories,
        invoices,
        expenses,
        startDate || undefined,
        endDate || undefined
      ),
    [products, categories, invoices, expenses, startDate, endDate]
  );

  const displayedProducts = useMemo(() => {
    let list = report.products;
    if (categoryFilter !== 'ALL') {
      list = list.filter((p) => p.category_name === categoryFilter);
    }
    if (viewMode === 'top') {
      list = [...list].sort((a, b) => b.gross_profit - a.gross_profit);
    } else if (viewMode === 'low_margin') {
      list = [...list]
        .filter((p) => !p.is_selling_at_loss && p.gross_margin_pct < 15)
        .sort((a, b) => a.gross_margin_pct - b.gross_margin_pct);
    } else if (viewMode === 'loss') {
      list = list.filter((p) => p.is_selling_at_loss);
    }
    return list;
  }, [report.products, categoryFilter, viewMode]);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(expAmount);
    if (!expDesc.trim() || isNaN(amount) || amount <= 0) return;
    benzwellStore.addExpense({
      title: expDesc.trim(),
      category: expCategory,
      amount,
      payment_method: 'cash',
      expense_date: new Date().toISOString().slice(0, 10),
    });
    setExpDesc('');
    setExpAmount('');
    setShowExpenseForm(false);
  };

  const exportCsv = () => {
    const rows: string[][] = [
      ['BENZWELL Product Profitability Report'],
      ['Period', `${startDate || 'All'} to ${endDate || 'Current'}`],
      ['Net Revenue (Ex-Tax)', report.totals.netRevenueExTax.toFixed(2)],
      ['COGS', report.totals.totalCogs.toFixed(2)],
      ['Gross Profit', report.totals.grossProfit.toFixed(2)],
      ['Operating Expenses', report.totals.operatingExpenses.toFixed(2)],
      ['Net Profit', report.totals.netProfit.toFixed(2)],
      [],
      [
        'Product',
        'Category',
        'Cost Price',
        'Selling Price',
        'Units Sold',
        'Gross Revenue',
        'Discounts',
        'Tax',
        'COGS',
        'Gross Profit',
        'Margin %',
        'Loss Flag',
      ],
      ...displayedProducts.map((p) => [
        p.product_name,
        p.category_name,
        p.purchase_cost.toFixed(2),
        p.selling_price.toFixed(2),
        String(p.units_sold),
        p.gross_revenue.toFixed(2),
        p.discount_impact.toFixed(2),
        p.tax_collected.toFixed(2),
        p.cogs.toFixed(2),
        p.gross_profit.toFixed(2),
        p.gross_margin_pct.toFixed(2),
        p.is_selling_at_loss ? 'LOSS' : 'OK',
      ]),
    ];

    const csv =
      '\uFEFF' +
      rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `benzwell-profitability-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (currentUser && currentUser.role === 'cashier') {
    return (
      <AppLayout>
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 max-w-lg mx-auto mt-10">
          <ShieldAlert size={40} className="mx-auto text-rose-500" />
          <h2 className="text-lg font-bold text-slate-900">Restricted Financial Module</h2>
          <p className="text-xs text-slate-600">
            Purchase costs, gross margins, and operating expense profitability reports are accessible
            to Store Owners and Managers only.
          </p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Product Profitability & Margin Engine
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare COGS, discounts, tax, Gross Profit, and Operating Expenses for true Net Profit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <Calendar size={14} className="text-slate-400" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent text-xs text-slate-700 focus:outline-none"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent text-xs text-slate-700 focus:outline-none"
              />
            </div>

            <button
              onClick={() => setShowExpenseForm((s) => !s)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center space-x-1.5"
            >
              <Plus size={14} />
              <span>Log Operating Expense</span>
            </button>

            <button
              onClick={exportCsv}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-sm"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Optional Operating Expense Form */}
        {showExpenseForm && (
          <form
            onSubmit={handleAddExpense}
            className="bg-white p-4 rounded-2xl border border-blue-200 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Category</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              >
                <option>Rent</option>
                <option>Electricity & Utilities</option>
                <option>Staff Salaries</option>
                <option>Packaging & Supplies</option>
                <option>Marketing</option>
                <option>Other Overhead</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Description</label>
              <input
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="e.g. Monthly shop electricity"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">Amount (₹)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="2500"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg"
            >
              Save Expense
            </button>
          </form>
        )}

        {/* Executive KPI Cards — Gross vs Net Profit clearly separated */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Net Sales (Ex-GST)</span>
            <p className="text-xl font-black text-slate-900 mt-1 font-mono">
              {formatCurrency(report.totals.netRevenueExTax)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              GST: {formatCurrency(report.totals.taxCollected)} • Disc:{' '}
              {formatCurrency(report.totals.discountsGiven)}
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Cost of Goods (COGS)</span>
            <p className="text-xl font-black text-slate-900 mt-1 font-mono">
              {formatCurrency(report.totals.totalCogs)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Based on purchase cost</p>
          </div>

          <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 shadow-sm">
            <span className="text-[11px] font-bold text-emerald-700 uppercase">Gross Profit</span>
            <p className="text-xl font-black text-emerald-900 mt-1 font-mono">
              {formatCurrency(report.totals.grossProfit)}
            </p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
              Gross Margin: {report.totals.grossMarginPct}%
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Operating Expenses</span>
            <p className="text-xl font-black text-amber-700 mt-1 font-mono">
              {formatCurrency(report.totals.operatingExpenses)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">{expenses.length} recorded entries</p>
          </div>

          <div
            className={`p-4 rounded-xl border shadow-sm ${
              report.totals.netProfit >= 0
                ? 'bg-blue-50/70 border-blue-200'
                : 'bg-rose-50/70 border-rose-200'
            }`}
          >
            <span className="text-[11px] font-bold text-slate-700 uppercase flex items-center space-x-1">
              <DollarSign size={12} />
              <span>Net Profit (After OpEx)</span>
            </span>
            <p
              className={`text-xl font-black mt-1 font-mono ${
                report.totals.netProfit >= 0 ? 'text-blue-900' : 'text-rose-700'
              }`}
            >
              {formatCurrency(report.totals.netProfit)}
            </p>
            <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
              Net Margin: {report.totals.netMarginPct}%
            </p>
          </div>
        </div>

        {/* Category Profitability Summary */}
        {report.categorySummary.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Tag size={15} className="text-blue-600" />
              <span>Category Profitability Breakdown</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {report.categorySummary.map((cat) => (
                <div
                  key={cat.category_name}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{cat.category_name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
                      {cat.margin_pct}% margin
                    </span>
                  </div>
                  <p className="text-sm font-black text-emerald-700 font-mono">
                    {formatCurrency(cat.gross_profit)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Rev: {formatCurrency(cat.revenue)} • COGS: {formatCurrency(cat.cogs)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Product Margin Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: `All Products (${report.products.length})` },
                { id: 'top', label: 'Highest Profit' },
                { id: 'low_margin', label: 'Low Margin (<15%)' },
                { id: 'loss', label: 'Loss-Making Items' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setViewMode(tab.id as typeof viewMode)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    viewMode === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Categories</option>
              {report.categorySummary.map((c) => (
                <option key={c.category_name} value={c.category_name}>
                  {c.category_name}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3 text-right">Cost</th>
                  <th className="py-3 px-3 text-right">Selling</th>
                  <th className="py-3 px-3 text-center">Units Sold</th>
                  <th className="py-3 px-3 text-right">Discounts</th>
                  <th className="py-3 px-3 text-right">Gross Profit</th>
                  <th className="py-3 px-4 text-right">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedProducts.map((item) => (
                  <tr key={item.product_id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900 flex items-center space-x-2">
                      <span>{item.product_name}</span>
                      {item.is_selling_at_loss && (
                        <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[10px] font-bold">
                          <AlertTriangle size={10} />
                          <span>LOSS</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{item.category_name}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600">
                      ₹{item.purchase_cost.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900">
                      ₹{item.selling_price.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-slate-800">
                      {item.units_sold}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-amber-700">
                      ₹{item.discount_impact.toFixed(2)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-bold ${
                        item.gross_profit < 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(item.gross_profit)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.is_selling_at_loss
                            ? 'bg-rose-50 text-rose-700'
                            : item.gross_margin_pct < 15
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.gross_margin_pct >= 0 ? (
                          <TrendingUp size={10} />
                        ) : (
                          <TrendingDown size={10} />
                        )}
                        <span>{item.gross_margin_pct.toFixed(1)}%</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
