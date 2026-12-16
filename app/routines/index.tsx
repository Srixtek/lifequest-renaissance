import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Body, Button, Field, TabScrollView } from '@/src/design-system/ui';
import { spacing, typography, useColors, useThemedStyles } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import * as routinesRepo from '@/src/data/db/repositories/lifestyleRoutinesRepo';
import {
  createRoutine,
  duplicateRoutine,
  getRoutineStats,
  setRoutineStatus,
  weekdayMaskForDays,
} from '@/src/domain/services/lifestyleRoutineService';
import { LifestyleRoutinesPanel } from '@/src/design-system/LifestyleRoutinesPanel';

export default function RoutinesScreen() {
  const styles = useThemedStyles((colors) => ({
    card: {
      padding: spacing.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      marginTop: spacing.sm,
    },
    title: { ...typography.subtitle, color: colors.ink },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
    link: { ...typography.caption, color: colors.ember, fontWeight: '700' },
  }));
  const colors = useColors();
  const router = useRouter();
  const [routines, setRoutines] = useState<routinesRepo.LifestyleRoutineRow[]>([]);
  const [stats, setStats] = useState({ completed: 0, active: 0 });
  const [name, setName] = useState('');
  const [stepTitle, setStepTitle] = useState('');

  const load = useCallback(async () => {
    const db = await getDb();
    setRoutines(await routinesRepo.listRoutines(db));
    setStats(await getRoutineStats(db));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createQuick = async () => {
    if (!name.trim() || !stepTitle.trim()) return;
    const db = await getDb();
    await createRoutine(db, {
      name: name.trim(),
      icon: '☀️',
      color: colors.success,
      weekdaysMask: weekdayMaskForDays([0, 1, 2, 3, 4, 5, 6]),
      steps: [{ stepType: 'confirm', title: stepTitle.trim() }],
    });
    setName('');
    setStepTitle('');
    await load();
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Routines', headerShown: true }} />
      <TabScrollView safeTop>
        <Body muted>
          Routines personnelles — {stats.active} actives, {stats.completed} réalisations enregistrées.
        </Body>
        <Text style={{ marginTop: spacing.md, fontWeight: '700', color: colors.ink }}>Aujourd&apos;hui</Text>
        <LifestyleRoutinesPanel />

        <Text style={{ marginTop: spacing.lg, fontWeight: '700', color: colors.ink }}>Créer une routine</Text>
        <Field value={name} onChangeText={setName} placeholder="Nom (ex. Matin)" />
        <Field value={stepTitle} onChangeText={setStepTitle} placeholder="Première étape" />
        <Button label="Créer" onPress={() => void createQuick()} compact />

        <Text style={{ marginTop: spacing.lg, fontWeight: '700', color: colors.ink }}>Toutes</Text>
        {routines.map((r) => (
          <View key={r.id} style={styles.card}>
            <Text style={styles.title}>
              {r.icon} {r.name}
              {r.status === 'paused' ? ' (pause)' : ''}
            </Text>
            <Body muted>{r.description ?? 'Sans description'}</Body>
            <View style={styles.actions}>
              <Pressable onPress={() => router.push(`/routines/${r.id}`)}>
                <Text style={styles.link}>Éditer</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void (async () => {
                    const db = await getDb();
                    await duplicateRoutine(db, r.id);
                    await load();
                  })();
                }}
              >
                <Text style={styles.link}>Dupliquer</Text>
              </Pressable>
              {r.status !== 'paused' ? (
                <Pressable
                  onPress={() => {
                    void (async () => {
                      const db = await getDb();
                      await setRoutineStatus(db, r.id, 'paused');
                      await load();
                    })();
                  }}
                >
                  <Text style={styles.link}>Pause</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    void (async () => {
                      const db = await getDb();
                      await setRoutineStatus(db, r.id, 'active');
                      await load();
                    })();
                  }}
                >
                  <Text style={styles.link}>Reprendre</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => {
                  void (async () => {
                    const db = await getDb();
                    await setRoutineStatus(db, r.id, 'archived');
                    await load();
                  })();
                }}
              >
                <Text style={styles.link}>Archiver</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <Button label="Retour accueil" onPress={() => router.back()} compact />
      </TabScrollView>
    </>
  );
}