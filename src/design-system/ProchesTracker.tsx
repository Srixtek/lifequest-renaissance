import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Body, Button, Chip, Field } from './ui';
import { colors, spacing, typography } from './theme';
import { FantasyPanel } from './FantasyPanel';
import { ProgressBar } from './ProgressBar';
import { CollapsibleSection } from './CollapsibleSection';
import { MonthlyCalendar } from './MonthlyCalendar';
import * as prochesRepo from '../data/db/repositories/prochesRepo';
import { datesInMonth } from '@/src/domain/rules/bilanCalendar';
import type { BilanMonthDay } from '../domain/services/bilanAnalyticsService';
import { getDb } from '../data/db/client';
import type { ProchesCall, ProchesContact } from '../data/db/repositories/prochesRepo';
import { formatClockInput, wallClockToInstant } from '../domain/rules/alcohol';
import {
  PROCHES_RELATION_LABEL,
  parseContactName,
  parseWeeklyCallTarget,
  type ProchesRelation,
} from '../domain/rules/proches';
import { formatRealActionToast } from '../domain/services/realActionRewardPolicy';
import { notifyRealActionReward } from '../domain/services/rewardNotificationBridge';
import {
  addCall,
  addContact,
  addContactAndCall,
  archiveContact,
  cancelCall,
  editCall,
  getProchesDashboard,
  listContacts,
  listDayCalls,
  setWeeklyCallGoal,
  updateContactName,
  type ProchesDashboard,
} from '../domain/services/prochesTrackerService';
import type { ActivityIntent } from '../domain/services/dailyQuestNavigation';
import { addDays } from '../domain/rules/dates';
import { createId } from '../utils/id';
import { friendlyDbError } from '../utils/dbErrors';
import { LIFESTYLE_PRODUCT } from '../config/lifestyleProduct';
import { TrackerHero, TrackerPrimaryAction, TrackerProgressSummary } from './masterpiece/trackers';
import { Phone } from 'lucide-react-native';

function formatWhen(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', { timeZone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function shortDate(localDate: string): string {
  const [, m, d] = localDate.split('-');
  return `${d}/${m}`;
}

const TIME_SHIFTS: Array<{ label: string; minutes: number }> = [
  { label: 'Maintenant', minutes: 0 },
  { label: 'Il y a 30 min', minutes: 30 },
  { label: 'Il y a 1 h', minutes: 60 },
  { label: 'Hier même heure', minutes: 1440 },
];

const ERROR_TEXT: Record<string, string> = {
  invalid_time: 'Date ou heure invalide (format AAAA-MM-JJ et HH:MM).',
  future_time: 'Cette heure est dans le futur.',
  not_found: 'Cette entrée n\'existe plus.',
  cancelled: 'Cette entrée est déjà annulée.',
  rewarded: 'Cette entrée a déjà servi à une récompense de mission : elle ne peut plus être annulée ni modifiée (seule la note reste modifiable).',
  invalid_name: 'Indique un nom ou un surnom.',
  invalid_goal: 'Objectif invalide : choisis entre 1 et 7 appels.',
};

interface CallFormState {
  contactId: string;
  date: string;
  time: string;
  note: string;
  quickName: string;
  quickRelation: ProchesRelation | '';
}

