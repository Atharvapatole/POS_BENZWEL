'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  ExternalLink,
  MonitorSmartphone,
  QrCode,
  RefreshCw,
  Unplug,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { PublicBillingSessionView } from '@/types';

interface ConnectCustomerModalProps {
  sessionToken: string | null;
  session: PublicBillingSessionView | null;
  onClose: () => void;
  onDisconnect: () => Promise<void>;
  onCreateNewSession: () => Promise<void>;
}

export default function ConnectCustomerModal({
  sessionToken,
  session,
  onClose,
  onDisconnect,
  onCreateNewSession,
}: ConnectCustomerModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [connectUrl, setConnectUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!sessionToken || typeof window === 'undefined') {
      setQrDataUrl('');
      setConnectUrl('');
      return;
    }

    const url = `${window.location.origin}/customer-screen?session=${encodeURIComponent(sessionToken)}`;
    setConnectUrl(url);

    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: '#0B132B', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [sessionToken]);

  const handleCopy = () => {
    if (!connectUrl) return;
    navigator.clipboard.writeText(connectUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDisconnect = async () => {
    setBusy(true);
    try {
      await onDisconnect();
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    setBusy(true);
    try {
      await onCreateNewSession();
    } finally {
      setBusy(false);
    }
  };

  const isConnected = Boolean(session?.customer_device_connected);

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-benzwell-900 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <MonitorSmartphone size={20} className="text-blue-400" />
            <div>
              <h3 className="font-bold text-base leading-tight">Connect Customer Screen</h3>
              <p className="text-[11px] text-slate-400">
                Session: <span className="font-mono text-blue-300">{session?.session_code || '...'}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5 text-center">
          {/* Status Indicator */}
          <div className="flex items-center justify-center">
            <span
              className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                isConnected
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {isConnected ? <Wifi size={13} /> : <WifiOff size={13} />}
              <span>Status: {isConnected ? 'Connected' : 'Disconnected'}</span>
            </span>
          </div>

          {/* QR Code */}
          <div className="flex justify-center">
            <div className="p-3.5 bg-white rounded-2xl border-2 border-slate-900 shadow-md inline-block">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Customer Screen Connection QR"
                  className="w-56 h-56 object-contain"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center">
                  <RefreshCw className="animate-spin text-blue-600" size={28} />
                </div>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Ask the customer to scan this QR code with their mobile camera to view their live cart, pay via UPI, and download their invoice.
          </p>

          {/* Connection URL & Copy */}
          <div className="text-left space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Customer Screen URL
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                readOnly
                value={connectUrl}
                className="flex-1 text-[11px] font-mono bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 text-slate-700 focus:outline-none"
              />
              <button
                onClick={handleCopy}
                className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1 shrink-0 transition-colors"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <a
                href={connectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-200 shrink-0"
                title="Open Customer Screen in new tab"
              >
                <ExternalLink size={15} />
              </a>
            </div>
          </div>

          {/* Controls */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            {isConnected ? (
              <button
                onClick={handleDisconnect}
                disabled={busy}
                className="flex-1 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition-colors"
              >
                <Unplug size={14} />
                <span>Disconnect Screen</span>
              </button>
            ) : (
              <button
                onClick={handleRegenerate}
                disabled={busy}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 transition-colors"
              >
                <QrCode size={14} />
                <span>New Session QR</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="flex-1 py-2.5 bg-benzwell-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
