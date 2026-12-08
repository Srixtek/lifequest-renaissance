import type { Db } from '../../data/db/client';
import * as challengeSessionRepo from '../../data/db/repositories/challengeSessionRepo';
import {
  getRenewableQuestBoard,
  type RenewableBoardEntry,
} from './renewableQuestService';
import { getQuestBoard } from './questService';
import { buildCampNextChallenge } from './campNextChallenge';
import { isInternalEconomyProof } from '../../data/content/renewableQuestTemplates';
import type { GoalDefinition, TrackingEvent } from '../models/types';
import { LIFESTYLE_PRODUCT } from '../../config/lifestyleProduct';

export type WhatToDoRoute =
  | { kind: 'adventure'; tab: 'royaume'; instanceId?: string }
  | { kind: 'camp' }
  | { kind: 'goals'; instanceId?: string }
  | { kind: 'vape-adaptive' }
  | { kind: 'challenges'; challengeType: string };

export interface WhatToDoNow {
  title: string;
  subtitle: string;
  cta: string;
  targetLine?: string;
  route: WhatToDoRoute;
  kind: 'chrono' | 'claim' | 'adaptive' | 'habit' | 'quest' | 'idle';
}

function entryHasRunningTimer(e: RenewableBoardEntry): boolean {
  return e.timerRunning;
}

function isRealLifeOffer(e: RenewableBoardEntry): boolean {
  return !isInternalEconomyProof(e.template.proof);
}

export async function buildWhatToDoNow(
  db: Db,
  input: {
    activeGoals: GoalDefinition[];
    todayTracking: Record<string, TrackingEvent | null>;
    vapeDelayMin: number | null;
    vapeRunning: boolean;
  },
): Promise<WhatToDoNow> {
  const renewable = await getRenewableQuestBoard(db);
  const running = renewable.entries.find((e) => e.state === 'active' && entryHasRunningTimer(e));
  if (running) {
    return {
      title: `Chrono : ${running.template.title}`,
      subtitle: running.progress.label,
      cta: 'Reprendre la quête',
      route: { kind: 'goals', instanceId: running.instanceId },
      kind: 'chrono',
    };
  }

  for (const type of ['sport', 'no_screen'] as const) {
    const s = await challengeSessionRepo.getRunningByType(db, type);
    if (s) {
      return {
        title: 'Défi en cours',
        subtitle: `${type === 'sport' ? 'Sport' : 'Sans écran'} — chrono actif`,
        cta: 'Voir le défi',
        route: { kind: 'challenges', challengeType: type },
        kind: 'chrono',
      };
    }
  }

  const renewableReady = renewable.entries.find((e) => e.state === 'ready' && isRealLifeOffer(e));
  if (renewableReady) {
    return {
      title: `Réclamer : ${renewableReady.template.title}`,
      subtitle: LIFESTYLE_PRODUCT
        ? 'Objectif prêt à valider'
        : `+${renewableReady.template.rewardGold} or t'attendent`,
      cta: 'Réclamer la récompense',
      route: { kind: 'goals', instanceId: renewableReady.instanceId },
      kind: 'claim',
    };
  }
  const legacyReady = (await getQuestBoard(db)).entries.find((e) => e.state === 'ready');
  if (legacyReady) {
    return {
      title: `Réclamer : ${legacyReady.def.title}`,
      subtitle: 'Quête des Légendes prête',
      cta: 'Aller aux quêtes',
      route: { kind: 'goals' },
      kind: 'claim',
    };
  }

  if (input.vapeRunning) {
    return {
      title: 'Défi vape en cours',
      subtitle: 'Reprends ton défi adaptatif',
      cta: 'Ouvrir le défi vape',
      route: { kind: 'vape-adaptive' },
      kind: 'adaptive',
    };
  }

  const offered = renewable.recommended.find(
    (e) => isRealLifeOffer(e) && (e.state === 'offered' || e.state === 'active'),
  );
  if (offered) {
    return {
      title: offered.template.title,
      subtitle: offered.template.nextStep,
      cta: offered.state === 'active' ? 'Continuer la quête' : 'Accepter la quête',
      route: { kind: 'goals', instanceId: offered.instanceId },
      kind: 'quest',
    };
  }

  const camp = buildCampNextChallenge(input);
  const campRoute: WhatToDoRoute =
    camp.route.kind === 'vape-adaptive'
      ? { kind: 'vape-adaptive' }
      : camp.route.kind === 'challenges'
        ? { kind: 'challenges', challengeType: camp.route.challengeType }
        : { kind: 'goals' };

  if (!camp.empty) {
    return {
      title: camp.title,
      subtitle: camp.subtitle,
      cta: camp.cta,
      targetLine: camp.targetLine,
      route: campRoute,
      kind: 'habit',
    };
  }

  return {
    title: camp.title,
    subtitle: camp.subtitle,
    cta: camp.cta,
    targetLine: camp.targetLine,
    route: campRoute,
    kind: 'idle',
  };
}