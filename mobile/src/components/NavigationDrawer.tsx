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
import type { ScreenName } from '../types/app';

const ICON_GYD = require('../assets/iconoGyD.png');
const ICON_LANG = require('../assets/En2Sp02.png');

export type DrawerAction = 'Info' | 'Usuario' | 'Procesar' | 'Idioma' | 'Salir';

interface NavigationDrawerProps {
  visible: boolean;
  currentScreen: ScreenName;
  strings: AppStrings;
  onClose: () => void;
  onSelect: (action: DrawerAction) => void;
}

export function NavigationDrawer({
  visible,
  currentScreen,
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
                  style={styles.itemRow}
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
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 6,
  },
  avatar: {
    width: 56,
    height: 56,
    marginBottom: 4,
  },
  appTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  email: {
    fontSize: 13,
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
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  iconBox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 18,
  },
  iconGlyph: {
    fontSize: 18,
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
    fontSize: 14,
  },
  langIcon: {
    width: 26,
    height: 26,
  },
  itemText: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  activeText: {
    color: COLORS.primary,
    borderColor: COLORS.primary,
    fontWeight: '700',
  },
});
