import type { ReceiptItemInput } from '@/types/receipt';
import { parseMoneyToCents } from '@/utils/currency';

const IGNORED_LINE_REGEX =
  /\b(qty|description|item|price|amount|subtotal|sub-total|grand\s*total|total|tax|gst|sst|vat|service\s*charge|discount|cash|change|tendered|visa|mastercard|thank\s*you|welcome|invoice|receipt|reg\s*no|tel|date|time|rounding)\b|小计|合计|总计|实付|现金|找零|谢谢/i;

const TRAILING_PRICE_REGEX =
  /^(.+?)\s+(?:(?:RM|MYR|SGD|USD|HKD|TWD|CNY|RMB|EUR|GBP|S\$|US\$|HK\$|NT\$|[¥￥$€£฿₱])\s*)?(\d[\d,]*[.,]\d{2})\s*(?:[A-Z*]{1,3})?$/i;

const QTY_PRICE_ONLY_REGEX =
  /^(\d+(?:\.\d+)?)\s*[xX*@]\s*(?:(?:RM|S\$|\$)\s*)?(\d[\d,]*[.,]\d{2})\s+(?:(?:RM|S\$|\$)\s*)?(\d[\d,]*[.,]\d{2})\s*(?:[A-Z*]{1,3})?$/i;

const INLINE_QTY_AT_START_REGEX = /^(\d+(?:\.\d+)?)\s*[xX*]?\s+(.+)$/;
const INLINE_QTY_AT_END_REGEX = /^(.+?)\s+[xX*](\d+(?:\.\d+)?)$/;

function stripPriceCurrencyPrefix(text: string): string {
  return text
    .replace(/\b(RM|MYR|SGD|USD|HKD|TWD|CNY|RMB|EUR|GBP)\s*$/i, '')
    .replace(/[¥￥$€£฿₱]\s*$/g, '')
    .trim();
}

export function extractLineItems(
  rows: string[],
  startIndex: number,
  endIndex: number
): ReceiptItemInput[] {
  const items: ReceiptItemInput[] = [];
  const safeStart = Math.max(0, startIndex);
  const safeEnd = Math.min(rows.length, endIndex);

  let pendingName: string | null = null;

  for (let i = safeStart; i < safeEnd; i++) {
    const raw = rows[i].trim();
    if (!raw || /^[\-=*_.#:/\\]+$/.test(raw)) {
      pendingName = null;
      continue;
    }

    // 1. Check wrapped quantity+price line belonging to previous pending item name
    const qtyPriceOnly = raw.match(QTY_PRICE_ONLY_REGEX);
    if (qtyPriceOnly && pendingName) {
      const qty = parseFloat(qtyPriceOnly[1]);
      const unitCents = parseMoneyToCents(qtyPriceOnly[2]);
      const totalCents = parseMoneyToCents(qtyPriceOnly[3]);
      if (totalCents !== null && totalCents > 0) {
        items.push({
          name: pendingName,
          quantity: qty > 0 ? qty : 1,
          unitPriceCents: unitCents,
          totalPriceCents: totalCents,
        });
        pendingName = null;
        continue;
      }
    }

    if (IGNORED_LINE_REGEX.test(raw)) {
      pendingName = null;
      continue;
    }

    // 2. Check inline "Name   [Qty x UnitPrice]   TotalPrice"
    const inlineMultiCol = raw.match(
      /^(.+?)\s+(\d+(?:\.\d+)?)\s*[xX*@]\s*(\d[\d,]*[.,]\d{2})\s+(?:[A-Z$¥€£]+\s*)?(\d[\d,]*[.,]\d{2})\s*(?:[A-Z*]{1,3})?$/
    );
    if (inlineMultiCol) {
      const name = stripPriceCurrencyPrefix(inlineMultiCol[1]);
      const qty = parseFloat(inlineMultiCol[2]);
      const unitCents = parseMoneyToCents(inlineMultiCol[3]);
      const totalCents = parseMoneyToCents(inlineMultiCol[4]);
      if (name && totalCents !== null && totalCents > 0) {
        items.push({
          name,
          quantity: qty > 0 ? qty : 1,
          unitPriceCents: unitCents,
          totalPriceCents: totalCents,
        });
        pendingName = null;
        continue;
      }
    }

    // 3. Check standard single-line "Item Name   12.90"
    const trailingMatch = raw.match(TRAILING_PRICE_REGEX);
    if (trailingMatch) {
      let name = stripPriceCurrencyPrefix(trailingMatch[1]);
      const totalCents = parseMoneyToCents(trailingMatch[2]);
      if (totalCents !== null && totalCents > 0 && name.length >= 2 && !/^\d+$/.test(name)) {
        let quantity = 1;

        const startQty = name.match(INLINE_QTY_AT_START_REGEX);
        if (startQty) {
          const parsedQty = parseFloat(startQty[1]);
          if (parsedQty > 0 && parsedQty <= 99 && startQty[2].trim().length >= 2) {
            quantity = parsedQty;
            name = startQty[2].trim();
          }
        } else {
          const endQty = name.match(INLINE_QTY_AT_END_REGEX);
          if (endQty) {
            const parsedQty = parseFloat(endQty[2]);
            if (parsedQty > 0 && parsedQty <= 99) {
              quantity = parsedQty;
              name = endQty[1].trim();
            }
          }
        }

        const unitPriceCents =
          quantity > 0 ? Math.round(totalCents / quantity) : totalCents;

        items.push({
          name,
          quantity,
          unitPriceCents,
          totalPriceCents: totalCents,
        });
        pendingName = null;
        continue;
      }
    }

    // 4. Potential wrapped item name on its own line (no numbers-only or short noise)
    if (/[A-Za-z\u4e00-\u9fff]{2,}/.test(raw) && raw.length <= 48) {
      pendingName = raw.replace(/\s{2,}/g, ' ').trim();
    } else {
      pendingName = null;
    }
  }

  return items;
}
