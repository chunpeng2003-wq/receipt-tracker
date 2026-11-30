import type { ConfidenceLevel, OcrResult, ReceiptDraft } from '@/types/receipt';
import { extractCurrency } from '@/services/parser/currencyExtractor';
import { extractDateFromRows } from '@/services/parser/dateExtractor';
import { extractLineItems } from '@/services/parser/lineItemExtractor';
import { extractMerchant } from '@/services/parser/merchantExtractor';
import { buildSpatialRows } from '@/services/parser/spatialRowBuilder';
import { extractSummary } from '@/services/parser/summaryExtractor';

export interface ParseReceiptOptions {
  defaultCurrency?: string;
  imageUri?: string | null;
  categoryId?: string;
}

export function parseReceiptFromOcr(
  ocr: OcrResult,
  options: ParseReceiptOptions = {}
): ReceiptDraft {
  const spatialRows = buildSpatialRows(ocr.lines);
  const rowTexts =
    spatialRows.length > 0
      ? spatialRows.map((r) => r.text)
      : ocr.rawText
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);

  const rawText = ocr.rawText || rowTexts.join('\n');
  const defaultCurrency = options.defaultCurrency ?? 'MYR';

  const { merchantName, merchantAddress, headerEndIndex } = extractMerchant(rowTexts);
  const { receiptDate, receiptTime, foundDate } = extractDateFromRows(rowTexts);
  const currency = extractCurrency(rawText, defaultCurrency);
  const summary = extractSummary(rowTexts);
  const items = extractLineItems(
    rowTexts,
    headerEndIndex,
    summary.summaryStartIndex
  );

  const itemsSumCents = items.reduce((acc, item) => acc + item.totalPriceCents, 0);
  const warnings: string[] = [];

  let totalCents = summary.totalCents ?? 0;
  if (totalCents === 0 && itemsSumCents > 0) {
    totalCents = Math.max(
      0,
      itemsSumCents +
        summary.taxCents +
        summary.serviceChargeCents -
        summary.discountCents
    );
    warnings.push('Total was estimated from extracted items. Please verify.');
  } else if (totalCents === 0 && summary.subtotalCents && summary.subtotalCents > 0) {
    totalCents = Math.max(
      0,
      summary.subtotalCents +
        summary.taxCents +
        summary.serviceChargeCents -
        summary.discountCents
    );
    warnings.push('Total was estimated from subtotal. Please verify.');
  } else if (totalCents === 0) {
    warnings.push('Could not detect a total amount automatically.');
  }

  if (!foundDate) {
    warnings.push('Receipt date was not detected; defaulted to today.');
  }

  let confidence: ConfidenceLevel = 'low';
  let reconciliationDiffCents = 0;

  if (totalCents > 0) {
    if (items.length > 0) {
      const expected =
        itemsSumCents +
        summary.taxCents +
        summary.serviceChargeCents -
        summary.discountCents;
      reconciliationDiffCents = totalCents - expected;

      // Also check if item prices already include tax (common in GST/SST inclusive receipts)
      const inclusiveDiff = totalCents - (itemsSumCents - summary.discountCents);

      if (Math.abs(reconciliationDiffCents) <= 5 || Math.abs(inclusiveDiff) <= 5) {
        confidence = foundDate && merchantName !== 'Unknown Merchant' ? 'high' : 'medium';
        reconciliationDiffCents = 0;
      } else {
        confidence = 'medium';
        warnings.push('Line items sum differs slightly from receipt total.');
      }
    } else if (summary.totalCents !== null && merchantName !== 'Unknown Merchant') {
      confidence = 'medium';
    }
  }

  return {
    merchantName,
    merchantAddress,
    receiptDate,
    receiptTime,
    currency,
    subtotalCents: summary.subtotalCents ?? (itemsSumCents > 0 ? itemsSumCents : null),
    taxCents: summary.taxCents,
    serviceChargeCents: summary.serviceChargeCents,
    discountCents: summary.discountCents,
    totalCents,
    paymentMethod: summary.paymentMethod,
    categoryId: options.categoryId ?? 'other',
    confidence,
    rawOcrText: rawText,
    imageUri: options.imageUri ?? null,
    notes: null,
    items,
    reconciliationDiffCents,
    warnings,
  };
}
