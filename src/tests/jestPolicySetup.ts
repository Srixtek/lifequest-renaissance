import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';

/** Désactive les récompenses d'action réelle dans les suites historiques (dates de test en 2026). */
beforeAll(() => {
  __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
});
afterAll(() => {
  __setPolicyActivatedAtForTests(null);
});