'use client';

// =====================================================================
// BENZWELL POS - Comprehensive Settings Module
// General, Business GST, UPI Payment Config, Scanner & Printing Preferences
// =====================================================================

import React, { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { 
  Settings as SettingsIcon, 
  Store, 
  CreditCard, 
  QrCode, 
  Camera, 
  Printer, 
  ShieldAlert, 
  CheckCircle2, 
  RotateCcw,
  Save
} from 'lucide-react';
import { benzwellStore, DEFAULT_SETTINGS } from '@/lib/storage/benzwell-store';
import { StoreSettings } from '@/types';
import { isValidUPIVpa } from '@/lib/utils/upi';

export default function SettingsPage() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<'general' | 'payments' | 'scanner' | 'printing' | 'smart'>('general');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [upiError, setUpiError] = useState<string | null>(null);

  // Form State
  const [businessName, setBusinessName] = useState(DEFAULT_SETTINGS.business_name);
  const [tradeName, setTradeName] = useState(DEFAULT_SETTINGS.trade_name);
  const [gstin, setGstin] = useState(DEFAULT_SETTINGS.gstin);
  const [phone, setPhone] = useState(DEFAULT_SETTINGS.phone);
  const [email, setEmail] = useState(DEFAULT_SETTINGS.email);
  const [address, setAddress] = useState(DEFAULT_SETTINGS.address);
  const [city, setCity] = useState(DEFAULT_SETTINGS.city);
  const [state, setState] = useState(DEFAULT_SETTINGS.state);
  const [stateCode, setStateCode] = useState(DEFAULT_SETTINGS.state_code);
  const [invoicePrefix, setInvoicePrefix] = useState(DEFAULT_SETTINGS.invoice_prefix);

  // UPI
  const [upiVpa, setUpiVpa] = useState(DEFAULT_SETTINGS.upi_vpa);
  const [upiMerchantName, setUpiMerchantName] = useState(DEFAULT_SETTINGS.upi_merchant_name);
  const [enableUpi, setEnableUpi] = useState(DEFAULT_SETTINGS.enable_upi);
  const [enableCash, setEnableCash] = useState(DEFAULT_SETTINGS.enable_cash);
  const [enableCard, setEnableCard] = useState(DEFAULT_SETTINGS.enable_card);

  // Scanner
  const [scanCooldown, setScanCooldown] = useState(DEFAULT_SETTINGS.scan_cooldown_ms.toString());
  const [soundOnScan, setSoundOnScan] = useState(DEFAULT_SETTINGS.sound_on_scan);
  const [autoAddProduct, setAutoAddProduct] = useState(DEFAULT_SETTINGS.auto_add_product);

  // Printing
  const [thermalSize, setThermalSize] = useState(DEFAULT_SETTINGS.thermal_printer_size);
  const [autoPrint, setAutoPrint] = useState(DEFAULT_SETTINGS.auto_print);
  const [terms, setTerms] = useState(DEFAULT_SETTINGS.terms_and_conditions);
  const [footer, setFooter] = useState(DEFAULT_SETTINGS.footer_note);

  // Loyalty & Cashier Controls
  const [maxCashierDiscount, setMaxCashierDiscount] = useState(
    String(DEFAULT_SETTINGS.max_cashier_discount_pct ?? 10)
  );
  const [pointsPerRupee, setPointsPerRupee] = useState(
    String(DEFAULT_SETTINGS.points_per_rupee ?? 0.1)
  );
  const [pointValue, setPointValue] = useState(
    String(DEFAULT_SETTINGS.point_value_inr ?? 1)
  );
  const [minRedeemPoints, setMinRedeemPoints] = useState(
    String(DEFAULT_SETTINGS.min_redemption_points ?? 50)
  );

  useEffect(() => {
    const hydrate = () => {
      const s = benzwellStore.getSettings();
      setSettings(s);
      setBusinessName(s.business_name);
      setTradeName(s.trade_name);
      setGstin(s.gstin);
      setPhone(s.phone);
      setEmail(s.email);
      setAddress(s.address);
      setCity(s.city);
      setState(s.state);
      setStateCode(s.state_code);
      setInvoicePrefix(s.invoice_prefix);
      setUpiVpa(s.upi_vpa);
      setUpiMerchantName(s.upi_merchant_name);
      setEnableUpi(s.enable_upi);
      setEnableCash(s.enable_cash);
      setEnableCard(s.enable_card);
      setScanCooldown(s.scan_cooldown_ms.toString());
      setSoundOnScan(s.sound_on_scan);
      setAutoAddProduct(s.auto_add_product);
      setThermalSize(s.thermal_printer_size);
      setAutoPrint(s.auto_print);
      setTerms(s.terms_and_conditions);
      setFooter(s.footer_note);
      setMaxCashierDiscount(String(s.max_cashier_discount_pct ?? 10));
      setPointsPerRupee(String(s.points_per_rupee ?? 0.1));
      setPointValue(String(s.point_value_inr ?? 1));
      setMinRedeemPoints(String(s.min_redemption_points ?? 50));
    };
    hydrate();
    return benzwellStore.subscribe(() => {
      setSettings(benzwellStore.getSettings());
    });
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setUpiError(null);

    // Validate UPI VPA format
    if (enableUpi && !isValidUPIVpa(upiVpa)) {
      setUpiError('Invalid UPI VPA format. Must be in format "merchant@bank" (e.g. benzwell@upi).');
      return;
    }

    const updated = benzwellStore.updateSettings({
      business_name: businessName.trim(),
      trade_name: tradeName.trim(),
      gstin: gstin.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      state_code: stateCode.trim(),
      invoice_prefix: invoicePrefix.trim(),
      upi_vpa: upiVpa.trim(),
      upi_merchant_name: upiMerchantName.trim(),
      enable_upi: enableUpi,
      enable_cash: enableCash,
      enable_card: enableCard,
      scan_cooldown_ms: parseInt(scanCooldown, 10) || 1500,
      sound_on_scan: soundOnScan,
      auto_add_product: autoAddProduct,
      thermal_printer_size: thermalSize,
      auto_print: autoPrint,
      terms_and_conditions: terms,
      footer_note: footer,
      max_cashier_discount_pct: Math.min(100, Math.max(0, Number(maxCashierDiscount) || 10)),
      points_per_rupee: Math.max(0, Number(pointsPerRupee) || 0.1),
      point_value_inr: Math.max(0.1, Number(pointValue) || 1),
      min_redemption_points: Math.max(1, parseInt(minRedeemPoints, 10) || 50),
    });

    setSettings(updated);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const handleResetDefaults = () => {
    if (confirm('Reset store settings and demo catalog to default test values?')) {
      benzwellStore.resetToFactoryDefaults();
      window.location.reload();
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Store & System Settings
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure UPI payment addresses, tax registration, scanner sensitivity, and thermal printing.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleResetDefaults}
              className="px-3.5 py-2 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-xs font-semibold rounded-xl border border-slate-200 transition-colors flex items-center space-x-1.5"
            >
              <RotateCcw size={14} />
              <span>Reset Factory Defaults</span>
            </button>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center space-x-1 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm text-xs font-bold w-fit">
          <button
            onClick={() => setActiveTab('general')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center space-x-2 ${
              activeTab === 'general' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Store size={15} />
            <span>Store & GST</span>
          </button>
          <button
            onClick={() => setActiveTab('payments')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center space-x-2 ${
              activeTab === 'payments' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <QrCode size={15} />
            <span>UPI & Payments</span>
          </button>
          <button
            onClick={() => setActiveTab('scanner')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center space-x-2 ${
              activeTab === 'scanner' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera size={15} />
            <span>Live Scanner</span>
          </button>
          <button
            onClick={() => setActiveTab('printing')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center space-x-2 ${
              activeTab === 'printing' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer size={15} />
            <span>Thermal & Invoices</span>
          </button>
          <button
            onClick={() => setActiveTab('smart')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center space-x-2 ${
              activeTab === 'smart' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldAlert size={15} />
            <span>Loyalty & Cashier Guard</span>
          </button>
        </div>

        {/* Success Alert */}
        {saveSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-bold flex items-center space-x-2">
            <CheckCircle2 size={16} />
            <span>Settings updated successfully!</span>
          </div>
        )}

        {/* Error Alert */}
        {upiError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-bold flex items-center space-x-2">
            <ShieldAlert size={16} />
            <span>{upiError}</span>
          </div>
        )}

        {/* SETTINGS FORM */}
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          {/* TAB 1: STORE & GST */}
          {activeTab === 'general' && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">Business & GST Identity</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business / Shop Name *</label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Trade / Legal Company Name</label>
                  <input
                    type="text"
                    value={tradeName}
                    onChange={(e) => setTradeName(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN Number</label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="27AABCU9603R1ZX"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Invoice Number Prefix</label>
                  <input
                    type="text"
                    value={invoicePrefix}
                    onChange={(e) => setInvoicePrefix(e.target.value)}
                    placeholder="BENZ-"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">State & Code</label>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="col-span-2 text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={stateCode}
                      onChange={(e) => setStateCode(e.target.value)}
                      placeholder="27"
                      className="text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PAYMENTS & DYNAMIC UPI */}
          {activeTab === 'payments' && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">UPI & Gateway Configuration</h3>

              <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 space-y-1">
                <p className="font-bold">Dynamic UPI Payment Intent Engine</p>
                <p className="text-blue-700">
                  During checkout, BENZWELL POS generates a live NPCI deep-link QR code encoding this Merchant UPI ID and the exact invoice amount.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Merchant UPI ID (VPA) *</label>
                  <input
                    type="text"
                    required
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value)}
                    placeholder="e.g. benzwell@upi or shop.billing@okaxis"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Payments scan directly to this shop account.</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Merchant Display Name</label>
                  <input
                    type="text"
                    required
                    value={upiMerchantName}
                    onChange={(e) => setUpiMerchantName(e.target.value)}
                    placeholder="e.g. BENZWELL STORE"
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold uppercase"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-bold text-slate-800">Enabled Payment Modes</h4>
                <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableUpi}
                      onChange={(e) => setEnableUpi(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>Dynamic UPI QR Payments</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableCash}
                      onChange={(e) => setEnableCash(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>Cash Counter Collections</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableCard}
                      onChange={(e) => setEnableCard(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span>Card Terminal Taps</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SCANNER & CAMO CAMERA */}
          {activeTab === 'scanner' && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">Barcode Scanner Settings</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Scan Cooldown / Debounce (Milliseconds)
                  </label>
                  <input
                    type="number"
                    min="500"
                    max="5000"
                    step="100"
                    value={scanCooldown}
                    onChange={(e) => setScanCooldown(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none font-bold"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Prevents duplicate detection across consecutive camera frames.
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 text-xs font-semibold text-slate-700">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={soundOnScan}
                    onChange={(e) => setSoundOnScan(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span>Play audio beep upon barcode detection</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoAddProduct}
                    onChange={(e) => setAutoAddProduct(e.target.checked)}
                    className="rounded text-blue-600 focus:ring-blue-500"
                  />
                  <span>Automatically add detected product to active cart</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 4: THERMAL & INVOICE PRINTING */}
          {activeTab === 'printing' && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">Printing & Receipt Formats</h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Default Receipt Format</label>
                <div className="grid grid-cols-3 gap-3">
                  {(['80mm', '58mm', 'A4'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setThermalSize(sz)}
                      className={`py-3 rounded-xl border text-xs font-bold transition-all text-center ${
                        thermalSize === sz
                          ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sz === 'A4' ? 'A4 Standard Invoice' : `${sz} Thermal Receipt`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Terms & Conditions</label>
                <textarea
                  rows={3}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  className="w-full text-xs p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Receipt Footer Note</label>
                <input
                  type="text"
                  value={footer}
                  onChange={(e) => setFooter(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* TAB 5: LOYALTY & CASHIER GUARDRAILS */}
          {activeTab === 'smart' && (
            <div className="space-y-4">
              <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">
                Loyalty Program & Cashier Discount Controls
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Cashier Discount (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={maxCashierDiscount}
                    onChange={(e) => setMaxCashierDiscount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Points Earned / ₹1</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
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
                    value={pointValue}
                    onChange={(e) => setPointValue(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Min Redeem Points</label>
                  <input
                    type="number"
                    min="1"
                    value={minRedeemPoints}
                    onChange={(e) => setMinRedeemPoints(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Discounts exceeding Max Cashier Discount (%) are blocked for Cashiers on /billing and logged as reviewable anomaly alerts in /audit.
              </p>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex justify-end pt-4 border-t border-slate-100">
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center space-x-2 transition-all"
            >
              <Save size={15} />
              <span>Save Settings</span>
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
