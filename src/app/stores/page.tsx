'use client';

// =====================================================================
// BENZWELL POS - Multi-Store Management & Stock Transfers (/stores)
// Manage store branches, consolidated comparisons & stock transfers
// =====================================================================

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import {
  Store as StoreIcon,
  Plus,
  ArrowRightLeft,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldAlert,
} from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Invoice, Product, Profile, Store, StoreTransfer } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';

export default function StoresPage() {
  const [stores, setStores] = useState<Store[]>([]);
  const [activeStoreId, setActiveStoreId] = useState<string>('');
  const [transfers, setTransfers] = useState<StoreTransfer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [banner, setBanner] = useState('');

  // New Branch Form
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [phone, setPhone] = useState('');

  // Stock Transfer Form
  const [fromStoreId, setFromStoreId] = useState('');
  const [toStoreId, setToStoreId] = useState('');
  const [transferProdId, setTransferProdId] = useState('');
  const [transferQty, setTransferQty] = useState('5');

  useEffect(() => {
    const sync = () => {
      const list = benzwellStore.getStores();
      const prods = benzwellStore.getProducts();
      setStores(list);
      setActiveStoreId(benzwellStore.getActiveStoreId());
      setTransfers(benzwellStore.getStoreTransfers());
      setProducts(prods);
      setInvoices(benzwellStore.getInvoices());
      setProfile(benzwellStore.getProfile());
      setFromStoreId((prev) => prev || list[0]?.id || '');
      setToStoreId((prev) => prev || list[1]?.id || list[0]?.id || '');
      setTransferProdId((prev) => prev || prods[0]?.id || '');
    };
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || profile?.role === 'cashier') return;
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const created = benzwellStore.addStore({
      name: name.trim(),
      trade_name: `${name.trim()} RETAIL`,
      slug: `${slug}-${Date.now().toString().slice(-3)}`,
      address: `${city.trim() || 'Main Market'} Branch`,
      city: city.trim() || 'Mumbai',
      state: stateName.trim() || 'Maharashtra',
      state_code: '27',
      phone: phone.trim() || '+91 98000 00000',
      currency: 'INR',
      currency_symbol: '₹',
      timezone: 'Asia/Kolkata',
      is_active: true,
    });
    setName('');
    setCity('');
    setPhone('');
    setBanner(`Added branch "${created.name}". You can now switch stores or transfer inventory.`);
    setTimeout(() => setBanner(''), 4000);
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(transferQty, 10);
    const prod = products.find((p) => p.id === transferProdId);
    const fromStore = stores.find((s) => s.id === fromStoreId);
    const toStore = stores.find((s) => s.id === toStoreId);

    if (!prod || !fromStore || !toStore || fromStore.id === toStore.id || isNaN(qty) || qty <= 0) {
      setBanner('Select two distinct branches, a valid product, and quantity > 0.');
      return;
    }

    const trf = benzwellStore.createStoreTransfer({
      from_store_id: fromStore.id,
      from_store_name: fromStore.name,
      to_store_id: toStore.id,
      to_store_name: toStore.name,
      status: 'completed',
      items: [
        {
          product_id: prod.id,
          product_name: prod.name,
          barcode: prod.barcode,
          quantity: qty,
        },
      ],
      notes: 'Inter-branch inventory transfer',
      created_by: profile?.full_name || 'Owner',
    });
    setBanner(`Transfer ${trf.transfer_number} completed (${qty} × ${prod.name}).`);
    setTimeout(() => setBanner(''), 4000);
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
              <StoreIcon size={20} className="text-blue-600" />
              <span>Multi-Store & Branch Operations</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch active counter branch, inspect consolidated store performance, and transfer stock between locations.
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold">
            Active Branch: {stores.find((s) => s.id === activeStoreId)?.name || 'BENZWELL SUPERMARKET'}
          </span>
        </div>

        {banner && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2">
            <CheckCircle2 size={15} />
            <span className="font-semibold">{banner}</span>
          </div>
        )}

        {/* Branch Directory & Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {stores.map((s) => {
            const branchInvoices = invoices.filter(
              (i) => !i.is_cancelled && (i.store_id === s.id || (!i.store_id && s.id === stores[0]?.id))
            );
            const revenue = branchInvoices.reduce((acc, i) => acc + i.grand_total, 0);
            const isCurrent = s.id === activeStoreId;

            return (
              <div
                key={s.id}
                className={`bg-white rounded-2xl border p-5 shadow-sm flex flex-col justify-between space-y-4 ${
                  isCurrent ? 'border-blue-500 ring-2 ring-blue-100' : 'border-slate-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">{s.name}</h3>
                      <p className="text-[11px] font-mono text-slate-400">Slug: {s.slug}</p>
                    </div>
                    {isCurrent && (
                      <span className="px-2 py-0.5 bg-blue-600 text-white rounded-full text-[10px] font-bold uppercase">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <p className="flex items-center space-x-1.5">
                      <MapPin size={12} className="text-slate-400" />
                      <span>
                        {s.city}, {s.state}
                      </span>
                    </p>
                    <p className="flex items-center space-x-1.5 font-mono">
                      <Phone size={12} className="text-slate-400" />
                      <span>{s.phone}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Recorded Revenue
                    </span>
                    <span className="font-mono font-black text-slate-900 text-sm">
                      {formatCurrency(revenue)} ({branchInvoices.length} bills)
                    </span>
                  </div>
                  <button
                    onClick={() => benzwellStore.setActiveStoreId(s.id)}
                    disabled={isCurrent}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-blue-600 hover:text-white disabled:opacity-50 text-slate-800 rounded-lg text-xs font-bold transition-colors"
                  >
                    {isCurrent ? 'Selected' : 'Switch'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Branch + Inter-Branch Stock Transfer */}
        {profile?.role === 'cashier' ? (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center space-x-2">
            <ShieldAlert size={16} />
            <span>Only Owners and Managers can create store branches or transfer inventory.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Add Store Branch */}
            <form
              onSubmit={handleCreateBranch}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3 text-xs"
            >
              <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
                <Plus size={15} className="text-blue-600" />
                <span>Add Store Branch</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Branch Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. BENZWELL Pune West"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Pune"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">State</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Branch Phone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98220 00000"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl"
              >
                Create Branch
              </button>
            </form>

            {/* Stock Transfer Between Branches */}
            <form
              onSubmit={handleTransfer}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3 text-xs"
            >
              <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
                <ArrowRightLeft size={15} className="text-indigo-600" />
                <span>Transfer Stock Between Stores</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">From Store</label>
                  <select
                    value={fromStoreId}
                    onChange={(e) => setFromStoreId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">To Store</label>
                  <select
                    value={toStoreId}
                    onChange={(e) => setToStoreId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Product</label>
                  <select
                    value={transferProdId}
                    onChange={(e) => setTransferProdId(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stock: {p.stock_quantity})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    value={transferQty}
                    onChange={(e) => setTransferQty(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={stores.length < 2}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold rounded-xl"
              >
                {stores.length < 2 ? 'Add a Second Branch to Transfer Stock' : 'Execute Stock Transfer'}
              </button>
            </form>
          </div>
        )}

        {/* Transfer History Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Branch Stock Transfer Ledger</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Transfer #</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">From Branch</th>
                  <th className="py-2.5 px-3">To Branch</th>
                  <th className="py-2.5 px-3">Items</th>
                  <th className="py-2.5 px-4">Created By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transfers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      No inter-store transfers executed yet.
                    </td>
                  </tr>
                ) : (
                  transfers.map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-2.5 px-4 font-mono font-bold text-blue-600">
                        {tr.transfer_number}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">{formatDateTime(tr.created_at)}</td>
                      <td className="py-2.5 px-3 font-semibold">{tr.from_store_name}</td>
                      <td className="py-2.5 px-3 font-semibold">{tr.to_store_name}</td>
                      <td className="py-2.5 px-3">
                        {tr.items.map((it) => `${it.quantity} × ${it.product_name}`).join(', ')}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">{tr.created_by}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
