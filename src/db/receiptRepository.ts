import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_CATEGORIES, getCategoryById } from '@/constants/categories';
import { getDatabase } from '@/db/database';
import type {
  AppSettings,
  Category,
  CategorySpend,
  ConfidenceLevel,
  CurrencyTotals,
  DailySpendPoint,
  MerchantRule,
  MerchantSpend,
  OcrScriptPreference,
  Receipt,
  ReceiptDraft,
  ReceiptFilter,
  ReceiptItem,
  SpendSummary,
} from '@/types/receipt';
import { createId, getMonthStartIsoDate, getTodayIsoDate, getWeekStartIsoDate } from '@/utils/date';

interface ReceiptRow {
  id: string;
  merchant_name: string;
  merchant_address: string | null;
  receipt_date: string;
  receipt_time: string | null;
  currency: string;
  subtotal_cents: number | null;
  tax_cents: number;
  service_charge_cents: number;
  discount_cents: number;
  total_cents: number;
  payment_method: string | null;
  category_id: string | null;
  confidence: ConfidenceLevel;
  raw_ocr_text: string | null;
  image_uri: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ReceiptItemRow {
  id: string;
  receipt_id: string;
  name: string;
  quantity: number;
  unit_price_cents: number | null;
  total_price_cents: number;
  sort_order: number;
}

interface MerchantRuleRow {
  id: string;
  merchant_pattern: string;
  category_id: string;
  default_currency: string | null;
  hit_count: number;
  updated_at: string;
}

export function normalizeMerchantPattern(merchantName: string): string {
  return merchantName
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapReceiptRow(row: ReceiptRow, items: ReceiptItem[]): Receipt {
  return {
    id: row.id,
    merchantName: row.merchant_name,
    merchantAddress: row.merchant_address,
    receiptDate: row.receipt_date,
    receiptTime: row.receipt_time,
    currency: row.currency,
    subtotalCents: row.subtotal_cents,
    taxCents: row.tax_cents,
    serviceChargeCents: row.service_charge_cents,
    discountCents: row.discount_cents,
    totalCents: row.total_cents,
    paymentMethod: row.payment_method,
    categoryId: row.category_id ?? 'other',
    confidence: row.confidence,
    rawOcrText: row.raw_ocr_text,
    imageUri: row.image_uri,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
  };
}

function mapItemRow(row: ReceiptItemRow): ReceiptItem {
  return {
    id: row.id,
    receiptId: row.receipt_id,
    name: row.name,
    quantity: row.quantity,
    unitPriceCents: row.unit_price_cents,
    totalPriceCents: row.total_price_cents,
    sortOrder: row.sort_order,
  };
}

async function resolveDb(db?: SQLiteDatabase): Promise<SQLiteDatabase> {
  return db ?? getDatabase();
}

export async function listCategories(dbOverride?: SQLiteDatabase): Promise<Category[]> {
  const db = await resolveDb(dbOverride);
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    icon: string;
    color: string;
    is_default: number;
  }>('SELECT id, name, icon, color, is_default FROM categories');

  if (rows.length === 0) return DEFAULT_CATEGORIES;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    icon: r.icon,
    color: r.color,
    isDefault: r.is_default === 1,
  }));
}

export async function upsertMerchantRule(
  merchantName: string,
  categoryId: string,
  currency: string,
  dbOverride?: SQLiteDatabase
): Promise<void> {
  const pattern = normalizeMerchantPattern(merchantName);
  if (!pattern || pattern.length < 2 || categoryId === 'other') return;

  const db = await resolveDb(dbOverride);
  const now = new Date().toISOString();
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM merchant_rules WHERE merchant_pattern = ?',
    [pattern]
  );

  if (existing) {
    await db.runAsync(
      `UPDATE merchant_rules
       SET category_id = ?, default_currency = ?, hit_count = hit_count + 1, updated_at = ?
       WHERE id = ?`,
      [categoryId, currency, now, existing.id]
    );
  } else {
    await db.runAsync(
      `INSERT INTO merchant_rules (id, merchant_pattern, category_id, default_currency, hit_count, updated_at)
       VALUES (?, ?, ?, ?, 1, ?)`,
      [createId('rule'), pattern, categoryId, currency, now]
    );
  }
}

