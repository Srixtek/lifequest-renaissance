import { useCallback, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { AbstinenceChronoPanel } from './AbstinenceChronoPanel';
import { CollapsibleSection } from './CollapsibleSection';
import { notifyChronoGoldClaim } from '../domain/services/rewardNotificationBridge';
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
import { ALCOHOL_STEP_GOLD, claimOfferTexts, formatDuration, safeElapsedSec } from '../domain/rules/alcoholMain';
import { friendlyDbError } from '../utils/dbErrors';

export function AlcoholAbstinencePanel() {
  const styles = useThemedStyles((c) => ({
    actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
    actionCell: { flex: 1 },
    claimBox: {
      marginTop: spacing.md,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.goldDim,
      backgroundColor: c.cardHighlight,
    },
    claimPeriod: { ...typography.caption, color: c.muted, marginBottom: 4 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  }));

  const [dash, setDash] = useState<AlcoholAbstinenceDashboard | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [claimsOpen, setClaimsOpen] = useState(false);
  const [confirmSessionId, setConfirmSessionId] = useState<string | null>(null);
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

  const claim = (sessionId: string) =>
    run(async () => {
      const db = await getDb();
      const r = await claimAlcoholAbstinenceRewards(db, { confirmed: true, sessionId });
      setConfirmSessionId(null);
      if (r.ok) {
        setMsg(r.message);
        notifyChronoGoldClaim('🍷', 'Abstinence alcool', r.grantedGold, {
          capReached: r.capReached,
          detail: r.message,
          grossGold: r.grossGold,
          debtAbsorbed: r.debtAbsorbed,
        });
      } else if (r.code === 'nothing_to_claim') setMsg('Rien de nouveau à récupérer pour cette période.');
      else setMsg('Validation impossible pour le moment.');
    });

  const active = dash?.active;
  const activeClaim = dash?.claims.find((c) => c.sessionActive) ?? dash?.claims[0] ?? null;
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
        claimedByStep={
          dash
            ? new Map(Object.entries(dash.activeClaimedSteps).map(([k, v]) => [Number(k), Number(v)]))
            : undefined
        }
        onClaimAll={
          activeClaim && activeClaim.stepsPending > 0 ? () => void claim(activeClaim.sessionId) : undefined
        }
        onMilestonePress={(step) =>
          run(async () => {
            if (!activeClaim) return;
            const db = await getDb();
            const r = await claimAlcoholAbstinenceRewards(db, {
              confirmed: true,
              sessionId: activeClaim.sessionId,
              onlyStep: step,
            });
            if (r.ok) {
              setMsg(r.message);
              notifyChronoGoldClaim('🍷', 'Palier abstinence', r.grantedGold, {
                capReached: r.capReached,
                detail: r.message,
                grossGold: r.grossGold,
                debtAbsorbed: r.debtAbsorbed,
              });
            } else setMsg('Ce palier ne peut pas être validé pour le moment.');
          })
        }
      />
      {active ? (
        <View style={styles.actions}>
          <View style={styles.actionCell}>
            <Button
              label="Terminer"
              variant="neutral"
              disabled={busy}
              onPress={() =>
                run(async () => {
                  const db = await getDb();
                  const r = await closeAlcoholAbstinenceVoluntary(db);
                  if (r.ok) {
                    setConfirmSessionId(r.sessionId);
                    setClaimsOpen(true);
                    const parts = [`Période : ${formatDuration(r.durationSec)}.`];
                    if (r.newRecord) parts.push('Nouveau record !');
                    if (r.unclaimedSteps > 0) parts.push(`${r.unclaimedSteps} palier(s) à confirmer.`);
                    setMsg(parts.join(' '));
                    notifyChronoGoldClaim('🍷', 'Abstinence terminée', 0, {
                      detail: parts.join(' '),
                    });
                  } else {
                    setMsg(r.code === 'no_active' ? 'Aucun chrono actif.' : 'Horloge incohérente.');
                  }
                })
              }
            />
          </View>
          <View style={styles.actionCell}>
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
        </View>
      ) : null}
      {dash && dash.claims.length > 0 ? (
        <CollapsibleSection
          title="Paliers à confirmer"
          hint={`${dash.claims.length}`}
          open={claimsOpen}
          onOpenChange={setClaimsOpen}
        >
          {dash.claims.map((c) => {
            const texts = claimOfferTexts({
              stepsPending: c.stepsPending,
              recordBonusCount: c.recordsPending.length,
              creditableGold: c.creditableGold,
              dailyGoldRemaining: dash.dailyGoldRemaining,
              dailyGoldCap: dash.dailyGoldCap,
            });
            return (
              <View key={c.sessionId} style={styles.claimBox}>
                <Text style={styles.claimPeriod}>
                  {c.endedAt ? 'Intervalle terminé' : 'Chrono en cours'} · {formatDuration(c.confirmedSec)}
                </Text>
                {confirmSessionId === c.sessionId ? (
                  <View style={styles.row}>
                    <Button label={texts.confirmLabel} onPress={() => void claim(c.sessionId)} disabled={busy} />
                    <Button label="Annuler" variant="ghost" onPress={() => setConfirmSessionId(null)} disabled={busy} />
                  </View>
                ) : (
                  <>
                    <Body muted={texts.zeroGold}>{texts.summary}</Body>
                    <Button
                      label={texts.zeroGold ? 'Valider sans or' : 'Confirmer et récupérer'}
                      onPress={() => setConfirmSessionId(c.sessionId)}
                      disabled={busy}
                    />
                  </>
                )}
              </View>
            );
          })}
        </CollapsibleSection>
      ) : null}
    </CollapsibleSection>
  );
}