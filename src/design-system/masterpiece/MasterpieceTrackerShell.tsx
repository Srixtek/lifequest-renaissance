import type { ReactNode } from 'react';
import { View } from 'react-native';
import { MasterpieceSectionHeader } from './MasterpieceSectionHeader';
import { HabitCategoryIcon } from '../HabitCategoryIcon';
import { spacing } from '../theme';
import type { HabitCategoryId } from '../../domain/models/types';

type Props = {
  title: string;
  subtitle?: string;
  categoryId: HabitCategoryId;
  accentColor: string;
  children: ReactNode;
};

/** Enveloppe visuelle commune des 7 trackers Lifestyle (M3). */
export function MasterpieceTrackerShell({ title, subtitle, categoryId, accentColor, children }: Props) {
  return (
    <View style={{ marginBottom: spacing.md }} testID={`habit-tracker-${categoryId}`}>
      <View style={{ borderLeftWidth: 3, borderLeftColor: accentColor, paddingLeft: spacing.sm }}>
        <MasterpieceSectionHeader
          title={title}
          subtitle={subtitle ?? 'Suivi dédié · données locales'}
          trailing={<HabitCategoryIcon categoryId={categoryId} size={28} color={accentColor} />}
        />
      </View>
      {children}
    </View>
  );
}