export async function listMerchantRules(dbOverride?: SQLiteDatabase): Promise<MerchantRule[]> {
  const db = await resolveDb(dbOverride);
  const rows = await db.getAllAsync<MerchantRuleRow>(
    `SELECT id, merchant_pattern, category_id, default_currency, hit_count, updated_at
     FROM merchant_rules
     ORDER BY hit_count DESC, updated_at DESC`
  );
  return rows.map((r) => ({
    id: r.id,
    merchantPattern: r.merchant_pattern,
    categoryId: r.category_id,
    defaultCurrency: r.default_currency,
    hitCount: r.hit_count,
    updatedAt: r.updated_at,
  }));
}

export async function saveReceiptWithItems(
  draft: ReceiptDraft,
  dbOverride?: SQLiteDatabase
): Promise<Receipt> {
  const db = await resolveDb(dbOverride);
  const id = createId('rcpt');
  const now = new Date().toISOString();

  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(
      `INSERT INTO receipts (
        id, merchant_name, merchant_address, receipt_date, receipt_time,
        currency, subtotal_cents, tax_cents, service_charge_cents, discount_cents,
        total_cents, payment_method, category_id, confidence, raw_ocr_text,
        image_uri, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        draft.merchantName.trim() || 'Unknown Merchant',
        draft.merchantAddress,
        draft.receiptDate,
        draft.receiptTime,
        draft.currency,
        draft.subtotalCents,
        draft.taxCents,
        draft.serviceChargeCents,
        draft.discountCents,
        draft.totalCents,
        draft.paymentMethod,
        draft.categoryId || 'other',
        draft.confidence,
        draft.rawOcrText,
        draft.imageUri,
        draft.notes,
        now,
        now,
      ]
    );

    for (let i = 0; i < draft.items.length; i++) {
      const item = draft.items[i];
      await txn.runAsync(
        `INSERT INTO receipt_items (
          id, receipt_id, name, quantity, unit_price_cents, total_price_cents, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          createId('item'),
          id,
          item.name.trim() || 'Item',
          item.quantity > 0 ? item.quantity : 1,
          item.unitPriceCents,
          item.totalPriceCents,
          i,
        ]
      );
    }
  });

  await upsertMerchantRule(draft.merchantName, draft.categoryId, draft.currency, db);
  const saved = await getReceiptById(id, db);
  if (!saved) {
    throw new Error(`Failed to load saved receipt ${id}`);
  }
  return saved;
}

