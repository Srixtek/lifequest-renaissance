import { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button, Chip, Field } from './ui';
import { spacing, useThemedStyles } from './theme';
import { getDb } from '../data/db/client';
import { createPersonalQuest } from '../domain/services/personalQuestService';
import type { PersonalQuestKind } from '../data/db/repositories/personalQuestRepo';
import type { PersonalQuestDifficulty } from '../domain/economy/personalQuestReward';
import type { RenewableProofKind } from '../data/content/renewableQuestTemplates';

const KINDS: Array<{ id: PersonalQuestKind; label: string }> = [
  { id: 'once', label: 'Ponctuelle' },
  { id: 'recurring', label: 'Récurrente' },
  { id: 'permanent', label: 'Permanente' },
];

const DIFFS: Array<{ id: PersonalQuestDifficulty; label: string }> = [
  { id: 'facile', label: 'Facile' },
  { id: 'moyen', label: 'Moyen' },
  { id: 'difficile', label: 'Difficile' },
];

const VALIDATIONS = [
  { id: 'manual_confirm' as const, label: 'Confirmation manuelle' },
  { id: 'persistent_timer' as const, label: 'Chrono' },
  { id: 'habit_evidence' as const, label: 'Preuve habitude' },
];

const RECURRENCE = [
  { id: 'daily' as const, label: 'Quotidienne' },
  { id: 'weekly' as const, label: 'Hebdo' },
  { id: 'monthly' as const, label: 'Mensuelle' },
];

const HABIT_PROOFS: Array<{ id: RenewableProofKind; label: string; activityId?: 'pushups' | 'walking' }> = [
  { id: 'sport_session', label: 'Pompes', activityId: 'pushups' },
  { id: 'sport_session', label: 'Marche', activityId: 'walking' },
  { id: 'divers_activity', label: 'Divers' },
];

export function PersonalQuestCreateForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const styles = useThemedStyles((colors) => ({
    label: { marginTop: spacing.sm, marginBottom: spacing.xs, fontWeight: '600' as const, color: colors.ink },
    row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.xs },
    box: { marginTop: spacing.md, gap: spacing.sm },
  }));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<PersonalQuestKind>('once');
  const [difficulty, setDifficulty] = useState<PersonalQuestDifficulty>('facile');
  const [validationKind, setValidationKind] = useState<'manual_confirm' | 'persistent_timer' | 'habit_evidence'>(
    'manual_confirm',
  );
  const [recurrenceKind, setRecurrenceKind] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [timerMin, setTimerMin] = useState('10');
  const [habitIdx, setHabitIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const lock = useRef(false);

  const submit = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const db = await getDb();
      const timerTargetSec =
        validationKind === 'persistent_timer' ? Math.max(60, Math.floor(Number(timerMin) || 10) * 60) : undefined;
      const r = await createPersonalQuest(db, {
        kind,
        title,
        description,
        validationKind,
        difficulty,
        recurrenceKind: kind === 'recurring' ? recurrenceKind : undefined,
        habitProof: validationKind === 'habit_evidence' ? HABIT_PROOFS[habitIdx].id : undefined,
        habitParams:
          validationKind === 'habit_evidence' && HABIT_PROOFS[habitIdx].activityId
            ? { activityId: HABIT_PROOFS[habitIdx].activityId }
            : undefined,
        timerTargetSec,
      });
      if (!r.ok) {
        setFeedback({ text: r.message, ok: false });
        return;
      }
      setFeedback({ text: 'Quête enregistrée — active-la depuis la liste.', ok: true });
      await onCreated();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={styles.box}>
      <Field value={title} onChangeText={setTitle} placeholder="Nom de la quête" accessibilityLabel="Nom" />
      <Field
        value={description}
        onChangeText={setDescription}
        placeholder="Description (optionnel)"
        accessibilityLabel="Description"
      />
      <Text style={styles.label}>Type</Text>
      <View style={styles.row}>
        {KINDS.map((k) => (
          <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => setKind(k.id)} />
        ))}
      </View>
      <Text style={styles.label}>Difficulté</Text>
      <View style={styles.row}>
        {DIFFS.map((d) => (
          <Chip key={d.id} label={d.label} selected={difficulty === d.id} onPress={() => setDifficulty(d.id)} />
        ))}
      </View>
      {kind === 'recurring' ? (
        <>
          <Text style={styles.label}>Fréquence</Text>
          <View style={styles.row}>
            {RECURRENCE.map((r) => (
              <Chip key={r.id} label={r.label} selected={recurrenceKind === r.id} onPress={() => setRecurrenceKind(r.id)} />
            ))}
          </View>
        </>
      ) : null}
      <Text style={styles.label}>Validation</Text>
      <View style={styles.row}>
        {VALIDATIONS.map((v) => (
          <Chip key={v.id} label={v.label} selected={validationKind === v.id} onPress={() => setValidationKind(v.id)} />
        ))}
      </View>
      {validationKind === 'persistent_timer' ? (
        <Field value={timerMin} onChangeText={setTimerMin} placeholder="Durée (minutes)" accessibilityLabel="Minutes" />
      ) : null}
      {validationKind === 'habit_evidence' ? (
        <>
          <Text style={styles.label}>Habitude liée</Text>
          <View style={styles.row}>
            {HABIT_PROOFS.map((h, i) => (
              <Chip key={`${h.id}-${h.label}`} label={h.label} selected={habitIdx === i} onPress={() => setHabitIdx(i)} />
            ))}
          </View>
        </>
      ) : null}
      {feedback ? <Body muted={!feedback.ok}>{feedback.text}</Body> : null}
      <Button label="Créer la quête" disabled={busy || !title.trim()} onPress={() => void submit()} />
    </View>
  );
}