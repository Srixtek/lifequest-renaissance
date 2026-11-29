#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const skip = new Set(['scripts', 'node_modules', 'dist', '.git', 'theme.ts', 'ThemeProvider.tsx']);

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (skip.has(name)) continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith('.tsx') && !name.includes('.test.')) out.push(p);
  }
  return out;
}

function findFunctionBodyBrace(src, startIdx) {
  let i = startIdx;
  while (i < src.length && src[i] !== '(') i++;
  if (i >= src.length) return -1;
  let depth = 0;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) {
        i++;
        while (i < src.length && /\s/.test(src[i])) i++;
        if (src[i] === ':' || src[i] === '<') {
          while (i < src.length && src[i] !== '{') i++;
        }
        if (src[i] === '{') return i;
        return -1;
      }
    }
  }
  return -1;
}

function transform(file) {
  let src = fs.readFileSync(file, 'utf8');
  if (!src.includes('StyleSheet.create')) return false;
  if (src.includes('useThemedStyles')) return false;

  const stylesMatch = src.match(/\nconst styles = StyleSheet\.create\(\{[\s\S]*?\n\}\);\s*$/);
  if (!stylesMatch) return false;

  const stylesInner = stylesMatch[0]
    .replace(/^\nconst styles = StyleSheet\.create\(\{/, '')
    .replace(/\}\);\s*$/, '');

  const fnRe = /export (?:default )?function \w+/g;
  const m = fnRe.exec(src);
  if (!m) return false;

  const bodyBrace = findFunctionBodyBrace(src, m.index);
  if (bodyBrace < 0) return false;

  const hook = `\n  const styles = useThemedStyles((colors) => ({${stylesInner}}));\n`;
  src = src.slice(0, bodyBrace + 1) + hook + src.slice(bodyBrace + 1);
  src = src.replace(stylesMatch[0], '');

  const themeImport = src.includes("from './theme'")
    ? /import \{([^}]+)\} from '\.\/theme';/
    : src.includes("from '@/src/design-system/theme'")
      ? /import \{([^}]+)\} from '@\/src\/design-system\/theme';/
      : null;

  if (themeImport) {
    src = src.replace(themeImport, (full, inner) => {
      const parts = inner.split(',').map((s) => s.trim()).filter(Boolean);
      const filtered = parts.filter((p) => p !== 'colors');
      if (!filtered.includes('useThemedStyles')) filtered.push('useThemedStyles');
      const pathPart = full.includes("'./theme'") ? "'./theme'" : "'@/src/design-system/theme'";
      return `import { ${filtered.join(', ')} } from ${pathPart};`;
    });
  } else {
    return false;
  }

  fs.writeFileSync(file, src);
  console.log('OK', path.relative(root, file));
  return true;
}

let n = 0;
const skipFiles = new Set(['src/design-system/ui.tsx']);
for (const f of walk(root)) {
  if (skipFiles.has(path.relative(root, f))) continue;
  if (transform(f)) n++;
}
console.log(`Transformed ${n} files`);