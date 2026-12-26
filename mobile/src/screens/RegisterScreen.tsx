import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { CustomText } from '../components/CustomText';
import { FormField } from '../components/FormField';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';

export interface RegisterFormValues {
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  empresa: string;
  password: string;
}

interface RegisterScreenProps {
  strings: AppStrings;
  errorMessage?: string;
  onRegister: (values: RegisterFormValues) => void;
  onGoLogin: () => void;
}

export function RegisterScreen({
  strings,
  errorMessage,
  onRegister,
  onGoLogin,
}: RegisterScreenProps) {
  const [values, setValues] = useState<RegisterFormValues>({
    nombre: '',
    apellido: '',
    telefono: '',
    email: '',
    empresa: '',
    password: '',
  });
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof RegisterFormValues, boolean>>>({});

  const update = (field: keyof RegisterFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: false }));
    }
  };

  const handleRegister = () => {
    const nextErrors: Partial<Record<keyof RegisterFormValues, boolean>> = {};
    if (!values.nombre.trim()) nextErrors.nombre = true;
    if (!values.apellido.trim()) nextErrors.apellido = true;
    if (!values.telefono.trim()) nextErrors.telefono = true;
    if (!values.email.trim()) nextErrors.email = true;
    if (!values.password) nextErrors.password = true;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    onRegister(values);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <CustomText style={styles.title}>{strings.auth.registerTitle}</CustomText>

        <FormField
          label={strings.auth.firstName}
          helper={strings.auth.firstNameHelper}
          value={values.nombre}
          error={!!errors.nombre}
          focused={focusedField === 'nombre'}
          autoCapitalize="words"
          onFocus={() => setFocusedField('nombre')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(text) => update('nombre', text)}
        />
        <FormField
          label={strings.auth.lastName}
          helper={strings.auth.lastNameHelper}
          value={values.apellido}
          error={!!errors.apellido}
          focused={focusedField === 'apellido'}
          autoCapitalize="words"
          onFocus={() => setFocusedField('apellido')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(text) => update('apellido', text)}
        />
        <FormField
          label={strings.auth.phone}
          helper={strings.auth.phoneHelper}
          value={values.telefono}
          error={!!errors.telefono}
          focused={focusedField === 'telefono'}
          keyboardType="phone-pad"
          autoCapitalize="none"
          onFocus={() => setFocusedField('telefono')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(text) => update('telefono', text)}
        />
        <FormField
          label={strings.auth.email}
          helper={strings.auth.emailHelper}
          value={values.email}
          error={!!errors.email}
          focused={focusedField === 'email'}
          keyboardType="email-address"
          autoCapitalize="none"
          onFocus={() => setFocusedField('email')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(text) => update('email', text)}
        />
        <FormField
          label={strings.auth.company}
          optional={strings.auth.optional}
          helper={strings.auth.companyHelper}
          value={values.empresa}
          focused={focusedField === 'empresa'}
          autoCapitalize="words"
          onFocus={() => setFocusedField('empresa')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(text) => update('empresa', text)}
        />
        <FormField
          label={strings.auth.password}
          helper={strings.auth.passwordHelper}
          value={values.password}
          error={!!errors.password}
          focused={focusedField === 'password'}
          autoCapitalize="none"
          secureTextEntry
          onFocus={() => setFocusedField('password')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(text) => update('password', text)}
        />

        {errorMessage ? <CustomText style={styles.error}>{errorMessage}</CustomText> : null}

        <TouchableOpacity style={styles.primaryBtn} onPress={handleRegister}>
          <CustomText style={styles.primaryBtnText}>{strings.auth.register}</CustomText>
        </TouchableOpacity>

        <TouchableOpacity onPress={onGoLogin} style={styles.linkBtn}>
          <CustomText style={styles.link}>{strings.auth.hasAccount}</CustomText>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.screenBg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 32,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 20,
  },
  error: {
    color: COLORS.error,
    fontSize: 14,
    marginBottom: 8,
  },
  primaryBtn: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: {
    color: COLORS.greenInk,
    fontSize: 16,
    fontWeight: '600',
  },
  linkBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 12,
  },
  link: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },
});
