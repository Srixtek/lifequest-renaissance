import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Field } from './ui';
import { spacing, typography, useThemedStyles } from './theme';
import { FantasyPanel } from './FantasyPanel';
import { CollapsibleSection } from './CollapsibleSection';
import { getDb } from '../data/db/client';
import type { DiversCompletionRow } from '../data/db/repositories/diversRepo';
import {
  DIVERS_CATALOG_ACTIVITIES,
  DIVERS_ACTIVITY_BY_ID,
  DIVERS_CUSTOM_LABEL_MAX_LEN,
  DIVERS_THEME_ICON,
  DIVERS_THEME_LABEL,
  type DiversTheme,
} from '../data/content/diversActivities';
import type { ActivityIntent } from '../domain/services/dailyQuestNavigation';
import { Chip } from './ui';
import {
  cancelDiversCompletion,
  confirmDiversActivity,
  DIVERS_MAX_CONFIRMATIONS_PER_DAY,
  getDiversDashboard,
  passDiversSuggestion,
  type DiversDashboard,
  type DiversSuggestionSlot,
} from '../domain/services/diversTrackerService';
import { createId } from '../utils/id';
import { friendlyDbError } from '../utils/dbErrors';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { notifyRealActionReward } from '../domain/services/rewardNotificationBridge';
import { TrackerMonthCalendarSection, diversMonthVisuals } from './TrackerMonthCalendarSection';
import { TrackerDayDetailBlock } from './TrackerDayDetailBlock';
import { TrackerHero, TrackerPrimaryAction, TrackerProgressSummary } from './masterpiece/trackers';
import { Sparkles } from 'lucide-react-native';

function formatWhen(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', { timeZone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

type DiversStyles = ReturnType<typeof buildDiversStyles>;

function buildDiversStyles(c: import('./themePalettes').ThemeColors) {
  return {
    kicker: { ...typography.label, color: c.muted, textAlign: 'center' as const },
    panelTitle: { ...typography.subtitle, color: c.gold, marginBottom: spacing.xs },
    small: { ...typography.caption, color: c.muted, marginTop: 4 },
    msg: { ...typography.body, color: c.ember, marginTop: spacing.sm },
    card: {
      marginTop: spacing.sm,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.cardHighlight,
    },
    cardRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.sm },
    cardIcon: { fontSize: 28 },
    cardBody: { flex: 1 },
    cardTitle: { ...typography.subtitle, color: c.ink },
    meta: { ...typography.caption, color: c.muted, marginTop: 2 },
    counter: { ...typography.caption, color: c.gold, marginTop: 4 },
    actions: {
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      alignItems: 'center' as const,
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    actionMain: { flex: 1, minWidth: 120 },
    row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.xs, marginTop: spacing.xs },
    entry: {
      marginTop: spacing.sm,
      padding: spacing.sm,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.cardHighlight,
    },
    entryOff: { opacity: 0.6 },
    entryTitle: { ...typography.body, color: c.ink },
    struck: { textDecorationLine: 'line-through' as const },
    chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.xs, marginTop: spacing.xs },
  };
}

function ActivityCard({
  slot,
  doneToday,
  busy,
  styles,
  onConfirm,
  onRedo,
  onPass,
  onAtLimit,
}: {
  slot: DiversSuggestionSlot;
  doneToday: number;
  busy: boolean;
  styles: DiversStyles;
  onConfirm: () => void;
  onRedo: () => void;
  onPass: () => void;
  onAtLimit: () => void;
}) {
  const a = slot.activity;
  const done = doneToday > 0;
  const atLimit = doneToday >= DIVERS_MAX_CONFIRMATIONS_PER_DAY;
  const blocked = atLimit;
  return (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        <Text style={styles.cardIcon}>{DIVERS_THEME_ICON[a.theme]}</Text>
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{a.title}</Text>
          <Text style={styles.meta}>
            {DIVERS_THEME_LABEL[a.theme]} · ~{a.durationMin} min
          </Text>
          <Text style={styles.counter}>
            {doneToday}/{DIVERS_MAX_CONFIRMATIONS_PER_DAY} aujourd&apos;hui
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <View style={styles.actionMain}>
          {blocked ? (
            <Button
              label="Bloqué"
              variant="secondary"
              disabled={busy}
              onPress={onAtLimit}
            />
          ) : (
            <Button label={done ? 'Refaire' : 'Valider'} onPress={done ? onRedo : onConfirm} disabled={busy} />
          )}
        </View>
        <Button label="Passer" variant="ghost" compact onPress={onPass} disabled={busy || blocked} />
      </View>
    </View>
  );
}

