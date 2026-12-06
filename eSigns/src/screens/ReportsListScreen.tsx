import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { CustomPickerModal } from '../components/CustomPickerModal';
import { CalendarModal } from '../components/CalendarModal';
import { MobileHeader } from '../components/MobileHeader';
import {
  ArrowLeftIcon,
  PlusIcon,
  LogoutIcon,
  ThemeIcon,
  LocationIcon,
  EditIcon,
  PdfIcon,
  ChevronDownIcon,
} from '../components/Icons';
import { ThemeColors } from '../constants/theme';
import { ALLR } from '../constants/data';
import { SignReport } from '../types';
import { ApiService } from '../services/api';
import { getRuleText, getDayText, getTimeText } from '../components/SignPlate';

interface ReportsListScreenProps {
  theme: ThemeColors;
  onBack: () => void;
  onStartNewReport: () => void;
  onEditReport: (report: SignReport) => void;
  onOpenPdf: (report: SignReport) => void;
  onOpenOfficerPdf: (filteredReports: SignReport[], activeFilters: any) => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export const ReportsListScreen: React.FC<ReportsListScreenProps> = ({
  theme,
  onBack,
  onStartNewReport,
  onEditReport,
  onOpenPdf,
  onOpenOfficerPdf,
  onToggleTheme,
  onSignOut,
}) => {
  const [reports, setReports] = useState<SignReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [suburb, setSuburb] = useState('');
  const [condition, setCondition] = useState('');
  const [calendarTarget, setCalendarTarget] = useState<'from' | 'to' | null>(null);
  const [openingRef, setOpeningRef] = useState<string | null>(null);

  // Picker config
  const [pickerConfig, setPickerConfig] = useState<{
    visible: boolean;
    title: string;
    options: string[];
    selectedValue: string;
    onSelect: (val: string) => void;
  }>({
    visible: false,
    title: '',
    options: [],
    selectedValue: '',
    onSelect: () => {},
  });

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    const result = await ApiService.getReports();
    setReports(result.reports);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const suburbOptions = useMemo(() => {
    const subs = Array.from(new Set(reports.map(r => r.suburb).filter(Boolean))).sort();
    return ['All suburbs', ...subs];
  }, [reports]);

  const conditionOptions = useMemo(() => ['All conditions', ...ALLR], []);

  // Matching flt() in eSigns (1).html
  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      const d = r.submitted
        ? r.submitted.slice(0, 10)
        : r.created
        ? r.created.slice(0, 10)
        : '';
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      if (suburb && suburb !== 'All suburbs' && r.suburb !== suburb) return false;
      if (
        condition &&
        condition !== 'All conditions' &&
        !r.signs?.some(s => s.conds?.some(c => getRuleText(c) === condition))
      ) {
        return false;
      }
      return true;
    });
  }, [reports, fromDate, toDate, suburb, condition]);

  const clearFilters = () => {
    setFromDate('');
    setToDate('');
    setSuburb('');
    setCondition('');
  };

  const openPicker = (
    title: string,
    options: string[],
    selectedValue: string,
    onSelect: (val: string) => void
  ) => {
    setPickerConfig({
      visible: true,
      title,
      options,
      selectedValue,
      onSelect,
    });
  };

  const openGps = (url?: string) => {
    if (url) {
      Linking.openURL(url).catch(() => {
        Alert.alert('Error', 'Unable to open maps link.');
      });
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <MobileHeader
        sticky
        theme={theme}
        left="back"
        onBack={onBack}
        title="Submitted Reports"
        rightExtra={
          <TouchableOpacity
            style={[styles.ico, { backgroundColor: theme.card, borderColor: theme.line }]}
            onPress={onStartNewReport}
            accessibilityRole="button"
            accessibilityLabel="New report"
          >
            <PlusIcon size={20} color={theme.ink} />
          </TouchableOpacity>
        }
        onSignOut={onSignOut}
        onToggleTheme={onToggleTheme}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >

      {/* Filters Card */}
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
        <View style={styles.two}>
          <View style={styles.col}>
            <Text style={[styles.label, { color: theme.mute }]}>From date</Text>
            <TouchableOpacity
              style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
              onPress={() => setCalendarTarget('from')}
            >
              <Text
                numberOfLines={1}
                style={[styles.pickerValue, { color: fromDate ? theme.ink : theme.mute }]}
              >
                {fromDate || 'Select date'}
              </Text>
              <ChevronDownIcon size={16} color={theme.mute} />
            </TouchableOpacity>
          </View>

          <View style={styles.col}>
            <Text style={[styles.label, { color: theme.mute }]}>To date</Text>
            <TouchableOpacity
              style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
              onPress={() => setCalendarTarget('to')}
            >
              <Text
                numberOfLines={1}
                style={[styles.pickerValue, { color: toDate ? theme.ink : theme.mute }]}
              >
                {toDate || 'Select date'}
              </Text>
              <ChevronDownIcon size={16} color={theme.mute} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Suburb dropdown */}
        <Text style={[styles.label, { color: theme.mute }]}>Suburb</Text>
        <TouchableOpacity
          style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
          onPress={() =>
            openPicker('Suburb', suburbOptions, suburb || 'All suburbs', val =>
              setSuburb(val === 'All suburbs' ? '' : val)
            )
          }
        >
          <Text
            numberOfLines={1}
            style={[styles.pickerValue, { color: suburb ? theme.ink : theme.mute }]}
          >
            {suburb || 'All suburbs'}
          </Text>
          <ChevronDownIcon size={16} color={theme.mute} />
        </TouchableOpacity>

        {/* Condition dropdown */}
        <Text style={[styles.label, { color: theme.mute }]}>Sign condition</Text>
        <TouchableOpacity
          style={[styles.pickerBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
          onPress={() =>
            openPicker('Sign condition', conditionOptions, condition || 'All conditions', val =>
              setCondition(val === 'All conditions' ? '' : val)
            )
          }
        >
          <Text
            numberOfLines={1}
            style={[styles.pickerValue, { color: condition ? theme.ink : theme.mute }]}
          >
            {condition || 'All conditions'}
          </Text>
          <ChevronDownIcon size={16} color={theme.mute} />
        </TouchableOpacity>

        <View style={[styles.rowBetween, styles.marginTop12]}>
          <Text style={[styles.countText, { color: theme.mute }]}>
            {filteredReports.length} of {reports.length} reports
          </Text>
          <TouchableOpacity onPress={clearFilters} style={styles.clearBtn}>
            <Text style={[styles.clearBtnText, { color: theme.clayDark }]}>Clear</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.btnOutline, styles.marginTop10, { borderColor: theme.line }]}
          onPress={() => {
            if (filteredReports.length === 0) {
              Alert.alert('No Reports', 'There are no reports matching the selected filters.');
              return;
            }
            onOpenOfficerPdf(filteredReports, {
              fromDate: fromDate || 'any',
              toDate: toDate || 'any',
              suburb: suburb || 'all',
              condition: condition || 'all',
            });
          }}
        >
          <Text style={[styles.btnOutlineText, { color: theme.ink }]}>Officer PDF</Text>
        </TouchableOpacity>
      </View>

      {/* Reports List */}
      {isLoading ? (
        <ActivityIndicator size="large" color={theme.clay} style={styles.loadingIndicator} />
      ) : filteredReports.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: theme.mute }]}>No reports match.</Text>
        </View>
      ) : (
        filteredReports.map(r => {
          const createdDate = r.created
            ? new Date(r.created).toLocaleDateString('en-CA')
            : r.submitted
            ? new Date(r.submitted).toLocaleDateString('en-CA')
            : '';

          return (
            <View
              key={r.ref}
              style={[
                styles.card,
                { backgroundColor: theme.card, borderColor: theme.line },
              ]}
            >
              <Text style={[styles.refCodeTitle, { color: theme.ink }]}>{r.ref}</Text>
              <Text style={[styles.signCodeLarge, { color: theme.ink }]}>
                {r.signCode || r.code}
              </Text>

              <Text style={[styles.mutedMeta, { color: theme.mute }]}>
                {createdDate}
                {r.updated ? ' · edited' : ''}
                {'\n'}
                {r.street}, {r.suburb} · {r.side}
                {'\n'}
                {r.client}
                {r.gps ? (
                  <Text onPress={() => openGps(r.gps)} style={[styles.gpsLinkText, { color: theme.clayDark }]}>
                    {' '}· Open Map
                  </Text>
                ) : null}
              </Text>

              {/* Conditions text list */}
              <View style={styles.conditionsBlock}>
                {(r.signs || []).flatMap(s => s.conds || []).map((c, i) => {
                  const ruleT = getRuleText(c) + (c.arrow ? ` ${c.arrow}` : '');
                  const dayT = getDayText(c);
                  const timeT = getTimeText(c);
                  const lineStr = [ruleT, dayT, timeT].filter(Boolean).join(' | ');

                  return (
                    <Text key={i} style={[styles.condLine, { color: theme.ink }]}>
                      {lineStr}
                    </Text>
                  );
                })}
              </View>

              {/* Action Buttons Row */}
              <View style={styles.btnRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: theme.clay, flexDirection: 'row', gap: 6 }]}
                  onPress={() => onEditReport(r)}
                >
                  <EditIcon size={15} color={theme.on} />
                  <Text style={[styles.actionBtnText, { color: theme.on }]}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, styles.actionBtnOutline, { borderColor: theme.line, flexDirection: 'row', gap: 6 }]}
                  disabled={openingRef === r.ref}
                  onPress={() => {
                    setOpeningRef(r.ref);
                    setTimeout(() => {
                      onOpenPdf(r);
                      setOpeningRef(null);
                    }, 20);
                  }}
                >
                  <PdfIcon size={15} color={theme.ink} />
                  <Text style={[styles.actionBtnText, { color: theme.ink }]}>PDF</Text>
                  <Text style={[styles.actionBtnText, { color: theme.ink }]}>
                    {openingRef === r.ref ? 'Opening…' : 'PDF'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}

      </ScrollView>

      {/* Picker Modal */}
      <CustomPickerModal
        visible={pickerConfig.visible}
        title={pickerConfig.title}
        options={pickerConfig.options}
        selectedValue={pickerConfig.selectedValue}
        theme={theme}
        onSelect={pickerConfig.onSelect}
        onClose={() => setPickerConfig(prev => ({ ...prev, visible: false }))}
      />

      {/* Calendar Modal */}
      <CalendarModal
        visible={calendarTarget !== null}
        title={calendarTarget === 'from' ? 'From date' : 'To date'}
        value={calendarTarget === 'from' ? fromDate : toDate}
        theme={theme}
        onSelect={val => {
          if (calendarTarget === 'from') setFromDate(val);
          else if (calendarTarget === 'to') setToDate(val);
        }}
        onClose={() => setCalendarTarget(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 48,
    maxWidth: 430,
    alignSelf: 'center',
    width: '100%',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderBottomWidth: 1,
    marginBottom: 10,
  },
  title: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 17,
    fontWeight: 'bold',
    flex: 1,
  },
  ico: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icoText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginVertical: 8,
  },
  two: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    marginTop: 10,
    marginBottom: 4,
  },
  input: {
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 14,
  },
  pickerBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  pickerValue: {
    fontSize: 14,
    flex: 1,
  },
  arrowDown: {
    fontSize: 10,
    marginLeft: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countText: {
    fontSize: 13,
  },
  marginTop12: {
    marginTop: 12,
  },
  marginTop10: {
    marginTop: 10,
  },
  clearBtn: {
    padding: 4,
  },
  clearBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  btnOutline: {
    width: '100%',
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOutlineText: {
    fontSize: 15,
    fontWeight: '600',
  },
  loadingIndicator: {
    marginVertical: 32,
  },
  emptyContainer: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
  },
  refCodeTitle: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  signCodeLarge: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 20,
    fontWeight: 'bold',
    marginVertical: 2,
  },
  mutedMeta: {
    fontSize: 14,
    marginVertical: 6,
    lineHeight: 20,
  },
  gpsLinkText: {
    fontWeight: '600',
  },
  conditionsBlock: {
    marginVertical: 6,
  },
  condLine: {
    fontSize: 14,
    lineHeight: 20,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  actionBtn: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
