jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

let mockDb: unknown;
jest.mock('../data/db/client', () => ({
  ...jest.requireActual('../data/db/client'),
  getDb: async () => mockDb,
}));
jest.mock('expo-router', () => {
  const React = require('react');
  return {
    useRouter: () => ({ push: jest.fn() }),
    useFocusEffect: (cb: () => void | (() => void)) => {
      React.useEffect(() => cb(), []);
    },
  };
});

import { render, screen } from '@testing-library/react-native';
import { PornTracker } from '../design-system/PornTracker';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('PornTracker (UI)', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    mockDb = t.db;
  });
  afterEach(() => t.close());

  test('abstinence mode : pas de chips de correction passée', async () => {
    await render(<PornTracker abstinenceMode />);
    expect(await screen.findByText(/Sans pornographie/)).toBeTruthy();
    expect(screen.queryByText(/Cédé il y a/)).toBeNull();
  });
});