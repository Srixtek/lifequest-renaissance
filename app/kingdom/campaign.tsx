import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Body, Screen, SecondaryLink } from '@/src/design-system/ui';
import { EloriaCampaignPanel } from '@/src/design-system/EloriaCampaignPanel';
import { CompactScreenHeader } from '@/src/design-system/ux/CompactScreenHeader';
import { spacing } from '@/src/design-system/theme';
import { getDb } from '@/src/data/db/client';
import { friendlyDbError } from '@/src/utils/dbErrors';
import { getKingdomView, startCampaignCombat } from '@/src/domain/services/kingdomService';
import { useAppStore } from '@/src/state/appStore';

export default function KingdomCampaignScreen() {
  const router = useRouter();
  const refresh = useAppStore((s) => s.refresh);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [combatOpen, setCombatOpen] = useState(false);
  const [kingdom, setKingdom] = useState<Awaited<ReturnType<typeof getKingdomView>> | null>(null);

  const load = useCallback(async () => {
    const db = await getDb();
    setKingdom(await getKingdomView(db));
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const run = async (fn: (db: Awaited<ReturnType<typeof getDb>>) => Promise<{ message: string }>) => {
    setBusy(true);
    try {
      const db = await getDb();
      const r = await fn(db);
      setMsg(r.message);
      await refresh();
      await load();
    } catch (e) {
      setMsg(friendlyDbError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen style={{ paddingTop: spacing.md }}>
      <CompactScreenHeader
        kicker="Eloria"
        title="Campagne"
        subtitle="Forêt d'Eloria — étapes narratives et combats scénarisés."
        trailing={<SecondaryLink label="Retour" onPress={() => router.back()} />}
      />
      {msg ? <Body muted>{msg}</Body> : null}
      {kingdom ? (
        <EloriaCampaignPanel
          campaign={kingdom.campaign}
          busy={busy}
          combatOpen={combatOpen && (kingdom.combat.active || !!kingdom.combat.outcome)}
          onResume={() => {
            if (kingdom.campaign.activeStageId) {
              setCombatOpen(true);
              void run(async (db) => {
                const r = await startCampaignCombat(db, kingdom.campaign.activeStageId!);
                if (r.ok) router.push('/kingdom/combat');
                return { message: r.message };
              });
            }
          }}
          onStartStage={(stageId) =>
            void run(async (db) => {
              const r = await startCampaignCombat(db, stageId);
              if (r.ok) {
                setCombatOpen(true);
                router.push('/kingdom/combat');
              }
              return { message: r.message };
            })
          }
        />
      ) : (
        <Body muted>Chargement campagne…</Body>
      )}
    </Screen>
  );
}