import fs from 'fs';
import path from 'path';

const WORKFLOW = path.join(__dirname, '../../../.github/workflows/android-internal-qa.yml');

/** Max versionCode literal on the INTERNAL_QA_VERSION_CODE_LIFESTYLE env line (supports GH expressions). */
export function lifestyleInternalQaVersionCodeMax(): number {
  const wf = fs.readFileSync(WORKFLOW, 'utf8');
  const line = wf.match(/^  INTERNAL_QA_VERSION_CODE_LIFESTYLE:.*$/m)?.[0];
  if (!line) {
    throw new Error('INTERNAL_QA_VERSION_CODE_LIFESTYLE missing in android-internal-qa.yml');
  }
  const nums = [...line.matchAll(/'(\d+)'/g)].map((m) => Number(m[1]));
  if (nums.length === 0) throw new Error('no versionCode literal on INTERNAL_QA_VERSION_CODE_LIFESTYLE line');
  return Math.max(...nums);
}