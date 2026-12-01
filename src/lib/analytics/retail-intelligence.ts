// =====================================================================
// BENZWELL POS - Retail Intelligence, Predictions, Profitability & Promotions
// All metrics computed deterministically from real database/store records.
// =====================================================================

import {
  CartItem,
  Customer,
  InventoryPrediction,
  Invoice,
  LoyaltyTier,
  OperatingExpense,
  Product,
  ProductCategory,
  ProductProfitMetric,
  Promotion,
} from '@/types';
import { formatCurrency } from '@/lib/utils/format';

export function computeInventoryPredictions(
  products: Product[],
  invoices: Invoice[],
  windowDays = 30
): {
  predictions: InventoryPrediction[];
  windowDays: number;
  activeDaysObserved: number;
} {
  const now = Date.now();
  const windowMs = windowDays * 24 * 60 * 60 * 1000;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  const validInvoices = invoices.filter(
    (inv) =>
      !inv.is_cancelled &&
      inv.payment_status !== 'refunded' &&
      now - new Date(inv.invoice_date).getTime() <= windowMs
  );

  const uniqueDays = new Set(
    validInvoices.map((inv) => inv.invoice_date.slice(0, 10))
  );
  const activeDaysObserved = uniqueDays.size;

  // Aggregate units sold per product over 30d and last 7d
  const sold30 = new Map<string, number>();
  const sold7 = new Map<string, number>();

  for (const inv of validInvoices) {
    const isLast7 = now - new Date(inv.invoice_date).getTime() <= sevenDaysMs;
    for (const item of inv.items || []) {
      if (!item.product_id) continue;
      sold30.set(item.product_id, (sold30.get(item.product_id) || 0) + item.quantity);
      if (isLast7) {
        sold7.set(item.product_id, (sold7.get(item.product_id) || 0) + item.quantity);
      }
    }
  }

  const effectiveDenominator = Math.max(1, Math.min(windowDays, activeDaysObserved || windowDays));

  const predictions: InventoryPrediction[] = products.map((p) => {
    const totalSold = sold30.get(p.id) || 0;
    const recentSold7 = sold7.get(p.id) || 0;
    const avgDaily = Math.round((totalSold / effectiveDenominator) * 100) / 100;
    const recentDaily = Math.round((recentSold7 / 7) * 100) / 100;

    const leadTime = Math.max(1, p.lead_time_days ?? 5);
    const safetyStock = Math.max(0, p.safety_stock ?? p.min_stock_threshold ?? 10);
    const daysRemaining =
      avgDaily > 0 ? Math.floor(Math.max(0, p.stock_quantity) / avgDaily) : null;

    const predictedStockoutDate =
      daysRemaining !== null
        ? new Date(now + daysRemaining * 24 * 60 * 60 * 1000).toISOString()
        : null;

    let velocityClass: InventoryPrediction['velocity_class'] = 'steady';
    if (totalSold === 0) {
      velocityClass = 'dead_stock';
    } else if (avgDaily >= 3) {
      velocityClass = 'fast_moving';
    } else if (avgDaily < 0.5) {
      velocityClass = 'slow_moving';
    }

    let trend: InventoryPrediction['trend'] = 'stable';
    if (totalSold > 0 && recentDaily > avgDaily * 1.5 && recentSold7 >= 3) {
      trend = 'spike';
    } else if (totalSold >= 4 && recentDaily < avgDaily * 0.45) {
      trend = 'declining';
    }

    // Reorder point = (avgDaily * leadTime) + safetyStock
    const reorderPoint = Math.ceil(avgDaily * leadTime + safetyStock);
    const needsReorder =
      p.stock_quantity <= p.min_stock_threshold || p.stock_quantity <= reorderPoint;

    const targetStock = Math.max(
      p.reorder_quantity ?? 50,
      Math.ceil(avgDaily * (leadTime + 14) + safetyStock)
    );
    const recommendedReorderQty = needsReorder
      ? Math.max(1, targetStock - Math.max(0, p.stock_quantity))
      : 0;

    let stockHealth: InventoryPrediction['stock_health'] = 'healthy';
    if (p.stock_quantity <= 0 || (daysRemaining !== null && daysRemaining <= leadTime)) {
      stockHealth = 'critical';
    } else if (needsReorder) {
      stockHealth = 'warning';
    } else if (totalSold === 0 && p.stock_quantity > safetyStock * 4) {
      stockHealth = 'overstock';
    }

    let confidence: InventoryPrediction['confidence'] = 'low';
    let confidenceNote = `Limited sales history (${activeDaysObserved} active day(s) in last ${windowDays}d). Estimate is indicative only.`;
    if (activeDaysObserved >= 14) {
      confidence = 'high';
      confidenceNote = `Based on ${activeDaysObserved} active sales days over ${windowDays}d window.`;
    } else if (activeDaysObserved >= 3) {
      confidence = 'medium';
      confidenceNote = `Moderate sample (${activeDaysObserved} active days in ${windowDays}d window). Monitor lead times closely.`;
    }

    return {
      product_id: p.id,
      product_name: p.name,
      barcode: p.barcode,
      current_stock: p.stock_quantity,
      min_threshold: p.min_stock_threshold,
      safety_stock: safetyStock,
      lead_time_days: leadTime,
      avg_daily_sales: avgDaily,
      total_sold_period: totalSold,
      days_remaining: daysRemaining,
      predicted_stockout_date: predictedStockoutDate,
      velocity_class: velocityClass,
      trend,
      recommended_reorder_qty: recommendedReorderQty,
      needs_reorder: needsReorder,
      stock_health: stockHealth,
      confidence,
      confidence_note: confidenceNote,
    };
  });

  return {
    predictions: predictions.sort((a, b) => {
      const score = { critical: 0, warning: 1, overstock: 2, healthy: 3 };
      return score[a.stock_health] - score[b.stock_health];
    }),
    windowDays,
    activeDaysObserved,
  };
}

