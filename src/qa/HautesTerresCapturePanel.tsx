import { ScrollView, View, useWindowDimensions } from 'react-native';
import { Text } from 'react-native';
import { TabWalletTitleBar } from '../design-system/ux/TabWalletTitleBar';
import { HautesTerresHomeHero } from '../design-system/masterpiece/HautesTerresHomeHero';
import { MasterpieceDaProvider } from '../design-system/masterpiece/da/MasterpieceDaContext';
import { useMasterpieceSemanticTokens } from '../design-system/masterpiece/semanticTokens';
import {
  hautesTerresPilotCanvas,
  nocturneCanvasColor,
} from '../design-system/masterpiece/nocturne/nocturneSurfaces';
import { MasterpieceCampChronoCard } from '../design-system/masterpiece/MasterpieceCampChronoCard';
import {
  MasterpieceMissionCompactRow,
  MasterpieceMissionListGroup,
} from '../design-system/masterpiece/MasterpieceMissionListGroup';
import { MasterpieceHabitsWeekList } from '../design-system/masterpiece/MasterpieceHabitsWeekList';
import { MasterpieceBilanHautesTerresSynth } from '../design-system/masterpiece/MasterpieceBilanHautesTerresSynth';
import { MasterpieceFilterChip } from '../design-system/masterpiece/MasterpieceFilterChip';
import { MasterpieceWeekCalendar } from '../design-system/masterpiece/calendar/WeekCalendar';
import { CalendarNavigation } from '../design-system/masterpiece/calendar';
import { LifestyleSettingsHub } from '../design-system/LifestyleSettingsHub';
import { spacing, typography } from '../design-system/theme';
import {
  Database,
  LifeBuoy,
  Palette,
  PlusCircle,
  Shield,
  SlidersHorizontal,
  UserRound,
  Volume2,
} from 'lucide-react-native';
import {
  HT_CAPTURE_BILAN_RECORDS,
  HT_CAPTURE_BILAN_SYNTH,
  HT_CAPTURE_HABITS_OVERVIEW,
  HT_CAPTURE_MISSION_CARDS,
} from './hautesTerresCaptureFixtures';

export type HautesTerresCapturePanelId =
  | 'accueil'
  | 'habitudes'
  | 'bilan'
  | 'bilan-scroll'
  | 'journal'
  | 'parametres';

const NOOP = () => undefined;

const SETTINGS_ROWS = [
  {
    route: '/settings/profile',
    title: 'Profil',
    subtitle: 'Pseudo, icône, fuseau, début de journée',
    icon: UserRound,
    testID: 'lifestyle-settings-nav-profile',
  },
  {
    route: '/settings/appearance',
    title: 'Apparence',
    subtitle: '6 thèmes immersifs',
    icon: Palette,
    testID: 'lifestyle-settings-nav-appearance',
  },
  {
    route: '/settings/home',
    title: "Personnalisation de l'Accueil",
    subtitle: 'Sections, raccourcis, densité',
    icon: SlidersHorizontal,
    testID: 'lifestyle-settings-nav-home',
  },
  {
    route: '/settings/privacy',
    title: 'Confidentialité',
    subtitle: 'Local, mode discret',
    icon: Shield,
    testID: 'lifestyle-settings-nav-privacy',
  },
  {
    route: '/settings/feedback',
    title: 'Sons & vibrations',
    icon: Volume2,
    testID: 'lifestyle-settings-nav-feedback',
  },
  {
    route: '/settings/backup',
    title: 'Sauvegardes & intégrité',
    icon: Database,
    testID: 'lifestyle-settings-nav-backup',
  },
  {
    route: '/settings/data',
    title: 'Gestion des données',
    subtitle: 'Export & réinitialisation',
    icon: Shield,
    testID: 'lifestyle-settings-nav-data',
  },
  {
    route: '/settings/habit',
    title: 'Créer une habitude',
    icon: PlusCircle,
    testID: 'lifestyle-settings-nav-habit',
  },
  {
    route: '/settings/help',
    title: 'Aide & informations',
    icon: LifeBuoy,
    testID: 'lifestyle-settings-nav-help',
  },
] as const;

function ChronoPair({ chronoSingleCol }: { chronoSingleCol: boolean }) {
  const cardStyle = chronoSingleCol
    ? { width: '100%' as const }
    : { width: '48%' as const, flexGrow: 1, minWidth: 148, maxWidth: '49%' as const };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.xs }}>
      <MasterpieceCampChronoCard
        testID="ht-capture-chrono-vape"
        label="Vape"
        category="vape"
        tickLabel="03:12:08"
        timeFormat="vape"
        active
        pendingClaims={0}
        projection={null}
        busy={false}
        msg={null}
        onStart={NOOP}
        onTerminate={NOOP}
        onClaim={NOOP}
        onCancel={NOOP}
        cardStyle={cardStyle}
      />
      <MasterpieceCampChronoCard
        testID="ht-capture-chrono-sans-ecran"
        label="Sans écran"
        category="sans_ecran"
        tickLabel="01:42:00"
        timeFormat="vape"
        active
        pendingClaims={0}
        projection={null}
        busy={false}
        msg={null}
        onStart={NOOP}
        onTerminate={NOOP}
        onClaim={NOOP}
        onCancel={NOOP}
        cardStyle={cardStyle}
      />
    </View>
  );
}

