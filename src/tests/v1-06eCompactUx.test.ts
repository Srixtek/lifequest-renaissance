import * as fs from 'fs';
import * as path from 'path';

describe('V1-06E — UX compacte', () => {
  test('Bilan sans stats RPG dupliquées', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(src).not.toMatch(/XP totale/);
    expect(src).toMatch(/onglet Héros/);
  });

  test('missions actives : bouton Continuer', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../src/design-system/DailyQuestsBlock.tsx'), 'utf8');
    expect(src).toMatch(/dailyActionLabel\(card\)/);
    expect(fs.readFileSync(path.join(__dirname, '../../src/domain/services/dailyQuestNavigation.ts'), 'utf8')).toMatch(/return 'Continuer'/);
  });

  test('pompes affichées en unité lisible', () => {
    const { formatReps } = require('../domain/rules/sport') as typeof import('../domain/rules/sport');
    expect(formatReps(8, 'pushups')).toBe('8 pompes');
    expect(formatReps(1, 'pushups')).toBe('1 pompe');
  });

  test('whatToDo sans priorité combat/forge sur l\'accueil', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../../src/domain/services/whatToDoNowService.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/Reprendre le combat/);
    expect(src).not.toMatch(/Améliorer la forge/);
  });
});