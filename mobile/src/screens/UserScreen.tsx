import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { DropdownModal, type DropdownOption } from '../components/DropdownModal';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';
import type { CropKey, UnitKey, UserProfile } from '../types/app';

interface UserScreenProps {
  strings: AppStrings;
  profile: UserProfile;
  isValidated: boolean;
  canGenerateReport: boolean;
  onChangeProfile: (next: UserProfile) => void;
  onValidate: () => void;
  onGenerateReport: () => void;
}

interface ValidationErrors {
  empresa?: boolean;
  nombre?: boolean;
  campo?: boolean;
  lote?: boolean;
  cultivo?: boolean;
  unidades?: boolean;
  distEntreSurcosCM?: boolean;
}

export function UserScreen({
  strings,
  profile,
  isValidated,
  canGenerateReport,
  onChangeProfile,
  onValidate,
  onGenerateReport,
}: UserScreenProps) {
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const cropOptions: DropdownOption<CropKey>[] = [
    { key: 'corn', label: strings.user.crops.corn, icon: '🌽' },
    { key: 'soy', label: strings.user.crops.soy, icon: '🌱' },
    { key: 'sunflower', label: strings.user.crops.sunflower, icon: '🌻' },
    { key: 'sorghum', label: strings.user.crops.sorghum, icon: '🌾' },
  ];

  const unitOptions: DropdownOption<UnitKey>[] = [
    { key: 'hectares', label: strings.user.units.hectares, icon: '📏' },
    { key: 'acres', label: strings.user.units.acres, icon: '📏' },
    { key: 'sqMeters', label: strings.user.units.sqMeters, icon: '📏' },
  ];

  const updateUpper = (field: keyof UserProfile, value: string) => {
    onChangeProfile({ ...profile, [field]: value.toUpperCase() });
    if (errors[field as keyof ValidationErrors]) {
      setErrors((prev) => ({ ...prev, [field]: false }));
    }
  };

  const handleValidatePress = () => {
    const nextErrors: ValidationErrors = {};
    if (!profile.nombre.trim()) nextErrors.nombre = true;
    if (!profile.empresa.trim()) nextErrors.empresa = true;
    if (!profile.campo.trim()) nextErrors.campo = true;
    if (!profile.lote.trim()) nextErrors.lote = true;
    if (!profile.cultivo) nextErrors.cultivo = true;
    if (!profile.unidades) nextErrors.unidades = true;
    const surcoVal = parseInt(profile.distEntreSurcosCM, 10);
    if (!profile.distEntreSurcosCM.trim() || !Number.isFinite(surcoVal) || surcoVal <= 0) {
      nextErrors.distEntreSurcosCM = true;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    onValidate();
  };

  const cropBtnText = profile.cultivo ? strings.user.crops[profile.cultivo] : strings.user.cropDefault;
  const unitBtnText = profile.unidades
    ? strings.user.units[profile.unidades]
    : strings.user.unitsDefault;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <FieldInput
          label={strings.user.companyHint}
          helper={strings.user.companyHelper}
          value={profile.empresa}
          error={!!errors.empresa}
          focused={focusedField === 'empresa'}
          onFocus={() => setFocusedField('empresa')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => updateUpper('empresa', t)}
        />

        <FieldInput
          label={strings.user.nameHint}
          helper={strings.user.nameHelper}
          value={profile.nombre}
          error={!!errors.nombre}
          focused={focusedField === 'nombre'}
          onFocus={() => setFocusedField('nombre')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => updateUpper('nombre', t)}
        />

        <FieldInput
          label={strings.user.fieldHint}
          helper={strings.user.fieldHelper}
          value={profile.campo}
          error={!!errors.campo}
          focused={focusedField === 'campo'}
          onFocus={() => setFocusedField('campo')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => updateUpper('campo', t)}
        />

        <FieldInput
          label={strings.user.lotHint}
          helper={strings.user.lotHelper}
          value={profile.lote}
          error={!!errors.lote}
          focused={focusedField === 'lote'}
          onFocus={() => setFocusedField('lote')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => updateUpper('lote', t)}
        />

        {/* Crop & Units Dropdown Buttons side by side (Conteo.kv: pos_hint .32 / .68) */}
        <View style={styles.dropdownRow}>
          <TouchableOpacity
            style={[styles.dropdownBtn, errors.cultivo && styles.dropdownBtnError]}
            onPress={() => setCropModalOpen(true)}
          >
            <Text style={styles.dropdownBtnText} numberOfLines={1}>
              {cropBtnText}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dropdownBtn, errors.unidades && styles.dropdownBtnError]}
            onPress={() => setUnitModalOpen(true)}
          >
            <Text style={styles.dropdownBtnText} numberOfLines={1}>
              {unitBtnText}
            </Text>
          </TouchableOpacity>
        </View>

        <FieldInput
          label={strings.user.furrowHint}
          helper={strings.user.furrowHelper}
          value={profile.distEntreSurcosCM}
          keyboardType="number-pad"
          error={!!errors.distEntreSurcosCM}
          focused={focusedField === 'surco'}
          onFocus={() => setFocusedField('surco')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => {
            const numeric = t.replace(/[^0-9]/g, '');
            onChangeProfile({ ...profile, distEntreSurcosCM: numeric });
            if (errors.distEntreSurcosCM) {
              setErrors((prev) => ({ ...prev, distEntreSurcosCM: false }));
            }
          }}
        />

        <FieldInput
          label={strings.user.phoneHint}
          helper={strings.user.phoneHelper}
          value={profile.telefono}
          keyboardType="phone-pad"
          focused={focusedField === 'telefono'}
          onFocus={() => setFocusedField('telefono')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => onChangeProfile({ ...profile, telefono: t })}
        />

        <FieldInput
          label={strings.user.emailHint}
          helper={strings.user.emailHelper}
          value={profile.mail}
          keyboardType="email-address"
          autoCapitalize="characters"
          focused={focusedField === 'mail'}
          onFocus={() => setFocusedField('mail')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => updateUpper('mail', t)}
        />

        {/* Bottom action buttons (Validar datos / Informe) */}
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleValidatePress}>
            <Text style={styles.actionBtnText}>
              {isValidated ? strings.user.validated : strings.user.validate}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, !canGenerateReport && styles.actionBtnDisabled]}
            disabled={!canGenerateReport}
            onPress={onGenerateReport}
          >
            <Text
              style={[styles.actionBtnText, !canGenerateReport && styles.actionBtnTextDisabled]}
            >
              {strings.user.report}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <DropdownModal
        visible={cropModalOpen}
        title={strings.user.cropDefault}
        options={cropOptions}
        onSelect={(key) => {
          onChangeProfile({ ...profile, cultivo: key });
          setErrors((prev) => ({ ...prev, cultivo: false }));
        }}
        onClose={() => setCropModalOpen(false)}
      />

      <DropdownModal
        visible={unitModalOpen}
        title={strings.user.unitsDefault}
        options={unitOptions}
        onSelect={(key) => {
          onChangeProfile({ ...profile, unidades: key });
          setErrors((prev) => ({ ...prev, unidades: false }));
        }}
        onClose={() => setUnitModalOpen(false)}
      />
    </KeyboardAvoidingView>
  );
}