function HistoryRow({
  row,
  timeZone,
  busy,
  cancelAsk,
  styles,
  onAskCancel,
  onCancel,
  onDismissAsk,
}: {
  row: DiversCompletionRow;
  timeZone?: string;
  busy: boolean;
  cancelAsk: string | null;
  styles: DiversStyles;
  onAskCancel: () => void;
  onCancel: () => void;
  onDismissAsk: () => void;
}) {
  const title = row.customLabel?.trim() || DIVERS_ACTIVITY_BY_ID[row.activityId]?.title || row.activityId;
  const off = row.status === 'cancelled';
  return (
    <View style={[styles.entry, off && styles.entryOff]}>
      <Text style={[styles.entryTitle, off && styles.struck]}>
        {formatWhen(row.confirmedAt, timeZone)} · {title}
      </Text>
      {off ? (
        <Text style={styles.small}>Annulé — conservé dans l'historique.</Text>
      ) : cancelAsk === row.id ? (
        <View style={styles.row}>
          <Button label="Oui, annuler" variant="danger" compact onPress={onCancel} disabled={busy} />
          <Button label="Non" variant="ghost" compact onPress={onDismissAsk} />
        </View>
      ) : (
        <Button label="Annuler cette confirmation" variant="ghost" compact onPress={onAskCancel} disabled={busy} />
      )}
    </View>
  );
}

