import { Text } from 'react-native';
import { Wine } from 'lucide-react-native';
import type { AlcoholDashboard } from '../../../domain/services/alcoholTrackerService';
import { formatElapsedSince } from '../../../domain/rules/alcohol';
import { typography, useThemedStyles } from '../../theme';
import { useMasterpieceSemanticTokens } from '../semanticTokens';
import { TrackerHero } from './TrackerHero';
import { TrackerProgressSummary } from './TrackerProgressSummary';
import { TrackerCalendarPreview, type TrackerCalendarDay } from './TrackerCalendarPreview';
import { TrackerPrimaryAction } from './TrackerPrimaryAction';
import type { ComponentProps } from 'react';

type TrackerAction = ComponentProps<typeof TrackerPrimaryAction>['actions'][number];

type Props = {
  dash: AlcoholDashboard;
  sinceElapsedSec: number;
  busy: boolean;
  msg: string | null;
  onDeclareZero: () => void;
  onAddDrink: () => void;
  onRevokeZero?: () => void;
};

function weekDays(dash: AlcoholDashboard): TrackerCalendarDay[] {
  const today = dash.today;
  return dash.last7Days.map((d) => {
    const [, , dayNum] = d.localDate.split('-');
    let visual: TrackerCalendarDay['visual'] = 'unknown';
    if (d.localDate > today) visual = 'future';
    else if (d.status === 'zero_declared') visual = 'zero';
    else if (d.status === 'drinks') visual = 'drinks';
    else visual = 'unknown';
    if (d.localDate === today) visual = d.status === 'drinks' ? 'drinks' : d.status === 'zero_declared' ? 'zero' : 'today';
    const statusFr =
      d.status === 'drinks'
        ? 'avec consommation'
        : d.status === 'zero_declared'
          ? 'sans alcool confirmé'
          : 'non renseigné';
    return {
      label: dayNum,
      visual,
      accessibilityLabel: `${d.localDate} : ${statusFr}`,
    };
  });
}

export function AlcoholLifestyleHeader({
  dash,
  sinceElapsedSec,
  busy,
  msg,
  onDeclareZero,
  onAddDrink,
  onRevokeZero,
}: Props) {
  const semantic = useMasterpieceSemanticTokens();
  const styles = useThemedStyles(() => ({
    status: { ...typography.title, color: semantic.text.primary, fontWeight: '800', marginTop: 4 },
    msg: { ...typography.caption, color: semantic.feedback.warning, marginTop: 8 },
  }));

  const todayLine =
    dash.todayStatus === 'drinks'
      ? "Consommation enregistrée aujourd'hui"
      : dash.todayStatus === 'zero_declared'
        ? 'Jour sans alcool confirmé'
        : 'Jour non renseigné';

  const actions: TrackerAction[] = [
    { id: 'zero', label: 'Jour sans alcool', variant: 'secondary', onPress: onDeclareZero },
    { id: 'add', label: 'Enregistrer consommation', variant: 'primary', onPress: onAddDrink },
  ];
  if (dash.todayStatus === 'zero_declared' && onRevokeZero) {
    actions.push({ id: 'revoke', label: 'Retirer confirmation 0', variant: 'ghost' as const, onPress: onRevokeZero });
  }

  return (
    <TrackerHero
      testID="habit-tracker-alcool-experience"
      kicker="Alcool — suivi"
      icon={Wine}
      subtitle="Les jours sans saisie ne comptent pas comme sobres."
    >
      <Text style={styles.status}>{todayLine}</Text>
      <TrackerProgressSummary
        testID="habit-tracker-alcool-metrics"
        metrics={[
          {
            id: 'week-zero',
            label: 'Jours 0 (sem.)',
            value: String(dash.week.zeroDays),
            hint: `${dash.week.documentedDays} jour(s) documenté(s)`,
          },
          {
            id: 'week-drink',
            label: 'Jours avec alcool',
            value: String(dash.week.drinkDays),
          },
          {
            id: 'since',
            label: 'Depuis dernière saisie',
            value: dash.since ? formatElapsedSince(sinceElapsedSec) : '—',
          },
        ]}
      />
      <TrackerCalendarPreview testID="habit-tracker-alcool-week" days={weekDays(dash)} title="7 derniers jours" />
      <TrackerPrimaryAction testID="habit-tracker-alcool-actions" actions={actions.map((a) => ({ ...a, disabled: busy }))} />
      {msg ? <Text style={styles.msg}>{msg}</Text> : null}
    </TrackerHero>
  );
}