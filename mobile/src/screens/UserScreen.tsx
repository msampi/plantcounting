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

  const cropBtnText = profile.cultivo ? strings.user.crops[profile.cultivo] : '—';
  const unitBtnText = profile.unidades ? strings.user.units[profile.unidades] : '—';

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
        <Text style={styles.group}>{strings.user.sectionOperator}</Text>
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

        <Text style={styles.group}>{strings.user.sectionPlot}</Text>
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

        <Text style={styles.group}>{strings.user.sectionMeasure}</Text>
        <View style={styles.dropdownRow}>
          <TouchableOpacity
            style={[styles.selectBtn, errors.cultivo && styles.selectBtnError]}
            onPress={() => setCropModalOpen(true)}
          >
            <Text style={styles.selectKicker}>{strings.user.cropDefault}</Text>
            <Text
              style={[styles.selectValue, !profile.cultivo && styles.selectPlaceholder]}
              numberOfLines={1}
            >
              {cropBtnText}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectBtn, errors.unidades && styles.selectBtnError]}
            onPress={() => setUnitModalOpen(true)}
          >
            <Text style={styles.selectKicker}>{strings.user.unitsDefault}</Text>
            <Text
              style={[styles.selectValue, !profile.unidades && styles.selectPlaceholder]}
              numberOfLines={1}
            >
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

        <Text style={styles.group}>{strings.user.sectionContact}</Text>
        <FieldInput
          label={strings.user.phoneHint}
          optional={strings.user.optional}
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
          optional={strings.user.optional}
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
          <TouchableOpacity
            style={[styles.actionBtn, isValidated && styles.actionBtnQuiet]}
            onPress={handleValidatePress}
          >
            <Text style={[styles.actionBtnText, isValidated && styles.actionBtnQuietText]}>
              {isValidated ? strings.user.validated : strings.user.validate}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtnLine, canGenerateReport && styles.actionBtn]}
            disabled={!canGenerateReport}
            onPress={onGenerateReport}
          >
            <Text style={[styles.actionBtnLineText, canGenerateReport && styles.actionBtnText]}>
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
  optional?: string;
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
  optional,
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
      <Text style={[styles.fieldLabel, error && styles.errorText]}>
        {label}
        {optional ? <Text style={styles.optional}> {optional}</Text> : null}
      </Text>
      <TextInput
        style={[
          styles.input,
          focused && styles.inputFocused,
          error && styles.inputError,
        ]}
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
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 28,
  },
  group: {
    marginTop: 16,
    marginBottom: 8,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  fieldWrap: {
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#3D4F44',
    marginBottom: 4,
  },
  optional: {
    fontWeight: '400',
    color: '#8B998F',
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 15,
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
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  errorText: {
    color: COLORS.error,
  },
  dropdownRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  selectBtn: {
    flex: 1,
    minHeight: 52,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  selectBtnError: {
    borderColor: COLORS.error,
    borderWidth: 1.5,
  },
  selectKicker: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  selectValue: {
    marginTop: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  selectPlaceholder: {
    color: '#8B998F',
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnQuiet: {
    backgroundColor: COLORS.greenSoft,
  },
  actionBtnLine: {
    flex: 1,
    height: 48,
    backgroundColor: '#F7F8F6',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E4EBE4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnText: {
    color: COLORS.onPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  actionBtnQuietText: {
    color: COLORS.greenInk,
  },
  actionBtnLineText: {
    color: COLORS.disabledText,
    fontSize: 14,
    fontWeight: '600',
  },
});
