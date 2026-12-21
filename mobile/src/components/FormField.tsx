import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../theme/colors';

interface FormFieldProps {
  label: string;
  optional?: string;
  helper: string;
  value: string;
  error?: boolean;
  focused: boolean;
  keyboardType?: 'default' | 'number-pad' | 'phone-pad' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  secureTextEntry?: boolean;
  onFocus: () => void;
  onBlur: () => void;
  onChangeText: (text: string) => void;
}

export function FormField({
  label,
  optional,
  helper,
  value,
  error,
  focused,
  keyboardType = 'default',
  autoCapitalize = 'characters',
  secureTextEntry,
  onFocus,
  onBlur,
  onChangeText,
}: FormFieldProps) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, error && styles.errorText]}>
        {label}
        {optional ? <Text style={styles.optional}> {optional}</Text> : null}
      </Text>
      <TextInput
        style={[styles.input, focused && styles.inputFocused, error && styles.inputError]}
        placeholderTextColor={error ? COLORS.error : COLORS.textSecondary}
        value={value}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        secureTextEntry={secureTextEntry}
        autoCorrect={false}
        onFocus={onFocus}
        onBlur={onBlur}
        onChangeText={onChangeText}
      />
      {(focused || error) && (
        <Text style={[styles.helperText, error && styles.errorText]}>{helper}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fieldWrap: {
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#3D4F44',
    marginBottom: 4,
  },
  optional: {
    fontWeight: '400',
    color: '#8B998F',
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 17,
    color: COLORS.textPrimary,
  },
  inputFocused: {
    borderColor: COLORS.primary,
    borderWidth: 1.5,
  },
  inputError: {
    borderColor: COLORS.error,
    borderWidth: 1.5,
  },
  helperText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  errorText: {
    color: COLORS.error,
  },
});
