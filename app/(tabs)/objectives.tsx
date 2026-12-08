import { LIFESTYLE_PRODUCT } from '@/src/config/lifestyleProduct';
import { LifestyleMissionsOverview } from '@/src/design-system/LifestyleMissionsOverview';
import { GoalsTabScreen } from './goals';

export default function ObjectivesTabScreen() {
  if (LIFESTYLE_PRODUCT) return <LifestyleMissionsOverview />;
  return <GoalsTabScreen fixedMode="missions" screenTitle="Objectifs" />;
}