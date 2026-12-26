import React, { useState } from 'react';
import {
  Image,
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

const LOGO_WHITE = require('../assets/logo-white.png');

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
        <Image
          source={LOGO_WHITE}
          style={styles.logo}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel="Plant Counting"
        />
        <CustomText style={styles.title}>{strings.auth.loginTitle}</CustomText>
        <CustomText style={styles.demoHint}>{strings.auth.demoHint}</CustomText>

        <FormField
          label={strings.auth.email}
          helper={strings.auth.emailHelper}
          value={email}
          error={!!errors.email}
          focused={focusedField === 'email'}
          keyboardType="email-address"
          autoCapitalize="none"
          onDark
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
          onDark
          onFocus={() => setFocusedField('password')}
          onBlur={() => setFocusedField(null)}
          onChangeText={setPassword}
        />

        {errorMessage ? <CustomText style={styles.error}>{errorMessage}</CustomText> : null}

        <TouchableOpacity onPress={onForgotPassword} style={styles.linkBtn}>
          <CustomText style={styles.link}>{strings.auth.forgotPassword}</CustomText>
        </TouchableOpacity>

        <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
          <CustomText style={styles.primaryBtnText}>{strings.auth.login}</CustomText>
        </TouchableOpacity>

        <TouchableOpacity onPress={onGoRegister} style={styles.linkBtn}>
          <CustomText style={styles.link}>{strings.auth.noAccount}</CustomText>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.primaryDark,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
  },
  logo: {
    width: 220,
    height: 190,
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.onPrimary,
    marginBottom: 8,
  },
  demoHint: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.72)',
    marginBottom: 20,
  },
  error: {
    color: '#FFB4A8',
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
    color: COLORS.greenInk,
    fontSize: 16,
    fontWeight: '600',
  },
});
