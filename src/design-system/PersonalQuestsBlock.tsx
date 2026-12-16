import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button, Chip } from './ui';
import { spacing, useThemedStyles } from './theme';
import { CollapsibleSection } from './CollapsibleSection';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { MasterpieceCard } from './masterpiece/MasterpieceCard';
import { MasterpieceFilterChip } from './masterpiece/MasterpieceFilterChip';
import { MasterpieceListRowContent } from './masterpiece/MasterpieceListRow';
import { PersonalQuestCreateForm } from './PersonalQuestCreateForm';
import { getDb } from '../data/db/client';
import {
  activatePersonalQuest,
  archivePersonalQuest,
  confirmPersonalQuestManual,
  finishPersonalQuestTimer,
  listPersonalQuestDashboard,
  pausePersonalQuest,
  resumePersonalQuest,
  startPersonalQuestTimer,
  type PersonalQuestListFilter,
} from '../domain/services/personalQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';

const FILTERS: Array<{ id: PersonalQuestListFilter; label: string }> = [
  { id: 'today', label: 'Aujourd\'hui' },
  { id: 'active', label: 'En cours' },
  { id: 'done', label: 'Terminées' },
  { id: 'all', label: 'Toutes' },
  { id: 'archived', label: 'Archives' },
];

export function PersonalQuestsBlock() {
  const styles = useThemedStyles((colors) => ({
    card: { marginTop: spacing.sm, gap: spacing.xs },
    title: { fontWeight: '600' as const, color: colors.ink },
    row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.xs, marginVertical: spacing.xs },
  }));
  const [open, setOpen] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<PersonalQuestListFilter>('today');
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listPersonalQuestDashboard>>>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const reload = useCallback(async () => {
    const db = await getDb();
    setRows(await listPersonalQuestDashboard(db, filter));
  }, [filter]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <CollapsibleSection title="Quêtes personnelles" hint={`${rows.length}`} open={open} onOpenChange={setOpen}>
      <Body muted>Ponctuelles, récurrentes ou permanentes — même carnet que les quêtes renouvelables.</Body>
      <View style={styles.row}>
        {FILTERS.map((f) =>
          LIFESTYLE_PRODUCT ? (
            <MasterpieceFilterChip
              key={f.id}
              label={f.label}
              selected={filter === f.id}
              onPress={() => setFilter(f.id)}
              testID={`personal-quest-filter-${f.id}`}
            />
          ) : (
            <Chip key={f.id} label={f.label} selected={filter === f.id} onPress={() => setFilter(f.id)} />
          ),
        )}
      </View>
      {msg ? <Body>{msg}</Body> : null}
      <Button
        label={showForm ? 'Masquer le formulaire' : 'Nouvelle quête'}
        variant="secondary"
        disabled={busy}
        onPress={() => setShowForm((v) => !v)}
      />
      {showForm ? (
        <PersonalQuestCreateForm
          onCreated={async () => {
            setShowForm(false);
            await reload();
            setMsg('Quête créée.');
          }}
        />
      ) : null}
      {rows.map(({ definition: d, activeInstance: inst, completedCount }) => {
        const subtitle = [
          d.kind,
          d.validationKind,
          d.difficulty,
          completedCount > 0 ? `${completedCount} réussite(s)` : null,
          inst ? `carte ${inst.status}` : null,
          d.status === 'paused' ? 'en pause' : null,
        ]
          .filter(Boolean)
          .join(' · ');
        const body = (
          <>
          {!inst && d.status === 'active' ? (
            <Button
              label="Activer"
              variant="secondary"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  const db = await getDb();
                  const a = await activatePersonalQuest(db, d.id);
                  setMsg(a.ok ? 'Activée.' : a.message);
                })
              }
            />
          ) : null}
          {d.status === 'paused' ? (
            <Button
              label="Reprendre"
              variant="secondary"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  const db = await getDb();
                  const r = await resumePersonalQuest(db, d.id);
                  setMsg(r.message);
                })
              }
            />
          ) : null}
          {inst?.status === 'active' && d.validationKind === 'manual_confirm' ? (
            <Button
              label="J'ai fait"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  const db = await getDb();
                  const r = await confirmPersonalQuestManual(db, inst.id);
                  setMsg(r.message);
                })
              }
            />
          ) : null}
          {inst?.status === 'active' && d.validationKind === 'persistent_timer' ? (
            <>
              <Button
                label="Lancer le chrono"
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    const db = await getDb();
                    const r = await startPersonalQuestTimer(db, inst.id);
                    setMsg(r.message);
                  })
                }
              />
              <Button
                label="Terminer le chrono"
                variant="secondary"
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    const db = await getDb();
                    const r = await finishPersonalQuestTimer(db, inst.id);
                    setMsg(r.message);
                  })
                }
              />
            </>
          ) : null}
          {inst?.status === 'ready' ? (
            <Button
              label="Réclamer"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  const db = await getDb();
                  const c = await claimRenewableQuest(db, inst.id);
                  setMsg(c.message);
                })
              }
            />
          ) : null}
          {d.status !== 'archived' ? (
            <>
              <Button
                label="Pause"
                variant="ghost"
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    const db = await getDb();
                    const r = await pausePersonalQuest(db, d.id);
                    setMsg(r.message);
                  })
                }
              />
              <Button
                label="Archiver"
                variant="ghost"
                disabled={busy}
                onPress={() =>
                  void run(async () => {
                    const db = await getDb();
                    const r = await archivePersonalQuest(db, d.id);
                    setMsg(r.message);
                  })
                }
              />
            </>
          ) : null}
          </>
        );
        if (LIFESTYLE_PRODUCT) {
          return (
            <MasterpieceCard key={d.id}>
              <MasterpieceListRowContent title={d.title} subtitle={subtitle} />
              {body}
            </MasterpieceCard>
          );
        }
        return (
          <View key={d.id} style={styles.card}>
            <Text style={styles.title}>{d.title}</Text>
            <Body muted>{subtitle}</Body>
            {body}
          </View>
        );
      })}
    </CollapsibleSection>
  );
}