function PanelBody({ panel }: { panel: HautesTerresCapturePanelId }) {
  const semantic = useMasterpieceSemanticTokens();
  const { width } = useWindowDimensions();
  const chronoSingleCol = width < 300;
  const bg = nocturneCanvasColor(hautesTerresPilotCanvas(semantic));
  const pad = { paddingHorizontal: spacing.md, paddingBottom: spacing.xl };

  if (panel === 'parametres') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad}>
        <Text
          testID="lifestyle-settings-hub-title"
          style={{ fontSize: 20, fontWeight: '800', marginBottom: spacing.sm, color: semantic.text.primary }}
        >
          Paramètres
        </Text>
        <LifestyleSettingsHub rows={[...SETTINGS_ROWS]} />
      </ScrollView>
    );
  }

  if (panel === 'journal') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad}>
        <TabWalletTitleBar title="Journal" showBrandWordmark />
        <CalendarNavigation
          title={HT_CAPTURE_HABITS_OVERVIEW.weekLabel}
          onPrevious={NOOP}
          onNext={NOOP}
          onToday={NOOP}
          testID="journal-week-nav"
        />
        <MasterpieceWeekCalendar
          today="2026-12-15"
          weekAnchor="2026-12-12"
          selectedDate="2026-12-12"
          onSelectDate={NOOP}
          activityByDate={{ '2026-12-10': 2, '2026-12-12': 4, '2026-12-14': 1 }}
        />
      </ScrollView>
    );
  }

  if (panel === 'habitudes') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad}>
        <TabWalletTitleBar title="Habitudes" showBrandWordmark />
        <MasterpieceHabitsWeekList overview={HT_CAPTURE_HABITS_OVERVIEW} onSelect={NOOP} />
      </ScrollView>
    );
  }

  if (panel === 'bilan' || panel === 'bilan-scroll') {
    const scrollToRecords = panel === 'bilan-scroll';
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: bg }}
        contentContainerStyle={pad}
        testID={scrollToRecords ? 'hautes-terres-capture-bilan-scroll' : undefined}
      >
        <TabWalletTitleBar title="Bilan" showBrandWordmark />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
          {(['7d', '30d', '90d', '365d'] as const).map((id, i) => (
            <MasterpieceFilterChip key={id} label={id === '365d' ? '1 an' : id.replace('d', ' j')} selected={i === 2} onPress={NOOP} />
          ))}
        </View>
        <MasterpieceBilanHautesTerresSynth synth={HT_CAPTURE_BILAN_SYNTH} periodDaysLabel="90 j" />
        <View testID="bilan-hautes-terres-records-capture" style={{ marginTop: spacing.sm }}>
          <Text style={{ ...typography.subtitle, fontWeight: '700', color: semantic.text.primary, marginBottom: spacing.xs }}>
            Records sur la période
          </Text>
          {HT_CAPTURE_BILAN_RECORDS.map((r) => (
            <View
              key={r.label}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingVertical: spacing.sm,
                borderTopWidth: 1,
                borderTopColor: semantic.border.subtle,
              }}
            >
              <Text style={{ color: semantic.text.secondary }}>{r.label}</Text>
              <Text style={{ fontWeight: '700', color: semantic.accent.reward }}>{r.value}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad}>
      <TabWalletTitleBar title="Accueil" showBrandWordmark />
      <HautesTerresHomeHero
        dateLabel="dimanche 20 décembre"
        pseudo="Fixture90j"
        routineSummary={{ done: 2, total: 3, label: 'étapes du soir' }}
      />
      <ChronoPair chronoSingleCol={chronoSingleCol} />
      <MasterpieceMissionListGroup>
        {HT_CAPTURE_MISSION_CARDS.map((card, index) => (
          <MasterpieceMissionCompactRow
            key={card.offerId}
            card={card}
            busy={false}
            slotsFull={false}
            showDivider={index > 0}
            onAccept={NOOP}
            onReplace={NOOP}
            onClaim={NOOP}
            onAbandon={NOOP}
            onOpen={NOOP}
          />
        ))}
      </MasterpieceMissionListGroup>
    </ScrollView>
  );
}

export function HautesTerresCapturePanel({ panel }: { panel: HautesTerresCapturePanelId }) {
  return (
    <MasterpieceDaProvider variant="nocturne">
      <View style={{ flex: 1 }} testID="hautes-terres-capture-root">
        <PanelBody panel={panel} />
      </View>
    </MasterpieceDaProvider>
  );
}