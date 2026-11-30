import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { CategoryIcon } from '@/components/CategoryIcon';
import { DEFAULT_CATEGORIES } from '@/constants/categories';
import { usePalette } from '@/constants/palette';
import type { Category, ReceiptDraft, ReceiptItemInput } from '@/types/receipt';
import { formatCents, parseMoneyToCents, SUPPORTED_CURRENCIES } from '@/utils/currency';

interface EditableLineItem {
  key: string;
  id?: string;
  name: string;
  quantityText: string;
  totalText: string;
}

interface ReceiptReviewFormProps {
  initialDraft: ReceiptDraft;
  categories?: Category[];
  submitLabel?: string;
  saving?: boolean;
  onSubmit: (draft: ReceiptDraft) => Promise<void> | void;
  onDelete?: () => void;
}

function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '';
  return (cents / 100).toFixed(2);
}

export function ReceiptReviewForm({
  initialDraft,
  categories = DEFAULT_CATEGORIES,
  submitLabel = 'Save Receipt',
  saving = false,
  onSubmit,
  onDelete,
}: ReceiptReviewFormProps) {
  const palette = usePalette();

  const [merchantName, setMerchantName] = useState(initialDraft.merchantName);
  const [merchantAddress, setMerchantAddress] = useState(initialDraft.merchantAddress ?? '');
  const [receiptDate, setReceiptDate] = useState(initialDraft.receiptDate);
  const [receiptTime, setReceiptTime] = useState(initialDraft.receiptTime ?? '');
  const [currency, setCurrency] = useState(initialDraft.currency);
  const [paymentMethod, setPaymentMethod] = useState(initialDraft.paymentMethod ?? '');
  const [categoryId, setCategoryId] = useState(initialDraft.categoryId || 'other');
  const [subtotalText, setSubtotalText] = useState(centsToInput(initialDraft.subtotalCents));
  const [taxText, setTaxText] = useState(centsToInput(initialDraft.taxCents));
  const [serviceText, setServiceText] = useState(centsToInput(initialDraft.serviceChargeCents));
  const [discountText, setDiscountText] = useState(centsToInput(initialDraft.discountCents));
  const [totalText, setTotalText] = useState(centsToInput(initialDraft.totalCents));
  const [notes, setNotes] = useState(initialDraft.notes ?? '');
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [items, setItems] = useState<EditableLineItem[]>(() =>
    initialDraft.items.map((item, idx) => ({
      key: item.id ?? `row_${idx}_${Date.now()}`,
      id: item.id,
      name: item.name,
      quantityText: String(item.quantity),
      totalText: (item.totalPriceCents / 100).toFixed(2),
    }))
  );

  const itemsSumCents = useMemo(
    () =>
      items.reduce((acc, item) => {
        const parsed = parseMoneyToCents(item.totalText);
        return acc + (parsed ?? 0);
      }, 0),
    [items]
  );

  const totalCentsPreview = parseMoneyToCents(totalText) ?? 0;

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        key: `new_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        quantityText: '1',
        totalText: '0.00',
      },
    ]);
  };

  const handleUpdateItem = (
    key: string,
    field: 'name' | 'quantityText' | 'totalText',
    value: string
  ) => {
    setItems((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveItem = (key: string) => {
    setItems((prev) => prev.filter((row) => row.key !== key));
  };

  const handleUseItemsSum = () => {
    const tax = parseMoneyToCents(taxText) ?? 0;
    const svc = parseMoneyToCents(serviceText) ?? 0;
    const disc = parseMoneyToCents(discountText) ?? 0;
    const computed = Math.max(0, itemsSumCents + tax + svc - disc);
    setSubtotalText((itemsSumCents / 100).toFixed(2));
    setTotalText((computed / 100).toFixed(2));
  };

  const handleSavePress = () => {
    const totalCents = parseMoneyToCents(totalText);
    if (totalCents === null || totalCents < 0) {
      Alert.alert('Invalid total', 'Please enter a valid total amount (for example 12.50).');
      return;
    }

    const parsedItems: ReceiptItemInput[] = items
      .filter((row) => row.name.trim().length > 0 || (parseMoneyToCents(row.totalText) ?? 0) > 0)
      .map((row) => {
        const qty = parseFloat(row.quantityText);
        const safeQty = !Number.isNaN(qty) && qty > 0 ? qty : 1;
        const lineTotal = parseMoneyToCents(row.totalText) ?? 0;
        return {
          id: row.id,
          name: row.name.trim() || 'Item',
          quantity: safeQty,
          unitPriceCents: Math.round(lineTotal / safeQty),
          totalPriceCents: lineTotal,
        };
      });

    const draft: ReceiptDraft = {
      merchantName: merchantName.trim() || 'Unknown Merchant',
      merchantAddress: merchantAddress.trim() || null,
      receiptDate: receiptDate.trim() || initialDraft.receiptDate,
      receiptTime: receiptTime.trim() || null,
      currency,
      subtotalCents: subtotalText.trim() ? parseMoneyToCents(subtotalText) : null,
      taxCents: parseMoneyToCents(taxText) ?? 0,
      serviceChargeCents: parseMoneyToCents(serviceText) ?? 0,
      discountCents: parseMoneyToCents(discountText) ?? 0,
      totalCents,
      paymentMethod: paymentMethod.trim() || null,
      categoryId,
      confidence: initialDraft.confidence,
      rawOcrText: initialDraft.rawOcrText,
      imageUri: initialDraft.imageUri,
      notes: notes.trim() || null,
      items: parsedItems,
    };

    void onSubmit(draft);
  };

  const isHigh = initialDraft.confidence === 'high';
  const bannerBg = isHigh ? palette.successSoft : palette.warningSoft;
  const bannerColor = isHigh ? palette.success : palette.warning;

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        {/* Receipt Thumbnail + Confidence Banner */}
        <View style={styles.topSection}>
          {initialDraft.imageUri ? (
            <Pressable
              onPress={() => setPreviewOpen(true)}
              style={[styles.thumbWrap, { borderColor: palette.border }]}>
              <Image source={{ uri: initialDraft.imageUri }} style={styles.thumb} />
              <Text style={styles.thumbLabel}>Tap to zoom</Text>
            </Pressable>
          ) : null}

          <View style={[styles.banner, { backgroundColor: bannerBg }]}>
            <View style={styles.bannerHeader}>
              {isHigh ? (
                <CheckCircle2 size={18} color={bannerColor} />
              ) : (
                <AlertTriangle size={18} color={bannerColor} />
              )}
              <Text style={[styles.bannerTitle, { color: bannerColor }]}>
                {isHigh
                  ? 'High confidence — details verified'
                  : 'Quick review recommended'}
              </Text>
            </View>
            {initialDraft.warnings && initialDraft.warnings.length > 0 ? (
              <Text style={[styles.bannerDesc, { color: bannerColor }]}>
                {initialDraft.warnings.join(' ')}
              </Text>
            ) : (
              <Text style={[styles.bannerDesc, { color: bannerColor }]}>
                All fields were filled automatically from the scanned receipt.
              </Text>
            )}
          </View>
        </View>

        {/* Merchant & Date */}
        <View style={[styles.section, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Merchant & Date</Text>

          <Text style={[styles.label, { color: palette.textMuted }]}>Merchant Name</Text>
          <TextInput
            value={merchantName}
            onChangeText={setMerchantName}
            placeholder="e.g. Jaya Grocer"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
          />

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={[styles.label, { color: palette.textMuted }]}>Date (YYYY-MM-DD)</Text>
              <TextInput
                value={receiptDate}
                onChangeText={setReceiptDate}
                placeholder="2026-11-30"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
              />
            </View>
            <View style={styles.col}>
              <Text style={[styles.label, { color: palette.textMuted }]}>Time (HH:MM)</Text>
              <TextInput
                value={receiptTime}
                onChangeText={setReceiptTime}
                placeholder="14:30"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
              />
            </View>
          </View>

          <Text style={[styles.label, { color: palette.textMuted }]}>Payment Method</Text>
          <TextInput
            value={paymentMethod}
            onChangeText={setPaymentMethod}
            placeholder="Cash, Visa, DuitNow, Touch 'n Go, GrabPay..."
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
          />

          <Text style={[styles.label, { color: palette.textMuted }]}>Address / Branch (optional)</Text>
          <TextInput
            value={merchantAddress}
            onChangeText={setMerchantAddress}
            placeholder="Branch or street address"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
          />
        </View>

        {/* Category */}
        <View style={[styles.section, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Category</Text>
          <View style={styles.chipWrap}>
            {categories.map((cat) => {
              const selected = cat.id === categoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategoryId(cat.id)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: selected ? `${cat.color}22` : palette.surfaceAlt,
                      borderColor: selected ? cat.color : palette.border,
                    },
                  ]}>
                  <CategoryIcon name={cat.icon} color={cat.color} size={15} />
                  <Text
                    style={[
                      styles.catChipText,
                      { color: selected ? cat.color : palette.text },
                    ]}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Line Items */}
        <View style={[styles.section, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Line Items ({items.length})
            </Text>
            <Pressable onPress={handleAddItem} style={styles.inlineAction}>
              <Plus size={16} color={palette.primary} />
              <Text style={[styles.inlineActionText, { color: palette.primary }]}>Add Item</Text>
            </Pressable>
          </View>

          {items.length === 0 ? (
            <Text style={[styles.emptyHint, { color: palette.textMuted }]}>
              No separate line items detected. Tap &quot;Add Item&quot; if you want to split this receipt.
            </Text>
          ) : (
            <View style={styles.itemsList}>
              {items.map((item) => (
                <View
                  key={item.key}
                  style={[styles.itemRow, { borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}>
                  <TextInput
                    value={item.name}
                    onChangeText={(v) => handleUpdateItem(item.key, 'name', v)}
                    placeholder="Item name"
                    placeholderTextColor={palette.textMuted}
                    style={[styles.itemNameInput, { color: palette.text }]}
                  />
                  <TextInput
                    value={item.quantityText}
                    onChangeText={(v) => handleUpdateItem(item.key, 'quantityText', v)}
                    keyboardType="decimal-pad"
                    placeholder="Qty"
                    placeholderTextColor={palette.textMuted}
                    style={[styles.itemQtyInput, { color: palette.text, borderColor: palette.border }]}
                  />
                  <TextInput
                    value={item.totalText}
                    onChangeText={(v) => handleUpdateItem(item.key, 'totalText', v)}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor={palette.textMuted}
                    style={[styles.itemPriceInput, { color: palette.text, borderColor: palette.border }]}
                  />
                  <Pressable onPress={() => handleRemoveItem(item.key)} hitSlop={8}>
                    <Trash2 size={16} color={palette.danger} />
                  </Pressable>
                </View>
              ))}

              <View style={styles.itemsFooter}>
                <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                  Items sum: {formatCents(itemsSumCents, currency)}
                </Text>
                <Pressable onPress={handleUseItemsSum}>
                  <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '600' }}>
                    Recalculate Total
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* Currency & Totals */}
        <View style={[styles.section, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Amounts & Currency</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.currencyRow}>
            {SUPPORTED_CURRENCIES.map((c) => {
              const active = c.code === currency;
              return (
                <Pressable
                  key={c.code}
                  onPress={() => setCurrency(c.code)}
                  style={[
                    styles.currencyChip,
                    {
                      backgroundColor: active ? palette.primary : palette.surfaceAlt,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text
                    style={{
                      color: active ? palette.primaryText : palette.text,
                      fontWeight: '600',
                      fontSize: 12,
                    }}>
                    {c.code} ({c.symbol})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={[styles.label, { color: palette.textMuted }]}>Subtotal</Text>
              <TextInput
                value={subtotalText}
                onChangeText={setSubtotalText}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
              />
            </View>
            <View style={styles.col}>
              <Text style={[styles.label, { color: palette.textMuted }]}>Tax (SST/GST/VAT)</Text>
              <TextInput
                value={taxText}
                onChangeText={setTaxText}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
              />
            </View>
          </View>

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={[styles.label, { color: palette.textMuted }]}>Service Charge</Text>
              <TextInput
                value={serviceText}
                onChangeText={setServiceText}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
              />
            </View>
            <View style={styles.col}>
              <Text style={[styles.label, { color: palette.textMuted }]}>Discount</Text>
              <TextInput
                value={discountText}
                onChangeText={setDiscountText}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
              />
            </View>
          </View>

          <Text style={[styles.label, { color: palette.textMuted }]}>Final Total ({currency})</Text>
          <TextInput
            value={totalText}
            onChangeText={setTotalText}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={palette.textMuted}
            style={[
              styles.totalInput,
              {
                color: palette.primary,
                borderColor: palette.primary,
                backgroundColor: palette.surfaceAlt,
              },
            ]}
          />

          <Text style={[styles.label, { color: palette.textMuted }]}>Notes (optional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Add any personal note..."
            placeholderTextColor={palette.textMuted}
            multiline
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}
          />
        </View>

        {/* Raw OCR Text Accordion */}
        {initialDraft.rawOcrText ? (
          <View style={[styles.section, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Pressable
              onPress={() => setShowRawOcr((prev) => !prev)}
              style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Raw Scanned Text</Text>
              {showRawOcr ? (
                <ChevronUp size={18} color={palette.textMuted} />
              ) : (
                <ChevronDown size={18} color={palette.textMuted} />
              )}
            </Pressable>
            {showRawOcr && (
              <Text style={[styles.rawOcrText, { color: palette.textMuted }]}>
                {initialDraft.rawOcrText}
              </Text>
            )}
          </View>
        ) : null}

        {onDelete ? (
          <Pressable
            onPress={onDelete}
            style={[styles.deleteBtn, { borderColor: palette.danger, backgroundColor: palette.dangerSoft }]}>
            <Trash2 size={16} color={palette.danger} />
            <Text style={[styles.deleteBtnText, { color: palette.danger }]}>Delete Receipt</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Sticky Save Bar */}
      <View style={[styles.footerBar, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View>
          <Text style={{ color: palette.textMuted, fontSize: 11 }}>Total to record</Text>
          <Text style={{ color: palette.text, fontSize: 18, fontWeight: '700' }}>
            {formatCents(totalCentsPreview, currency)}
          </Text>
        </View>
        <Pressable
          onPress={handleSavePress}
          disabled={saving}
          style={[
            styles.saveBtn,
            { backgroundColor: palette.primary, opacity: saving ? 0.6 : 1 },
          ]}>
          <Text style={[styles.saveBtnText, { color: palette.primaryText }]}>
            {saving ? 'Saving...' : submitLabel}
          </Text>
        </Pressable>
      </View>

      {/* Full-Screen Receipt Image Zoom Modal */}
      {initialDraft.imageUri ? (
        <Modal visible={previewOpen} transparent animationType="fade" onRequestClose={() => setPreviewOpen(false)}>
          <View style={styles.modalBackdrop}>
            <Pressable onPress={() => setPreviewOpen(false)} style={styles.modalClose}>
              <X size={24} color="#FFFFFF" />
            </Pressable>
            <Image
              source={{ uri: initialDraft.imageUri }}
              style={styles.modalImage}
              resizeMode="contain"
            />
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 110,
  },
  topSection: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  thumbWrap: {
    width: 82,
    height: 104,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  thumbLabel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    color: '#FFFFFF',
    fontSize: 10,
    textAlign: 'center',
    paddingVertical: 2,
  },
  banner: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    justifyContent: 'center',
    gap: 4,
  },
  bannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  bannerDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  section: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  totalInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 20,
    fontWeight: '700',
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
    gap: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inlineActionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyHint: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  itemsList: {
    gap: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  itemNameInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 4,
  },
  itemQtyInput: {
    width: 44,
    textAlign: 'center',
    fontSize: 13,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 4,
  },
  itemPriceInput: {
    width: 72,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  itemsFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  currencyRow: {
    gap: 8,
    paddingVertical: 2,
  },
  currencyChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  rawOcrText: {
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'monospace',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  footerBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  saveBtn: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalClose: {
    position: 'absolute',
    top: 48,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  modalImage: {
    width: '100%',
    height: '85%',
  },
});
