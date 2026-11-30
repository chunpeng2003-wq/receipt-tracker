import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CategoryIcon } from '@/components/CategoryIcon';
import { SpendBarChart } from '@/components/SpendBarChart';
import { usePalette } from '@/constants/palette';
import { useDatabase } from '@/db/DatabaseContext';
import { getSpendSummary } from '@/db/receiptRepository';
import type { SpendSummary } from '@/types/receipt';
import { formatCents } from '@/utils/currency';

export default function AnalyticsScreen() {
  const palette = usePalette();
  const { settings, revision } = useDatabase();
  const [summary, setSummary] = useState<SpendSummary | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState(settings.defaultCurrency);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const data = await getSpendSummary();
    setSummary(data);
    if (
      data.totalsByCurrency.length > 0 &&
      !data.totalsByCurrency.some((c) => c.currency === selectedCurrency)
    ) {
      setSelectedCurrency(data.totalsByCurrency[0].currency);
    }
  }, [selectedCurrency]);

  useEffect(() => {
    let active = true;
    (async () => {
      const data = await getSpendSummary();
      if (!active) return;
      setSummary(data);
      if (
        data.totalsByCurrency.length > 0 &&
        !data.totalsByCurrency.some((c) => c.currency === selectedCurrency)
      ) {
        setSelectedCurrency(data.totalsByCurrency[0].currency);
      }
    })();
    return () => { active = false; };
  }, [selectedCurrency, revision]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const currencies = summary?.totalsByCurrency ?? [];
  const activeSummary = currencies.find((c) => c.currency === selectedCurrency);
  const categoryList = (summary?.byCategory ?? []).filter(
    (c) => c.currency === selectedCurrency
  );
  const monthTotal = activeSummary?.monthCents ?? 0;
  const merchants = (summary?.topMerchants ?? []).filter(
    (m) => m.currency === selectedCurrency
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      {/* Currency Switcher */}
      {currencies.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.currRow}>
          {currencies.map((c) => {
            const active = c.currency === selectedCurrency;
            return (
              <Pressable
                key={c.currency}
                onPress={() => setSelectedCurrency(c.currency)}
                style={[
                  styles.currChip,
                  {
                    backgroundColor: active ? palette.primary : palette.surface,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}>
                <Text
                  style={{
                    color: active ? palette.primaryText : palette.text,
                    fontSize: 12,
                    fontWeight: '700',
                  }}>
                  {c.currency}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Monthly Total Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Text style={[styles.caption, { color: palette.textMuted }]}>
          This Month ({selectedCurrency})
        </Text>
        <Text style={[styles.bigTotal, { color: palette.text }]}>
          {formatCents(monthTotal, selectedCurrency)}
        </Text>
        <Text style={[styles.caption, { color: palette.textMuted }]}>
          {activeSummary?.receiptCount ?? 0} total receipt(s) recorded
        </Text>
      </View>

      {/* Daily Trend Bar Chart */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Daily Spend Trend</Text>
        <SpendBarChart
          points={summary?.dailySeries ?? []}
          currency={selectedCurrency}
        />
      </View>

      {/* Category Breakdown */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>
          By Category (This Month)
        </Text>

        {categoryList.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            Scan receipts to see your monthly category breakdown.
          </Text>
        ) : (
          <View style={styles.catList}>
            {categoryList.map((cat) => {
              const pct =
                monthTotal > 0 ? Math.round((cat.totalCents / monthTotal) * 100) : 0;
              return (
                <View key={cat.categoryId} style={styles.catItem}>
                  <View style={styles.catTop}>
                    <View style={styles.catLeft}>
                      <View
                        style={[
                          styles.catIconWrap,
                          { backgroundColor: `${cat.categoryColor}1A` },
                        ]}>
                        <CategoryIcon
                          name={cat.categoryIcon}
                          color={cat.categoryColor}
                          size={15}
                        />
                      </View>
                      <View>
                        <Text style={[styles.catName, { color: palette.text }]}>
                          {cat.categoryName}
                        </Text>
                        <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                          {cat.receiptCount} receipt{cat.receiptCount === 1 ? '' : 's'} · {pct}%
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.catAmount, { color: palette.text }]}>
                      {formatCents(cat.totalCents, selectedCurrency)}
                    </Text>
                  </View>

                  <View style={[styles.track, { backgroundColor: palette.surfaceAlt }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          backgroundColor: cat.categoryColor,
                          width: `${Math.max(4, pct)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {/* Top Merchants */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Top Merchants</Text>
        {merchants.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>No merchants yet.</Text>
        ) : (
          <View style={styles.merchantList}>
            {merchants.map((m, idx) => (
              <View key={`${m.merchantName}_${idx}`} style={styles.merchantRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.merchantName, { color: palette.text }]} numberOfLines={1}>
                    {idx + 1}. {m.merchantName}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {m.visitCount} visit{m.visitCount === 1 ? '' : 's'}
                  </Text>
                </View>
                <Text style={[styles.catAmount, { color: palette.text }]}>
                  {formatCents(m.totalCents, selectedCurrency)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  currRow: {
    gap: 8,
  },
  currChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
  },
  bigTotal: {
    fontSize: 30,
    fontWeight: '800',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  catList: {
    gap: 12,
  },
  catItem: {
    gap: 6,
  },
  catTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  catIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 14,
    fontWeight: '600',
  },
  catAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
  track: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  merchantList: {
    gap: 10,
  },
  merchantRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  merchantName: {
    fontSize: 14,
    fontWeight: '600',
  },
});
