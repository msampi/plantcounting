import React from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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

/**
 * Exact lime-green (#B3FF00) option buttons matching `Conteo.kv` DropDown items.
 */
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
          <Text style={styles.title}>{title}</Text>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={styles.optionBtn}
              onPress={() => {
                onSelect(opt.key);
                onClose();
              }}
            >
              <Text style={styles.optionIcon}>{opt.icon}</Text>
              <Text style={styles.optionLabel}>{opt.label}</Text>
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
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  sheet: {
    width: '100%',
    maxWidth: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 12,
    gap: 8,
    elevation: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  optionBtn: {
    height: 48,
    backgroundColor: COLORS.dropdownItemBg,
    borderWidth: 1,
    borderColor: '#7CB342',
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  optionIcon: {
    fontSize: 18,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.dropdownItemText,
    textTransform: 'uppercase',
  },
});