interface FieldInputProps {
  label: string;
  helper: string;
  value: string;
  error?: boolean;
  focused: boolean;
  keyboardType?: 'default' | 'number-pad' | 'phone-pad' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  onFocus: () => void;
  onBlur: () => void;
  onChangeText: (text: string) => void;
}

function FieldInput({
  label,
  helper,
  value,
  error,
  focused,
  keyboardType = 'default',
  autoCapitalize = 'characters',
  onFocus,
  onBlur,
  onChangeText,
}: FieldInputProps) {
  return (
    <View style={styles.fieldWrap}>
      {(focused || value.length > 0) && (
        <Text style={[styles.floatingLabel, error && styles.errorText]}>{label}</Text>
      )}
      <TextInput
        style={[
          styles.input,
          focused && styles.inputFocused,
          error && styles.inputError,
        ]}
        placeholder={label}
        placeholderTextColor={error ? COLORS.error : COLORS.textSecondary}
        value={value}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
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
  flex: {
    flex: 1,
    backgroundColor: COLORS.screenBg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 36,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 10,
  },
  fieldWrap: {
    minHeight: 54,
    justifyContent: 'flex-end',
  },
  floatingLabel: {
    fontSize: 11,
    color: COLORS.primary,
    marginBottom: 2,
  },
  input: {
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.border,
    paddingVertical: 6,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  inputFocused: {
    borderBottomColor: COLORS.primary,
    borderBottomWidth: 2,
  },
  inputError: {
    borderBottomColor: COLORS.error,
    borderBottomWidth: 2,
  },
  helperText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  errorText: {
    color: COLORS.error,
  },
  dropdownRow: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 8,
  },
  dropdownBtn: {
    flex: 1,
    height: 44,
    backgroundColor: COLORS.primary,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    paddingHorizontal: 8,
  },
  dropdownBtnError: {
    backgroundColor: COLORS.error,
  },
  dropdownBtnText: {
    color: COLORS.onPrimary,
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  actionBtnDisabled: {
    backgroundColor: COLORS.disabledBg,
    elevation: 0,
  },
  actionBtnText: {
    color: COLORS.onPrimary,
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  actionBtnTextDisabled: {
    color: COLORS.disabledText,
  },
});
