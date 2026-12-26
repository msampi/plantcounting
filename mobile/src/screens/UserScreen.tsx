import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { CustomText } from '../components/CustomText';
import { DropdownModal, type DropdownOption } from '../components/DropdownModal';
import { FormField } from '../components/FormField';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';
import type { CropKey, UnitKey, UserProfile } from '../types/app';

interface UserScreenProps {
  strings: AppStrings;
  profile: UserProfile;
  onChangeProfile: (next: UserProfile) => void;
  onContinue: () => void;
}

interface ValidationErrors {
  campo?: boolean;
  lote?: boolean;
  cultivo?: boolean;
  unidades?: boolean;
  distEntreSurcosCM?: boolean;
}

export function UserScreen({ strings, profile, onChangeProfile, onContinue }: UserScreenProps) {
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

  const handleContinuePress = () => {
    const nextErrors: ValidationErrors = {};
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
    onContinue();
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
        <CustomText style={styles.group}>{strings.user.sectionPlot}</CustomText>
        <FormField
          label={strings.user.fieldHint}
          helper={strings.user.fieldHelper}
          value={profile.campo}
          error={!!errors.campo}
          focused={focusedField === 'campo'}
          onFocus={() => setFocusedField('campo')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => updateUpper('campo', t)}
        />

        <FormField
          label={strings.user.lotHint}
          helper={strings.user.lotHelper}
          value={profile.lote}
          error={!!errors.lote}
          focused={focusedField === 'lote'}
          onFocus={() => setFocusedField('lote')}
          onBlur={() => setFocusedField(null)}
          onChangeText={(t) => updateUpper('lote', t)}
        />

        <CustomText style={styles.group}>{strings.user.sectionMeasure}</CustomText>
        <View style={styles.dropdownRow}>
          <TouchableOpacity
            style={[styles.selectBtn, errors.cultivo && styles.selectBtnError]}
            onPress={() => setCropModalOpen(true)}
          >
            <CustomText style={styles.selectKicker}>{strings.user.cropDefault}</CustomText>
            <CustomText
              style={[styles.selectValue, !profile.cultivo && styles.selectPlaceholder]}
              numberOfLines={1}
            >
              {cropBtnText}
            </CustomText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.selectBtn, errors.unidades && styles.selectBtnError]}
            onPress={() => setUnitModalOpen(true)}
          >
            <CustomText style={styles.selectKicker}>{strings.user.unitsDefault}</CustomText>
            <CustomText
              style={[styles.selectValue, !profile.unidades && styles.selectPlaceholder]}
              numberOfLines={1}
            >
              {unitBtnText}
            </CustomText>
          </TouchableOpacity>
        </View>

        <FormField
          label={strings.user.furrowHint}
          helper={strings.user.furrowHelper}
          value={profile.distEntreSurcosCM}
          keyboardType="number-pad"
          error={!!errors.distEntreSurcosCM}
          focused={focusedField === 'surco'}
          autoCapitalize="none"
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
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.continueBtn} onPress={handleContinuePress}>
          <CustomText style={styles.continueBtnText}>{strings.user.continue}</CustomText>
        </TouchableOpacity>
      </View>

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
    paddingBottom: 16,
  },
  group: {
    marginTop: 16,
    marginBottom: 8,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  dropdownRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  selectBtn: {
    flex: 1,
    minHeight: 56,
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
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  selectValue: {
    marginTop: 1,
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  selectPlaceholder: {
    color: '#8B998F',
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  continueBtn: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  continueBtnText: {
    color: COLORS.greenInk,
    fontSize: 16,
    fontWeight: '600',
  },
});
