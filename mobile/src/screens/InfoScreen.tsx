import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';

const ICON_GYD = require('../assets/iconoGyD.png');

interface InfoScreenProps {
  strings: AppStrings;
}

export function InfoScreen({ strings }: InfoScreenProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{strings.info.title}</Text>
      <Image source={ICON_GYD} style={styles.logo} resizeMode="contain" />
      <Text style={styles.body}>{strings.info.body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.screenBg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 28,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  logo: {
    width: 96,
    height: 96,
  },
  body: {
    fontSize: 18,
    lineHeight: 28,
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
});
