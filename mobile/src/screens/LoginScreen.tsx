import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FormField } from '../components/FormField';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';

interface LoginScreenProps {
  strings: AppStrings;
  errorMessage?: string;
  onLogin: (email: string, password: string) => void;
  onGoRegister: () => void;
  onForgotPassword: () => void;
}

export function LoginScreen({
  strings,
  errorMessage,
  onLogin,
  onGoRegister,
  onForgotPassword,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ email?: boolean; password?: boolean }>({});

  const handleLogin = () => {
    const nextErrors = {
      email: !email.trim(),
      password: !password,
    };
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) {
      return;
    }
    onLogin(email, password);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{strings.auth.loginTitle}</Text>
        <Text style={styles.demoHint}>{strings.auth.demoHint}</Text>

        <FormField
          label={strings.auth.email}
          helper={strings.auth.emailHelper}
          value={email}
          error={!!errors.email}
          focused={focusedField === 'email'}
          keyboardType="email-address"
          autoCapitalize="none"
          onFocus={() => setFocusedField('email')}
          onBlur={() => setFocusedField(null)}
          onChangeText={setEmail}
        />
        <FormField
          label={strings.auth.password}
          helper={strings.auth.passwordHelper}
          value={password}
          error={!!errors.password}
          focused={focusedField === 'password'}
          autoCapitalize="none"
          secureTextEntry
          onFocus={() => setFocusedField('password')}
          onBlur={() => setFocusedField(null)}
          onChangeText={setPassword}
        />

        {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}

        <TouchableOpacity onPress={onForgotPassword} style={styles.linkBtn}>
          <Text style={styles.link}>{strings.auth.forgotPassword}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
          <Text style={styles.primaryBtnText}>{strings.auth.login}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onGoRegister} style={styles.linkBtn}>
          <Text style={styles.link}>{strings.auth.noAccount}</Text>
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
    marginBottom: 8,
  },
  demoHint: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 20,
  },
  error: {
    color: COLORS.error,
    fontSize: 14,
    marginBottom: 8,
  },
  linkBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },
  link: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  primaryBtn: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  primaryBtnText: {
    color: COLORS.onPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
});
