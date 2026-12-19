import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';
import type { Language, ScreenName } from '../types/app';

const ICON_GYD = require('../assets/iconoGyD.png');
const ICON_LANG = require('../assets/En2Sp02.png');

export type DrawerAction = 'Info' | 'Usuario' | 'Procesar' | 'Idioma' | 'Salir';

interface NavigationDrawerProps {
  visible: boolean;
  currentScreen: ScreenName;
  language: Language;
  strings: AppStrings;
  onClose: () => void;
  onSelect: (action: DrawerAction) => void;
}

export function NavigationDrawer({
  visible,
  currentScreen,
  language,
  strings,
  onClose,
  onSelect,
}: NavigationDrawerProps) {
  const items: Array<{ action: DrawerAction; label: string; glyph?: string; isLangImg?: boolean }> =
    [
      { action: 'Info', label: strings.menu.info, glyph: 'i' },
      { action: 'Usuario', label: strings.menu.user, glyph: '👤' },
      { action: 'Procesar', label: strings.menu.process, glyph: '▣' },
      { action: 'Idioma', label: strings.menu.language, isLangImg: true },
      { action: 'Salir', label: strings.menu.exit, glyph: '↪' },
    ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.drawer}>
          <View style={styles.header}>
            <Image source={ICON_GYD} style={styles.avatar} resizeMode="contain" />
            <Text style={styles.appTitle}>{strings.appTitle}</Text>
            <Text style={styles.email}>{strings.drawerEmail}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.list}>
            {items.map((item) => {
              const isSelected = item.action === currentScreen;
              return (
                <TouchableOpacity
                  key={item.action}
                  style={[styles.itemRow, isSelected && styles.itemRowOn]}
                  onPress={() => onSelect(item.action)}
                >
                  <View style={styles.iconBox}>
                    {item.isLangImg ? (
                      <Image source={ICON_LANG} style={styles.langIcon} resizeMode="contain" />
                    ) : (
                      <Text
                        style={[
                          styles.iconGlyph,
                          item.action === 'Info' && styles.infoBadge,
                          isSelected && styles.activeText,
                        ]}
                      >
                        {item.glyph}
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.itemText, isSelected && styles.activeText]}>
                    {item.label}
                  </Text>
                  {item.action === 'Idioma' ? (
                    <Text style={styles.langMeta}>{language === 'es' ? 'ES' : 'EN'}</Text>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </SafeAreaView>

        <Pressable style={styles.dismissArea} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  drawer: {
    width: 280,
    backgroundColor: COLORS.drawerBg,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 2, height: 0 },
  },
  dismissArea: {
    flex: 1,
  },
  header: {
    marginHorizontal: 8,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 6,
    borderRadius: 16,
    backgroundColor: COLORS.greenSoft,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 14,
    marginBottom: 4,
  },
  appTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: COLORS.textPrimary,
  },
  email: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  divider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginBottom: 6,
  },
  list: {
    paddingVertical: 4,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 8,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  itemRowOn: {
    backgroundColor: COLORS.greenSoft,
  },
  iconBox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 18,
  },
  iconGlyph: {
    fontSize: 20,
    color: COLORS.textSecondary,
    fontWeight: '700',
  },
  infoBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    fontSize: 16,
  },
  langIcon: {
    width: 26,
    height: 26,
  },
  itemText: {
    flex: 1,
    fontSize: 17,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  langMeta: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
  activeText: {
    color: COLORS.greenInk,
    borderColor: COLORS.primary,
    fontWeight: '600',
  },
});
