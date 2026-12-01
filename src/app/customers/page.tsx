'use client';

// =====================================================================
// BENZWELL POS - Customer CRM & History
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Users, Plus, Search, Phone, Mail, MapPin, Receipt, X } from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import { Customer, Invoice } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';
import ThermalReceiptModal from '@/components/billing/ThermalReceiptModal';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>(benzwellStore.getCustomers());
  const [invoices, setInvoices] = useState<Invoice[]>(benzwellStore.getInvoices());
  const [storeSettings] = useState(benzwellStore.getSettings());
  const [search, setSearch] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState(storeSettings.city);
  const [state, setState] = useState(storeSettings.state);

  // Selected customer invoice history modal
  const [viewCustomer, setViewCustomer] = useState<Customer | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    const unsub = benzwellStore.subscribe(() => {
      setCustomers(benzwellStore.getCustomers());
      setInvoices(benzwellStore.getInvoices());
    });
    return () => unsub();
  }, []);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;

    benzwellStore.addCustomer({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      city: city.trim() || undefined,
      state: state.trim() || undefined,
    });

    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setShowAddModal(false);
  };

  const filtered = customers.filter(
    (c) => c.name.toLowerCase().includes(search.toLowerCase()) || c.phone.includes(search)
  );

  const customerInvoices = viewCustomer
    ? invoices.filter((inv) => inv.customer_id === viewCustomer.id || inv.customer_phone === viewCustomer.phone)
    : [];

  return (
    <AppLayout>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Customer Directory & CRM
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage customer phone numbers, purchase histories, and billing accounts.
            </p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm flex items-center space-x-1.5 transition-all self-start sm:self-auto"
          >
            <Plus size={15} />
            <span>Add Customer</span>
          </button>
        </div>

        {/* Search */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer name or mobile number..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Customer Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((cust) => (
            <div key={cust.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900 text-sm truncate">{cust.name}</h3>
                  <div className="flex items-center space-x-1 shrink-0">
                    <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full font-bold uppercase">
                      {cust.loyalty_tier || 'bronze'}
                    </span>
                    <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-bold">
                      {cust.total_purchases} orders
                    </span>
                  </div>
                </div>
                <div className="mt-2 space-y-1 text-xs text-slate-500">
                  <p className="flex items-center space-x-1 font-mono">
                    <Phone size={12} className="text-slate-400" />
                    <span>{cust.phone}</span>
                  </p>
                  {cust.email && (
                    <p className="flex items-center space-x-1 truncate">
                      <Mail size={12} className="text-slate-400" />
                      <span>{cust.email}</span>
                    </p>
                  )}
                  {cust.city && (
                    <p className="flex items-center space-x-1">
                      <MapPin size={12} className="text-slate-400" />
                      <span>{cust.city}, {cust.state}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Spent • Loyalty</span>
                  <p className="font-extrabold text-slate-900">
                    {formatCurrency(cust.total_spent)}{' '}
                    <span className="text-amber-600 font-mono text-[11px]">
                      ({cust.loyalty_points || 0} pts)
                    </span>
                  </p>
                </div>

                <button
                  onClick={() => setViewCustomer(cust)}
                  className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs transition-colors"
                >
                  History
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Add Customer Modal */}
        {showAddModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="font-bold text-slate-900 text-base">Add New Customer</h3>
                <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleAddCustomer} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Anjali Nair"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9820011223"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street / Flat"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm"
                  >
                    Save Customer
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Customer History Modal */}
        {viewCustomer && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">{viewCustomer.name}</h3>
                  <p className="text-xs text-slate-500 font-mono">{viewCustomer.phone}</p>
                </div>
                <button onClick={() => setViewCustomer(null)} className="text-slate-400 hover:text-slate-600">
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 max-h-72 overflow-y-auto space-y-2">
                {customerInvoices.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No previous invoices for this customer.</p>
                ) : (
                  customerInvoices.map((inv) => (
                    <div key={inv.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-bold text-blue-600">{inv.invoice_number}</span>
                        <p className="text-[11px] text-slate-400">{formatDateTime(inv.invoice_date)}</p>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900">{formatCurrency(inv.grand_total)}</span>
                        <p className="text-[10px] uppercase font-bold text-emerald-600">{inv.payment_method}</p>
                      </div>
                      <button
                        onClick={() => setSelectedInvoice(inv)}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold rounded-lg text-xs"
                      >
                        View Bill
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Invoice Viewer */}
        {selectedInvoice && (
          <ThermalReceiptModal
            invoice={selectedInvoice}
            settings={storeSettings}
            onClose={() => setSelectedInvoice(null)}
            onNewBill={() => setSelectedInvoice(null)}
          />
        )}
      </div>
    </AppLayout>
  );
}
