import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Chip, TabScrollView } from '@/src/design-system/ui';
import { MasterpieceField } from '@/src/design-system/masterpiece/MasterpieceField';
import { TabWalletTitleBar } from '@/src/design-system/ux/TabWalletTitleBar';
import { spacing, useThemedStyles } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import { addJournalEntry } from '@/src/domain/services/toolsService';
import { flushLifestyleAchievementEvaluation } from '@/src/domain/services/lifestyleAchievementEvalSchedule';
import { useAppStore } from '@/src/state/appStore';
import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import {
  aggregateJournalDay,
  DEFAULT_JOURNAL_DAY_FILTERS,
  type JournalDayEntry,
  type JournalDayFilters,
} from '@/src/domain/services/journalDayAggregateService';
import { addDays } from '@/src/domain/rules/dates';
import { WeekCalendar } from '@/src/design-system/WeekCalendar';
import { MasterpieceSectionHeader } from '@/src/design-system/masterpiece/MasterpieceSectionHeader';
import { MasterpieceCard } from '@/src/design-system/masterpiece/MasterpieceCard';
import { MasterpieceFilterChip } from '@/src/design-system/masterpiece/MasterpieceFilterChip';
import { useMasterpieceSemanticTokens } from '@/src/design-system/masterpiece/semanticTokens';
import { BookOpen } from 'lucide-react-native';

const JOURNAL_FILTERS: { key: keyof JournalDayFilters; label: string }[] = [
  { key: 'includeTrackers', label: 'Activités' },
  { key: 'includeMissions', label: 'Missions' },
  { key: 'includeRoutines', label: 'Routines' },
  { key: 'includePoints', label: 'Points' },
  { key: 'includeCorrections', label: 'Corrections' },
  { key: 'includeAchievements', label: 'Succès' },
  { key: 'includeNotes', label: 'Notes' },
];

