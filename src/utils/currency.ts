export interface CurrencyOption {
  code: string;
  symbol: string;
  label: string;
}

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  { code: 'MYR', symbol: 'RM', label: 'Malaysian Ringgit (RM)' },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar (S$)' },
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'CNY', symbol: '¥', label: 'Chinese Yuan (¥)' },
  { code: 'HKD', symbol: 'HK$', label: 'Hong Kong Dollar (HK$)' },
  { code: 'TWD', symbol: 'NT$', label: 'Taiwan Dollar (NT$)' },
  { code: 'THB', symbol: '฿', label: 'Thai Baht (฿)' },
  { code: 'PHP', symbol: '₱', label: 'Philippine Peso (₱)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
];

export function getCurrencySymbol(code: string): string {
  const found = SUPPORTED_CURRENCIES.find((c) => c.code === code.toUpperCase());
  return found ? found.symbol : code.toUpperCase();
}

export function formatCents(cents: number, currency: string = 'MYR'): string {
  const symbol = getCurrencySymbol(currency);
  const absAmount = (Math.abs(cents) / 100).toFixed(2);
  const prefix = cents < 0 ? '-' : '';
  const needsSpace = /^[A-Za-z]+$/.test(symbol);
  return `${prefix}${symbol}${needsSpace ? ' ' : ''}${absAmount}`;
}

/**
 * Parses a numeric monetary string like "12.50", "1,234.50", or "12,50" into integer cents.
 */
export function parseMoneyToCents(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  // Handle negative amounts wrapped in parentheses or prefixed with '-'
  const isNegative = cleaned.startsWith('-') || (cleaned.startsWith('(') && cleaned.endsWith(')'));
  const stripped = cleaned.replace(/^[-+(]/, '').replace(/\)$/, '');

  let normalized = stripped;
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(stripped)) {
    // 1,234.56
    normalized = stripped.replace(/,/g, '');
  } else if (/^\d+,\d{2}$/.test(stripped)) {
    // 12,50 (comma decimal)
    normalized = stripped.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+(,\d{2})$/.test(stripped)) {
    // 1.234,56
    normalized = stripped.replace(/\./g, '').replace(',', '.');
  } else {
    normalized = stripped.replace(/,/g, '');
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const value = Math.round(parseFloat(normalized) * 100);
  if (Number.isNaN(value)) return null;
  return isNegative ? -value : value;
}
