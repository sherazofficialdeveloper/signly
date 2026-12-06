import React from 'react';
import { TouchableOpacity, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { ArrowLeftIcon } from './Icons';
import { RADIUS, ThemeColors } from '../constants/theme';

interface BackButtonProps {
  onPress: () => void;
  theme: ThemeColors;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

export const BackButton: React.FC<BackButtonProps> = ({
  onPress,
  theme,
  size = 44,
  style,
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.btn,
        {
          width: size,
          height: size,
          backgroundColor: theme.card,
          borderColor: theme.line,
        },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Back"
      activeOpacity={0.8}
    >
      <ArrowLeftIcon size={18} color={theme.ink} />
      <ArrowLeftIcon size={20} color={theme.ink} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

