import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../theme/colors';
import { CustomText, CustomTextInput } from './CustomText';

interface FormFieldProps {
  label: string;
  optional?: string;
  helper: string;
  value: string;
  error?: boolean;
  focused: boolean;
  keyboardType?: 'default' | 'number-pad' | 'decimal-pad' | 'phone-pad' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  secureTextEntry?: boolean;
  onDark?: boolean;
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
  onDark,
  onFocus,
  onBlur,
  onChangeText,
}: FormFieldProps) {
  return (
    <View style={styles.fieldWrap}>
      <CustomText style={[styles.fieldLabel, onDark && styles.fieldLabelOnDark, error && styles.errorText]}>
        {label}
        {optional ? (
          <CustomText style={[styles.optional, onDark && styles.optionalOnDark]}> {optional}</CustomText>
        ) : null}
      </CustomText>
      <CustomTextInput
        style={[
          styles.input,
          onDark && styles.inputOnDark,
          focused && styles.inputFocused,
          error && styles.inputError,
        ]}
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
        <CustomText style={[styles.helperText, onDark && styles.helperTextOnDark, error && styles.errorText]}>
          {helper}
        </CustomText>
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
  fieldLabelOnDark: {
    color: COLORS.onPrimary,
  },
  optionalOnDark: {
    color: 'rgba(255,255,255,0.62)',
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
  inputOnDark: {
    borderColor: 'rgba(255,255,255,0.28)',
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
  helperTextOnDark: {
    color: 'rgba(255,255,255,0.72)',
  },
  errorText: {
    color: COLORS.error,
  },
});
