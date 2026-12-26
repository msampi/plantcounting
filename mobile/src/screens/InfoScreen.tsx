import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { CustomText } from '../components/CustomText';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';

const ICON_GYD = require('../assets/iconoGyD.png');

interface InfoScreenProps {
  strings: AppStrings;
}

export function InfoScreen({ strings }: InfoScreenProps) {
  return (
    <View style={styles.container}>
      <View style={styles.logoPlate}>
        <Image source={ICON_GYD} style={styles.logo} resizeMode="cover" />
      </View>
      <CustomText style={styles.title}>{strings.appTitle}</CustomText>
      <CustomText style={styles.body}>{strings.info.body}</CustomText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.screenBg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingBottom: 48,
  },
  logoPlate: {
    width: 92,
    height: 92,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#142818',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 16,
  },
  title: {
    marginTop: 18,
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  body: {
    marginTop: 12,
    fontSize: 17,
    lineHeight: 24,
    color: '#3D4F44',
    textAlign: 'center',
  },
});
