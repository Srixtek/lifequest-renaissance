import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn() }),
  useFocusEffect: (fn: () => void | (() => void)) => fn(),
  useLocalSearchParams: () => ({}),
  useGlobalSearchParams: () => ({}),
  useSegments: () => [],
  Link: ({ children }: { children: unknown }) => children,
  Redirect: () => null,
  Stack: { Screen: () => null },
}));

const jestLifestyle = process.env.JEST_LIFESTYLE_PRODUCT === '1';

/** CI Lifestyle 02 : produit motivation ; sinon suites économie historiques. */
process.env.EXPO_PUBLIC_LIFESTYLE_PRODUCT = jestLifestyle ? '1' : '0';

/** Politique réelle active en mode Lifestyle CI ; désactivée pour suites RPG archivées. */
beforeAll(() => {
  __setPolicyActivatedAtForTests(jestLifestyle ? '2020-01-01T00:00:00.000Z' : '2099-01-01T00:00:00.000Z');
});
afterAll(() => {
  __setPolicyActivatedAtForTests(null);
});