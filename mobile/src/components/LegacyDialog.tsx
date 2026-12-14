import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../theme/colors';

export interface DialogAction {
  label: string;
  variant?: 'flat' | 'raised';
  onPress: () => void;
}

interface LegacyDialogProps {
  visible: boolean;
  title: string;
  message: string;
  actions?: DialogAction[];
  onRequestClose?: () => void;
}

export function LegacyDialog({
  visible,
  title,
  message,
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
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          {actions.length > 0 && (
            <View style={styles.actionsRow}>
              {actions.map((act) => (
                <TouchableOpacity
                  key={act.label}
                  onPress={act.onPress}
                  style={[
                    styles.button,
                    act.variant === 'raised' ? styles.raisedBtn : styles.flatBtn,
                  ]}
                >
                  <Text
                    style={[
                      styles.btnText,
                      act.variant === 'raised' ? styles.raisedText : styles.flatText,
                    ]}
                  >
                    {act.label}
                  </Text>
                </TouchableOpacity>
              ))}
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
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  message: {
    fontSize: 15,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    gap: 10,
  },
  button: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 4,
  },
  flatBtn: {
    backgroundColor: 'transparent',
  },
  raisedBtn: {
    backgroundColor: COLORS.primary,
    elevation: 2,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  flatText: {
    color: COLORS.primary,
  },
  raisedText: {
    color: COLORS.onPrimary,
  },
});
