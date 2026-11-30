import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CategoryIcon } from '@/components/CategoryIcon';
import { getCategoryById } from '@/constants/categories';
import { usePalette } from '@/constants/palette';
import type { Receipt } from '@/types/receipt';
import { formatCents } from '@/utils/currency';

interface ReceiptCardProps {
  receipt: Receipt;
  onPress: () => void;
  showDate?: boolean;
}

export function ReceiptCard({ receipt, onPress, showDate = false }: ReceiptCardProps) {
  const palette = usePalette();
  const category = getCategoryById(receipt.categoryId);
  const itemCount = receipt.items.length;

  const metaParts: string[] = [];
  if (showDate) metaParts.push(receipt.receiptDate);
  if (receipt.receiptTime) metaParts.push(receipt.receiptTime);
  if (itemCount > 0) metaParts.push(`${itemCount} item${itemCount === 1 ? '' : 's'}`);
  if (receipt.paymentMethod) metaParts.push(receipt.paymentMethod);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <View style={[styles.iconWrap, { backgroundColor: `${category.color}1A` }]}>
        <CategoryIcon name={category.icon} color={category.color} size={20} />
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <Text style={[styles.merchant, { color: palette.text }]} numberOfLines={1}>
            {receipt.merchantName}
          </Text>
          <Text style={[styles.amount, { color: palette.text }]}>
            {formatCents(receipt.totalCents, receipt.currency)}
          </Text>
        </View>

        <View style={styles.bottomRow}>
          <Text style={[styles.meta, { color: palette.textMuted }]} numberOfLines={1}>
            {category.name}
            {metaParts.length > 0 ? ` · ${metaParts.join(' · ')}` : ''}
          </Text>

          {receipt.confidence !== 'high' && (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor:
                    receipt.confidence === 'low'
                      ? palette.dangerSoft
                      : palette.warningSoft,
                },
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  {
                    color:
                      receipt.confidence === 'low' ? palette.danger : palette.warning,
                  },
                ]}>
                {receipt.confidence === 'low' ? 'Check' : 'Review'}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 4,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  merchant: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  meta: {
    flex: 1,
    fontSize: 12,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
