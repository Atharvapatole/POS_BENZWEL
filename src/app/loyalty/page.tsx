'use client';

// =====================================================================
// BENZWELL POS - Customer Loyalty & Rewards Centre (/loyalty)
// Loyalty tiers, points ledger, birthday consent offers, and config
// =====================================================================

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppLayout from '@/components/layout/AppLayout';
import {
  Award,
  Gift,
  Users,
  Sparkles,
  CheckCircle2,
  Settings as SettingsIcon,
  History,
} from 'lucide-react';
import { benzwellStore, DEFAULT_SETTINGS } from '@/lib/storage/benzwell-store';
import {
  Customer,
  LoyaltyTransaction,
  Profile,
  StoreSettings,
} from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils/format';

export default function LoyaltyPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [txs, setTxs] = useState<LoyaltyTransaction[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [savedNotice, setSavedNotice] = useState('');

  const [pointsPerRupee, setPointsPerRupee] = useState('0.1');
  const [pointValueRs, setPointValueRs] = useState('1');
  const [minRedeemPts, setMinRedeemPts] = useState('50');
  const [expiryDays, setExpiryDays] = useState('365');

  useEffect(() => {
    const sync = () => {
      const s = benzwellStore.getSettings();
      setCustomers(benzwellStore.getCustomers());
      setTxs(benzwellStore.getLoyaltyTransactions());
      setSettings(s);
      setProfile(benzwellStore.getProfile());
      setPointsPerRupee(String(s.points_per_rupee ?? 0.1));
      setPointValueRs(String(s.point_value_inr ?? 1));
      setMinRedeemPts(String(s.min_redemption_points ?? 50));
      setExpiryDays(String(s.loyalty_expiry_days ?? 365));
    };
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  const handleSaveLoyaltyRules = (e: React.FormEvent) => {
    e.preventDefault();
    if (profile?.role === 'cashier') return;
    benzwellStore.updateSettings({
      points_per_rupee: Math.max(0, Number(pointsPerRupee) || 0.1),
      point_value_inr: Math.max(0.1, Number(pointValueRs) || 1),
      min_redemption_points: Math.max(1, parseInt(minRedeemPts, 10) || 50),
      loyalty_expiry_days: Math.max(30, parseInt(expiryDays, 10) || 365),
    });
    setSavedNotice('Loyalty earn & redemption rules saved.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleGrantBonusPoints = (cust: Customer, pts: number) => {
    const ok = benzwellStore.recordLoyaltyTransaction({
      customer_id: cust.id,
      customer_name: cust.name,
      tx_type: 'bonus',
      points: pts,
      balance_after: (cust.loyalty_points || 0) + pts,
      idempotency_key: `bday-bonus:${cust.id}:${new Date().toISOString().slice(0, 7)}`,
      description: 'Monthly birthday / VIP goodwill bonus',
    });
    if (ok) {
      benzwellStore.updateCustomer(cust.id, {
        loyalty_points: (cust.loyalty_points || 0) + pts,
      });
      setSavedNotice(`Granted ${pts} bonus points to ${cust.name}.`);
    } else {
      setSavedNotice(`Bonus already issued this month for ${cust.name} (idempotency protected).`);
    }
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const totalPointsPool = customers.reduce((s, c) => s + (c.loyalty_points || 0), 0);
  const birthdayOptedIn = customers.filter((c) => c.birthday_consent);

  const tierBadgeClass = (tier?: string) => {
    switch (tier) {
      case 'platinum':
        return 'bg-slate-900 text-amber-300 border-amber-400';
      case 'gold':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'silver':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      default:
        return 'bg-orange-50 text-orange-700 border-orange-200';
    }
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
              <Award size={20} className="text-amber-500" />
              <span>Customer Loyalty & Rewards Program</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Membership tiers, automated idempotent points earning, refund reversals, and birthday offers.
            </p>
          </div>
          <Link
            href="/customers"
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold"
          >
            Open Customer Directory
          </Link>
        </div>

        {savedNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center space-x-2">
            <CheckCircle2 size={15} />
            <span className="font-semibold">{savedNotice}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold uppercase text-slate-500">Enrolled Members</span>
            <p className="text-2xl font-black text-slate-900 mt-1">{customers.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold uppercase text-slate-500">Active Points Pool</span>
            <p className="text-2xl font-black text-amber-600 mt-1 font-mono">{totalPointsPool} pts</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Worth {formatCurrency(totalPointsPool * (settings.point_value_inr ?? 1))}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold uppercase text-slate-500">Gold & Platinum VIPs</span>
            <p className="text-2xl font-black text-indigo-700 mt-1">
              {customers.filter((c) => c.loyalty_tier === 'gold' || c.loyalty_tier === 'platinum').length}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold uppercase text-slate-500">Birthday Consent Opt-ins</span>
            <p className="text-2xl font-black text-emerald-600 mt-1">{birthdayOptedIn.length}</p>
          </div>
        </div>

        {/* Loyalty Program Rules (Owner/Manager) */}
        <form
          onSubmit={handleSaveLoyaltyRules}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
        >
          <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
            <SettingsIcon size={15} className="text-blue-600" />
            <span>Loyalty Earning & Redemption Configuration</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Points Earned / ₹1 Spent</label>
              <input
                type="number"
                step="0.05"
                min="0"
                disabled={profile?.role === 'cashier'}
                value={pointsPerRupee}
                onChange={(e) => setPointsPerRupee(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">1 Point Value (₹)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                disabled={profile?.role === 'cashier'}
                value={pointValueRs}
                onChange={(e) => setPointValueRs(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Min Redemption Points</label>
              <input
                type="number"
                min="1"
                disabled={profile?.role === 'cashier'}
                value={minRedeemPts}
                onChange={(e) => setMinRedeemPts(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Points Validity (Days)</label>
              <input
                type="number"
                min="30"
                disabled={profile?.role === 'cashier'}
                value={expiryDays}
                onChange={(e) => setExpiryDays(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={profile?.role === 'cashier'}
              className="py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold rounded-lg"
            >
              Save Loyalty Rules
            </button>
          </div>
        </form>

        {/* Customer Tiers & Points Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Users size={15} className="text-blue-600" />
              <span>Loyalty Member Standings</span>
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-3">Tier</th>
                  <th className="py-3 px-3 text-right">Lifetime Spend</th>
                  <th className="py-3 px-3 text-center">Visits</th>
                  <th className="py-3 px-3 text-right">Points Balance</th>
                  <th className="py-3 px-3 text-center">Marketing Consent</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{c.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{c.phone}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${tierBadgeClass(
                          c.loyalty_tier
                        )}`}
                      >
                        {c.loyalty_tier || 'bronze'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900">
                      {formatCurrency(c.total_spent)}
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-slate-700">
                      {c.total_purchases}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-amber-600">
                      {c.loyalty_points || 0} pts
                    </td>
                    <td className="py-3 px-3 text-center text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          c.whatsapp_consent || c.birthday_consent
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {c.birthday_consent ? 'Birthday + WA' : c.whatsapp_consent ? 'WhatsApp OK' : 'Not Opted In'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {c.birthday_consent ? (
                        <button
                          onClick={() => handleGrantBonusPoints(c, 50)}
                          className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold inline-flex items-center space-x-1"
                        >
                          <Gift size={12} />
                          <span>+50 Birthday Pts</span>
                        </button>
                      ) : (
                        <button
                          onClick={() =>
                            benzwellStore.updateCustomer(c.id, {
                              birthday_consent: true,
                              whatsapp_consent: true,
                            })
                          }
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-semibold inline-flex items-center space-x-1"
                        >
                          <Sparkles size={11} />
                          <span>Enable Consent</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Loyalty Points Ledger */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <History size={15} className="text-blue-600" />
              <span>Loyalty Points Ledger (Idempotent Earn, Redeem & Refund Reversals)</span>
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4">Date & Time</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3 text-right">Points</th>
                  <th className="py-2.5 px-3 text-right">Balance After</th>
                  <th className="py-2.5 px-4">Reference / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {txs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      No loyalty points transactions recorded yet. Complete a bill for a registered customer to earn points.
                    </td>
                  </tr>
                ) : (
                  txs.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2.5 px-4 text-slate-500">{formatDateTime(tx.created_at)}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{tx.customer_name}</td>
                      <td className="py-2.5 px-3 uppercase font-bold text-[10px]">
                        <span
                          className={`px-2 py-0.5 rounded ${
                            tx.points >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {tx.tx_type}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-bold ${
                          tx.points >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {tx.points >= 0 ? `+${tx.points}` : tx.points}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {tx.balance_after}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{tx.description}</td>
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
