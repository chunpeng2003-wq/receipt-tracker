import { router } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ReceiptCard } from '@/components/ReceiptCard';
import { usePalette } from '@/constants/palette';
import { useDatabase } from '@/db/DatabaseContext';
import { listReceipts } from '@/db/receiptRepository';
import type { Receipt } from '@/types/receipt';
import { formatCents } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';

interface ReceiptSection {
  title: string;
  date: string;
  dailyTotals: { currency: string; totalCents: number }[];
  data: Receipt[];
}

export default function HistoryScreen() {
  const palette = usePalette();
  const { categories, revision } = useDatabase();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadReceipts = useCallback(async () => {
    const rows = await listReceipts({
      searchQuery,
      categoryId: selectedCategory,
      limit: 300,
    });
    setReceipts(rows);
  }, [searchQuery, selectedCategory]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadReceipts();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadReceipts, revision]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadReceipts();
    } finally {
      setRefreshing(false);
    }
  }, [loadReceipts]);

  const sections: ReceiptSection[] = useMemo(() => {
    const grouped = new Map<string, Receipt[]>();
    for (const r of receipts) {
      const list = grouped.get(r.receiptDate) ?? [];
      list.push(r);
      grouped.set(r.receiptDate, list);
    }

    return [...grouped.entries()].map(([date, list]) => {
      const byCurr = new Map<string, number>();
      for (const item of list) {
        byCurr.set(item.currency, (byCurr.get(item.currency) ?? 0) + item.totalCents);
      }
      return {
        title: formatDisplayDate(date),
        date,
        dailyTotals: [...byCurr.entries()].map(([currency, totalCents]) => ({
          currency,
          totalCents,
        })),
        data: list,
      };
    });
  }, [receipts]);

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      {/* Search Bar */}
      <View style={styles.filterArea}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Search size={18} color={palette.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search merchant, item, or payment..."
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.text }]}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <X size={16} color={palette.textMuted} />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}>
          <Pressable
            onPress={() => setSelectedCategory(null)}
            style={[
              styles.chip,
              {
                backgroundColor: !selectedCategory ? palette.primary : palette.surface,
                borderColor: !selectedCategory ? palette.primary : palette.border,
              },
            ]}>
            <Text
              style={{
                color: !selectedCategory ? palette.primaryText : palette.text,
                fontSize: 12,
                fontWeight: '600',
              }}>
              All
            </Text>
          </Pressable>

          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(active ? null : cat.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? cat.color : palette.surface,
                    borderColor: active ? cat.color : palette.border,
                  },
                ]}>
                <Text
                  style={{
                    color: active ? '#FFFFFF' : palette.text,
                    fontSize: 12,
                    fontWeight: '600',
                  }}>
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{section.title}</Text>
            <Text style={[styles.sectionTotal, { color: palette.textMuted }]}>
              {section.dailyTotals
                .map((t) => formatCents(t.totalCents, t.currency))
                .join(' · ')}
            </Text>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={{ marginBottom: 10 }}>
            <ReceiptCard
              receipt={item}
              onPress={() => router.push(`/receipt/${item.id}`)}
            />
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={{ color: palette.textMuted, fontSize: 14 }}>
              No matching receipts found.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  filterArea: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  chipsRow: {
    gap: 8,
    paddingBottom: 4,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  sectionTotal: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyWrap: {
    paddingVertical: 48,
    alignItems: 'center',
  },
});
