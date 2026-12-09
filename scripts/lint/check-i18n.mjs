import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

const DEFAULT_EN_PATH = path.join(
  REPO_ROOT,
  'Social-app-fontend/public/locales/en/translation.json',
);
const DEFAULT_VI_PATH = path.join(
  REPO_ROOT,
  'Social-app-fontend/public/locales/vi/translation.json',
);

function parseArgs(argv) {
  let enPath = DEFAULT_EN_PATH;
  let viPath = DEFAULT_VI_PATH;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--en' && argv[i + 1]) {
      enPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i] === '--vi' && argv[i + 1]) {
      viPath = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { enPath, viPath };
}

function readJson(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${label} file not found: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`${label} root must be a JSON object`);
    }
    return parsed;
  } catch (err) {
    throw new Error(`Invalid JSON in ${label} (${filePath}): ${err.message}`);
  }
}

function collectLeafKeys(obj, prefix = '', out = new Set()) {
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      collectLeafKeys(value, fullKey, out);
    } else {
      out.add(fullKey);
    }
  }
  return out;
}

function main() {
  const { enPath, viPath } = parseArgs(process.argv.slice(2));

  let enJson;
  let viJson;
  try {
    enJson = readJson(enPath, 'en');
    viJson = readJson(viPath, 'vi');
  } catch (err) {
    console.error(`[lint:i18n] ${err.message}`);
    process.exit(1);
  }

  const enKeys = collectLeafKeys(enJson);
  const viKeys = collectLeafKeys(viJson);

  const missingInVi = [...enKeys].filter((k) => !viKeys.has(k)).sort();
  const missingInEn = [...viKeys].filter((k) => !enKeys.has(k)).sort();

  if (missingInVi.length > 0 || missingInEn.length > 0) {
    console.error('[lint:i18n] Translation key parity mismatch:');
    if (missingInVi.length > 0) {
      console.error(`  Missing in vi (${missingInVi.length}):`);
      for (const k of missingInVi) console.error(`    - ${k}`);
    }
    if (missingInEn.length > 0) {
      console.error(`  Missing in en (${missingInEn.length}):`);
      for (const k of missingInEn) console.error(`    - ${k}`);
    }
    process.exit(1);
  }

  console.log(`[lint:i18n] OK (${enKeys.size} keys in sync between en and vi)`);
}

main();
