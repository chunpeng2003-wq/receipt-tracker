import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { usePalette } from '@/constants/palette';
import type { DailySpendPoint } from '@/types/receipt';
import { formatCents } from '@/utils/currency';

interface SpendBarChartProps {
  points: DailySpendPoint[];
  currency: string;
}

export function SpendBarChart({ points, currency }: SpendBarChartProps) {
  const palette = usePalette();
  const filtered = points.filter((p) => p.currency === currency).slice(-10);

  if (filtered.length === 0) {
    return (
      <View style={[styles.empty, { borderColor: palette.border }]}>
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>
          No daily spend recorded for {currency} this month yet.
        </Text>
      </View>
    );
  }

  const maxCents = Math.max(...filtered.map((p) => p.totalCents), 1);
  const totalChartWidth = 310;
  const chartHeight = 130;
  const barGap = 8;
  const barWidth = Math.max(
    14,
    Math.floor((totalChartWidth - barGap * (filtered.length - 1)) / filtered.length)
  );
  const actualWidth = filtered.length * (barWidth + barGap) - barGap;

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerRow}>
        <Text style={[styles.caption, { color: palette.textMuted }]}>
          Recent days ({currency})
        </Text>
        <Text style={[styles.caption, { color: palette.textMuted }]}>
          Peak: {formatCents(maxCents, currency)}
        </Text>
      </View>

      <Svg width="100%" height={chartHeight + 24} viewBox={`0 0 ${actualWidth} ${chartHeight + 24}`}>
        {filtered.map((point, idx) => {
          const barHeight = Math.max(6, Math.round((point.totalCents / maxCents) * chartHeight));
          const x = idx * (barWidth + barGap);
          const y = chartHeight - barHeight;
          const dayLabel = point.date.slice(8, 10);

          return (
            <React.Fragment key={point.date}>
              <Rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={5}
                fill={palette.primary}
              />
              <SvgText
                x={x + barWidth / 2}
                y={chartHeight + 16}
                fontSize={10}
                fill={palette.textMuted}
                textAnchor="middle">
                {dayLabel}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  caption: {
    fontSize: 12,
    fontWeight: '500',
  },
  empty: {
    paddingVertical: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
  },
});
