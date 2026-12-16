import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Body, Button, Field, TabScrollView } from '@/src/design-system/ui';
import { spacing, typography, useColors, useThemedStyles } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import * as routinesRepo from '@/src/data/db/repositories/lifestyleRoutinesRepo';
import {
  updateRoutine,
  weekdayMaskForDays,
  type RoutineStepInput,
} from '@/src/domain/services/lifestyleRoutineService';
import type { RoutineStepType } from '@/src/data/db/repositories/lifestyleRoutinesRepo';

const STEP_TYPES: Array<{ id: RoutineStepType; label: string }> = [
  { id: 'confirm', label: 'Confirmation' },
  { id: 'habit_link', label: 'Habitude' },
  { id: 'quantity', label: 'Quantité' },
  { id: 'chrono', label: 'Chrono' },
  { id: 'personal_goal', label: 'Objectif perso' },
];

const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export default function RoutineEditorScreen() {
  const { routineId } = useLocalSearchParams<{ routineId: string }>();
  const styles = useThemedStyles((colors) => ({
    card: {
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      marginTop: spacing.sm,
    },
    stepRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
    title: { ...typography.subtitle, color: colors.ink },
    link: { ...typography.caption, color: colors.ember, fontWeight: '700' },
  }));
  const colors = useColors();
  const router = useRouter();
  const [routine, setRoutine] = useState<routinesRepo.LifestyleRoutineRow | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('☀️');
  const [description, setDescription] = useState('');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [steps, setSteps] = useState<RoutineStepInput[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!routineId || Array.isArray(routineId)) return;
    const db = await getDb();
    const row = await routinesRepo.getRoutine(db, routineId);
    if (!row) {
      setMsg('Routine introuvable.');
      return;
    }
    const st = await routinesRepo.listSteps(db, routineId);
    setRoutine(row);
    setName(row.name);
    setIcon(row.icon);
    setDescription(row.description ?? '');
    const active: number[] = [];
    for (let i = 0; i < 7; i += 1) {
      if ((row.weekdaysMask & (1 << i)) !== 0) active.push(i);
    }
    setDays(active.length ? active : [0, 1, 2, 3, 4, 5, 6]);
    setSteps(
      st.map((s) => ({
        id: s.id,
        stepType: s.stepType,
        title: s.title,
        payload: JSON.parse(s.payloadJson) as Record<string, unknown>,
      })),
    );
  }, [routineId]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleDay = (d: number) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  const moveStep = (index: number, dir: -1 | 1) => {
    setSteps((prev) => {
      const next = [...prev];
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[index], next[j]] = [next[j]!, next[index]!];
      return next;
    });
  };

  const save = async () => {
    if (!routine || !name.trim()) return;
    const db = await getDb();
    await updateRoutine(db, routine.id, {
      name: name.trim(),
      icon: icon.trim() || '☀️',
      color: routine.color,
      description: description.trim() || null,
      weekdaysMask: weekdayMaskForDays(days),
      steps: steps.map((s) => ({
        id: s.id,
        stepType: s.stepType,
        title: s.title.trim() || 'Étape',
        payload: s.payload,
      })),
    });
    setMsg('Routine enregistrée — historique des runs conservé sur les étapes inchangées.');
    await load();
  };

  const addStep = () => {
    setSteps((prev) => [...prev, { stepType: 'confirm', title: 'Nouvelle étape' }]);
  };

  if (!routine && !msg) {
    return (
      <>
        <Stack.Screen options={{ title: 'Éditeur routine' }} />
        <TabScrollView safeTop>
          <Body muted>Chargement…</Body>
        </TabScrollView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: routine ? `Éditer — ${routine.name}` : 'Routine' }} />
      <TabScrollView safeTop>
        {msg ? <Body muted>{msg}</Body> : null}
        {routine ? (
          <>
            <Field value={name} onChangeText={setName} placeholder="Nom" />
            <Field value={icon} onChangeText={setIcon} placeholder="Icône" />
            <Field value={description} onChangeText={setDescription} placeholder="Description" />
            <Text style={styles.title}>Jours actifs</Text>
            <View style={styles.stepRow}>
              {WEEKDAY_LABELS.map((label, i) => (
                <Pressable key={label} onPress={() => toggleDay(i)}>
                  <Text style={[styles.link, { color: days.includes(i) ? colors.success : colors.muted }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.title}>Étapes (ordre)</Text>
            {steps.map((s, i) => (
              <View key={s.id ?? `new-${i}`} style={styles.card}>
                <Field
                  value={s.title}
                  onChangeText={(t) =>
                    setSteps((prev) => prev.map((x, j) => (j === i ? { ...x, title: t } : x)))
                  }
                  placeholder="Titre de l'étape"
                />
                <View style={styles.stepRow}>
                  {STEP_TYPES.map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() =>
                        setSteps((prev) => prev.map((x, j) => (j === i ? { ...x, stepType: t.id } : x)))
                      }
                    >
                      <Text style={[styles.link, s.stepType === t.id && { color: colors.success }]}>{t.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.stepRow}>
                  <Pressable onPress={() => moveStep(i, -1)}>
                    <Text style={styles.link}>Monter</Text>
                  </Pressable>
                  <Pressable onPress={() => moveStep(i, 1)}>
                    <Text style={styles.link}>Descendre</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setSteps((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <Text style={styles.link}>Supprimer</Text>
                  </Pressable>
                </View>
              </View>
            ))}
            <Button label="Ajouter une étape" variant="secondary" onPress={addStep} compact />
            <Button label="Enregistrer" onPress={() => void save()} />
            <Button label="Retour" variant="ghost" onPress={() => router.back()} compact />
          </>
        ) : null}
      </TabScrollView>
    </>
  );
}