export function computeProfitabilityReport(
  products: Product[],
  categories: ProductCategory[],
  invoices: Invoice[],
  expenses: OperatingExpense[] = [],
  startDateIso?: string,
  endDateIso?: string
): {
  products: ProductProfitMetric[];
  categorySummary: Array<{
    category_name: string;
    revenue: number;
    cogs: number;
    gross_profit: number;
    margin_pct: number;
  }>;
  totals: {
    grossRevenue: number;
    taxCollected: number;
    discountsGiven: number;
    netRevenueExTax: number;
    totalCogs: number;
    grossProfit: number;
    grossMarginPct: number;
    operatingExpenses: number;
    netProfit: number;
    netMarginPct: number;
  };
} {
  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));
  const productMap = new Map(products.map((p) => [p.id, p]));

  const filteredInvoices = invoices.filter((inv) => {
    if (inv.is_cancelled || inv.payment_status === 'refunded') return false;
    const d = inv.invoice_date.slice(0, 10);
    if (startDateIso && d < startDateIso) return false;
    if (endDateIso && d > endDateIso) return false;
    return true;
  });

  const filteredExpenses = expenses.filter((exp) => {
    const d = exp.expense_date.slice(0, 10);
    if (startDateIso && d < startDateIso) return false;
    if (endDateIso && d > endDateIso) return false;
    return true;
  });

  const metricMap = new Map<string, ProductProfitMetric>();

  // Seed all catalog products so zero-sale & loss-priced items are visible
  for (const p of products) {
    metricMap.set(p.id, {
      product_id: p.id,
      product_name: p.name,
      category_name: categoryNameMap.get(p.category_id || '') || 'Uncategorized',
      purchase_cost: p.purchase_price,
      selling_price: p.selling_price,
      units_sold: 0,
      gross_revenue: 0,
      discount_impact: 0,
      tax_collected: 0,
      cogs: 0,
      gross_profit: 0,
      gross_margin_pct:
        p.selling_price > 0
          ? round2(((p.selling_price - p.purchase_price) / p.selling_price) * 100)
          : 0,
      is_selling_at_loss: p.selling_price < p.purchase_price,
    });
  }

  let totalDiscounts = 0;
  let totalGrossRevenue = 0;
  let totalTaxCollected = 0;

  for (const inv of filteredInvoices) {
    totalDiscounts += inv.discount_amount;
    totalGrossRevenue += inv.grand_total;
    totalTaxCollected += inv.total_tax;

    for (const item of inv.items || []) {
      const pid = item.product_id || item.product_name;
      const prod = item.product_id ? productMap.get(item.product_id) : undefined;
      const costPerUnit = prod?.purchase_price ?? 0;

      const existing = metricMap.get(pid) || {
        product_id: pid,
        product_name: item.product_name,
        category_name: prod
          ? categoryNameMap.get(prod.category_id || '') || 'Uncategorized'
          : 'Uncategorized',
        purchase_cost: costPerUnit,
        selling_price: item.unit_price,
        units_sold: 0,
        gross_revenue: 0,
        discount_impact: 0,
        tax_collected: 0,
        cogs: 0,
        gross_profit: 0,
        gross_margin_pct: 0,
        is_selling_at_loss: item.unit_price < costPerUnit,
      };

      const itemTax = item.cgst_amount + item.sgst_amount + item.igst_amount;
      const itemCogs = costPerUnit * item.quantity;

      existing.units_sold += item.quantity;
      existing.gross_revenue = round2(existing.gross_revenue + item.total_amount);
      existing.discount_impact = round2(existing.discount_impact + item.discount_amount);
      existing.tax_collected = round2(existing.tax_collected + itemTax);
      existing.cogs = round2(existing.cogs + itemCogs);

      const exTaxRev = existing.gross_revenue - existing.tax_collected;
      existing.gross_profit = round2(exTaxRev - existing.cogs);
      existing.gross_margin_pct =
        exTaxRev > 0 ? round2((existing.gross_profit / exTaxRev) * 100) : 0;
      existing.is_selling_at_loss =
        existing.gross_profit < 0 || existing.selling_price < existing.purchase_cost;

      metricMap.set(pid, existing);
    }
  }

  const productMetrics = Array.from(metricMap.values()).sort(
    (a, b) => b.gross_profit - a.gross_profit
  );

  const catMap = new Map<
    string,
    { category_name: string; revenue: number; cogs: number; gross_profit: number }
  >();

  for (const pm of productMetrics) {
    const cur = catMap.get(pm.category_name) || {
      category_name: pm.category_name,
      revenue: 0,
      cogs: 0,
      gross_profit: 0,
    };
    cur.revenue = round2(cur.revenue + pm.gross_revenue);
    cur.cogs = round2(cur.cogs + pm.cogs);
    cur.gross_profit = round2(cur.gross_profit + pm.gross_profit);
    catMap.set(pm.category_name, cur);
  }

  const categorySummary = Array.from(catMap.values())
    .map((c) => ({
      ...c,
      margin_pct: c.revenue > 0 ? round2((c.gross_profit / c.revenue) * 100) : 0,
    }))
    .sort((a, b) => b.gross_profit - a.gross_profit);

  const totalCogs = round2(productMetrics.reduce((s, p) => s + p.cogs, 0));
  const netRevenueExTax = round2(totalGrossRevenue - totalTaxCollected);
  const grossProfit = round2(netRevenueExTax - totalCogs);
  const operatingExpenses = round2(
    filteredExpenses.reduce((s, e) => s + e.amount, 0)
  );
  const netProfit = round2(grossProfit - operatingExpenses);

  return {
    products: productMetrics,
    categorySummary,
    totals: {
      grossRevenue: round2(totalGrossRevenue),
      taxCollected: round2(totalTaxCollected),
      discountsGiven: round2(totalDiscounts),
      netRevenueExTax,
      totalCogs,
      grossProfit,
      grossMarginPct:
        netRevenueExTax > 0 ? round2((grossProfit / netRevenueExTax) * 100) : 0,
      operatingExpenses,
      netProfit,
      netMarginPct:
        netRevenueExTax > 0 ? round2((netProfit / netRevenueExTax) * 100) : 0,
    },
  };
}