export async function updateReceiptWithItems(
  id: string,
  draft: ReceiptDraft,
  dbOverride?: SQLiteDatabase
): Promise<Receipt> {
  const db = await resolveDb(dbOverride);
  const now = new Date().toISOString();

  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.runAsync(
      `UPDATE receipts SET
        merchant_name = ?,
        merchant_address = ?,
        receipt_date = ?,
        receipt_time = ?,
        currency = ?,
        subtotal_cents = ?,
        tax_cents = ?,
        service_charge_cents = ?,
        discount_cents = ?,
        total_cents = ?,
        payment_method = ?,
        category_id = ?,
        confidence = ?,
        raw_ocr_text = ?,
        image_uri = ?,
        notes = ?,
        updated_at = ?
      WHERE id = ?`,
      [
        draft.merchantName.trim() || 'Unknown Merchant',
        draft.merchantAddress,
        draft.receiptDate,
        draft.receiptTime,
        draft.currency,
        draft.subtotalCents,
        draft.taxCents,
        draft.serviceChargeCents,
        draft.discountCents,
        draft.totalCents,
        draft.paymentMethod,
        draft.categoryId || 'other',
        draft.confidence,
        draft.rawOcrText,
        draft.imageUri,
        draft.notes,
        now,
        id,
      ]
    );

    await txn.runAsync('DELETE FROM receipt_items WHERE receipt_id = ?', [id]);

    for (let i = 0; i < draft.items.length; i++) {
      const item = draft.items[i];
      await txn.runAsync(
        `INSERT INTO receipt_items (
          id, receipt_id, name, quantity, unit_price_cents, total_price_cents, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id ?? createId('item'),
          id,
          item.name.trim() || 'Item',
          item.quantity > 0 ? item.quantity : 1,
          item.unitPriceCents,
          item.totalPriceCents,
          i,
        ]
      );
    }
  });

  await upsertMerchantRule(draft.merchantName, draft.categoryId, draft.currency, db);
  const updated = await getReceiptById(id, db);
  if (!updated) {
    throw new Error(`Receipt ${id} not found after update`);
  }
  return updated;
}

export async function deleteReceipt(
  id: string,
  dbOverride?: SQLiteDatabase
): Promise<string | null> {
  const db = await resolveDb(dbOverride);
  const existing = await db.getFirstAsync<{ image_uri: string | null }>(
    'SELECT image_uri FROM receipts WHERE id = ?',
    [id]
  );
  await db.runAsync('DELETE FROM receipts WHERE id = ?', [id]);
  return existing?.image_uri ?? null;
}

export async function getReceiptById(
  id: string,
  dbOverride?: SQLiteDatabase
): Promise<Receipt | null> {
  const db = await resolveDb(dbOverride);
  const row = await db.getFirstAsync<ReceiptRow>('SELECT * FROM receipts WHERE id = ?', [id]);
  if (!row) return null;

  const itemRows = await db.getAllAsync<ReceiptItemRow>(
    'SELECT * FROM receipt_items WHERE receipt_id = ? ORDER BY sort_order ASC',
    [id]
  );
  return mapReceiptRow(row, itemRows.map(mapItemRow));
}

export async function listReceipts(
  filter: ReceiptFilter = {},
  dbOverride?: SQLiteDatabase
): Promise<Receipt[]> {
  const db = await resolveDb(dbOverride);
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (filter.searchQuery && filter.searchQuery.trim().length > 0) {
    const q = `%${filter.searchQuery.trim()}%`;
    where.push(
      `(r.merchant_name LIKE ? OR r.notes LIKE ? OR r.payment_method LIKE ? OR EXISTS (SELECT 1 FROM receipt_items ri WHERE ri.receipt_id = r.id AND ri.name LIKE ?))`
    );
    params.push(q, q, q, q);
  }

  if (filter.categoryId) {
    where.push('r.category_id = ?');
    params.push(filter.categoryId);
  }

  if (filter.startDate) {
    where.push('r.receipt_date >= ?');
    params.push(filter.startDate);
  }

  if (filter.endDate) {
    where.push('r.receipt_date <= ?');
    params.push(filter.endDate);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const limit = filter.limit ?? 200;
  const offset = filter.offset ?? 0;

  const rows = await db.getAllAsync<ReceiptRow>(
    `SELECT r.* FROM receipts r ${whereClause}
     ORDER BY r.receipt_date DESC, r.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  if (rows.length === 0) return [];

  const placeholders = rows.map(() => '?').join(',');
  const allItems = await db.getAllAsync<ReceiptItemRow>(
    `SELECT * FROM receipt_items WHERE receipt_id IN (${placeholders}) ORDER BY sort_order ASC`,
    rows.map((r) => r.id)
  );

  const itemsByReceipt = new Map<string, ReceiptItem[]>();
  for (const itemRow of allItems) {
    const list = itemsByReceipt.get(itemRow.receipt_id) ?? [];
    list.push(mapItemRow(itemRow));
    itemsByReceipt.set(itemRow.receipt_id, list);
  }

  return rows.map((row) => mapReceiptRow(row, itemsByReceipt.get(row.id) ?? []));
}

export async function getSpendSummary(
  referenceDate: Date = new Date(),
  dbOverride?: SQLiteDatabase
): Promise<SpendSummary> {
  const db = await resolveDb(dbOverride);
  const today = getTodayIsoDate(referenceDate);
  const weekStart = getWeekStartIsoDate(referenceDate);
  const monthStart = getMonthStartIsoDate(referenceDate);

  const currencyRows = await db.getAllAsync<{
    currency: string;
    today_cents: number | null;
    week_cents: number | null;
    month_cents: number | null;
    receipt_count: number;
  }>(
    `SELECT
       currency,
       SUM(CASE WHEN receipt_date = ? THEN total_cents ELSE 0 END) AS today_cents,
       SUM(CASE WHEN receipt_date >= ? AND receipt_date <= ? THEN total_cents ELSE 0 END) AS week_cents,
       SUM(CASE WHEN receipt_date >= ? AND receipt_date <= ? THEN total_cents ELSE 0 END) AS month_cents,
       COUNT(*) AS receipt_count
     FROM receipts
     GROUP BY currency
     ORDER BY month_cents DESC`,
    [today, weekStart, today, monthStart, today]
  );

  const totalsByCurrency: CurrencyTotals[] = currencyRows.map((row) => ({
    currency: row.currency,
    todayCents: row.today_cents ?? 0,
    weekCents: row.week_cents ?? 0,
    monthCents: row.month_cents ?? 0,
    receiptCount: row.receipt_count,
  }));

  const catRows = await db.getAllAsync<{
    category_id: string | null;
    currency: string;
    total_cents: number;
    receipt_count: number;
  }>(
    `SELECT category_id, currency, SUM(total_cents) AS total_cents, COUNT(*) AS receipt_count
     FROM receipts
     WHERE receipt_date >= ? AND receipt_date <= ?
     GROUP BY category_id, currency
     ORDER BY total_cents DESC`,
    [monthStart, today]
  );

  const byCategory: CategorySpend[] = catRows.map((row) => {
    const cat = getCategoryById(row.category_id);
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      categoryColor: cat.color,
      categoryIcon: cat.icon,
      currency: row.currency,
      totalCents: row.total_cents,
      receiptCount: row.receipt_count,
    };
  });

  const dailyRows = await db.getAllAsync<{
    receipt_date: string;
    currency: string;
    total_cents: number;
  }>(
    `SELECT receipt_date, currency, SUM(total_cents) AS total_cents
     FROM receipts
     WHERE receipt_date >= ? AND receipt_date <= ?
     GROUP BY receipt_date, currency
     ORDER BY receipt_date ASC`,
    [monthStart, today]
  );

  const dailySeries: DailySpendPoint[] = dailyRows.map((row) => ({
    date: row.receipt_date,
    currency: row.currency,
    totalCents: row.total_cents,
  }));

  const merchantRows = await db.getAllAsync<{
    merchant_name: string;
    currency: string;
    total_cents: number;
    visit_count: number;
  }>(
    `SELECT merchant_name, currency, SUM(total_cents) AS total_cents, COUNT(*) AS visit_count
     FROM receipts
     WHERE receipt_date >= ? AND receipt_date <= ?
     GROUP BY merchant_name, currency
     ORDER BY total_cents DESC
     LIMIT 8`,
    [monthStart, today]
  );

  const topMerchants: MerchantSpend[] = merchantRows.map((row) => ({
    merchantName: row.merchant_name,
    currency: row.currency,
    totalCents: row.total_cents,
    visitCount: row.visit_count,
  }));

  return {
    totalsByCurrency,
    byCategory,
    dailySeries,
    topMerchants,
  };
}

export async function getAppSettings(dbOverride?: SQLiteDatabase): Promise<AppSettings> {
  const db = await resolveDb(dbOverride);
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM app_settings'
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const scriptVal = map.get('ocrScript');
  const ocrScript: OcrScriptPreference =
    scriptVal === 'latin' || scriptVal === 'chinese' || scriptVal === 'both'
      ? scriptVal
      : 'both';

  return {
    defaultCurrency: map.get('defaultCurrency') ?? 'MYR',
    ocrScript,
    autoSaveHighConfidence: map.get('autoSaveHighConfidence') === 'true',
  };
}

export async function updateAppSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K],
  dbOverride?: SQLiteDatabase
): Promise<void> {
  const db = await resolveDb(dbOverride);
  await db.runAsync(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, String(value)]
  );
}
