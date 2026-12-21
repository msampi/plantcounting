import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../theme/colors';

interface TopAppBarProps {
  title: string;
  onMenuPress?: () => void;
  rightLabel?: string;
  onRightPress?: () => void;
}

export function TopAppBar({ title, onMenuPress, rightLabel, onRightPress }: TopAppBarProps) {
  return (
    <View style={styles.bar}>
      {onMenuPress ? (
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
      ) : (
        <View style={styles.menuBtn} />
      )}
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {rightLabel && onRightPress ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={rightLabel}
          onPress={onRightPress}
          style={styles.rightBtn}
        >
          <Text style={styles.rightPlus}>+</Text>
          <Text style={styles.rightLabel} numberOfLines={1}>
            {rightLabel}
          </Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.rightPlaceholder} />
      )}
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
    flex: 1,
    color: COLORS.onPrimary,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  rightBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  rightPlus: {
    color: COLORS.onPrimary,
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 22,
  },
  rightLabel: {
    color: COLORS.onPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  rightPlaceholder: {
    width: 40,
  },
});
