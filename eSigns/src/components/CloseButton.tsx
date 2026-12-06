import React from 'react';
import { TouchableOpacity, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { CloseIcon } from './Icons';
import { RADIUS, ThemeColors } from '../constants/theme';

interface CloseButtonProps {
  onPress: () => void;
  variant?: 'pill' | 'inline' | 'icon';
  theme?: ThemeColors;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export const CloseButton: React.FC<CloseButtonProps> = ({
  onPress,
  variant = 'pill',
  theme,
  label = 'Close',
  style,
}) => {
  if (variant === 'icon') {
    return (
      <TouchableOpacity
        onPress={onPress}
        style={[styles.iconBtn, style]}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <CloseIcon size={18} color={theme?.mute || '#6B6A63'} />
      </TouchableOpacity>
    );
  }

  if (variant === 'inline') {
    return (
      <TouchableOpacity
        onPress={onPress}
        style={[styles.inlineBtn, style]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <CloseIcon size={16} color={theme?.ink || '#141413'} />
        <Text style={[styles.inlineText, { color: theme?.ink || '#141413' }]}>{label}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.pillBtn, style]}
      accessibilityRole="button"
      accessibilityLabel={label}
      activeOpacity={0.85}
    >
      <CloseIcon size={15} color="#141413" />
      <Text style={styles.pillText}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  pillText: {
    color: '#141413',
    fontSize: 14,
    fontWeight: '600',
  },
  inlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingRight: 8,
  },
  inlineText: {
    fontSize: 15,
    fontWeight: '600',
  },
  iconBtn: {
    padding: 6,
  },
});

