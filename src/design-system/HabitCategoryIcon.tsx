import type { HabitCategoryId } from '../domain/models/types';
import { GameIcon } from './GameIcon';
import type { EloriaIconId } from './gameIconRegistry';
import { HABIT_CATEGORY_BY_ID } from '../data/content/habitCategories';
import { BILAN_EXTRA_CATEGORIES } from '../domain/services/bilanAdvancedService';

type Props = {
  categoryId: HabitCategoryId | 'porn';
  size?: number;
  color?: string;
  accessibilityLabel?: string;
};

export function habitCategoryIconId(categoryId: HabitCategoryId | 'porn'): EloriaIconId {
  if (categoryId === 'porn') return 'habit_porn';
  return HABIT_CATEGORY_BY_ID[categoryId].iconId;
}

export function HabitCategoryIcon({ categoryId, size = 22, color, accessibilityLabel }: Props) {
  const id = habitCategoryIconId(categoryId);
  const label =
    accessibilityLabel ??
    (categoryId === 'porn' ? BILAN_EXTRA_CATEGORIES.porn.label : HABIT_CATEGORY_BY_ID[categoryId].label);
  return <GameIcon id={id} size={size} color={color} accessibilityLabel={label} />;
}