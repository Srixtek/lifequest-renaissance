import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Chip, Field, TabScrollView } from '@/src/design-system/ui';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { spacing, useThemedStyles } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import { addJournalEntry } from '@/src/domain/services/toolsService';
import { useAppStore } from '@/src/state/appStore';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import {
  aggregateJournalDay,
  type JournalDayEntry,
  type JournalDayFilters,
} from '@/src/domain/services/journalDayAggregateService';

export default function JournalTabScreen() {
  const today = useAppStore((s) => s.today);
  const recoveryBlocked = useAppStore((s) => s.recoveryBlocked);
  const styles = useThemedStyles((colors) => ({
    row: { marginTop: spacing.sm, padding: spacing.sm, borderRadius: 10, borderWidth: 1, borderColor: colors.line },
    title: { color: colors.ink, fontWeight: '600' },
    detail: { color: colors.muted, marginTop: 4 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginVertical: spacing.sm },
  }));

  const [body, setBody] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [dayEntries, setDayEntries] = useState<JournalDayEntry[]>([]);
  const [filters, setFilters] = useState<JournalDayFilters>({
    includeTrackers: true,
    includePoints: true,
    includeAchievements: true,
    includeNotes: true,
  });

  const reload = useCallback(async () => {
    if (!LIFESTYLE_PRODUCT || !today) return;
    const db = await getDb();
    setDayEntries(await aggregateJournalDay(db, today, filters));
  }, [today, filters]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  const toggleFilter = (key: keyof JournalDayFilters) => {
    setFilters((f) => ({ ...f, [key]: !f[key] }));
  };

  return (
    <TabScrollView header={<TabWalletTitleBar title="Journal" />}>
      <Body muted>
        Journée du {today} — activités, points et notes (lecture depuis les services existants, sans doublon SQLite).
      </Body>

      {LIFESTYLE_PRODUCT ? (
        <>
          <View style={styles.chipRow}>
            <Chip label="Activités" selected={filters.includeTrackers} onPress={() => toggleFilter('includeTrackers')} />
            <Chip label="Points" selected={filters.includePoints} onPress={() => toggleFilter('includePoints')} />
            <Chip label="Succès" selected={filters.includeAchievements} onPress={() => toggleFilter('includeAchievements')} />
            <Chip label="Notes" selected={filters.includeNotes} onPress={() => toggleFilter('includeNotes')} />
          </View>
          {dayEntries.length === 0 ? (
            <Body muted>Rien à afficher pour ces filtres.</Body>
          ) : (
            dayEntries.map((e) => (
              <View key={e.id} style={styles.row}>
                <Text style={styles.title}>{e.title}</Text>
                {e.detail ? <Text style={styles.detail}>{e.detail}</Text> : null}
              </View>
            ))
          )}
          <View style={{ height: spacing.lg }} />
        </>
      ) : null}

      <Body muted>Facultatif. Tes notes restent sur cet appareil.</Body>
      <View style={{ height: spacing.md }} />
      <Field
        value={body}
        onChangeText={setBody}
        placeholder="Ce qui s'est passé…"
        multiline
        style={{ minHeight: 140, textAlignVertical: 'top' }}
      />
      <Button
        label="Enregistrer"
        onPress={async () => {
          if (recoveryBlocked) {
            setMsg('Écriture bloquée — journal de restauration illisible.');
            return;
          }
          if (!body.trim()) return;
          const db = await getDb();
          await addJournalEntry(db, today, body.trim(), null);
          setBody('');
          setMsg('Entrée enregistrée.');
          await reload();
        }}
      />
      {msg ? <Body muted>{msg}</Body> : null}
    </TabScrollView>
  );
}