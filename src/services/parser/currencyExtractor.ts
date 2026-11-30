const EXPLICIT_CURRENCY_PATTERNS: { code: string; regex: RegExp }[] = [
  { code: 'MYR', regex: /\bMYR\b|\bRM\s*\d/i },
  { code: 'SGD', regex: /\bSGD\b|S\$\s*\d/i },
  { code: 'HKD', regex: /\bHKD\b|HK\$\s*\d/i },
  { code: 'TWD', regex: /\bTWD\b|NT\$\s*\d/i },
  { code: 'USD', regex: /\bUSD\b|US\$\s*\d/i },
  { code: 'CNY', regex: /\bCNY\b|\bRMB\b|[¥￥]\s*\d/i },
  { code: 'EUR', regex: /\bEUR\b|€\s*\d/i },
  { code: 'GBP', regex: /\bGBP\b|£\s*\d/i },
  { code: 'THB', regex: /\bTHB\b|฿\s*\d/i },
  { code: 'PHP', regex: /\bPHP\b|₱\s*\d/i },
];

export function extractCurrency(rawText: string, defaultCurrency: string = 'MYR'): string {
  for (const { code, regex } of EXPLICIT_CURRENCY_PATTERNS) {
    if (regex.test(rawText)) {
      return code;
    }
  }

  // Disambiguate bare '$' or country keywords
  const upper = rawText.toUpperCase();
  if (/\$\s*\d/.test(rawText)) {
    if (
      upper.includes('SINGAPORE') ||
      upper.includes('PAYNOW') ||
      upper.includes('NETS') ||
      upper.includes('NTUC')
    ) {
      return 'SGD';
    }
    if (upper.includes('HONG KONG') || upper.includes('OCTOPUS')) {
      return 'HKD';
    }
    if (upper.includes('TAIWAN') || upper.includes('統一發票')) {
      return 'TWD';
    }
    if (['USD', 'SGD', 'HKD', 'TWD'].includes(defaultCurrency.toUpperCase())) {
      return defaultCurrency.toUpperCase();
    }
    return 'USD';
  }

  if (/[\u4e00-\u9fff]/.test(rawText) && (upper.includes('元') || upper.includes('微信') || upper.includes('支付宝'))) {
    return 'CNY';
  }

  return defaultCurrency.toUpperCase();
}
