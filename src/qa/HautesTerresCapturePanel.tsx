import { ScrollView, View, useWindowDimensions } from 'react-native';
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
import { spacing } from '../design-system/theme';
import {
  HT_CAPTURE_BILAN_SYNTH,
  HT_CAPTURE_HABITS_OVERVIEW,
  HT_CAPTURE_MISSION_CARDS,
} from './hautesTerresCaptureFixtures';

export type HautesTerresCapturePanelId = 'accueil' | 'habitudes' | 'bilan';

const NOOP = () => undefined;

function PanelBody({ panel }: { panel: HautesTerresCapturePanelId }) {
  const semantic = useMasterpieceSemanticTokens();
  const { width } = useWindowDimensions();
  const chronoSingleCol = width < 360;
  const bg = nocturneCanvasColor(hautesTerresPilotCanvas(semantic));

  const pad = { paddingHorizontal: spacing.md, paddingBottom: spacing.xl };

  if (panel === 'habitudes') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad}>
        <TabWalletTitleBar title="Habitudes" showBrandWordmark />
        <MasterpieceHabitsWeekList overview={HT_CAPTURE_HABITS_OVERVIEW} onSelect={NOOP} />
      </ScrollView>
    );
  }

  if (panel === 'bilan') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad}>
        <TabWalletTitleBar title="Bilan" showBrandWordmark />
        <MasterpieceBilanHautesTerresSynth synth={HT_CAPTURE_BILAN_SYNTH} periodDaysLabel="90 jours" />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={pad}>
      <TabWalletTitleBar title="Accueil" showBrandWordmark />
      <HautesTerresHomeHero
        dateLabel="mercredi 10 décembre"
        pseudo="Fixture90j"
        routineSummary={{ done: 2, total: 4, label: 'Routines du matin' }}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: spacing.sm }}>
        <MasterpieceCampChronoCard
          testID="ht-capture-chrono-vape"
          label="Vape"
          category="vape"
          tickLabel="3 h 12"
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
          cardStyle={
            chronoSingleCol
              ? { width: '100%' }
              : { width: '48%', flexGrow: 1, minWidth: 148, maxWidth: '49%' }
          }
        />
        <MasterpieceCampChronoCard
          testID="ht-capture-chrono-alcool"
          label="Alcool"
          category="alcool"
          tickLabel="5 j 4 h"
          timeFormat="alcohol"
          active
          pendingClaims={1}
          projection={null}
          busy={false}
          msg={null}
          onStart={NOOP}
          onTerminate={NOOP}
          onClaim={NOOP}
          onCancel={NOOP}
          cardStyle={
            chronoSingleCol
              ? { width: '100%' }
              : { width: '48%', flexGrow: 1, minWidth: 148, maxWidth: '49%' }
          }
        />
      </View>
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