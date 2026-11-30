import { parseMoneyToCents } from '@/utils/currency';

export interface ExtractedSummary {
  subtotalCents: number | null;
  taxCents: number;
  serviceChargeCents: number;
  discountCents: number;
  totalCents: number | null;
  paymentMethod: string | null;
  summaryStartIndex: number;
}

const MONEY_TOKEN_REGEX =
  /(?:RM|MYR|SGD|USD|HKD|TWD|CNY|RMB|EUR|GBP|THB|PHP|S\$|US\$|HK\$|NT\$|[¥￥$€£฿₱])?\s*([-(]?\d[\d,]*[.,]\d{2}\)?)/gi;

const NON_MONETARY_TOTAL_REGEX =
  /\b(total\s*(qty|items?|pcs|pieces|units?|savings?|points?)|qty\s*total|item\s*count)\b/i;

const TENDER_OR_CHANGE_REGEX =
  /\b(change|cash\s*tendered|tendered|balance\s*return|paid\s*by|amount\s*tendered)\b|找零|实收/i;

const SUBTOTAL_REGEX = /\bsub[\s-]*total\b|小计/i;
const TAX_REGEX = /\b(gst|sst|vat|tax|service\s*tax|sales\s*tax)\b|税/i;
const SERVICE_CHARGE_REGEX = /\b(service\s*charge|svc\s*chg|serv\s*chg|service\s*fee)\b|服务费/i;
const DISCOUNT_REGEX = /\b(discount|disc|promo|rebate|voucher|less|savings)\b|折扣|优惠|减免/i;
const TOTAL_REGEX =
  /\b(grand\s*total|net\s*total|total\s*amount|amount\s*due|balance\s*due|total\s*incl\.?|total\s*payable|total)\b|合计|总计|实付|应付/i;

const PAYMENT_PATTERNS: { label: string; regex: RegExp }[] = [
  { label: 'DuitNow QR', regex: /\bduit\s*now\b/i },
  { label: "Touch 'n Go", regex: /\b(touch\s*'?n\s*go|tng\s*ewallet|tng)\b/i },
  { label: 'GrabPay', regex: /\bgrab\s*pay\b/i },
  { label: 'PayNow', regex: /\bpay\s*now\b/i },
  { label: 'ShopeePay', regex: /\bshopee\s*pay\b/i },
  { label: 'Boost', regex: /\bboost\b/i },
  { label: 'Alipay', regex: /\balipay\b|支付宝/i },
  { label: 'WeChat Pay', regex: /\bwechat\s*pay\b|微信支付|微信/i },
  { label: 'Apple Pay', regex: /\bapple\s*pay\b/i },
  { label: 'Google Pay', regex: /\bgoogle\s*pay\b/i },
  { label: 'Visa', regex: /\bvisa\b/i },
  { label: 'Mastercard', regex: /\bmaster\s*card\b|\bmaster\b/i },
  { label: 'Amex', regex: /\bamex\b|\bamerican\s*express\b/i },
  { label: 'NETS', regex: /\bnets\b/i },
  { label: 'Debit Card', regex: /\bdebit\b/i },
  { label: 'Credit Card', regex: /\bcredit\s*card\b|\bcard\b|刷卡|银行卡/i },
  { label: 'Cash', regex: /\bcash\b|现金/i },
];

export function extractLastMoneyValue(line: string): number | null {
  const matches = [...line.matchAll(MONEY_TOKEN_REGEX)];
  if (matches.length === 0) return null;
  const last = matches[matches.length - 1][1];
  return parseMoneyToCents(last);
}

export function extractPaymentMethod(rows: string[]): string | null {
  const fullText = rows.join('\n');
  for (const { label, regex } of PAYMENT_PATTERNS) {
    if (regex.test(fullText)) {
      return label;
    }
  }
  return null;
}

export function extractSummary(rows: string[]): ExtractedSummary {
  let subtotalCents: number | null = null;
  let taxCents = 0;
  let serviceChargeCents = 0;
  let discountCents = 0;
  let totalCents: number | null = null;
  let summaryStartIndex = rows.length;

  const markSummaryIndex = (idx: number) => {
    if (idx < summaryStartIndex) {
      summaryStartIndex = idx;
    }
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i].trim();
    if (!row) continue;

    if (TENDER_OR_CHANGE_REGEX.test(row)) {
      markSummaryIndex(i);
      continue;
    }

    if (NON_MONETARY_TOTAL_REGEX.test(row)) {
      markSummaryIndex(i);
      continue;
    }

    const amount = extractLastMoneyValue(row);
    if (amount === null) {
      if (SUBTOTAL_REGEX.test(row) || TOTAL_REGEX.test(row)) {
        markSummaryIndex(i);
      }
      continue;
    }

    if (SUBTOTAL_REGEX.test(row)) {
      subtotalCents = Math.abs(amount);
      markSummaryIndex(i);
      continue;
    }

    if (SERVICE_CHARGE_REGEX.test(row)) {
      serviceChargeCents += Math.abs(amount);
      markSummaryIndex(i);
      continue;
    }

    if (TAX_REGEX.test(row) && !/\b(tax\s*invoice|tax\s*code|gst\s*no|sst\s*no)\b/i.test(row)) {
      taxCents += Math.abs(amount);
      markSummaryIndex(i);
      continue;
    }

    if (DISCOUNT_REGEX.test(row)) {
      discountCents += Math.abs(amount);
      markSummaryIndex(i);
      continue;
    }

    if (TOTAL_REGEX.test(row)) {
      // Prefer the explicit final total (later rows or larger total)
      totalCents = Math.abs(amount);
      markSummaryIndex(i);
    }
  }

  return {
    subtotalCents,
    taxCents,
    serviceChargeCents,
    discountCents,
    totalCents,
    paymentMethod: extractPaymentMethod(rows),
    summaryStartIndex,
  };
}
