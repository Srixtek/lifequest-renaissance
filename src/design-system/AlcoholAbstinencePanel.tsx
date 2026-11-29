import { useCallback, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button } from './ui';
import { spacing } from './theme';
import { AbstinenceChronoPanel } from './AbstinenceChronoPanel';
import { CollapsibleSection } from './CollapsibleSection';
import { getDb } from '../data/db/client';
import {
  claimAlcoholAbstinenceRewards,
  closeAlcoholAbstinenceVoluntary,
  getAlcoholAbstinenceDashboard,
  startAlcoholAbstinenceSession,
  voidAlcoholAbstinenceSession,
  type AlcoholAbstinenceDashboard,
} from '../domain/services/alcoholAbstinenceService';
import { formatChallengeHms } from '../domain/rules/challengeDuration';
import { ALCOHOL_STEP_GOLD, formatDuration, safeElapsedSec } from '../domain/rules/alcoholMain';
import { friendlyDbError } from '../utils/dbErrors';

export function AlcoholAbstinencePanel() {
  const [dash, setDash] = useState<AlcoholAbstinenceDashboard | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const reload = useCallback(async () => {
    const db = await getDb();
    setDash(await getAlcoholAbstinenceDashboard(db));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
      const t = setInterval(() => setNowMs(Date.now()), 1000);
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') void reload();
      });
      return () => {
        clearInterval(t);
        sub.remove();
      };
    }, [reload]),
  );

  const run = (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    void fn()
      .catch((err) => setMsg(friendlyDbError(err)))
      .finally(() => {
        lock.current = false;
        setBusy(false);
        void reload();
      });
  };

  const active = dash?.active;
  const activeClaim = dash?.claims.find((c) => c.sessionActive) ?? null;
  const elapsed = active ? (active.clockAnomaly ? 0 : safeElapsedSec(active.startedAt, nowMs).sec) : 0;
  const recordShown = Math.max(dash?.recordSec ?? 0, elapsed);
  const recordDefinitive = dash?.bestClosedSec ?? 0;

  return (
    <CollapsibleSection title="Abstinence volontaire (chrono)" hint={active ? 'actif' : '—'}>
      <AbstinenceChronoPanel
        kind="alcohol"
        active={!!active}
        timerHms={formatChallengeHms(elapsed)}
        elapsedSec={elapsed}
        recordShown={recordShown}
        recordDefinitive={recordDefinitive}
        clockAnomaly={!!active?.clockAnomaly}
        next={dash?.next ?? null}
        stepGold={ALCOHOL_STEP_GOLD}
        stepsPending={activeClaim?.stepsPending ?? 0}
        creditableNow={activeClaim?.creditableGold ?? 0}
        onStart={() =>
          run(async () => {
            const db = await getDb();
            const r = await startAlcoholAbstinenceSession(db);
            setMsg(r.alreadyActive ? 'Le chrono tourne déjà.' : 'Chrono abstinence lancé.');
          })
        }
        busy={busy}
        msg={msg}
        startLabel="Démarrer l'abstinence"
        onMilestonePress={(step) =>
          run(async () => {
            if (!activeClaim) return;
            const db = await getDb();
            const r = await claimAlcoholAbstinenceRewards(db, {
              confirmed: true,
              sessionId: activeClaim.sessionId,
              onlyStep: step,
            });
            if (r.ok) setMsg(r.message);
            else setMsg('Ce palier ne peut pas être validé pour le moment.');
          })
        }
      />
      {active ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
          <Button
            label="Terminer"
            variant="neutral"
            disabled={busy}
            onPress={() =>
              run(async () => {
                const db = await getDb();
                const r = await closeAlcoholAbstinenceVoluntary(db);
                if (r.ok) {
                  setMsg(`Période terminée : ${formatDuration(r.durationSec)}.`);
                } else {
                  setMsg(r.code === 'no_active' ? 'Aucun chrono actif.' : 'Horloge incohérente.');
                }
              })
            }
          />
          <Button
            label="J'ai raté"
            variant="ghost"
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (!active) return;
                const db = await getDb();
                const r = await voidAlcoholAbstinenceSession(db, active.id);
                setMsg(r.ok ? 'Chrono annulé (hors record).' : 'Annulation impossible.');
              })
            }
          />
        </View>
      ) : null}
    </CollapsibleSection>
  );
}