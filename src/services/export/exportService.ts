import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getCategoryById } from '@/constants/categories';
import type { Receipt } from '@/types/receipt';

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function centsToDecimalString(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '';
  return (cents / 100).toFixed(2);
}

export function generateReceiptsSummaryCsv(receipts: Receipt[]): string {
  const headers = [
    'Receipt ID',
    'Date',
    'Time',
    'Merchant',
    'Category',
    'Payment Method',
    'Currency',
    'Subtotal',
    'Tax',
    'Service Charge',
    'Discount',
    'Total',
    'Item Count',
    'Confidence',
    'Notes',
  ];

  const rows = receipts.map((r) => [
    r.id,
    r.receiptDate,
    r.receiptTime ?? '',
    r.merchantName,
    getCategoryById(r.categoryId).name,
    r.paymentMethod ?? '',
    r.currency,
    centsToDecimalString(r.subtotalCents),
    centsToDecimalString(r.taxCents),
    centsToDecimalString(r.serviceChargeCents),
    centsToDecimalString(r.discountCents),
    centsToDecimalString(r.totalCents),
    r.items.length,
    r.confidence,
    r.notes ?? '',
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
}

export function generateLineItemsCsv(receipts: Receipt[]): string {
  const headers = [
    'Receipt ID',
    'Date',
    'Merchant',
    'Category',
    'Currency',
    'Item Name',
    'Quantity',
    'Unit Price',
    'Line Total',
  ];

  const rows: (string | number)[][] = [];
  for (const r of receipts) {
    const categoryName = getCategoryById(r.categoryId).name;
    if (r.items.length === 0) {
      rows.push([
        r.id,
        r.receiptDate,
        r.merchantName,
        categoryName,
        r.currency,
        '(No itemized lines)',
        1,
        centsToDecimalString(r.totalCents),
        centsToDecimalString(r.totalCents),
      ]);
      continue;
    }

    for (const item of r.items) {
      rows.push([
        r.id,
        r.receiptDate,
        r.merchantName,
        categoryName,
        r.currency,
        item.name,
        item.quantity,
        centsToDecimalString(item.unitPriceCents),
        centsToDecimalString(item.totalPriceCents),
      ]);
    }
  }

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');
}

export function generateJsonBackup(receipts: Receipt[]): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: 1,
      receiptCount: receipts.length,
      receipts,
    },
    null,
    2
  );
}

export async function exportAndShareContent(
  filename: string,
  content: string,
  mimeType: string
): Promise<string> {
  const file = new File(Paths.cache, filename);
  await file.write('\uFEFF' + content);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType,
      dialogTitle: `Export ${filename}`,
    });
  }
  return file.uri;
}