export interface EvaluatedPromotionResult {
  appliedPromotions: Array<{
    promotion_id: string;
    name: string;
    discount_amount: number;
    coupon_code?: string;
  }>;
  totalPromoDiscount: number;
  rejectedReason?: string;
}

/**
 * Evaluates active promotions while preventing incompatible stacking.
 */
export function evaluatePromotions(
  cartItems: CartItem[],
  grossSubtotal: number,
  promotions: Promotion[],
  couponCode?: string,
  customerTier: LoyaltyTier = 'bronze'
): EvaluatedPromotionResult {
  if (cartItems.length === 0 || grossSubtotal <= 0) {
    return { appliedPromotions: [], totalPromoDiscount: 0 };
  }

  const now = Date.now();
  const normalizedCoupon = couponCode?.trim().toUpperCase();

  const eligible = promotions
    .filter((p) => {
      if (!p.is_active) return false;
      if (p.starts_at && new Date(p.starts_at).getTime() > now) return false;
      if (p.ends_at && new Date(p.ends_at).getTime() < now) return false;
      if (p.coupon_code && p.coupon_code.trim().toUpperCase() !== normalizedCoupon) {
        return false;
      }
      if (p.min_purchase_amount && grossSubtotal < p.min_purchase_amount) {
        return false;
      }
      if (p.scope === 'customer_tier' && p.target_id && p.target_id !== customerTier) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.priority - b.priority);

  if (normalizedCoupon && !eligible.some((p) => p.coupon_code?.toUpperCase() === normalizedCoupon)) {
    return {
      appliedPromotions: [],
      totalPromoDiscount: 0,
      rejectedReason: `Coupon "${normalizedCoupon}" is invalid, expired, or minimum purchase requirement not met.`,
    };
  }

  const applied: EvaluatedPromotionResult['appliedPromotions'] = [];
  let hasNonStackable = false;
  let runningTotal = grossSubtotal;

  for (const promo of eligible) {
    if (hasNonStackable) break;
    if (!promo.stackable && applied.length > 0) {
      continue;
    }

    let baseAmount = runningTotal;
    if (promo.scope === 'product' && promo.target_id) {
      baseAmount = cartItems
        .filter((it) => it.product.id === promo.target_id || it.product.barcode === promo.target_id)
        .reduce((s, it) => s + it.unit_price * it.quantity, 0);
    } else if (promo.scope === 'category' && promo.target_id) {
      baseAmount = cartItems
        .filter((it) => it.product.category_id === promo.target_id)
        .reduce((s, it) => s + it.unit_price * it.quantity, 0);
    }

    if (baseAmount <= 0) continue;

    let discount = 0;
    if (promo.promo_type === 'percentage' || promo.promo_type === 'loyalty_tier') {
      discount = (baseAmount * promo.discount_value) / 100;
    } else if (promo.promo_type === 'fixed_amount' || promo.promo_type === 'min_purchase') {
      discount = promo.discount_value;
    } else if (promo.promo_type === 'bogo') {
      const buyQty = Math.max(1, promo.buy_qty || 1);
      const getQty = Math.max(1, promo.get_qty || 1);
      const groupSize = buyQty + getQty;
      for (const it of cartItems) {
        if (
          promo.scope === 'product' &&
          promo.target_id &&
          it.product.id !== promo.target_id
        ) {
          continue;
        }
        if (
          promo.scope === 'category' &&
          promo.target_id &&
          it.product.category_id !== promo.target_id
        ) {
          continue;
        }
        const freeUnits = Math.floor(it.quantity / groupSize) * getQty;
        discount += freeUnits * it.unit_price;
      }
    }

    if (promo.max_discount_amount && promo.max_discount_amount > 0) {
      discount = Math.min(discount, promo.max_discount_amount);
    }
    discount = round2(Math.min(runningTotal, Math.max(0, discount)));

    if (discount > 0) {
      applied.push({
        promotion_id: promo.id,
        name: promo.name,
        discount_amount: discount,
        coupon_code: promo.coupon_code,
      });
      runningTotal = round2(runningTotal - discount);
      if (!promo.stackable) {
        hasNonStackable = true;
      }
    }
  }

  return {
    appliedPromotions: applied,
    totalPromoDiscount: round2(applied.reduce((s, a) => s + a.discount_amount, 0)),
  };
}

export interface BusinessSnapshotInput {
  products: Product[];
  categories: ProductCategory[];
  invoices: Invoice[];
  customers: Customer[];
  expenses: OperatingExpense[];
  startDate?: string;
  endDate?: string;
}

export interface AssistantAnalyticsResponse {
  answer: string;
  recommendations: string[];
  chartTitle?: string;
  chartData?: Array<{ label: string; value: number }>;
  kpis: Array<{ label: string; value: string }>;
  dataWindow: string;
}

/**
 * Deterministic, hallucination-free retail intelligence engine used both directly
 * and as grounded context for external LLMs when configured.
 */
export function buildGroundedBusinessAnswer(
  question: string,
  snapshot: BusinessSnapshotInput
): AssistantAnalyticsResponse {
  const q = question.toLowerCase();
  const { products, categories, invoices, customers, expenses, startDate, endDate } = snapshot;

  const now = new Date();
  const todayStr = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const thisMonthPrefix = todayStr.slice(0, 7);
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthPrefix = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const rangeInvoices = invoices.filter((inv) => {
    if (inv.is_cancelled) return false;
    const d = inv.invoice_date.slice(0, 10);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  });

  const todayInvoices = invoices.filter(
    (inv) => !inv.is_cancelled && inv.invoice_date.slice(0, 10) === todayStr
  );
  const todaySales = round2(todayInvoices.reduce((s, i) => s + i.grand_total, 0));

  const thisMonthInvoices = invoices.filter(
    (inv) => !inv.is_cancelled && inv.invoice_date.slice(0, 7) === thisMonthPrefix
  );
  const lastMonthInvoices = invoices.filter(
    (inv) => !inv.is_cancelled && inv.invoice_date.slice(0, 7) === prevMonthPrefix
  );

  const profitReport = computeProfitabilityReport(
    products,
    categories,
    rangeInvoices,
    expenses,
    startDate,
    endDate
  );
  const invPred = computeInventoryPredictions(products, invoices, 30);

  const totalSalesInRange = round2(rangeInvoices.reduce((s, i) => s + i.grand_total, 0));
  const avgOrderValue =
    rangeInvoices.length > 0 ? round2(totalSalesInRange / rangeInvoices.length) : 0;

  const kpis = [
    { label: "Today's Sales", value: formatCurrency(todaySales) },
    { label: 'Range Revenue', value: formatCurrency(totalSalesInRange) },
    { label: 'Gross Profit', value: formatCurrency(profitReport.totals.grossProfit) },
    { label: 'Avg Order Value', value: formatCurrency(avgOrderValue) },
  ];

  const dataWindow =
    startDate || endDate
      ? `${startDate || 'Start'} to ${endDate || 'Today'}`
      : `All Recorded Dates (${rangeInvoices.length} invoices)`;

  // Route question to exact grounded domain metrics
  if (q.includes('today') && (q.includes('sale') || q.includes('revenue') || q.includes('earn'))) {
    const upi = round2(
      todayInvoices.filter((i) => i.payment_method === 'upi').reduce((s, i) => s + i.grand_total, 0)
    );
    const cash = round2(
      todayInvoices.filter((i) => i.payment_method === 'cash').reduce((s, i) => s + i.grand_total, 0)
    );
    return {
      answer: `Today (${todayStr}), BENZWELL POS recorded **${todayInvoices.length} invoice(s)** totaling **${formatCurrency(todaySales)}** (UPI: ${formatCurrency(upi)}, Cash: ${formatCurrency(cash)}).`,
      recommendations: [
        todayInvoices.length === 0
          ? 'No completed bills yet today. Open POS Billing to process your first sale.'
          : 'Review end-of-day UPI vs Cash reconciliation before closing counter.',
      ],
      chartTitle: "Today's Collections by Method",
      chartData: [
        { label: 'UPI', value: upi },
        { label: 'Cash', value: cash },
        {
          label: 'Card/Split',
          value: round2(Math.max(0, todaySales - upi - cash)),
        },
      ],
      kpis,
      dataWindow: `Today (${todayStr})`,
    };
  }

  if (q.includes('gst') || q.includes('tax')) {
    const monthGst = round2(thisMonthInvoices.reduce((s, i) => s + i.total_tax, 0));
    const cgst = round2(thisMonthInvoices.reduce((s, i) => s + i.cgst_amount, 0));
    const sgst = round2(thisMonthInvoices.reduce((s, i) => s + i.sgst_amount, 0));
    return {
      answer: `This month (${thisMonthPrefix}), total GST collected across ${thisMonthInvoices.length} invoice(s) is **${formatCurrency(monthGst)}** (CGST: ${formatCurrency(cgst)}, SGST: ${formatCurrency(sgst)}). In your selected range, total GST is **${formatCurrency(profitReport.totals.taxCollected)}**.`,
      recommendations: [
        'Export the monthly GST Summary CSV from Reports for GSTR-1 reconciliation.',
      ],
      chartTitle: 'GST Breakdown (This Month)',
      chartData: [
        { label: 'CGST', value: cgst },
        { label: 'SGST', value: sgst },
      ],
      kpis,
      dataWindow: `Month ${thisMonthPrefix}`,
    };
  }

  if (q.includes('profit') || q.includes('cost') || q.includes('margin') || q.includes('earn')) {
    const topProfit = profitReport.products.slice(0, 5);
    const listText = topProfit
      .map(
        (p) =>
          `- **${p.product_name}**: Gross Profit ${formatCurrency(p.gross_profit)} (${p.gross_margin_pct}% margin, ${p.units_sold} sold)`
      )
      .join('\n');
    return {
      answer: `**Financial Earnings Summary (${dataWindow}):**\n- Net Revenue (ex-GST): **${formatCurrency(profitReport.totals.netRevenueExTax)}**\n- Cost of Goods Sold (COGS): **${formatCurrency(profitReport.totals.totalCogs)}**\n- **Gross Profit:** **${formatCurrency(profitReport.totals.grossProfit)}** (${profitReport.totals.grossMarginPct}%)\n- Recorded Operating Expenses: **${formatCurrency(profitReport.totals.operatingExpenses)}**\n- **Net Profit (after costs & expenses):** **${formatCurrency(profitReport.totals.netProfit)}**\n\n**Top Profit Generators:**\n${listText || 'No sales recorded in this range.'}`,
      recommendations: [
        profitReport.products.some((p) => p.is_selling_at_loss)
          ? 'Warning: Some products have selling price below purchase cost. Review them in Profitability.'
          : 'Focus shelf visibility on your highest-margin SKUs.',
      ],
      chartTitle: 'Gross Profit by Top Products (₹)',
      chartData: topProfit.map((p) => ({
        label: p.product_name.slice(0, 16),
        value: p.gross_profit,
      })),
      kpis,
      dataWindow,
    };
  }

  if (q.includes('low') || q.includes('reorder') || q.includes('stock') || q.includes('out')) {
    const reorderItems = invPred.predictions.filter((p) => p.needs_reorder);
    const lines = reorderItems
      .slice(0, 6)
      .map(
        (p) =>
          `- **${p.product_name}**: ${p.current_stock} left (${p.days_remaining !== null ? `~${p.days_remaining}d left` : 'no recent velocity'}) → Suggested reorder: **${p.recommended_reorder_qty} units**`
      )
      .join('\n');
    return {
      answer:
        reorderItems.length > 0
          ? `Found **${reorderItems.length} product(s)** needing attention or reorder (30-day velocity window, ${invPred.activeDaysObserved} active sale day(s)):\n${lines}`
          : `All ${products.length} products are currently above their reorder points and minimum thresholds.`,
      recommendations: [
        'Use the Smart Inventory Prediction panel to generate a suggested Purchase Order in one click.',
      ],
      chartTitle: 'Current Stock vs Min Threshold',
      chartData: invPred.predictions.slice(0, 6).map((p) => ({
        label: p.product_name.slice(0, 14),
        value: p.current_stock,
      })),
      kpis,
      dataWindow: `Last 30 days (${invPred.activeDaysObserved} active day(s))`,
    };
  }

  if (q.includes('slow') || q.includes('declin') || q.includes('dead')) {
    const slowOrDeclining = invPred.predictions.filter(
      (p) =>
        p.velocity_class === 'slow_moving' ||
        p.velocity_class === 'dead_stock' ||
        p.trend === 'declining'
    );
    const lines = slowOrDeclining
      .slice(0, 6)
      .map(
        (p) =>
          `- **${p.product_name}**: ${p.total_sold_period} sold in 30d (${p.velocity_class.replace('_', ' ')} • trend: ${p.trend})`
      )
      .join('\n');
    return {
      answer:
        slowOrDeclining.length > 0
          ? `Found **${slowOrDeclining.length} slow-moving, dead-stock, or declining product(s)** in the last 30 days:\n${lines}`
          : 'No slow-moving or declining products detected in the current 30-day dataset.',
      recommendations: [
        'Consider running a Promotions Engine BOGO or percentage bundle on slow-moving inventory.',
      ],
      chartTitle: '30-Day Units Sold (Slow / Dead SKUs)',
      chartData: slowOrDeclining.slice(0, 6).map((p) => ({
        label: p.product_name.slice(0, 14),
        value: p.total_sold_period,
      })),
      kpis,
      dataWindow: 'Last 30 days',
    };
  }

  if (q.includes('customer') || q.includes('frequent') || q.includes('loyal')) {
    const topCust = [...customers]
      .filter((c) => c.phone !== '9999999999')
      .sort((a, b) => b.total_purchases - a.total_purchases || b.total_spent - a.total_spent)
      .slice(0, 5);
    const lines = topCust
      .map(
        (c) =>
          `- **${c.name}** (${c.phone}): ${c.total_purchases} purchase(s), ${formatCurrency(c.total_spent)} spent (${(c.loyalty_tier || 'bronze').toUpperCase()} tier)`
      )
      .join('\n');
    return {
      answer:
        topCust.length > 0
          ? `**Most Frequent Customers:**\n${lines}`
          : 'No registered customer purchases recorded yet (only walk-in transactions).',
      recommendations: [
        'Encourage cashiers to capture customer mobile numbers at checkout to award loyalty points.',
      ],
      chartTitle: 'Customer Lifetime Spend (₹)',
      chartData: topCust.map((c) => ({
        label: c.name.slice(0, 15),
        value: c.total_spent,
      })),
      kpis,
      dataWindow,
    };
  }

  if (q.includes('compare') || q.includes('last month')) {
    const thisTotal = round2(thisMonthInvoices.reduce((s, i) => s + i.grand_total, 0));
    const lastTotal = round2(lastMonthInvoices.reduce((s, i) => s + i.grand_total, 0));
    const diffPct =
      lastTotal > 0 ? round2(((thisTotal - lastTotal) / lastTotal) * 100) : null;
    return {
      answer: `**Month-over-Month Comparison:**\n- This Month (${thisMonthPrefix}): **${formatCurrency(thisTotal)}** (${thisMonthInvoices.length} bills)\n- Last Month (${prevMonthPrefix}): **${formatCurrency(lastTotal)}** (${lastMonthInvoices.length} bills)\n- Change: **${diffPct !== null ? `${diffPct >= 0 ? '+' : ''}${diffPct}%` : 'N/A (no sales recorded last month)'}**`,
      recommendations: [
        lastTotal === 0
          ? 'Continue recording daily sales to unlock full month-over-month trend benchmarks.'
          : 'Review top-selling categories driving monthly growth.',
      ],
      chartTitle: 'Monthly Revenue Comparison (₹)',
      chartData: [
        { label: prevMonthPrefix, value: lastTotal },
        { label: thisMonthPrefix, value: thisTotal },
      ],
      kpis,
      dataWindow: `${prevMonthPrefix} vs ${thisMonthPrefix}`,
    };
  }

  if (q.includes('average') || q.includes('aov') || q.includes('order value')) {
    return {
      answer: `Across **${rangeInvoices.length} invoice(s)** in ${dataWindow}, your **Average Order Value (AOV)** is **${formatCurrency(avgOrderValue)}** (Total Revenue: ${formatCurrency(totalSalesInRange)}).`,
      recommendations: [
        'Configure a Minimum Purchase promotion in Promotions Engine just above your current AOV to boost basket size.',
      ],
      kpis,
      dataWindow,
    };
  }

  // General executive overview
  return {
    answer: `**BENZWELL Business Snapshot (${dataWindow}):**\n- **Total Sales:** ${formatCurrency(totalSalesInRange)} across **${rangeInvoices.length}** bill(s)\n- **Today's Sales:** ${formatCurrency(todaySales)} (${todayInvoices.length} bill(s))\n- **Average Order Value:** ${formatCurrency(avgOrderValue)}\n- **Gross Profit:** ${formatCurrency(profitReport.totals.grossProfit)} | **Net Profit (after expenses):** ${formatCurrency(profitReport.totals.netProfit)}\n- **Products Needing Reorder:** ${invPred.predictions.filter((p) => p.needs_reorder).length} of ${products.length}`,
    recommendations: [
      'Ask me specific questions like "Which products generated the highest profit?", "What products are running low on stock?", or "Compare this month with last month".',
    ],
    chartTitle: 'Category Gross Profit (₹)',
    chartData: profitReport.categorySummary.slice(0, 5).map((c) => ({
      label: c.category_name.slice(0, 14),
      value: c.gross_profit,
    })),
    kpis,
    dataWindow,
  };
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}
