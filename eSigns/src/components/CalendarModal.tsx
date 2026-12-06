import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native';
import { ThemeColors } from '../constants/theme';
import { CloseIcon } from './Icons';
import { CloseButton } from './CloseButton';

interface CalendarModalProps {
  visible: boolean;
  title: string;
  value: string;
  theme: ThemeColors;
  onSelect: (dateStr: string) => void;
  onClose: () => void;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const pad = (n: number) => String(n).padStart(2, '0');
const toYmd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function parseYmd(val: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((val || '').trim());
  if (m) {
    const yr = Number(m[1]);
    const mo = Number(m[2]) - 1;
    if (yr >= 1970 && mo >= 0 && mo <= 11) {
      return { year: yr, month: mo };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

export const CalendarModal: React.FC<CalendarModalProps> = ({
  visible,
  title,
  value,
  theme,
  onSelect,
  onClose,
}) => {
  const [viewYear, setViewYear] = useState(() => parseYmd(value).year);
  const [viewMonth, setViewMonth] = useState(() => parseYmd(value).month);

  useEffect(() => {
    if (visible) {
      const parsed = parseYmd(value);
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [visible, value]);

  const todayStr = useMemo(() => {
    const now = new Date();
    return toYmd(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
    const offset = (firstDay + 6) % 7; // Mon=0..Sun=6
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list: (number | null)[] = [];
    for (let i = 0; i < offset; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) list.push(d);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}
          onPress={() => {}}
        >
          <View style={[styles.header, { borderBottomColor: theme.line }]}>
            <Text style={[styles.title, { color: theme.ink }]}>{title}</Text>
            <CloseButton variant="icon" onPress={onClose} theme={theme} />
          </View>

          <View style={styles.monthBar}>
            <TouchableOpacity
              onPress={() => shiftMonth(-1)}
              style={[styles.navBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
              accessibilityLabel="Previous month"
            >
              <Text style={[styles.navText, { color: theme.ink }]}>‹</Text>
            </TouchableOpacity>
            <Text style={[styles.monthLabel, { color: theme.ink }]}>
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity
              onPress={() => shiftMonth(1)}
              style={[styles.navBtn, { backgroundColor: theme.bg, borderColor: theme.line }]}
              accessibilityLabel="Next month"
            >
              <Text style={[styles.navText, { color: theme.ink }]}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {WEEK_DAYS.map(w => (
              <Text key={w} style={[styles.weekCell, { color: theme.mute }]}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((day, idx) => {
              if (!day) {
                return <View key={`empty-${idx}`} style={styles.dayCell} />;
              }
              const dateStr = toYmd(viewYear, viewMonth, day);
              const isSelected = dateStr === value;
              const isToday = dateStr === todayStr;
              return (
                <TouchableOpacity
                  key={dateStr}
                  style={[
                    styles.dayCell,
                    isToday && !isSelected && { borderWidth: 1, borderColor: theme.clay },
                    isSelected && { backgroundColor: theme.clay },
                  ]}
                  onPress={() => {
                    onSelect(dateStr);
                    onClose();
                  }}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: isSelected ? theme.on : theme.ink },
                      isSelected && styles.dayTextSelected,
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.footer, { borderTopColor: theme.line }]}>
            <TouchableOpacity
              style={[styles.footerBtn, { borderColor: theme.line }]}
              onPress={() => {
                onSelect('');
                onClose();
              }}
            >
              <Text style={[styles.footerBtnText, { color: theme.mute }]}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.footerBtn, { backgroundColor: theme.clay, borderColor: theme.clay }]}
              onPress={() => {
                onSelect(todayStr);
                onClose();
              }}
            >
              <Text style={[styles.footerBtnText, { color: theme.on }]}>Today</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 20, 19, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navText: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '600',
  },
  monthLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    marginBottom: 4,
  },
  weekCell: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    paddingVertical: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  dayCell: {
    width: '14.285%',
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 14,
    fontWeight: '500',
  },
  dayTextSelected: {
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  footerBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  footerBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