export function DiversTracker({ intent }: { intent?: ActivityIntent | null } = {}) {
  const styles = useThemedStyles(buildDiversStyles);
  const [dash, setDash] = useState<DiversDashboard | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelAsk, setCancelAsk] = useState<string | null>(null);
  const confirmIds = useRef<Record<string, string>>({});
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogTheme, setCatalogTheme] = useState<DiversTheme | null>(null);
  const [customOtherLabel, setCustomOtherLabel] = useState('');
  const handledIntent = useRef<number | null>(null);
  const [calTick, setCalTick] = useState(0);
  const lock = useRef(false);
  const reloadFlight = useRef<Promise<void> | null>(null);

  const reload = useCallback(async () => {
    if (reloadFlight.current) {
      await reloadFlight.current.catch(() => undefined);
      return;
    }
    reloadFlight.current = (async () => {
      try {
        const db = await getDb();
        setDash(await getDiversDashboard(db));
        setCalTick((n) => n + 1);
      } catch (err) {
        setMsg(friendlyDbError(err));
      }
    })();
    try {
      await reloadFlight.current;
    } finally {
      reloadFlight.current = null;
    }
  }, []);

  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void reload(); });
    return () => sub.remove();
  }, [reload]);

  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setMsg(friendlyDbError(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const freshRequestId = (activityId: string) => {
    const id = createId('dreq');
    confirmIds.current[activityId] = id;
    return id;
  };

  useEffect(() => {
    if (!intent || intent.action !== 'pick' || !dash) return;
    if (handledIntent.current === intent.nonce) return;
    handledIntent.current = intent.nonce;
    setCatalogOpen(true);
  }, [intent?.nonce, intent?.action, dash]);

  const todayCount = (activityId: string) =>
    dash?.todayCompletions.filter((c) => c.activityId === activityId && c.status === 'active').length ?? 0;

  const finishConfirm = async (
    activityId: string,
    opts: { allowCatalog?: boolean; rotateSlot?: 0 | 1; explicitNew?: boolean; customLabel?: string | null },
  ) => {
    const db = await getDb();
    const req = freshRequestId(activityId);
    const r = await confirmDiversActivity(db, activityId, req, opts);
    if (!r.ok) {
      setMsg(
        r.code === 'passed'
          ? 'Suggestion ignorée — utilise Passer ou le catalogue.'
          : r.code === 'daily_limit'
            ? `Limite du jour atteinte (${DIVERS_MAX_CONFIRMATIONS_PER_DAY} activités).`
            : 'Cette activité ne peut pas être confirmée pour le moment.',
      );
      await reload();
      return;
    }
    if (r.duplicate) {
      setMsg(r.message);
      return;
    }
    const label =
      opts.customLabel?.trim() || DIVERS_ACTIVITY_BY_ID[activityId]?.title || 'Activité';
    notifyRealActionReward({
      icon: DIVERS_THEME_ICON[DIVERS_ACTIVITY_BY_ID[activityId]?.theme ?? 'home'],
      actionLabel: label,
      realAction: r.realAction,
      detail:
        (r.realAction?.baseGold ?? 0) === 0 && !r.realAction?.capReached
          ? LIFESTYLE_PRODUCT
            ? 'Aucun point pour cette répétition'
            : 'Aucun or pour cette répétition'
          : null,
    });
    setMsg(null);
    setCatalogOpen(false);
    await reload();
  };

  const confirm = (activityId: string, slot?: 0 | 1, explicitNew = false) =>
    run(() => finishConfirm(activityId, { rotateSlot: slot, explicitNew }));

  const pass = (slotIndex: 0 | 1) =>
    run(async () => {
      const db = await getDb();
      const r = await passDiversSuggestion(db, slotIndex);
      if (r.ok) {
        setDash(r.dashboard);
        setMsg(null);
      }
    });

  const pickCatalog = (activityId: string) => {
    if (activityId === 'custom_other') {
      const label = customOtherLabel.trim();
      if (!label) {
        setMsg('Donne un libellé pour « Autre activité ».');
        return;
      }
      void run(async () => {
        await finishConfirm(activityId, {
          allowCatalog: true,
          explicitNew: todayCount(activityId) > 0,
          customLabel: label,
        });
        setCustomOtherLabel('');
      });
      return;
    }
    const title = DIVERS_ACTIVITY_BY_ID[activityId]?.title ?? activityId;
    Alert.alert('Confirmer l\'activité', `Enregistrer « ${title} » ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Valider',
        onPress: () =>
          run(() =>
            finishConfirm(activityId, {
              allowCatalog: true,
              explicitNew: todayCount(activityId) > 0,
            }),
          ),
      },
    ]);
  };

  const catalogActivities = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    return DIVERS_CATALOG_ACTIVITIES.filter((a) => {
      if (a.id === 'custom_other') return false;
      if (catalogTheme && a.theme !== catalogTheme) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        DIVERS_THEME_LABEL[a.theme].toLowerCase().includes(q)
      );
    });
  }, [catalogQuery, catalogTheme]);

  const cancel = (id: string) =>
    run(async () => {
      const db = await getDb();
      const r = await cancelDiversCompletion(db, id);
      if (!r.ok) {
        setMsg(r.code === 'already_cancelled' ? 'Déjà annulé.' : 'Annulation impossible.');
        return;
      }
      setCancelAsk(null);
      if (r.compensation?.debtGold) {
        notifyRealActionReward({
          actionLabel: 'Confirmation retirée',
          debtGold: r.compensation.debtGold,
        });
      } else {
        setMsg('Confirmation retirée (trace conservée).');
      }
      await reload();
    });

  if (!dash) {
    return (
      <View testID="habit-tracker-divers-loading">
        <FantasyPanel accent>
          <Body muted>Chargement des petites activités…</Body>
        </FantasyPanel>
      </View>
    );
  }

  const tz = dash.timeZone;

  return (
    <View>
      {LIFESTYLE_PRODUCT ? (
        <TrackerHero
          testID="habit-tracker-divers-experience"
          kicker="Divers"
          icon={Sparkles}
          subtitle="Catalogue personnel · favoris et activités récentes"
        >
          <TrackerProgressSummary
            testID="habit-tracker-divers-metrics"
            metrics={[
              { id: 'today', label: "Aujourd'hui", value: String(dash.todayCompletions.length) },
              { id: 'ideas', label: 'Idées du jour', value: String(dash.suggestions.length) },
              { id: 'recent', label: 'Historique', value: String(dash.recentHistory.length) },
            ]}
          />
          <TrackerPrimaryAction
            testID="habit-tracker-divers-actions"
            actions={[
              {
                id: 'pick',
                label: 'Choisir une activité',
                onPress: () => setCatalogOpen(true),
                disabled: busy,
              },
              {
                id: 'new',
                label: 'Nouvelle activité',
                variant: 'secondary',
                onPress: () => {
                  setCatalogOpen(true);
                  setCustomOtherLabel('');
                  setCatalogQuery('');
                  setCatalogTheme(null);
                },
                disabled: busy,
              },
            ]}
          />
          {msg ? <Text style={styles.msg}>{msg}</Text> : null}
        </TrackerHero>
      ) : (
        <FantasyPanel accent>
          <Text style={styles.kicker}>Petites activités</Text>
          <Body muted>Deux idées par jour — facultatif.</Body>
          {msg ? <Text style={styles.msg}>{msg}</Text> : null}
          <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
            <Button
              label="Choisir une activité"
              variant="secondary"
              onPress={() => setCatalogOpen((v) => !v)}
              disabled={busy}
            />
            <Button
              label="Nouvelle activité"
              variant="ghost"
              compact
              onPress={() => {
                setCatalogOpen(true);
                setCustomOtherLabel('');
                setCatalogQuery('');
                setCatalogTheme(null);
              }}
              disabled={busy}
            />
          </View>
        </FantasyPanel>
      )}

      {catalogOpen ? (
        <FantasyPanel>
          <Text style={styles.panelTitle}>Catalogue</Text>
          <Field
            value={catalogQuery}
            onChangeText={setCatalogQuery}
            placeholder="Rechercher une activité…"
            accessibilityLabel="Recherche catalogue"
          />
          <View style={styles.chips}>
            <Chip label="Toutes" selected={catalogTheme == null} onPress={() => setCatalogTheme(null)} />
            {(Object.keys(DIVERS_THEME_LABEL) as DiversTheme[]).map((th) => (
              <Chip
                key={th}
                label={DIVERS_THEME_LABEL[th]}
                selected={catalogTheme === th}
                onPress={() => setCatalogTheme(th)}
              />
            ))}
          </View>
          <View style={styles.chips}>
            <Chip
              label="🧘 Autre activité"
              onPress={() => pickCatalog('custom_other')}
            />
          </View>
          <Field
            value={customOtherLabel}
            onChangeText={(t) => setCustomOtherLabel(t.slice(0, DIVERS_CUSTOM_LABEL_MAX_LEN))}
            placeholder="Libellé personnalisé (obligatoire pour Autre)"
            accessibilityLabel="Libellé activité personnalisée"
          />
          <View style={styles.chips}>
            {catalogActivities.map((a) => (
              <Chip
                key={a.id}
                label={`${DIVERS_THEME_ICON[a.theme]} ${a.title}`}
                onPress={() => pickCatalog(a.id)}
              />
            ))}
          </View>
          <Button label="Fermer" variant="ghost" compact onPress={() => setCatalogOpen(false)} disabled={busy} />
        </FantasyPanel>
      ) : null}

      <FantasyPanel>
        <Text style={styles.panelTitle}>Aujourd&apos;hui</Text>
        {dash.suggestions.map((s) => (
          <ActivityCard
            key={s.slotIndex}
            slot={s}
            doneToday={todayCount(s.activityId)}
            busy={busy}
            styles={styles}
            onConfirm={() => void confirm(s.activityId, s.slotIndex, false)}
            onRedo={() => void confirm(s.activityId, s.slotIndex, true)}
            onPass={() => void pass(s.slotIndex)}
            onAtLimit={() => setMsg('Nombre maximum atteint aujourd\'hui.')}
          />
        ))}
      </FantasyPanel>

      {dash.todayCompletions.length > 0 ? (
        <FantasyPanel>
          <Text style={styles.panelTitle}>Confirmé aujourd&apos;hui</Text>
          {dash.todayCompletions.map((c) => (
            <HistoryRow
              key={c.id}
              row={c}
              timeZone={tz}
              busy={busy}
              styles={styles}
              cancelAsk={cancelAsk}
              onAskCancel={() => setCancelAsk(c.id)}
              onCancel={() => void cancel(c.id)}
              onDismissAsk={() => setCancelAsk(null)}
            />
          ))}
        </FantasyPanel>
      ) : null}

      <CollapsibleSection title="Calendrier du mois" defaultOpen={false}>
        <TrackerMonthCalendarSection
          today={dash.today}
          loadDayVisuals={diversMonthVisuals}
          refreshToken={calTick}
          renderDayDetail={(d) => (
            <TrackerDayDetailBlock category="divers" localDate={d} timeZone={tz} refreshToken={calTick} />
          )}
        />
      </CollapsibleSection>

      <CollapsibleSection title="Historique récent" defaultOpen={false}>
        <FantasyPanel>
          {dash.recentHistory.length === 0 ? <Body muted>Rien pour l'instant.</Body> : null}
          {dash.recentHistory.map((c) => (
            <HistoryRow
              key={`hist-${c.id}`}
              row={c}
              timeZone={tz}
              busy={busy}
              styles={styles}
              cancelAsk={cancelAsk}
              onAskCancel={() => setCancelAsk(c.id)}
              onCancel={() => void cancel(c.id)}
              onDismissAsk={() => setCancelAsk(null)}
            />
          ))}
        </FantasyPanel>
      </CollapsibleSection>
    </View>
  );
}