export function ProchesTracker({ intent }: { intent?: ActivityIntent | null } = {}) {
  const [dash, setDash] = useState<ProchesDashboard | null>(null);
  const [contacts, setContacts] = useState<ProchesContact[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(new Date().getMonth() + 1);
  const [calMonthDays, setCalMonthDays] = useState<Array<{ localDate: string; count: number }>>([]);
  const [entries, setEntries] = useState<ProchesCall[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CallFormState | null>(null);
  const [requestId, setRequestId] = useState(() => createId('preq'));
  const [cancelAsk, setCancelAsk] = useState<string | null>(null);
  const [goalDraft, setGoalDraft] = useState('');
  const [newContactOpen, setNewContactOpen] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactRelation, setNewContactRelation] = useState<ProchesRelation | ''>('');
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [callDetailsOpen, setCallDetailsOpen] = useState(false);
  const lock = useRef(false);
  const reloadFlight = useRef<Promise<void> | null>(null);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedDate;

  const reload = useCallback(async () => {
    if (reloadFlight.current) {
      await reloadFlight.current.catch(() => undefined);
      return;
    }
    reloadFlight.current = (async () => {
      try {
        const db = await getDb();
        const d = await getProchesDashboard(db);
        setDash(d);
        setContacts(await listContacts(db, true));
        setEntries(await listDayCalls(db, selectedRef.current ?? d.today, true));
        if (d.weekTarget != null) setGoalDraft(String(d.weekTarget));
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
  useEffect(() => { void reload(); }, [selectedDate, reload]);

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

  const tz = dash?.timeZone;
  const handledIntent = useRef<number | null>(null);

  const openAdd = () => {
    const now = new Date();
    const clock = formatClockInput(now, tz);
    setEditingId(null);
    setForm({
      contactId: '',
      date: clock.date,
      time: clock.time,
      note: '',
      quickName: '',
      quickRelation: '',
    });
    setRequestId(createId('preq'));
    setFormOpen(true);
    setCallDetailsOpen(false);
    setMsg(null);
  };

  const openEdit = (c: ProchesCall) => {
    const clock = formatClockInput(new Date(c.calledAt), tz);
    setEditingId(c.id);
    setForm({ contactId: c.contactId, date: clock.date, time: clock.time, note: c.note ?? '', quickName: '', quickRelation: '' });
    setFormOpen(true);
    setMsg(null);
  };

  const closeForm = () => {
    setFormOpen(false);
    setForm(null);
    setEditingId(null);
  };

  useEffect(() => {
    if (!intent || intent.action !== 'call' || !dash) return;
    if (handledIntent.current === intent.nonce) return;
    handledIntent.current = intent.nonce;
    openAdd();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent?.nonce, intent?.action, dash]);

  const patch = (p: Partial<CallFormState>) => setForm((f) => (f ? { ...f, ...p } : f));

  const shiftTime = (minutes: number) => {
    if (!form) return;
    const d = new Date();
    d.setMinutes(d.getMinutes() - minutes);
    const clock = formatClockInput(d, tz);
    patch({ date: clock.date, time: clock.time });
  };

  const submitCall = () =>
    run(async () => {
      if (!form) return;
      const db = await getDb();
      const calledAt = wallClockToInstant(form.date, form.time, tz);
      if (!calledAt) {
        setMsg(ERROR_TEXT.invalid_time);
        return;
      }
      if (!editingId && !form.contactId && form.quickName.trim()) {
        const calledAt = wallClockToInstant(form.date, form.time, tz);
        if (!calledAt) {
          setMsg(ERROR_TEXT.invalid_time);
          return;
        }
        const r = await addContactAndCall(db, {
          name: form.quickName,
          relation: form.quickRelation || null,
          calledAt,
          note: form.note,
          clientRequestId: requestId,
        });
        if (!r.ok) {
          setMsg(ERROR_TEXT[r.code] ?? (r.code === 'invalid_name' ? 'Indique un nom ou un surnom.' : 'Enregistrement impossible.'));
          return;
        }
        if (!r.duplicate) {
          notifyRealActionReward({ icon: '💛', actionLabel: 'Appel enregistré', realAction: r.realAction });
        }
        setMsg(
          r.duplicate
            ? 'Cet appel était déjà enregistré (double clic ignoré).'
            : formatRealActionToast('Appel enregistré', r.realAction) ?? `Appel avec ${r.call.contactName} enregistré.`,
        );
        setRequestId(createId('preq'));
        closeForm();
        await reload();
        return;
      }
      const contactId = form.contactId;
      if (!contactId) {
        setMsg(activeContacts.length === 0 ? 'Aucun proche : crée-en un via « création rapide » ou le répertoire.' : 'Choisis un proche dans la liste.');
        return;
      }
      if (editingId) {
        const r = await editCall(db, editingId, { calledAt, note: form.note });
        if (!r.ok) {
          setMsg(ERROR_TEXT[r.code] ?? 'Correction impossible.');
          return;
        }
        setMsg(r.changed ? 'Appel corrigé.' : 'Aucun changement.');
      } else {
        const r = await addCall(db, {
          contactId,
          calledAt,
          note: form.note,
          clientRequestId: requestId,
        });
        if (!r.ok) {
          setMsg(ERROR_TEXT[r.code] ?? 'Enregistrement impossible.');
          return;
        }
        if (!r.duplicate) {
          notifyRealActionReward({ icon: '💛', actionLabel: 'Appel enregistré', realAction: r.realAction });
        }
        setMsg(
          r.duplicate
            ? 'Cet appel était déjà enregistré (double clic ignoré).'
            : formatRealActionToast('Appel enregistré', r.realAction) ?? `Appel avec ${r.call.contactName} enregistré.`,
        );
        setRequestId(createId('preq'));
      }
      closeForm();
      await reload();
    });

  const cancelEntry = (id: string) =>
    run(async () => {
      const db = await getDb();
      const r = await cancelCall(db, id);
      if (!r.ok) {
        setMsg(ERROR_TEXT[r.code] ?? 'Annulation impossible.');
        return;
      }
      setCancelAsk(null);
      setMsg('Appel retiré des statistiques (trace conservée).');
      await reload();
    });

  const saveGoal = () =>
    run(async () => {
      const p = parseWeeklyCallTarget(goalDraft);
      if (!p.ok) {
        setMsg(p.error);
        return;
      }
      const db = await getDb();
      const r = await setWeeklyCallGoal(db, p.value);
      if (!r.ok) {
        setMsg(ERROR_TEXT.invalid_goal);
        return;
      }
      setMsg(r.changed ? `Objectif : ${p.value} appel(s)/semaine à partir du ${shortDate(r.effectiveFrom)}.` : 'Objectif inchangé.');
      await reload();
    });

  const addNewContact = () =>
    run(async () => {
      const n = parseContactName(newContactName);
      if (!n.ok) {
        setMsg(n.error);
        return;
      }
      const db = await getDb();
      const r = await addContact(db, { name: n.value, relation: newContactRelation || null });
      if (!r.ok) {
        setMsg(ERROR_TEXT[r.code] ?? 'Ajout impossible.');
        return;
      }
      setNewContactName('');
      setNewContactRelation('');
      setNewContactOpen(false);
      setMsg(`${r.contact.name} ajouté au répertoire.`);
      await reload();
    });

  const doRename = (id: string) =>
    run(async () => {
      const db = await getDb();
      const r = await updateContactName(db, id, renameDraft);
      if (!r.ok) {
        setMsg(ERROR_TEXT[r.code] ?? 'Renommage impossible.');
        return;
      }
      setRenameId(null);
      setMsg('Nom mis à jour.');
      await reload();
    });

  const doArchive = (id: string) =>
    run(async () => {
      const db = await getDb();
      const r = await archiveContact(db, id);
      if (!r.ok) {
        setMsg(r.code === 'already_archived' ? 'Déjà archivé.' : 'Archivage impossible.');
        return;
      }
      setMsg('Proche archivé : les anciens appels restent visibles.');
      await reload();
    });

  useEffect(() => {
    if (!dash) return;
    setCalYear(Number(dash.monthStart.slice(0, 4)));
    setCalMonth(Number(dash.monthStart.slice(5, 7)));
    setCalMonthDays(dash.monthDays);
  }, [dash]);

  const bilanMonthDays = useMemo((): BilanMonthDay[] => {
    if (!dash) return [];
    const countMap = new Map(calMonthDays.map((d) => [d.localDate, d.count]));
    return datesInMonth(calYear, calMonth).map((localDate) => {
      if (localDate > dash.today) return { localDate, visual: 'future' as const };
      const n = countMap.get(localDate) ?? 0;
      if (n > 0) return { localDate, visual: 'observation' as const };
      return { localDate, visual: 'unknown' as const };
    });
  }, [dash, calYear, calMonth, calMonthDays]);

  const onCalMonthChange = useCallback(
    (year: number, month: number) => {
      if (!dash) return;
      void (async () => {
        setCalYear(year);
        setCalMonth(month);
        const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
        const monthEndDate = new Date(Date.parse(`${monthStart}T12:00:00.000Z`));
        monthEndDate.setUTCMonth(monthEndDate.getUTCMonth() + 1);
        monthEndDate.setUTCDate(0);
        const monthEnd = monthEndDate.toISOString().slice(0, 10);
        const db = await getDb();
        setCalMonthDays(await prochesRepo.countByDayBetween(db, monthStart, monthEnd));
      })();
    },
    [dash],
  );

  if (!dash) {
    return (
      <View testID="habit-tracker-proches-loading">
        <FantasyPanel accent>
          <Body muted>Chargement du suivi proches…</Body>
        </FantasyPanel>
      </View>
    );
  }

  const shownDate = selectedDate ?? dash.today;
  const isToday = shownDate === dash.today;
  const goal = dash.weekTarget;
  const progress = goal != null && goal > 0 ? Math.min(1, dash.weekCallCount / goal) : 0;
  const activeContacts = contacts.filter((c) => c.status === 'active');
  const shownCount = entries.filter((e) => e.status === 'active').length;
  const delta =
    dash.previousWeekCallCount != null ? dash.weekCallCount - dash.previousWeekCallCount : null;

  return (
    <View>
      {LIFESTYLE_PRODUCT ? (
        <TrackerHero testID="habit-tracker-proches-experience" kicker="Proches" icon={Phone} subtitle="Contacts favoris et appels — hors ligne">
          <TrackerProgressSummary
            testID="habit-tracker-proches-metrics"
            metrics={[
              {
                id: 'week',
                label: 'Appels (sem.)',
                value: goal != null ? `${dash.weekCallCount}/${goal}` : String(dash.weekCallCount),
              },
              {
                id: 'people',
                label: 'Personnes',
                value: String(dash.weekDistinctContacts),
              },
              {
                id: 'favorites',
                label: 'Contacts actifs',
                value: String(activeContacts.length),
              },
            ]}
          />
          <TrackerPrimaryAction
            testID="habit-tracker-proches-actions"
            actions={[{ id: 'call', label: "Déclarer un appel", onPress: openAdd, disabled: busy }]}
          />
          {msg ? <Text style={styles.msg}>{msg}</Text> : null}
        </TrackerHero>
      ) : (
        <FantasyPanel accent>
          <Text style={styles.kicker}>Appels · semaine en cours</Text>
          <Text
            style={styles.big}
            accessibilityLabel={`${dash.weekCallCount} appel${dash.weekCallCount > 1 ? 's' : ''} cette semaine${goal != null ? ` sur ${goal}` : ''}`}
          >
            {dash.weekCallCount}
            {goal != null ? ` / ${goal}` : ''}
          </Text>
          {goal != null ? (
            <ProgressBar
              progress={progress}
              label={dash.weekCallCount >= goal ? 'Objectif atteint' : `Encore ${goal - dash.weekCallCount}`}
            />
          ) : null}
          <Text style={styles.small}>
            {dash.weekDistinctContacts} personne{dash.weekDistinctContacts > 1 ? 's' : ''} différente{dash.weekDistinctContacts > 1 ? 's' : ''}
            {delta != null ? ` · semaine passée : ${dash.previousWeekCallCount}` : ''}
          </Text>
          <View style={styles.rowTop}>
            <Button label="J'ai appelé un proche" onPress={openAdd} disabled={busy} />
          </View>
          {msg ? <Text style={styles.msg}>{msg}</Text> : null}
        </FantasyPanel>
      )}

      {dash.recentContacts.length > 0 ? (
        <FantasyPanel>
          <Text style={styles.panelTitle}>Personnes contactées récemment</Text>
          {dash.recentContacts.map((c) => (
            <Text key={c.contactId} style={styles.line}>
              {c.name} · {formatWhen(c.lastCalledAt, tz)}
            </Text>
          ))}
        </FantasyPanel>
      ) : null}

      {formOpen && form ? (
        <FantasyPanel>
          <Text style={styles.panelTitle}>{editingId ? 'Corriger l\'appel' : 'Appeler un proche'}</Text>
          {!editingId ? (
            <>
              <Text style={styles.fieldLabel}>Proche</Text>
              <View style={styles.chips}>
                {activeContacts.map((c) => (
                  <Chip key={c.id} label={c.name} selected={form.contactId === c.id} onPress={() => patch({ contactId: c.id, quickName: '' })} />
                ))}
              </View>
              {activeContacts.length === 0 ? <Body muted>Aucun proche : crée-en un ci-dessous.</Body> : null}
              <Text style={styles.fieldLabel}>Ou création rapide</Text>
              <Field value={form.quickName} onChangeText={(v) => patch({ quickName: v, contactId: '' })} placeholder="Nom / surnom" accessibilityLabel="Nom du proche" />
              <View style={styles.chips}>
                {(['family', 'friend', 'other'] as const).map((r) => (
                  <Chip key={r} label={PROCHES_RELATION_LABEL[r]} selected={form.quickRelation === r} onPress={() => patch({ quickRelation: form.quickRelation === r ? '' : r })} />
                ))}
              </View>
            </>
          ) : (
            <Body muted>Proche : {entries.find((e) => e.id === editingId)?.contactName ?? '—'}</Body>
          )}
          {!editingId ? (
            <CollapsibleSection
              title="Modifier les détails"
              hint="Date, heure, note"
              open={callDetailsOpen}
              onOpenChange={setCallDetailsOpen}
            >
              <View style={styles.chips}>
                {TIME_SHIFTS.map((s) => (
                  <Chip key={s.label} label={s.label} onPress={() => shiftTime(s.minutes)} />
                ))}
              </View>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Field value={form.date} onChangeText={(v) => patch({ date: v })} placeholder="AAAA-MM-JJ" accessibilityLabel="Date de l'appel" />
                </View>
                <View style={{ width: 96, marginLeft: spacing.xs }}>
                  <Field value={form.time} onChangeText={(v) => patch({ time: v })} placeholder="HH:MM" accessibilityLabel="Heure de l'appel" />
                </View>
              </View>
              <Text style={styles.small}>Avant {dash.dayStartHour} h, l'appel compte pour la veille.</Text>
              <Field value={form.note} onChangeText={(v) => patch({ note: v })} placeholder="Note (facultatif)" accessibilityLabel="Note" />
            </CollapsibleSection>
          ) : (
            <>
              <View style={styles.chips}>
                {TIME_SHIFTS.map((s) => (
                  <Chip key={s.label} label={s.label} onPress={() => shiftTime(s.minutes)} />
                ))}
              </View>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Field value={form.date} onChangeText={(v) => patch({ date: v })} placeholder="AAAA-MM-JJ" accessibilityLabel="Date de l'appel" />
                </View>
                <View style={{ width: 96, marginLeft: spacing.xs }}>
                  <Field value={form.time} onChangeText={(v) => patch({ time: v })} placeholder="HH:MM" accessibilityLabel="Heure de l'appel" />
                </View>
              </View>
              <Field value={form.note} onChangeText={(v) => patch({ note: v })} placeholder="Note (facultatif)" accessibilityLabel="Note" />
            </>
          )}
          <View style={styles.actions}>
            <View style={styles.actionCell}>
              <Button label={editingId ? 'Enregistrer' : 'Valider l\'appel'} onPress={() => void submitCall()} disabled={busy} />
            </View>
            <View style={styles.actionCell}>
              <Button label="Fermer" variant="ghost" onPress={closeForm} disabled={busy} />
            </View>
          </View>
        </FantasyPanel>
      ) : null}

      <FantasyPanel>
        <Text style={styles.panelTitle}>Calendrier du mois</Text>
        <MonthlyCalendar
          year={calYear}
          month={calMonth}
          today={dash.today}
          selectedDate={shownDate}
          days={bilanMonthDays}
          onSelectDate={(d) => setSelectedDate(d === dash.today ? null : d)}
          onMonthChange={onCalMonthChange}
        />
        <View style={styles.dayNav}>
          <Button label="←" variant="secondary" compact onPress={() => setSelectedDate(addDays(shownDate, -1))} disabled={busy} />
          <Text style={styles.dayTitle}>
            {isToday ? 'Aujourd\'hui' : shownDate} · {shownCount} appel{shownCount !== 1 ? 's' : ''}
          </Text>
          <Button
            label="→"
            variant="secondary"
            compact
            onPress={() => {
              const next = addDays(shownDate, 1);
              setSelectedDate(next >= dash.today ? null : next);
            }}
            disabled={busy || isToday}
          />
        </View>
        {entries.length === 0 ? <Body muted>Aucun appel ce jour-là.</Body> : null}
        {entries.map((c) => (
          <View key={c.id} style={[styles.entry, c.status === 'cancelled' && styles.entryOff]}>
            <Text style={[styles.entryTitle, c.status === 'cancelled' && styles.struck]}>
              {formatWhen(c.calledAt, tz)} · {c.contactName}
              {c.contactArchived ? ' (archivé)' : ''}
            </Text>
            {c.note ? <Text style={styles.small}>{c.note}</Text> : null}
            {c.status === 'active' ? (
              cancelAsk === c.id ? (
                <View style={styles.row}>
                  <Button label="Oui, annuler" variant="danger" compact onPress={() => void cancelEntry(c.id)} disabled={busy} />
                  <Button label="Non" variant="ghost" compact onPress={() => setCancelAsk(null)} />
                </View>
              ) : (
                <View style={styles.row}>
                  <Button label="Corriger" variant="secondary" compact onPress={() => openEdit(c)} disabled={busy} />
                  <Button label="Annuler l'appel" variant="ghost" compact onPress={() => setCancelAsk(c.id)} disabled={busy} />
                </View>
              )
            ) : (
              <Text style={styles.small}>Annulé — conservé dans l'historique.</Text>
            )}
          </View>
        ))}
      </FantasyPanel>

      <CollapsibleSection title="Objectif hebdomadaire" defaultOpen={false}>
        <FantasyPanel>
          <Body muted>Cible entre 1 et 7 appels. Défaut : 2. Les semaines passées gardent l'objectif d'alors.</Body>
          <Field value={goalDraft} onChangeText={setGoalDraft} keyboardType="number-pad" placeholder="2" accessibilityLabel="Objectif hebdomadaire" />
          <Button label="Enregistrer l'objectif" variant="secondary" onPress={() => void saveGoal()} disabled={busy} />
        </FantasyPanel>
      </CollapsibleSection>

      <CollapsibleSection title="Répertoire des proches" defaultOpen={false}>
        <FantasyPanel>
          {activeContacts.length === 0 ? <Body muted>Aucun proche pour l'instant.</Body> : null}
          {activeContacts.map((c) => (
            <View key={c.id} style={styles.entry}>
              {renameId === c.id ? (
                <View style={styles.row}>
                  <Field value={renameDraft} onChangeText={setRenameDraft} accessibilityLabel="Nouveau nom" />
                  <Button label="OK" compact onPress={() => void doRename(c.id)} disabled={busy} />
                  <Button label="×" variant="ghost" compact onPress={() => setRenameId(null)} />
                </View>
              ) : (
                <>
                  <Text style={styles.entryTitle}>
                    {c.name}{c.relation ? ` · ${PROCHES_RELATION_LABEL[c.relation]}` : ''}
                  </Text>
                  {c.note ? <Text style={styles.small}>{c.note}</Text> : null}
                  <View style={styles.row}>
                    <Button label="Renommer" variant="secondary" compact onPress={() => { setRenameId(c.id); setRenameDraft(c.name); }} disabled={busy} />
                    <Button label="Archiver" variant="ghost" compact onPress={() => void doArchive(c.id)} disabled={busy} />
                  </View>
                </>
              )}
            </View>
          ))}
          {newContactOpen ? (
            <View style={{ marginTop: spacing.sm }}>
              <Field value={newContactName} onChangeText={setNewContactName} placeholder="Nom ou surnom" accessibilityLabel="Nom du nouveau proche" />
              <View style={styles.chips}>
                {(['family', 'friend', 'other'] as const).map((r) => (
                  <Chip key={r} label={PROCHES_RELATION_LABEL[r]} selected={newContactRelation === r} onPress={() => setNewContactRelation(newContactRelation === r ? '' : r)} />
                ))}
              </View>
              <View style={styles.row}>
                <Button label="Ajouter" onPress={() => void addNewContact()} disabled={busy} />
                <Button label="Fermer" variant="ghost" onPress={() => setNewContactOpen(false)} />
              </View>
            </View>
          ) : (
            <Button label="Ajouter un proche" variant="secondary" onPress={() => setNewContactOpen(true)} disabled={busy} />
          )}
        </FantasyPanel>
      </CollapsibleSection>
    </View>
  );
}

const styles = StyleSheet.create({
  kicker: { ...typography.label, color: colors.muted, textAlign: 'center' },
  big: { ...typography.title, color: colors.goldBright, textAlign: 'center', marginVertical: spacing.xs },
  small: { ...typography.caption, color: colors.muted, marginTop: 4 },
  msg: { ...typography.body, color: colors.ember, marginTop: spacing.sm },
  panelTitle: { ...typography.subtitle, color: colors.gold, marginBottom: spacing.xs },
  fieldLabel: { ...typography.caption, color: colors.ink, marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  rowTop: { marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.xs },
  actions: { flexDirection: 'row', marginTop: spacing.md, gap: spacing.sm },
  actionCell: { flex: 1 },
  dayNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: spacing.sm },
  dayTitle: { ...typography.caption, color: colors.ink, flex: 1, textAlign: 'center', marginHorizontal: spacing.xs },
  entry: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cardHighlight,
  },
  entryOff: { opacity: 0.6 },
  entryTitle: { ...typography.body, color: colors.ink },
  struck: { textDecorationLine: 'line-through' },
  line: { ...typography.body, color: colors.ink, marginBottom: 4 },
});