export default function JournalTabScreen() {
  const today = useAppStore((s) => s.today);
  const recoveryBlocked = useAppStore((s) => s.recoveryBlocked);
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles((colors) => ({
    row: {
      marginTop: spacing.sm,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: LIFESTYLE_PRODUCT ? semantic.border.subtle : colors.line,
      backgroundColor: LIFESTYLE_PRODUCT ? semantic.surface.card : undefined,
    },
    title: { color: LIFESTYLE_PRODUCT ? semantic.text.primary : colors.ink, fontWeight: '600' },
    detail: { color: LIFESTYLE_PRODUCT ? semantic.text.secondary : colors.muted, marginTop: 4 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginVertical: spacing.sm },
    navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: spacing.sm },
    navBtn: {
      color: LIFESTYLE_PRODUCT ? semantic.accent.interactive : colors.ember,
      fontWeight: '700',
    },
    dayLabel: { color: LIFESTYLE_PRODUCT ? semantic.text.primary : colors.ink, fontWeight: '700' },
  }));

  const [body, setBody] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const bodyDraftRef = useRef('');
  const journalInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [viewDate, setViewDate] = useState(today);
  const [search, setSearch] = useState('');
  const [dayEntries, setDayEntries] = useState<JournalDayEntry[]>([]);
  const [filters, setFilters] = useState<JournalDayFilters>(DEFAULT_JOURNAL_DAY_FILTERS);

  useEffect(() => {
    setViewDate(today);
  }, [today]);

  const reload = useCallback(async () => {
    if (!LIFESTYLE_PRODUCT || !viewDate) return;
    const db = await getDb();
    setDayEntries(await aggregateJournalDay(db, viewDate, filters));
  }, [viewDate, filters]);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = q
      ? dayEntries.filter(
          (e) => e.title.toLowerCase().includes(q) || (e.detail ?? '').toLowerCase().includes(q),
        )
      : dayEntries;
    return [...base].sort((a, b) => {
      const ta = a.at ? Date.parse(a.at) : 0;
      const tb = b.at ? Date.parse(b.at) : 0;
      if (ta !== tb) return tb - ta;
      return a.title.localeCompare(b.title, 'fr');
    });
  }, [dayEntries, search]);

  const [weekActivity, setWeekActivity] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!LIFESTYLE_PRODUCT || !viewDate) return;
    let cancelled = false;
    void (async () => {
      const db = await getDb();
      const activity: Record<string, number> = {};
      for (let i = -3; i <= 3; i += 1) {
        const d = addDays(viewDate, i);
        const entries = await aggregateJournalDay(db, d, filters);
        activity[d] = entries.length;
      }
      if (!cancelled) setWeekActivity(activity);
    })();
    return () => {
      cancelled = true;
    };
  }, [viewDate, filters]);

  return (
    <TabScrollView header={<TabWalletTitleBar title="Journal" />}>
      {LIFESTYLE_PRODUCT ? (
        <>
          <WeekCalendar
            today={today}
            selectedDate={viewDate}
            onSelectDate={setViewDate}
            activityByDate={weekActivity}
          />
          <View style={styles.navRow}>
            <Pressable accessibilityRole="button" onPress={() => setViewDate(today)}>
              <Text style={styles.navBtn}>Aujourd’hui</Text>
            </Pressable>
            <Text style={styles.dayLabel}>{viewDate}</Text>
            <Pressable accessibilityRole="button" onPress={() => setViewDate((d) => addDays(d, -7))}>
              <Text style={styles.navBtn}>−7 j</Text>
            </Pressable>
          </View>
          <MasterpieceField value={search} onChangeText={setSearch} placeholder="Rechercher dans la journée…" />
          <View style={styles.chipRow}>
            {JOURNAL_FILTERS.map(({ key, label }) =>
              LIFESTYLE_PRODUCT ? (
                <MasterpieceFilterChip
                  key={key}
                  label={label}
                  selected={filters[key]}
                  onPress={() => toggleFilter(key)}
                  testID={`journal-filter-${key}`}
                />
              ) : (
                <Chip key={key} label={label} selected={filters[key]} onPress={() => toggleFilter(key)} />
              ),
            )}
          </View>
          {filtered.length === 0 ? (
            <Body muted>Rien à afficher pour cette journée et ces filtres.</Body>
          ) : (
            filtered.map((e) => (
              <View key={e.id} style={styles.row}>
                <Text style={styles.title}>{e.title}</Text>
                {e.detail ? <Text style={styles.detail}>{e.detail}</Text> : null}
                {e.at ? <Text style={styles.detail}>{new Date(e.at).toLocaleTimeString('fr-FR')}</Text> : null}
              </View>
            ))
          )}
          <View style={{ height: spacing.lg }} />
        </>
      ) : (
        <Body muted>Chronologie Lifestyle : onglet actif uniquement en produit Lifestyle.</Body>
      )}

      <MasterpieceSectionHeader title="Notes du jour" subtitle="Facultatif — données locales" icon={BookOpen} />
      <MasterpieceCard>
      <MasterpieceField
        nativeInputRef={journalInputRef}
        value={body}
        onChangeText={(t) => {
          setBody(t);
          bodyDraftRef.current = t;
        }}
        placeholder="Ce qui s'est passé…"
        testID="lifestyle-journal-body"
        multiline
        style={{ minHeight: 140, textAlignVertical: 'top' }}
      />
      <Button
        label="Enregistrer"
        testID="lifestyle-journal-save"
        onPress={async () => {
          if (recoveryBlocked) {
            setMsg('Écriture bloquée — journal de restauration illisible.');
            return;
          }
          journalInputRef.current?.blur();
          await new Promise((resolve) => setTimeout(resolve, 200));
          const text = (body.trim() || bodyDraftRef.current.trim());
          if (!text) return;
          const db = await getDb();
          await addJournalEntry(db, viewDate, text, null);
          try {
            await flushLifestyleAchievementEvaluation(db);
            await useAppStore.getState().refresh();
          } catch (err) {
            console.warn('[journal] post-save sync', err);
          }
          setBody('');
          setMsg('Entrée enregistrée.');
          await reload();
        }}
      />
      {msg ? (
        <Body muted testID="lifestyle-journal-save-ack">
          {msg}
        </Body>
      ) : null}
      </MasterpieceCard>
    </TabScrollView>
  );
}