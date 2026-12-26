import React from 'react';
import { Image, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CustomText } from './CustomText';
import type { Language } from '../types/app';
import { COLORS } from '../theme/colors';
import { BackIcon, HelpIcon, LogoutIcon } from './AppBarActionIcons';

const ICON_LANG = require('../assets/En2Sp02.png');

interface TopAppBarProps {
  title: string;
  language: Language;
  helpActive?: boolean;
  helpLabel: string;
  languageLabel: string;
  logoutLabel: string;
  backLabel: string;
  onBackPress?: () => void;
  onTitlePress?: () => void;
  onHelpPress: () => void;
  onLanguagePress: () => void;
  onLogoutPress: () => void;
}

export function TopAppBar({
  title,
  language,
  helpActive,
  helpLabel,
  languageLabel,
  logoutLabel,
  backLabel,
  onBackPress,
  onTitlePress,
  onHelpPress,
  onLanguagePress,
  onLogoutPress,
}: TopAppBarProps) {
  const iconColor = COLORS.onPrimary;

  return (
    <View style={styles.bar}>
      <View style={styles.lead}>
        {onBackPress ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            onPress={onBackPress}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
          >
            <BackIcon color={iconColor} />
          </TouchableOpacity>
        ) : null}
        {onTitlePress ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onTitlePress}
            style={styles.titleBtn}
          >
            <CustomText style={styles.titleText} numberOfLines={1}>
              {title}
            </CustomText>
          </Pressable>
        ) : (
          <View style={styles.titleBtn}>
            <CustomText style={styles.titleText} numberOfLines={1}>
              {title}
            </CustomText>
          </View>
        )}
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={helpLabel}
          accessibilityState={{ selected: !!helpActive }}
          onPress={onHelpPress}
          style={[styles.actionBtn, helpActive && styles.actionBtnOn]}
        >
          <HelpIcon color={iconColor} />
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={languageLabel}
          onPress={onLanguagePress}
          style={styles.actionBtn}
        >
          <Image source={ICON_LANG} style={styles.langIcon} resizeMode="contain" />
          <CustomText style={styles.langBadge}>{language === 'es' ? 'ES' : 'EN'}</CustomText>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={logoutLabel}
          onPress={onLogoutPress}
          style={styles.actionBtn}
        >
          <LogoutIcon color={iconColor} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 52,
    backgroundColor: COLORS.primaryDark,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    zIndex: 10,
  },
  lead: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 4,
    minWidth: 0,
  },
  backBtn: {
    width: 36,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 2,
    borderRadius: 12,
  },
  titleBtn: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
    minWidth: 0,
  },
  titleText: {
    color: COLORS.onPrimary,
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionBtn: {
    minWidth: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    flexDirection: 'row',
    gap: 2,
  },
  actionBtnOn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  langIcon: {
    width: 22,
    height: 22,
  },
  langBadge: {
    color: COLORS.onPrimary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});