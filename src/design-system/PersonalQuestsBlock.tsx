import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Body, Button } from './ui';
import { spacing, useThemedStyles } from './theme';
import { CollapsibleSection } from './CollapsibleSection';
import { getDb } from '../data/db/client';
import {
  activatePersonalQuest,
  archivePersonalQuest,
  confirmPersonalQuestManual,
  createPersonalQuest,
  listPersonalQuestDashboard,
} from '../domain/services/personalQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';

export function PersonalQuestsBlock() {
  const styles = useThemedStyles((colors) => ({
    card: { marginTop: spacing.sm, gap: spacing.xs },
    title: { fontWeight: '600' as const, color: colors.ink },
  }));
  const [open, setOpen] = useState(true);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listPersonalQuestDashboard>>>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const reload = useCallback(async () => {
    const db = await getDb();
    setRows(await listPersonalQuestDashboard(db));
  }, []);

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
      {msg ? <Body>{msg}</Body> : null}
      <Button
        label="Nouvelle quête (exemple)"
        disabled={busy}
        onPress={() =>
          void run(async () => {
            const db = await getDb();
            const c = await createPersonalQuest(db, {
              kind: 'once',
              title: 'Ranger le bureau',
              validationKind: 'manual_confirm',
              difficulty: 'facile',
            });
            if (!c.ok) {
              setMsg(c.message);
              return;
            }
            const a = await activatePersonalQuest(db, c.id);
            setMsg(a.ok ? 'Quête créée et activée.' : a.message);
          })
        }
      />
      {rows.map(({ definition: d, activeInstance: inst }) => (
        <View key={d.id} style={styles.card}>
          <Text style={styles.title}>{d.title}</Text>
          <Body muted>
            {d.kind} · {d.validationKind} · {d.difficulty}
            {inst ? ` · carte ${inst.status}` : ''}
          </Body>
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
            <Button
              label="Archiver"
              variant="ghost"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  const db = await getDb();
                  await archivePersonalQuest(db, d.id);
                  setMsg('Archivée.');
                })
              }
            />
          ) : null}
        </View>
      ))}
    </CollapsibleSection>
  );
}