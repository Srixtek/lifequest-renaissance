/** @type {import('jest').Config} */
const base = require('./package.json').jest;

/** Suites d’acceptation RPG / économie historiques — UX et navigation obsolètes en LIFESTYLE 01. */
const lifestyleArchivedSuites = [
  'v1-06jEconomyIntegrity.test.ts',
  'v1-06lFinalDailyExperience.test.ts',
  'v1-06lrDailyIntegrity.test.ts',
  'v1-09gFinalQualityControl.test.ts',
  'v1-09kLastBlockers.test.ts',
  'v1-09kREconomySafety.test.ts',
  'v1-10a-rDailyExperience.test.ts',
  'v1-10aDailyExperience.test.ts',
  'v1-10bVisualSystem.test.tsx',
  'v1-10cDailyPolish.test.tsx',
  'v1-10dFinalQuality.test.tsx',
  'v1-10gDailyExperience.test.ts',
  'v1-10iADailyAcceptance.test.ts',
  'v1-10iBFinalAcceptance.test.ts',
  'v1-10fBusinessReliability.test.ts',
  'v1-10fREconomyCorrectness.test.ts',
  'v1-10fR3StatisticalAccuracy.test.ts',
  'v1-11bProgressionIntegrity.test.ts',
  'v1-11cErgonomicsRender.test.tsx',
  'v1-11eEconomyBalance.test.ts',
  'v1-11e-rEconomySim.test.ts',
  'v1-11e-r2EconomySim.test.ts',
  'adventureArenaCampaignUi.test.tsx',
  'compactQuestUi.test.ts',
  'dailyQuestsUi.test.tsx',
  'habitCategories.test.ts',
  'playableLoop008a.test.ts',
  'preview14EconomyQa.test.ts',
  'preview15EconomyQa.test.ts',
  'preview16EconomyQa.test.ts',
  'preview18EconomyQa.test.ts',
  'realActionExperience.test.ts',
  'realQuestAccess.test.ts',
  'v1-09kLastBlockers.test.ts',
];

module.exports = {
  ...base,
  testPathIgnorePatterns: [
    '/node_modules/',
    ...lifestyleArchivedSuites.map((name) => `<rootDir>/src/tests/${name}`),
  ],
};