import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const ROOT = path.resolve(__dirname);

function viteRequireAssetPlugin() {
  return {
    name: 'vite-require-asset',
    transform(code: string, id: string) {
      if (!/\.(tsx?|jsx?)$/.test(id) || !code.includes('require(')) return null;
      const imports: string[] = [];
      let idx = 0;
      const next = code.replace(
        /require\((['"])([^'"]+\.(png|jpg|jpeg|webp|ogg|wasm))\1\)/g,
        (_m, _q, rel: string) => {
          const name = `__vite_req_asset_${idx++}`;
          imports.push(`import ${name} from ${JSON.stringify(rel)}`);
          return name;
        },
      );
      if (idx === 0) return null;
      return { code: `${imports.join('\n')}\n${next}`, map: null };
    },
  };
}

/** Prévisualisation RPG hors SQLite — partage les composants Android (V1-10H-R3). */
export default defineConfig({
  root: path.join(ROOT, 'visual-vite'),
  plugins: [viteRequireAssetPlugin(), react()],
  define: {
    __DEV__: 'true',
    'process.env.EXPO_PUBLIC_VISUAL_QA': '"0"',
    global: 'globalThis',
  },
  resolve: {
    extensions: ['.web.tsx', '.web.ts', '.web.jsx', '.web.js', '.tsx', '.ts', '.jsx', '.js'],
    alias: [
      { find: '@/', replacement: `${ROOT}/` },
      {
        find: '@react-native/assets-registry/registry',
        replacement: path.join(ROOT, 'visual-vite/stubs/assets-registry.ts'),
      },
      { find: 'react-native', replacement: 'react-native-web' },
      { find: 'expo-router', replacement: path.join(ROOT, 'visual-vite/stubs/empty.ts') },
      { find: 'expo-sqlite', replacement: path.join(ROOT, 'visual-vite/stubs/expo-sqlite.ts') },
      { find: 'expo-secure-store', replacement: path.join(ROOT, 'visual-vite/stubs/empty.ts') },
      { find: 'expo-audio', replacement: path.join(ROOT, 'visual-vite/stubs/empty.ts') },
      { find: 'expo-font', replacement: path.join(ROOT, 'visual-vite/stubs/empty.ts') },
      { find: 'expo-constants', replacement: path.join(ROOT, 'visual-vite/stubs/empty.ts') },
      {
        find: 'react-native-reanimated',
        replacement: path.join(ROOT, 'visual-vite/stubs/reanimated.ts'),
      },
    ],
  },
  server: {
    port: 5199,
    strictPort: true,
  },
  build: {
    outDir: path.join(ROOT, 'dist-visual-vite'),
    emptyOutDir: true,
    sourcemap: true,
  },
  assetsInclude: ['**/*.png', '**/*.jpg', '**/*.wasm', '**/*.ogg'],
});