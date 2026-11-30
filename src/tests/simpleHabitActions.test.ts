import * as fs from 'fs';
import * as path from 'path';

describe('V1-06C — actions habitudes simplifiées', () => {
  test('deep link instanceId force mode Suivre sans catégorie', () => {
    const goalsPath = path.join(__dirname, '../../app/(tabs)/goals.tsx');
    const src = fs.readFileSync(goalsPath, 'utf8');
    expect(src).toMatch(/paramInstanceId[\s\S]*setMode\('missions'\)/);
    expect(src).toMatch(/paramInstanceId[\s\S]*setCategoryId\(null\)/);
    expect(src).toMatch(/setOtherQuestsOpen\(true\)/);
  });

  test('scroll highlight inclut hauteur en-tête section', () => {
    const blockPath = path.join(__dirname, '../design-system/OtherRenewableQuestsBlock.tsx');
    const src = fs.readFileSync(blockPath, 'utf8');
    expect(src).toMatch(/sectionHeadHeight\.current \+ y/);
    expect(src).toMatch(/onHeadLayout/);
  });

  test('vape : Terminer et J\'ai raté sur l\'écran principal', () => {
    const vapePath = path.join(__dirname, '../design-system/VapeTracker.tsx');
    const src = fs.readFileSync(vapePath, 'utf8');
    expect(src).toMatch(/label="Terminer"/);
    expect(src).toMatch(/label="J'ai raté"/);
    expect(src).toMatch(/Repousser une envie/);
  });

  test('proches : libellés V1-06C', () => {
    const p = path.join(__dirname, '../design-system/ProchesTracker.tsx');
    const src = fs.readFileSync(p, 'utf8');
    expect(src).toMatch(/J'ai appelé un proche/);
    expect(src).toMatch(/Valider l\\'appel/);
    expect(src).toMatch(/Modifier les détails/);
  });

  test('divers : nouvelles activités ménagères', () => {
    const catalog = path.join(__dirname, '../data/content/diversActivities.ts');
    const src = fs.readFileSync(catalog, 'utf8');
    for (const id of ['dishes', 'trash', 'laundry', 'vacuum', 'cook_meal', 'tidy_room']) {
      expect(src).toContain(`id: '${id}'`);
    }
  });

  test('alcool : préréglages rapides V1-06C', () => {
    const alcohol = path.join(__dirname, '../domain/rules/alcohol.ts');
    const src = fs.readFileSync(alcohol, 'utf8');
    for (const label of ['Demi 25 cl', 'Pinte 50 cl', 'Vin', 'Shooter', 'Cocktail', 'Autre']) {
      expect(src).toContain(label);
    }
  });
});