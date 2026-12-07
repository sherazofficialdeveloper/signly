import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  TextInput,
  StyleSheet,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowDirectionIcon, CloseIcon, parseArrowOptionLabel } from './Icons';
import { CloseButton } from './CloseButton';
import { ThemeColors } from '../constants/theme';

export type PickerOption = string | { label: string; value: string };

const getOptLabel = (opt: PickerOption) => (typeof opt === 'string' ? opt : opt.label);
const getOptValue = (opt: PickerOption) => (typeof opt === 'string' ? opt : opt.value);

interface CustomPickerModalProps {
  visible: boolean;
  title: string;
  options: PickerOption[];
  selectedValue: string;
  theme: ThemeColors;
  searchable?: boolean;
  emptyMessage?: string;
  onSelect: (val: string) => void;
  onClose: () => void;
}

export const CustomPickerModal: React.FC<CustomPickerModalProps> = ({
  visible,
  title,
  options,
  selectedValue,
  theme,
  searchable = false,
  emptyMessage = 'No matching options',
  onSelect,
  onClose,
}) => {
  const [filterText, setFilterText] = useState('');
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!visible) {
      setFilterText('');
    }
  }, [visible]);

  const filteredOptions = options.filter(opt =>
    getOptLabel(opt).toLowerCase().includes(filterText.trim().toLowerCase())
  );

  const handleClose = () => {
    setFilterText('');
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdropTouch} activeOpacity={1} onPress={handleClose} />
        <View
          style={[
            styles.modalCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.line,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: theme.line }]}>
            <Text style={[styles.headerTitle, { color: theme.ink }]} numberOfLines={1}>
              {title}
            </Text>
            <CloseButton variant="icon" onPress={handleClose} theme={theme} />
          </View>

          {(searchable || options.length > 6) && (
            <TextInput
              placeholder={`Search ${title.toLowerCase()}...`}
              placeholderTextColor={theme.mute}
              value={filterText}
              onChangeText={setFilterText}
              autoCorrect={false}
              style={[
                styles.searchBar,
                {
                  backgroundColor: theme.bg,
                  color: theme.ink,
                  borderColor: theme.line,
                },
              ]}
            />
          )}

          <FlatList
            data={filteredOptions}
            keyExtractor={(item, idx) => `${getOptValue(item)}-${idx}`}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={{
              paddingBottom: Math.max(insets.bottom, 16) + 24,
              flexGrow: filteredOptions.length === 0 ? 1 : 0,
            }}
            renderItem={({ item }) => {
              const optVal = getOptValue(item);
              const optLabel = getOptLabel(item);
              const isSelected = optVal === selectedValue;
              const parsedArrow = parseArrowOptionLabel(optLabel);
              const textColor = isSelected ? theme.clayDark : theme.ink;
              return (
                <TouchableOpacity
                  style={[
                    styles.optionItem,
                    { borderBottomColor: theme.line },
                    isSelected ? { backgroundColor: theme.bg } : styles.transparentBg,
                  ]}
                  onPress={() => {
                    onSelect(optVal);
                    setFilterText('');
                    onClose();
                  }}
                >
                  {parsedArrow ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <ArrowDirectionIcon direction={parsedArrow.direction} color={textColor} size={22} />
                      <Text
                        style={[
                          styles.optionText,
                          isSelected
                            ? [styles.selectedOptionText, { color: theme.clayDark }]
                            : [styles.unselectedOptionText, { color: theme.ink }],
                        ]}
                      >
                        {parsedArrow.text}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      style={[
                        styles.optionText,
                        isSelected
                          ? [styles.selectedOptionText, { color: theme.clayDark }]
                          : [styles.unselectedOptionText, { color: theme.ink }],
                      ]}
                    >
                      {optLabel}
                    </Text>
                  )}
                  {isSelected && <Text style={[styles.checkMark, { color: theme.clay }]}>✓</Text>}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Text style={{ color: theme.mute, textAlign: 'center' }}>{emptyMessage}</Text>
              </View>
            }
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  modalCard: {
    minHeight: '55%',
    maxHeight: '78%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  closeBtn: {
    padding: 6,
  },
  searchBar: {
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    fontSize: 15,
  },
  list: {
    flex: 1,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  optionText: {
    fontSize: 16,
    flex: 1,
  },
  selectedOptionText: {
    fontWeight: '600',
  },
  unselectedOptionText: {
    fontWeight: '400',
  },
  transparentBg: {
    backgroundColor: 'transparent',
  },
  checkMark: {
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  empty: {
    padding: 32,
    alignItems: 'center',
  },
});