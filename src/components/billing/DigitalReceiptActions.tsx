'use client';

// =====================================================================
// BENZWELL POS - Digital Receipt Actions (WhatsApp Cloud API / Email)
// Consent-checked digital delivery with wa.me & mailto fallbacks
// =====================================================================

import React, { useState } from 'react';
import { MessageCircle, Mail, ExternalLink, CheckCircle2, AlertCircle } from 'lucide-react';
import { Invoice, StoreSettings } from '@/types';
import { benzwellStore } from '@/lib/storage/benzwell-store';

interface DigitalReceiptActionsProps {
  invoice: Invoice;
  settings: StoreSettings;
  invoiceDownloadToken?: string;
}

export default function DigitalReceiptActions({
  invoice,
  settings,
  invoiceDownloadToken,
}: DigitalReceiptActionsProps) {
  const [phoneInput, setPhoneInput] = useState(invoice.customer_phone || '');
  const [emailInput, setEmailInput] = useState('');
  const [consentGiven, setConsentGiven] = useState(true);
  const [sending, setSending] = useState<'wa' | 'email' | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [fallbackLink, setFallbackLink] = useState('');

  const downloadUrl =
    typeof window !== 'undefined' && invoiceDownloadToken
      ? `${window.location.origin}/invoice-download/${invoiceDownloadToken}`
      : typeof window !== 'undefined'
      ? window.location.origin
      : 'https://posbenzwell.vercel.app/';

  const sendWhatsApp = async () => {
    setSending('wa');
    setStatusMsg('');
    setFallbackLink('');
    try {
      const res = await fetch('/api/receipts/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceNumber: invoice.invoice_number,
          customerName: invoice.customer_name,
          phone: phoneInput,
          grandTotal: invoice.grand_total,
          downloadUrl,
          consentGiven,
          storeName: settings.business_name,
        }),
      });
      const data = await res.json();

      benzwellStore.addWhatsAppLog({
        store_id: settings.store_id,
        invoice_number: invoice.invoice_number,
        recipient_phone: phoneInput,
        customer_consent: consentGiven,
        template_name: 'pos_digital_receipt',
        delivery_status:
          data.status === 'sent'
            ? 'sent'
            : data.status === 'fallback_ready'
            ? 'fallback_link'
            : 'failed',
        retry_count: 0,
        error_message: data.error || undefined,
      });

      if (!res.ok && !data.waMeFallbackUrl) {
        setStatusMsg(data.error || 'Could not dispatch WhatsApp receipt.');
      } else {
        setStatusMsg(data.detail || 'WhatsApp link prepared.');
        if (data.waMeFallbackUrl) {
          setFallbackLink(data.waMeFallbackUrl);
        }
      }
    } catch {
      setStatusMsg('Network error sending WhatsApp receipt.');
    } finally {
      setSending(null);
    }
  };

  const sendEmail = async () => {
    setSending('email');
    setStatusMsg('');
    setFallbackLink('');
    try {
      const res = await fetch('/api/receipts/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput,
          customerName: invoice.customer_name,
          invoiceNumber: invoice.invoice_number,
          grandTotal: invoice.grand_total,
          downloadUrl,
          storeName: settings.business_name,
          consentGiven,
        }),
      });
      const data = await res.json();
      if (!res.ok && !data.mailtoFallbackUrl) {
        setStatusMsg(data.error || 'Could not dispatch email receipt.');
      } else {
        setStatusMsg(data.detail || 'Email receipt link prepared.');
        if (data.mailtoFallbackUrl) {
          setFallbackLink(data.mailtoFallbackUrl);
        }
      }
    } catch {
      setStatusMsg('Network error sending email receipt.');
    } finally {
      setSending(null);
    }
  };

  return (
    <div className="no-print bg-slate-50 border-t border-slate-200 px-6 py-3 space-y-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center space-x-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer mr-2">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span>Customer Opt-in Consent</span>
        </label>

        <input
          type="tel"
          value={phoneInput}
          onChange={(e) => setPhoneInput(e.target.value)}
          placeholder="WhatsApp 10-digit mobile"
          className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs w-40 font-mono"
        />
        <button
          type="button"
          disabled={sending !== null || !phoneInput.trim()}
          onClick={sendWhatsApp}
          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-lg font-bold flex items-center space-x-1.5"
        >
          <MessageCircle size={13} />
          <span>{sending === 'wa' ? 'Sending...' : 'WhatsApp Receipt'}</span>
        </button>

        <input
          type="email"
          value={emailInput}
          onChange={(e) => setEmailInput(e.target.value)}
          placeholder="customer@email.com"
          className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white text-xs w-44"
        />
        <button
          type="button"
          disabled={sending !== null || !emailInput.trim()}
          onClick={sendEmail}
          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-lg font-bold flex items-center space-x-1.5"
        >
          <Mail size={13} />
          <span>{sending === 'email' ? 'Sending...' : 'Email Receipt'}</span>
        </button>
      </div>

      {statusMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
          <span className="flex items-center space-x-1.5">
            {fallbackLink ? (
              <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={13} className="text-amber-600 shrink-0" />
            )}
            <span>{statusMsg}</span>
          </span>
          {fallbackLink && (
            <a
              href={fallbackLink}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-emerald-700 hover:underline inline-flex items-center space-x-1"
            >
              <span>Open App Fallback</span>
              <ExternalLink size={11} />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
