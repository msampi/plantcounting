import React from 'react';
import { Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CustomText } from './CustomText';
import { COLORS } from '../theme/colors';

export interface DialogAction {
  label: string;
  variant?: 'flat' | 'raised';
  onPress: () => void;
}

export interface DialogStat {
  value: string;
  label: string;
}

interface LegacyDialogProps {
  visible: boolean;
  title: string;
  message: string;
  stats?: DialogStat[];
  actions?: DialogAction[];
  onRequestClose?: () => void;
}

export function LegacyDialog({
  visible,
  title,
  message,
  stats,
  actions = [],
  onRequestClose,
}: LegacyDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onRequestClose ?? (() => {})}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <CustomText style={styles.title}>{title}</CustomText>
          <CustomText style={styles.message}>{message}</CustomText>

          {stats && stats.length > 0 && (
            <View style={styles.stats}>
              {stats.map((stat) => (
                <View key={stat.label} style={styles.stat}>
                  <CustomText style={styles.statValue}>{stat.value}</CustomText>
                  <CustomText style={styles.statLabel}>{stat.label}</CustomText>
                </View>
              ))}
            </View>
          )}

          {actions.length > 0 && (
            <View style={styles.actionsRow}>
              {actions.map((act, index) => {
                const isPrimary = index === actions.length - 1;
                return (
                  <TouchableOpacity
                    key={act.label}
                    onPress={act.onPress}
                    style={[styles.button, isPrimary ? styles.primaryBtn : styles.quietBtn]}
                  >
                    <CustomText style={[styles.btnText, isPrimary ? styles.primaryText : styles.quietText]}>
                      {act.label}
                    </CustomText>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 18, 12, 0.46)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.2,
    color: COLORS.textPrimary,
  },
  message: {
    fontSize: 16,
    color: '#3D4F44',
    lineHeight: 22,
    marginTop: 8,
  },
  stats: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  stat: {
    flex: 1,
    backgroundColor: COLORS.greenSoft,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.3,
    color: COLORS.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 16,
    gap: 8,
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  quietBtn: {
    backgroundColor: COLORS.greenSoft,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
  },
  btnText: {
    fontSize: 16,
    fontWeight: '600',
  },
  quietText: {
    color: COLORS.greenInk,
  },
  primaryText: {
    color: COLORS.greenInk,
  },
});
