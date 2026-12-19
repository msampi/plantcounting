import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../theme/colors';

interface TopAppBarProps {
  title: string;
  onMenuPress: () => void;
}

export function TopAppBar({ title, onMenuPress }: TopAppBarProps) {
  return (
    <View style={styles.bar}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Menu"
        onPress={onMenuPress}
        style={styles.menuBtn}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <View style={styles.hamburgerLine} />
        <View style={styles.hamburgerLine} />
        <View style={styles.hamburgerLine} />
      </TouchableOpacity>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 52,
    backgroundColor: COLORS.primaryDark,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    zIndex: 10,
  },
  menuBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
    borderRadius: 12,
    gap: 4,
  },
  hamburgerLine: {
    width: 18,
    height: 1.8,
    backgroundColor: COLORS.onPrimary,
    borderRadius: 1,
  },
  title: {
    color: COLORS.onPrimary,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
});
