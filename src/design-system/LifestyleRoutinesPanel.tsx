import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Button, SecondaryLink } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { useAppStore } from '../state/appStore';
import {
  applyRoutineAutoProofs,
  completeRoutineStep,
  getOrStartRun,
  listTodayRoutines,
  tryCompleteRoutine,
} from '../domain/services/lifestyleRoutineService';

export function LifestyleRoutinesPanel({ compact = false }: { compact?: boolean }) {
  const styles = useThemedStyles((colors) => ({
    card: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
      padding: spacing.sm,
      marginTop: spacing.xs,
    },
    title: { ...typography.subtitle, color: colors.ink, fontSize: compact ? 14 : 16 },
    step: { ...typography.caption, color: colors.muted, marginTop: 4 },
    stepDone: { color: colors.success },
  }));
  const router = useRouter();
  const today = useAppStore((s) => s.today);
  const refresh = useAppStore((s) => s.refresh);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listTodayRoutines>>>([]);

  const load = useCallback(async () => {
    if (!today) return;
    const db = await getDb();
    const wd = new Date(`${today}T12:00:00`).getDay();
    const weekdayIndex = wd === 0 ? 6 : wd - 1;
    await applyRoutineAutoProofs(db, today, weekdayIndex);
    setRows(await listTodayRoutines(db, today, weekdayIndex));
  }, [today]);

  useEffect(() => {
    void load();
  }, [load]);

  const [stepMsg, setStepMsg] = useState<string | null>(null);

  const toggleStep = async (
    routineId: string,
    stepId: string,
    step: (typeof rows)[number]['steps'][number],
  ) => {
    if (!today) return;
    const db = await getDb();
    const run = await getOrStartRun(db, routineId, today);
    const r = await completeRoutineStep(db, run.id, stepId, { localDate: today, step });
    if (!r.ok) {
      setStepMsg(r.message);
      return;
    }
    setStepMsg(null);
    await tryCompleteRoutine(db, run.id, routineId);
    await refresh();
    await load();
  };

  if (rows.length === 0) {
    return (
      <View>
        <Body muted>Aucune routine prévue aujourd&apos;hui.</Body>
        <SecondaryLink label="Gérer les routines" onPress={() => router.push('/routines')} />
      </View>
    );
  }

  return (
    <View>
      {rows.map(({ routine, steps, doneStepIds }) => (
        <View key={routine.id} style={styles.card}>
          <Text style={styles.title}>
            {routine.icon} {routine.name}
          </Text>
          {steps.map((s) => {
            const done = doneStepIds.has(s.id);
            return (
              <Pressable
                key={s.id}
                onPress={() => void toggleStep(routine.id, s.id, s)}
                accessibilityRole="checkbox"
              >
                <Text style={[styles.step, done && styles.stepDone]}>
                  {done ? '✓ ' : '○ '}
                  {s.stepType === 'confirm' ? '' : `[${s.stepType}] `}
                  {s.title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
      {stepMsg ? <Body muted>{stepMsg}</Body> : null}
      {!compact ? <SecondaryLink label="Toutes les routines" onPress={() => router.push('/routines')} /> : null}
    </View>
  );
}