import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VISUAL_CAPTURE_MATRIX, MANDATORY_PRODUCTION_SCREENS } from '../src/qa/visualQaConfig';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'qa', 'visual', 'visual-qa-config.json');

const payload = {
  schema: 'v1-10e-r',
  matrix: VISUAL_CAPTURE_MATRIX,
  mandatoryProductionScreens: MANDATORY_PRODUCTION_SCREENS,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(`wrote ${OUT} (${VISUAL_CAPTURE_MATRIX.length} entries)`);