import React from 'react';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CustomText } from './CustomText';
import { COLORS } from '../theme/colors';

export interface DropdownOption<T extends string> {
  key: T;
  label: string;
  icon: string;
}

interface DropdownModalProps<T extends string> {
  visible: boolean;
  title: string;
  options: DropdownOption<T>[];
  onSelect: (key: T) => void;
  onClose: () => void;
}

export function DropdownModal<T extends string>({
  visible,
  title,
  options,
  onSelect,
  onClose,
}: DropdownModalProps<T>) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={styles.sheet}>
          <CustomText style={styles.title}>{title}</CustomText>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={styles.optionBtn}
              onPress={() => {
                onSelect(opt.key);
                onClose();
              }}
            >
              <CustomText style={styles.optionLabel}>{opt.label}</CustomText>
            </TouchableOpacity>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 18, 12, 0.46)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  sheet: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 8,
    paddingTop: 14,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 6,
  },
  optionBtn: {
    minHeight: 44,
    borderRadius: 12,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  optionLabel: {
    fontSize: 18,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
});
