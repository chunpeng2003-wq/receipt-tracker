import { router } from 'expo-router';
import { Camera, ImagePlus, Receipt as ReceiptIcon } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReceiptCard } from '@/components/ReceiptCard';
import { usePalette } from '@/constants/palette';
import { useDatabase } from '@/db/DatabaseContext';
import { getSpendSummary, listReceipts } from '@/db/receiptRepository';
import type { Receipt, SpendSummary } from '@/types/receipt';
import { formatCents } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';

export default function HomeScreen() {
  const palette = usePalette();
  const { settings, revision } = useDatabase();
  const [recentReceipts, setRecentReceipts] = useState<Receipt[]>([]);
  const [summary, setSummary] = useState<SpendSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const [receipts, spend] = await Promise.all([
      listReceipts({ limit: 12 }),
      getSpendSummary(),
    ]);
    setRecentReceipts(receipts);
    setSummary(spend);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [receipts, spend] = await Promise.all([
        listReceipts({ limit: 12 }),
        getSpendSummary(),
      ]);
      if (!active) return;
      setRecentReceipts(receipts);
      setSummary(spend);
    })();
    return () => { active = false; };
  }, [revision]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  }, [loadData]);

  const primaryCurrencyTotals =
    summary?.totalsByCurrency.find((t) => t.currency === settings.defaultCurrency) ??
    summary?.totalsByCurrency[0];

  const activeCurrency = primaryCurrencyTotals?.currency ?? settings.defaultCurrency;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.background }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.subtitle, { color: palette.textMuted }]}>Daily Spend Tracker</Text>
            <Text style={[styles.title, { color: palette.text }]}>Receipt Ledger</Text>
          </View>
        </View>

        {/* Hero Summary Card */}
        <View style={[styles.heroCard, { backgroundColor: palette.primary }]}>
          <Text style={styles.heroLabel}>Spent Today ({activeCurrency})</Text>
          <Text style={styles.heroAmount}>
            {formatCents(primaryCurrencyTotals?.todayCents ?? 0, activeCurrency)}
          </Text>

          <View style={styles.heroMetricsRow}>
            <View style={styles.heroMetric}>
              <Text style={styles.heroMetricLabel}>This Week</Text>
              <Text style={styles.heroMetricValue}>
                {formatCents(primaryCurrencyTotals?.weekCents ?? 0, activeCurrency)}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetric}>
              <Text style={styles.heroMetricLabel}>This Month</Text>
              <Text style={styles.heroMetricValue}>
                {formatCents(primaryCurrencyTotals?.monthCents ?? 0, activeCurrency)}
              </Text>
            </View>
          </View>
        </View>

        {/* Secondary currencies if user scanned foreign receipts */}
        {summary && summary.totalsByCurrency.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.multiCurrencyRow}>
            {summary.totalsByCurrency
              .filter((t) => t.currency !== activeCurrency)
              .map((t) => (
                <View
                  key={t.currency}
                  style={[styles.currencyPill, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>{t.currency} Month</Text>
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                    {formatCents(t.monthCents, t.currency)}
                  </Text>
                </View>
              ))}
          </ScrollView>
        ) : null}

        {/* Quick 1-Tap Scan Actions */}
        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => router.push('/scan')}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <View style={[styles.actionIcon, { backgroundColor: palette.primarySoft }]}>
              <Camera size={20} color={palette.primary} />
            </View>
            <Text style={[styles.actionTitle, { color: palette.text }]}>Scan Receipt</Text>
            <Text style={[styles.actionHint, { color: palette.textMuted }]}>Camera auto-fill</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push({ pathname: '/scan', params: { mode: 'gallery' } })}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <View style={[styles.actionIcon, { backgroundColor: palette.primarySoft }]}>
              <ImagePlus size={20} color={palette.primary} />
            </View>
            <Text style={[styles.actionTitle, { color: palette.text }]}>Import Photo</Text>
            <Text style={[styles.actionHint, { color: palette.textMuted }]}>Single or batch</Text>
          </Pressable>
        </View>

        {/* Recent Receipts */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Recent Receipts</Text>
          {recentReceipts.length > 0 ? (
            <Pressable onPress={() => router.push('/(tabs)/history')}>
              <Text style={{ color: palette.primary, fontSize: 13, fontWeight: '600' }}>
                See all
              </Text>
            </Pressable>
          ) : null}
        </View>

        {recentReceipts.length === 0 ? (
          <View
            style={[
              styles.emptyState,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <ReceiptIcon size={36} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              No receipts recorded yet
            </Text>
            <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
              Tap the camera button below to scan a paper receipt—merchant, date, items, tax, and total are filled in automatically offline.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {recentReceipts.map((receipt) => (
              <View key={receipt.id} style={styles.listItemWrap}>
                <Text style={[styles.dateChip, { color: palette.textMuted }]}>
                  {formatDisplayDate(receipt.receiptDate)}
                </Text>
                <ReceiptCard
                  receipt={receipt}
                  onPress={() => router.push(`/receipt/${receipt.id}`)}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  heroCard: {
    borderRadius: 20,
    padding: 20,
    gap: 6,
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
  },
  heroAmount: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
  },
  heroMetric: {
    flex: 1,
    gap: 2,
  },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: 12,
  },
  heroMetricLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
    fontWeight: '600',
  },
  heroMetricValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  multiCurrencyRow: {
    gap: 8,
  },
  currencyPill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  actionIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  actionHint: {
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptyState: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  list: {
    gap: 12,
  },
  listItemWrap: {
    gap: 6,
  },
  dateChip: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 2,
  },
});
