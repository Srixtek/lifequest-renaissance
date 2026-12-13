import { Modal, Pressable, Text, View } from 'react-native';
import { Button } from '../../ui';
import { spacing, typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';
import { MasterpieceFilterChip } from '../MasterpieceFilterChip';
import type { JournalDayFilters } from '@/src/domain/services/journalDayAggregateService';
import { DEFAULT_JOURNAL_DAY_FILTERS } from '@/src/domain/services/journalDayAggregateService';

const FILTER_OPTS: { key: keyof JournalDayFilters; label: string }[] = [
  { key: 'includeTrackers', label: 'Habitudes' },
  { key: 'includeMissions', label: 'Objectifs' },
  { key: 'includeRoutines', label: 'Routines' },
  { key: 'includePoints', label: 'Étoiles' },
  { key: 'includeAchievements', label: 'Succès' },
  { key: 'includeNotes', label: 'Notes' },
  { key: 'includeCorrections', label: 'Corrections' },
];

type Props = {
  visible: boolean;
  filters: JournalDayFilters;
  activeCount: number;
  onChange: (filters: JournalDayFilters) => void;
  onClose: () => void;
};

export function JournalFiltersSheet({ visible, filters, activeCount, onChange, onClose }: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: semantic.surface.card,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      padding: spacing.md,
    },
    title: { ...typography.subtitle, fontWeight: '800', color: semantic.text.primary },
    sub: { ...typography.caption, color: semantic.text.secondary, marginVertical: spacing.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    row: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  }));

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>Filtres du journal</Text>
          <Text style={styles.sub}>{activeCount} filtre(s) actif(s)</Text>
          <View style={styles.chips}>
            {FILTER_OPTS.map(({ key, label }) => (
              <MasterpieceFilterChip
                key={key}
                label={label}
                selected={filters[key]}
                onPress={() => onChange({ ...filters, [key]: !filters[key] })}
                testID={`journal-filter-${key}`}
              />
            ))}
          </View>
          <View style={styles.row}>
            <Button label="Tout afficher" variant="secondary" onPress={() => onChange({ ...DEFAULT_JOURNAL_DAY_FILTERS })} />
            <Button label="Fermer" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}