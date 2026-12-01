'use client';

// =====================================================================
// BENZWELL POS - Promotions, Coupons & Offers Engine (/promotions)
// =====================================================================

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { Tag, Plus, Trash2, ToggleLeft, ToggleRight, ShieldAlert } from 'lucide-react';
import { benzwellStore } from '@/lib/storage/benzwell-store';
import {
  Product,
  ProductCategory,
  Profile,
  Promotion,
  PromotionScope,
  PromotionType,
} from '@/types';

export default function PromotionsPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);

  const [name, setName] = useState('');
  const [promoType, setPromoType] = useState<PromotionType>('percentage');
  const [scope, setScope] = useState<PromotionScope>('cart');
  const [value, setValue] = useState('10');
  const [couponCode, setCouponCode] = useState('');
  const [minPurchase, setMinPurchase] = useState('0');
  const [targetId, setTargetId] = useState('');
  const [stackable, setStackable] = useState(false);

  useEffect(() => {
    const sync = () => {
      setPromotions(benzwellStore.getPromotions());
      setProducts(benzwellStore.getProducts());
      setCategories(benzwellStore.getCategories());
      setProfile(benzwellStore.getProfile());
    };
    sync();
    return benzwellStore.subscribe(sync);
  }, []);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || profile?.role === 'cashier') return;

    benzwellStore.addPromotion({
      name: name.trim(),
      promo_type: promoType,
      scope,
      discount_value: Math.max(0, Number(value) || 0),
      coupon_code: couponCode.trim().toUpperCase() || undefined,
      min_purchase_amount: Number(minPurchase) || 0,
      target_id: scope === 'cart' ? undefined : targetId || undefined,
      stackable,
      priority: promotions.length + 1,
      is_active: true,
    });
    setName('');
    setCouponCode('');
    setTargetId('');
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center space-x-2">
            <Tag size={20} className="text-blue-600" />
            <span>Discounts, Coupons & Promotional Campaigns</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create percentage, fixed-rupee, BOGO, coupon code, minimum purchase, and loyalty tier promotions with automatic conflict protection.
          </p>
        </div>

        {profile?.role === 'cashier' ? (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center space-x-2">
            <ShieldAlert size={16} />
            <span>Cashiers can apply active promotions on /billing but cannot edit promotion rules.</span>
          </div>
        ) : (
          <form
            onSubmit={handleCreate}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-1.5">
              <Plus size={15} className="text-blue-600" />
              <span>Create New Promotion</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Offer Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Weekend Mega 10% Off"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Discount Type</label>
                <select
                  value={promoType}
                  onChange={(e) => setPromoType(e.target.value as PromotionType)}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed_amount">Fixed Amount (₹)</option>
                  <option value="bogo">Buy 1 Get 1 (BOGO)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Value ({promoType === 'percentage' ? '%' : promoType === 'fixed_amount' ? '₹' : 'Free Qty Ratio'})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Coupon Code (Optional)</label>
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="e.g. BENZ10"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Scope</label>
                <select
                  value={scope}
                  onChange={(e) => {
                    setScope(e.target.value as PromotionScope);
                    setTargetId('');
                  }}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                >
                  <option value="cart">Entire Cart</option>
                  <option value="category">Specific Category</option>
                  <option value="product">Specific Product</option>
                  <option value="customer_tier">Loyalty Tier</option>
                </select>
              </div>

              {scope !== 'cart' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target</label>
                  {scope === 'category' ? (
                    <select
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    >
                      <option value="">Select Category</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : scope === 'product' ? (
                    <select
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    >
                      <option value="">Select Product</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={targetId}
                      onChange={(e) => setTargetId(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    >
                      <option value="gold">Gold Tier</option>
                      <option value="platinum">Platinum Tier</option>
                      <option value="silver">Silver Tier</option>
                    </select>
                  )}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Min Purchase (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={minPurchase}
                  onChange={(e) => setMinPurchase(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <label className="flex items-center space-x-2 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stackable}
                  onChange={(e) => setStackable(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="font-semibold text-slate-700">Allow stacking with other offers</span>
              </label>

              <button
                type="submit"
                className="py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-sm"
              >
                Create Promotion
              </button>
            </div>
          </form>
        )}

        {/* Active Promotions List */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Offer Name</th>
                  <th className="py-3 px-3">Type & Value</th>
                  <th className="py-3 px-3">Coupon</th>
                  <th className="py-3 px-3">Scope & Min Bill</th>
                  <th className="py-3 px-3 text-center">Stackable</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {promotions.map((promo) => (
                  <tr key={promo.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{promo.name}</td>
                    <td className="py-3 px-3 font-mono font-semibold text-blue-700">
                      {promo.promo_type === 'percentage'
                        ? `${promo.discount_value}% OFF`
                        : promo.promo_type === 'fixed_amount'
                        ? `₹${promo.discount_value} OFF`
                        : 'BOGO'}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-700">
                      {promo.coupon_code || 'Auto / None'}
                    </td>
                    <td className="py-3 px-3 text-slate-600 capitalize">
                      {promo.scope.replace('_', ' ')} • Min ₹{promo.min_purchase_amount || 0}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {promo.stackable ? 'Yes' : 'Exclusive'}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          promo.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {promo.is_active ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {profile?.role !== 'cashier' && (
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => benzwellStore.togglePromotion(promo.id)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
                            title="Toggle active"
                          >
                            {promo.is_active ? (
                              <ToggleRight size={18} className="text-emerald-600" />
                            ) : (
                              <ToggleLeft size={18} className="text-slate-400" />
                            )}
                          </button>
                          <button
                            onClick={() => benzwellStore.deletePromotion(promo.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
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
