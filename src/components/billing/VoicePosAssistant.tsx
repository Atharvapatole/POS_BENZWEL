'use client';

// =====================================================================
// BENZWELL POS - Voice-Enabled POS Assistant
// Browser SpeechRecognition + manual command bar with safety confirmation
// Never allows confirming payments via voice command alone.
// =====================================================================

import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Check,
  X,
  Volume2,
} from 'lucide-react';
import { Product } from '@/types';
import { formatCurrency } from '@/lib/utils/format';

interface VoicePosAssistantProps {
  products: Product[];
  todaySales: number;
  todayBillCount: number;
  cartCount: number;
  cartTotal: number;
  isFrozen: boolean;
  onAddProductByQuantity: (product: Product, qty: number) => void;
  onSearchQuery: (query: string) => void;
  onRemoveLastItem: () => void;
  onApplyDiscountRupees: (rupees: number) => void;
  onShowSummaryToast: (msg: string) => void;
}

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

type PendingSensitiveAction =
  | { type: 'remove_last'; label: string }
  | { type: 'discount'; amount: number; label: string };

export default function VoicePosAssistant({
  products,
  todaySales,
  todayBillCount,
  cartCount,
  cartTotal,
  isFrozen,
  onAddProductByQuantity,
  onSearchQuery,
  onRemoveLastItem,
  onApplyDiscountRupees,
  onShowSummaryToast,
}: VoicePosAssistantProps) {
  const [commandInput, setCommandInput] = useState('');
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string>('');
  const [pendingAction, setPendingAction] = useState<PendingSensitiveAction | null>(null);

  const recognitionRef = useRef<{
    stop: () => void;
    start: () => void;
  } | null>(null);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (SpeechCtor) {
      setSpeechSupported(true);
      const rec = new SpeechCtor();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript || '';
        setCommandInput(transcript);
        executeVoiceCommand(transcript);
      };
      rec.onerror = () => {
        setListening(false);
        setStatusFeedback('Voice mic unavailable — type command manually below.');
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, isFrozen, cartCount, cartTotal, todaySales]);

  const findBestProduct = (queryText: string): Product | undefined => {
    const clean = queryText
      .toLowerCase()
      .replace(/\b(packets?|packs?|kg|grams?|pcs|bottles?|of|the|a|an)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return undefined;
    return (
      products.find((p) => p.name.toLowerCase() === clean) ||
      products.find((p) => p.name.toLowerCase().includes(clean)) ||
      products.find((p) =>
        clean.split(' ').some((tok) => tok.length >= 3 && p.name.toLowerCase().includes(tok))
      )
    );
  };

  const parseQuantity = (raw: string): { qty: number; remainder: string } => {
    const digitMatch = raw.match(/^(\d+)\s+(.+)$/);
    if (digitMatch) {
      return { qty: Math.max(1, parseInt(digitMatch[1], 10)), remainder: digitMatch[2] };
    }
    const words = raw.trim().split(/\s+/);
    const firstWord = words[0]?.toLowerCase();
    if (firstWord && WORD_NUMBERS[firstWord]) {
      return {
        qty: WORD_NUMBERS[firstWord],
        remainder: words.slice(1).join(' '),
      };
    }
    return { qty: 1, remainder: raw };
  };

  const executeVoiceCommand = (rawCommand: string) => {
    const cmd = rawCommand.trim();
    if (!cmd) return;
    const lower = cmd.toLowerCase();

    // SECURITY GUARD: Never allow confirming payments via voice
    if (
      /\b(payment done|confirm payment|mark paid|complete payment|pay now|verify payment)\b/.test(
        lower
      )
    ) {
      setStatusFeedback(
        'Blocked: Payments cannot be confirmed via voice commands. Use cashier manual verification.'
      );
      return;
    }

    // 1. Show today's sales
    if (lower.includes('today') && lower.includes('sale')) {
      const msg = `Today's sales: ${formatCurrency(todaySales)} across ${todayBillCount} bill(s).`;
      setStatusFeedback(msg);
      onShowSummaryToast(msg);
      return;
    }

    // 2. Show current bill
    if (lower.includes('current bill') || lower.includes('show bill') || lower.includes('cart total')) {
      const msg = `Current bill: ${cartCount} item(s), payable ${formatCurrency(cartTotal)}.`;
      setStatusFeedback(msg);
      onShowSummaryToast(msg);
      return;
    }

    // 3. Remove last item -> requires explicit cashier confirmation
    if (lower.includes('remove') && (lower.includes('last') || lower.includes('item'))) {
      if (isFrozen) {
        setStatusFeedback('Cannot modify bill during active UPI checkout.');
        return;
      }
      if (cartCount === 0) {
        setStatusFeedback('Cart is already empty.');
        return;
      }
      setPendingAction({
        type: 'remove_last',
        label: 'Remove the most recently added item from cart?',
      });
      return;
    }

    // 4. Apply discount -> requires explicit cashier confirmation
    if (lower.includes('discount')) {
      if (isFrozen) {
        setStatusFeedback('Cannot apply discount while bill is frozen for checkout.');
        return;
      }
      const amtMatch = lower.match(/(\d+(?:\.\d{1,2})?)/);
      if (!amtMatch) {
        setStatusFeedback('Specify discount rupees, e.g. "Apply discount of 10 rupees".');
        return;
      }
      const rupees = Number(amtMatch[1]);
      setPendingAction({
        type: 'discount',
        amount: rupees,
        label: `Apply flat discount of ₹${rupees.toFixed(2)} to current bill?`,
      });
      return;
    }

    // 5. Find product
    if (lower.startsWith('find ') || lower.startsWith('search ')) {
      const term = cmd.replace(/^(find|search)\s+(product\s+)?/i, '').trim();
      onSearchQuery(term);
      setStatusFeedback(`Filtered product search for "${term}".`);
      return;
    }

    // 6. Add product with quantity
    if (lower.startsWith('add ')) {
      if (isFrozen) {
        setStatusFeedback('Bill is locked for payment. Click New Bill or Cancel Checkout first.');
        return;
      }
      const afterAdd = cmd.replace(/^add\s+/i, '').trim();
      const { qty, remainder } = parseQuantity(afterAdd);
      const match = findBestProduct(remainder);
      if (match) {
        onAddProductByQuantity(match, qty);
        setStatusFeedback(`Added ${qty} × ${match.name} to cart.`);
        setCommandInput('');
      } else {
        onSearchQuery(remainder);
        setStatusFeedback(`No exact match for "${remainder}". Opened search filter.`);
      }
      return;
    }

    // Fallback: treat as catalog search
    onSearchQuery(cmd);
    setStatusFeedback(`Searched catalog for "${cmd}".`);
  };

  const toggleMic = () => {
    if (!speechSupported || !recognitionRef.current) {
      setStatusFeedback('Browser speech recognition unavailable. Use the text command bar.');
      return;
    }
    if (listening) {
      recognitionRef.current.stop();
      setListening(false);
    } else {
      setStatusFeedback('Listening... say "Add 2 rice" or "Show current bill"');
      setListening(true);
      recognitionRef.current.start();
    }
  };

  return (
    <div className="bg-slate-900 text-white rounded-xl px-3.5 py-2.5 flex flex-col gap-2 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggleMic}
          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-colors shrink-0 ${
            listening
              ? 'bg-rose-500 text-white animate-pulse'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
          title={speechSupported ? 'Voice POS Command' : 'Type voice command fallback'}
        >
          {listening ? <MicOff size={14} /> : <Mic size={14} />}
          <span>{listening ? 'Listening' : 'Voice POS'}</span>
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            executeVoiceCommand(commandInput);
          }}
          className="flex-1 min-w-[210px] flex items-center gap-1.5"
        >
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder='Try: "Add 2 sugar", "Find rice", "Show current bill", "Apply discount 10"'
            className="w-full px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
          />
          <button
            type="submit"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-blue-300 border border-slate-700"
            title="Run Command"
          >
            <Send size={13} />
          </button>
        </form>

        {statusFeedback && (
          <div className="flex items-center space-x-1.5 text-[11px] text-blue-200 max-w-md truncate">
            <Volume2 size={13} className="shrink-0 text-blue-400" />
            <span className="truncate">{statusFeedback}</span>
          </div>
        )}
      </div>

      {/* Confirmation Banner for Sensitive Actions (Discounts / Item Removals) */}
      {pendingAction && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500/20 border border-amber-400/40 rounded-lg px-3 py-1.5 text-xs">
          <div className="flex items-center space-x-2 text-amber-200 font-semibold">
            <ShieldAlert size={14} />
            <span>Confirm Voice Action: {pendingAction.label}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => {
                if (pendingAction.type === 'remove_last') {
                  onRemoveLastItem();
                  setStatusFeedback('Removed last cart item.');
                } else {
                  onApplyDiscountRupees(pendingAction.amount);
                  setStatusFeedback(`Applied ₹${pendingAction.amount} discount.`);
                }
                setPendingAction(null);
              }}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[11px] font-bold flex items-center space-x-1"
            >
              <Check size={12} />
              <span>Confirm</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingAction(null);
                setStatusFeedback('Cancelled sensitive voice command.');
              }}
              className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded text-[11px] font-bold flex items-center space-x-1"
            >
              <X size={12} />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
