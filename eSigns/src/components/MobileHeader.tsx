import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Logo } from './Logo';
import { BackButton } from './BackButton';
import { LogoutIcon, ThemeIcon } from './Icons';
import { RADIUS, SERIF_FONT, SPACING, ThemeColors } from '../constants/theme';

interface MobileHeaderProps {
  theme: ThemeColors;
  title: React.ReactNode;
  left?: 'logo' | 'back';
  logoSize?: number;
  onBack?: () => void;
  rightExtra?: React.ReactNode;
  onSignOut: () => void;
  onToggleTheme: () => void;
  sticky?: boolean;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  theme,
  title,
  left = 'logo',
  logoSize = 34,
  onBack,
  rightExtra,
  onSignOut,
  onToggleTheme,
  sticky = false,
}) => {
  return (
    <View
      style={[
        styles.hd,
        sticky ? styles.hdSticky : styles.hdInline,
        { borderBottomColor: theme.line, backgroundColor: theme.bg },
      ]}
    >
      {left === 'back' && onBack ? (
        <BackButton onPress={onBack} theme={theme} size={44} />
      ) : (
        <Logo size={logoSize} />
      )}

      <Text
        style={[styles.title, { color: theme.ink }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        accessibilityRole="header"
      >
        {title}
      </Text>

      {rightExtra}

      <TouchableOpacity
        style={[styles.ib, { backgroundColor: theme.card, borderColor: theme.line }]}
        onPress={onSignOut}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        activeOpacity={0.8}
      >
        <LogoutIcon size={20} color={theme.ink} />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.ib, { backgroundColor: theme.card, borderColor: theme.line }]}
        onPress={onToggleTheme}
        accessibilityRole="button"
        accessibilityLabel="Toggle theme"
        activeOpacity={0.8}
      >
        <ThemeIcon size={20} color={theme.ink} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  hd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  hdSticky: {
    paddingHorizontal: SPACING.lg,
  },
  hdInline: {
    marginBottom: 10,
  },
  title: {
    flex: 1,
    fontFamily: SERIF_FONT,
    fontSize: 20,
    fontWeight: '400',
  },
  ib: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

