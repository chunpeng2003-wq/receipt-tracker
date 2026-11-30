import { Download, FileSpreadsheet, FileText, ShieldCheck } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { usePalette } from '@/constants/palette';
import { useDatabase } from '@/db/DatabaseContext';
import { listReceipts } from '@/db/receiptRepository';
import {
  exportAndShareContent,
  generateJsonBackup,
  generateLineItemsCsv,
  generateReceiptsSummaryCsv,
} from '@/services/export/exportService';
import type { OcrScriptPreference } from '@/types/receipt';
import { SUPPORTED_CURRENCIES } from '@/utils/currency';
import { getTodayIsoDate } from '@/utils/date';

const OCR_SCRIPT_OPTIONS: { value: OcrScriptPreference; label: string; desc: string }[] = [
  { value: 'both', label: 'English + Chinese (Auto)', desc: 'Detects bilingual and English receipts' },
  { value: 'latin', label: 'English / Latin Only', desc: 'Fastest for English & Malay receipts' },
  { value: 'chinese', label: 'Chinese + Digits', desc: 'Optimized for Chinese receipts' },
];

export default function SettingsScreen() {
  const palette = usePalette();
  const { settings, setSetting } = useDatabase();
  const [exporting, setExporting] = useState(false);

  const handleExport = async (mode: 'summary_csv' | 'items_csv' | 'json') => {
    setExporting(true);
    try {
      const receipts = await listReceipts({ limit: 5000 });
      if (receipts.length === 0) {
        Alert.alert('Nothing to export', 'Scan or record at least one receipt first.');
        return;
      }

      const stamp = getTodayIsoDate();
      if (mode === 'summary_csv') {
        const csv = generateReceiptsSummaryCsv(receipts);
        await exportAndShareContent(`receipts_summary_${stamp}.csv`, csv, 'text/csv');
      } else if (mode === 'items_csv') {
        const csv = generateLineItemsCsv(receipts);
        await exportAndShareContent(`receipt_items_${stamp}.csv`, csv, 'text/csv');
      } else {
        const json = generateJsonBackup(receipts);
        await exportAndShareContent(
          `receipt_tracker_backup_${stamp}.json`,
          json,
          'application/json'
        );
      }
    } catch (err) {
      Alert.alert(
        'Export failed',
        err instanceof Error ? err.message : 'Unable to export data.'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.background }}
      contentContainerStyle={styles.content}>
      {/* Offline Privacy Banner */}
      <View style={[styles.privacyBanner, { backgroundColor: palette.primarySoft }]}>
        <ShieldCheck size={20} color={palette.primary} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.privacyTitle, { color: palette.primary }]}>
            100% On-Device & Free
          </Text>
          <Text style={[styles.privacyText, { color: palette.text }]}>
            All receipt OCR, categorization, photos, and SQLite records stay privately on your phone with zero cloud fees or API keys.
          </Text>
        </View>
      </View>

      {/* Default Currency */}
      <View
        style={[
          styles.section,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Default Currency</Text>
        <Text style={[styles.sectionDesc, { color: palette.textMuted }]}>
          Used when a receipt does not print an explicit currency symbol.
        </Text>
        <View style={styles.chipGrid}>
          {SUPPORTED_CURRENCIES.map((c) => {
            const active = c.code === settings.defaultCurrency;
            return (
              <Pressable
                key={c.code}
                onPress={() => void setSetting('defaultCurrency', c.code)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? palette.primary : palette.surfaceAlt,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}>
                <Text
                  style={{
                    color: active ? palette.primaryText : palette.text,
                    fontSize: 12,
                    fontWeight: '700',
                  }}>
                  {c.code} ({c.symbol})
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* OCR Language */}
      <View
        style={[
          styles.section,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>OCR Script Mode</Text>
        <View style={styles.optionList}>
          {OCR_SCRIPT_OPTIONS.map((opt) => {
            const active = settings.ocrScript === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => void setSetting('ocrScript', opt.value)}
                style={[
                  styles.optionRow,
                  {
                    borderColor: active ? palette.primary : palette.border,
                    backgroundColor: active ? palette.primarySoft : palette.surfaceAlt,
                  },
                ]}>
                <Text style={[styles.optionTitle, { color: palette.text }]}>{opt.label}</Text>
                <Text style={[styles.optionDesc, { color: palette.textMuted }]}>{opt.desc}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Auto-save Toggle */}
      <View
        style={[
          styles.section,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              Auto-Save High-Confidence Scans
            </Text>
            <Text style={[styles.sectionDesc, { color: palette.textMuted }]}>
              Immediately save receipts without confirmation when items and total reconcile cleanly.
            </Text>
          </View>
          <Switch
            value={settings.autoSaveHighConfidence}
            onValueChange={(val) => void setSetting('autoSaveHighConfidence', val)}
            trackColor={{ false: palette.border, true: palette.primary }}
          />
        </View>
      </View>

      {/* Export Data */}
      <View
        style={[
          styles.section,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Backup & Export</Text>
        <Text style={[styles.sectionDesc, { color: palette.textMuted }]}>
          Export your daily expenses for Excel, Google Sheets, or personal backup.
        </Text>

        <Pressable
          disabled={exporting}
          onPress={() => void handleExport('summary_csv')}
          style={[
            styles.exportBtn,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
          ]}>
          <FileSpreadsheet size={18} color={palette.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.exportTitle, { color: palette.text }]}>
              Export Receipts Summary (.csv)
            </Text>
            <Text style={[styles.optionDesc, { color: palette.textMuted }]}>
              One row per receipt with merchant, category, tax, and total
            </Text>
          </View>
          <Download size={16} color={palette.textMuted} />
        </Pressable>

        <Pressable
          disabled={exporting}
          onPress={() => void handleExport('items_csv')}
          style={[
            styles.exportBtn,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
          ]}>
          <FileText size={18} color={palette.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.exportTitle, { color: palette.text }]}>
              Export Detailed Line Items (.csv)
            </Text>
            <Text style={[styles.optionDesc, { color: palette.textMuted }]}>
              Every individual item, quantity, and unit price across all receipts
            </Text>
          </View>
          <Download size={16} color={palette.textMuted} />
        </Pressable>

        <Pressable
          disabled={exporting}
          onPress={() => void handleExport('json')}
          style={[
            styles.exportBtn,
            { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
          ]}>
          <Download size={18} color={palette.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.exportTitle, { color: palette.text }]}>
              Export Full JSON Backup (.json)
            </Text>
            <Text style={[styles.optionDesc, { color: palette.textMuted }]}>
              Complete structured backup of all receipts and line items
            </Text>
          </View>
        </Pressable>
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
  privacyBanner: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    alignItems: 'flex-start',
  },
  privacyTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  privacyText: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  section: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  optionList: {
    gap: 8,
  },
  optionRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 2,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  optionDesc: {
    fontSize: 11,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  exportTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
});
