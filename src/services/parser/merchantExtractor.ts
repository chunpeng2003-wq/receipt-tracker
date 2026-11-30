const HEADER_NOISE_REGEX =
  /^(tax\s*invoice|official\s*receipt|sales\s*receipt|receipt|invoice|customer\s*copy|merchant\s*copy|welcome|thank\s*you|pos\s*receipt|cash\s*bill|收据|小票|发票|欢迎光临)$/i;

const REGISTRATION_OR_CONTACT_REGEX =
  /\b(reg\.?\s*no|co\.?\s*reg|roc|gst\s*no|sst\s*no|tin\s*no|tel|hp|fax|phone|www\.|http|@)\b|^(电话|税号|地址|日期|单号)[:：]/i;

const DIVIDER_OR_NUMERIC_ONLY_REGEX = /^[\s\-=*_.#:/\\0-9]+$/;

const ADDRESS_HINT_REGEX =
  /\b(jalan|jln|lorong|street|st\.|road|rd\.|ave|avenue|lot\s*\d|level|floor|flr|blk|block|mall|plaza|taman|bandar|selangor|kuala lumpur|singapore|penang|johor)\b|[0-9]{5,6}|路|街|号|楼|室|区|市/i;

export function extractMerchant(rows: string[]): {
  merchantName: string;
  merchantAddress: string | null;
  headerEndIndex: number;
} {
  let merchantName = '';
  let merchantIndex = -1;
  const addressLines: string[] = [];

  const scanLimit = Math.min(rows.length, 8);
  for (let i = 0; i < scanLimit; i++) {
    const line = rows[i].trim();
    if (!line) continue;
    if (DIVIDER_OR_NUMERIC_ONLY_REGEX.test(line)) continue;
    if (HEADER_NOISE_REGEX.test(line)) continue;
    if (REGISTRATION_OR_CONTACT_REGEX.test(line)) continue;

    // Skip date/time lines at top
    if (/^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/.test(line)) continue;

    if (!merchantName) {
      // Clean trailing punctuation or duplicate spaces
      merchantName = line.replace(/\s{2,}/g, ' ').trim();
      merchantIndex = i;
      continue;
    }

    if (i <= merchantIndex + 3) {
      if (ADDRESS_HINT_REGEX.test(line) && !/\d+\.\d{2}\s*$/.test(line)) {
        addressLines.push(line.replace(/\s{2,}/g, ' ').trim());
      } else if (
        addressLines.length === 0 &&
        /sdn\.?\s*bhd\.?|pte\.?\s*ltd\.?|llc|inc\.?/i.test(line)
      ) {
        // Legal suffix on line 2: keep primary brand name, append as address/meta if helpful
        addressLines.push(line.replace(/\s{2,}/g, ' ').trim());
      }
    }
  }

  return {
    merchantName: merchantName || 'Unknown Merchant',
    merchantAddress: addressLines.length > 0 ? addressLines.join(', ') : null,
    headerEndIndex: merchantIndex >= 0 ? merchantIndex + addressLines.length + 1 : 0,
  };
}
