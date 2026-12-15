import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Body, Button, Chip } from './ui';
import { MasterpieceField } from './masterpiece/MasterpieceField';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { Field } from './ui';
import { colors, spacing, typography } from './theme';
import { getDb } from '@/src/data/db/client';
import { HABIT_CATEGORY_BY_ID, HABIT_CATEGORY_PICKER } from '@/src/data/content/habitCategories';
import { GOAL_KIND_LABELS } from '@/src/data/content/goalTemplates';
import { createCustomGoal } from '@/src/domain/services/goalCreationService';
import { kindRequiresNumericTarget } from '@/src/domain/rules/trackingStatus';
import { customCreationTargetPlaceholder } from '@/src/domain/content/habitPresentation';
import type { GoalKind, GoalTier, HabitCategoryId } from '@/src/domain/models/types';
import type { CustomGoalFrequency } from '@/src/domain/services/customGoalSchedule';
import { friendlyDbError } from '@/src/utils/dbErrors';

const CUSTOM_KINDS: GoalKind[] = ['habit', 'abstinence', 'limit', 'reduce', 'duration', 'quantity'];
const TIERS: Array<{ id: GoalTier; label: string }> = [
  { id: 'minimal', label: 'Douce' },
  { id: 'normal', label: 'Normale' },
  { id: 'ambitieux', label: 'Ambitieuse' },
];
const FREQUENCIES: Array<{ id: CustomGoalFrequency; label: string }> = [
  { id: 'daily', label: 'Quotidien' },
  { id: 'weekly', label: 'Hebdomadaire' },
];

type Props = {
  onCreated: () => Promise<void>;
  testID?: string;
};

export function CustomHabitForm({ onCreated, testID = 'habit-custom-form' }: Props) {
  const [title, setTitle] = useState('');
  const [icon, setIcon] = useState('✨');
  const [categoryId, setCategoryId] = useState<HabitCategoryId>('divers');
  const [kind, setKind] = useState<GoalKind>('habit');
  const [unit, setUnit] = useState('');
  const [target, setTarget] = useState('');
  const [tier, setTier] = useState<GoalTier>('normal');
  const [frequency, setFrequency] = useState<CustomGoalFrequency>('daily');
  const [weeklyTarget, setWeeklyTarget] = useState('2');
  const [startLocal, setStartLocal] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const lock = useRef(false);

  const submit = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const db = await getDb();
      const cat = HABIT_CATEGORY_BY_ID[categoryId];
      const weeklyCount =
        frequency === 'weekly' && kind === 'habit' ? Number.parseInt(weeklyTarget, 10) : null;
      const r = await createCustomGoal(db, {
        title,
        kind,
        unit,
        targetRaw: kindRequiresNumericTarget(kind) ? target : '',
        tier,
        categoryId,
        frequency: kind === 'habit' ? frequency : 'daily',
        weeklyTargetCount: weeklyCount,
        startLocal: startLocal.trim() || null,
        presentation: {
          icon: icon.trim() || cat.symbol,
          accentColor: cat.color,
        },
      });
      if (!r.ok) {
        setFeedback({ text: r.error, ok: false });
        return;
      }
      setTitle('');
      setUnit('');
      setTarget('');
      setStartLocal('');
      await onCreated();
      setFeedback({
        text: `« ${r.title} » ajoutée dans ${HABIT_CATEGORY_BY_ID[r.categoryId].label}.`,
        ok: true,
      });
    } catch (err) {
      setFeedback({ text: friendlyDbError(err), ok: false });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const Input = LIFESTYLE_PRODUCT ? MasterpieceField : Field;

  return (
    <View testID={testID}>
      <Input value={title} onChangeText={setTitle} placeholder="Nom de l'habitude" accessibilityLabel="Nom" />
      <Input
        value={icon}
        onChangeText={setIcon}
        placeholder="Icône (emoji)"
        accessibilityLabel="Icône"
        maxLength={4}
      />

      <Text style={styles.label}>Catégorie</Text>
      <View style={styles.row}>
        {HABIT_CATEGORY_PICKER.map((c) => (
          <Chip
            key={c.id}
            label={`${c.symbol} ${c.label}`}
            selected={categoryId === c.id}
            onPress={() => setCategoryId(c.id)}
          />
        ))}
      </View>

      <Text style={styles.label}>Type de suivi</Text>
      <View style={styles.row}>
        {CUSTOM_KINDS.map((k) => (
          <Chip
            key={k}
            label={GOAL_KIND_LABELS[k]}
            selected={kind === k}
            onPress={() => {
              setKind(k);
              if (!kindRequiresNumericTarget(k)) setTarget('');
              if (k !== 'habit') setFrequency('daily');
            }}
          />
        ))}
      </View>

      {kind === 'habit' ? (
        <>
          <Text style={styles.label}>Fréquence</Text>
          <View style={styles.row}>
            {FREQUENCIES.map((f) => (
              <Chip key={f.id} label={f.label} selected={frequency === f.id} onPress={() => setFrequency(f.id)} />
            ))}
          </View>
          {frequency === 'weekly' ? (
            <Input
              value={weeklyTarget}
              onChangeText={setWeeklyTarget}
              placeholder="Objectif / semaine (1–7)"
              keyboardType="number-pad"
              accessibilityLabel="Cible hebdomadaire"
            />
          ) : null}
        </>
      ) : null}

      <Input value={unit} onChangeText={setUnit} placeholder="Unité (facultatif)" accessibilityLabel="Unité" />
      {kindRequiresNumericTarget(kind) ? (
        <Input
          value={target}
          onChangeText={setTarget}
          placeholder={customCreationTargetPlaceholder(kind)}
          keyboardType="decimal-pad"
          accessibilityLabel="Objectif"
        />
      ) : (
        <Body muted>Pas d&apos;objectif chiffré pour ce type — validation binaire ou journalière.</Body>
      )}

      <Input
        value={startLocal}
        onChangeText={setStartLocal}
        placeholder="Début (AAAA-MM-JJ, facultatif)"
        accessibilityLabel="Date de début"
      />

      <Body muted>
        Chrono persistant : objectif personnel (onglet Objectifs). Fréquence fine (jours précis) : hebdo uniquement côté moteur.
      </Body>

      <Text style={styles.label}>Difficulté de départ</Text>
      <View style={styles.row}>
        {TIERS.map((t) => (
          <Chip key={t.id} label={t.label} selected={tier === t.id} onPress={() => setTier(t.id)} />
        ))}
      </View>

      <Button label="Créer l'habitude" onPress={() => void submit()} disabled={busy} />
      {feedback ? (
        <Text style={[styles.feedback, { color: feedback.ok ? colors.success : colors.ember }]}>
          {feedback.text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { ...typography.caption, color: colors.muted, marginTop: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  feedback: { ...typography.body, marginTop: spacing.sm },
});