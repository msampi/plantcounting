import React from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { CustomText } from '../components/CustomText';
import type { AppStrings } from '../i18n/strings';
import { COLORS } from '../theme/colors';
import type { CountRecord, Language } from '../types/app';

interface HomeScreenProps {
  strings: AppStrings;
  language: Language;
  counts: CountRecord[];
  onNewCount: () => void;
  onOpenCount: (record: CountRecord) => void;
}

function formatCountDate(iso: string, language: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString(language === 'es' ? 'es-AR' : 'en-US');
}

function formatCountTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function HomeScreen({
  strings,
  language,
  counts,
  onNewCount,
  onOpenCount,
}: HomeScreenProps) {
  return (
    <View style={styles.root}>
      <CustomText style={styles.heading}>{strings.home.title}</CustomText>
      <FlatList
        style={styles.listArea}
        data={counts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={counts.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <CustomText style={styles.emptyTitle}>{strings.home.emptyTitle}</CustomText>
            <CustomText style={styles.emptyBody}>{strings.home.emptyBody}</CustomText>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityHint={strings.home.openData}
            style={styles.card}
            onPress={() => onOpenCount(item)}
          >
            <View style={styles.cardMain}>
              <CustomText style={styles.fieldName} numberOfLines={1}>
                {item.campo}
              </CustomText>
              <CustomText style={styles.meta} numberOfLines={1}>
                {strings.home.lotLabel(item.lote)} · {strings.user.crops[item.cultivo]}
              </CustomText>
            </View>
            <View style={styles.when}>
              <CustomText style={styles.date}>{formatCountDate(item.fecha, language)}</CustomText>
              <CustomText style={styles.time}>{formatCountTime(item.fecha)}</CustomText>
            </View>
          </TouchableOpacity>
        )}
      />
      <View style={styles.footer}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={strings.home.newCount}
          style={styles.primaryBtn}
          onPress={onNewCount}
        >
          <CustomText style={styles.primaryBtnText}>{strings.home.newCount}</CustomText>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.screenBg,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  heading: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  listArea: {
    flex: 1,
  },
  list: {
    paddingBottom: 16,
    gap: 10,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  emptyBody: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 21,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  card: {
    minHeight: 72,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardMain: {
    flex: 1,
  },
  fieldName: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  meta: {
    marginTop: 4,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  when: {
    alignItems: 'flex-end',
  },
  date: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.greenInk,
  },
  time: {
    marginTop: 4,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  footer: {
    paddingTop: 12,
    paddingBottom: 16,
  },
  primaryBtn: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: {
    color: COLORS.greenInk,
    fontSize: 16,
    fontWeight: '600',
  },
});
