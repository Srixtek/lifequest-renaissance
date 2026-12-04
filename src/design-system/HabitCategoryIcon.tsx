import type { HabitCategoryId } from '../domain/models/types';
import { GameIcon } from './GameIcon';
import type { EloriaIconId } from './gameIconRegistry';
import { HABIT_CATEGORY_BY_ID } from '../data/content/habitCategories';

type Props = {
  categoryId: HabitCategoryId;
  size?: number;
  color?: string;
  accessibilityLabel?: string;
};

export function habitCategoryIconId(categoryId: HabitCategoryId): EloriaIconId {
  return HABIT_CATEGORY_BY_ID[categoryId].iconId;
}

export function HabitCategoryIcon({ categoryId, size = 22, color, accessibilityLabel }: Props) {
  const def = HABIT_CATEGORY_BY_ID[categoryId];
  return (
    <GameIcon
      id={def.iconId}
      size={size}
      color={color}
      accessibilityLabel={accessibilityLabel ?? def.label}
    />
  );
}