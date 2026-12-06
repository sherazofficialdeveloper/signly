import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { CloseIcon } from './Icons';
import { ThemeColors } from '../constants/theme';

interface SearchableDropdownProps {
  value: string;
  options: string[];
  placeholder?: string;
  emptyMessage?: string;
  theme: ThemeColors;
  disabled?: boolean;
  onDisabledPress?: () => void;
  onOpenChange?: (isOpen: boolean) => void;
  onSelect: (val: string) => void;
}

export const SearchableDropdown: React.FC<SearchableDropdownProps> = ({
  value,
  options,
  placeholder = 'Type to search…',
  emptyMessage = 'No matching options',
  theme,
  disabled = false,
  onDisabledPress,
  onOpenChange,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const touchingListRef = useRef(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  useEffect(() => {
    if (!open) {
      setQuery(value);
    }
  }, [value, open]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    const starts = options.filter(o => o.toLowerCase().startsWith(q));
    const contains = options.filter(
      o => !o.toLowerCase().startsWith(q) && o.toLowerCase().includes(q)
    );
    return [...starts, ...contains];
  }, [options, query]);

  const handleOpen = () => {
    if (disabled) {
      onDisabledPress?.();
      return;
    }
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    setQuery('');
    setOpenState(true);
  };

  const handlePick = (item: string) => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    touchingListRef.current = false;
    onSelect(item);
    setQuery(item);
    setOpenState(false);
  };

  const handleClear = () => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    touchingListRef.current = false;
    onSelect('');
    setQuery('');
    setOpenState(false);
  };

  const listHeight =
    filtered.length === 0 ? 52 : Math.min(230, filtered.length * 46);

  return (
    <View style={styles.wrap}>
      {disabled ? (
        <TouchableOpacity
          style={[
            styles.inputBox,
            { backgroundColor: theme.bg, borderColor: theme.line },
          ]}
          onPress={() => onDisabledPress?.()}
          activeOpacity={0.75}
        >
          <Text
            numberOfLines={1}
            style={[styles.disabledText, { color: value ? theme.ink : theme.mute }]}
          >
            {value || placeholder}
          </Text>
          <Text style={[styles.arrowDown, { color: theme.mute }]}>▼</Text>
        </TouchableOpacity>
      ) : (
        <View
          style={[
            styles.inputBox,
            { backgroundColor: theme.bg, borderColor: open ? theme.clay : theme.line },
          ]}
        >
          <TextInput
            style={[styles.input, { color: theme.ink }]}
            value={open ? query : value}
            placeholder={placeholder}
            placeholderTextColor={theme.mute}
            autoCorrect={false}
            autoCapitalize="none"
            onFocus={handleOpen}
            onChangeText={txt => {
              setQuery(txt);
              if (!open) setOpenState(true);
            }}
            onBlur={() => {
              setTimeout(() => {
                setOpenState(false);
                setQuery(value);
              }, 180);
              blurTimerRef.current = setTimeout(() => {
                if (!touchingListRef.current) {
                  setOpenState(false);
                  setQuery(value);
                }
              }, 200);
            }}
          />
          {open && (query.length > 0 || value.length > 0) ? (
            <TouchableOpacity onPress={handleClear} style={styles.iconBtn} accessibilityLabel="Clear">
              <CloseIcon size={15} color={theme.mute} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => (open ? setOpenState(false) : handleOpen())}
              style={styles.iconBtn}
              accessibilityLabel="Toggle options"
            >
              <Text style={[styles.arrowDown, { color: theme.mute }]}>▼</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {open && !disabled && (
        <View
          style={[
            styles.dropdown,
            { backgroundColor: theme.card, borderColor: theme.line, height: listHeight },
          ]}
          onTouchStart={() => {
            touchingListRef.current = true;
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
          }}
          onTouchEnd={() => {
            setTimeout(() => {
              touchingListRef.current = false;
            }, 250);
          }}
        >
          <ScrollView
            nestedScrollEnabled
            scrollEnabled
            keyboardShouldPersistTaps="always"
            showsVerticalScrollIndicator
            style={styles.scroll}
          >
            {filtered.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyText, { color: theme.mute }]}>{emptyMessage}</Text>
              </View>
            ) : (
              <>
                {filtered.slice(0, 100).map((item, idx) => {
                  const isSel = item === value;
                  return (
                    <TouchableOpacity
                      key={`${item}-${idx}`}
                      style={[
                        styles.item,
                        { borderBottomColor: theme.line },
                        isSel && { backgroundColor: theme.bg },
                      ]}
                      onPress={() => handlePick(item)}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.itemText,
                          { color: isSel ? theme.clayDark : theme.ink },
                          isSel && styles.itemTextSel,
                        ]}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {filtered.length > 100 && (
                  <View style={styles.emptyBox}>
                    <Text style={[styles.emptyText, { color: theme.mute }]}>
                      Type to narrow {filtered.length - 100} more…
                    </Text>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    width: '100%',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  disabledText: {
    flex: 1,
    fontSize: 15,
  },
  iconBtn: {
    padding: 6,
  },
  arrowDown: {
    fontSize: 12,
    marginRight: 4,
  },
  dropdown: {
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
  },
  item: {
    height: 46,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemText: {
    fontSize: 15,
  },
  itemTextSel: {
    fontWeight: '600',
  },
  emptyBox: {
    padding: 14,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
});
