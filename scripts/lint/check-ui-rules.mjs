import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const DEFAULT_SRC_DIR = path.join(REPO_ROOT, 'Social-app-fontend/src');

const SERVICE_FILENAME_RE = /^[a-z][a-zA-Z0-9]*\.js$/;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

/**
 * Minimal baseline allowlist for pre-existing legacy occurrences documented in
 * docs/ART_DIRECTION.md or existing non-UI utility code. Any new occurrence
 * outside these exact contexts will fail the check.
 */
const GRADIENT_ALLOWED_CSS_SELECTORS = new Set([
  '.ig-ring-story',
  '.ig-top-gradient-bar',
]);

const EMOJI_BASELINE_ALLOWLIST = [
  {
    // Mojibake cleanup lookup table (not rendered JSX UI text)
    relPath: 'Utils/index.js',
  },
  {
    // Quick-like chat message payload
    relPath: 'Components/Messenger/MessageInput.jsx',
    lineIncludes: 'onSend("♥")',
  },
  {
    // Quick-heart comment insertion
    relPath: 'Components/NewsFeed/NewsFeedCart/ModalCart/ModalCart.jsx',
    lineIncludes: 'setNewComment(',
  },
];

function parseArgs(argv) {
  let srcDir = DEFAULT_SRC_DIR;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--src' && argv[i + 1]) {
      srcDir = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { srcDir };
}

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'build') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (/\.(js|jsx|css)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function isTestFile(relPath) {
  return (
    /(?:^|\/)__tests__\//.test(relPath) ||
    /\.(?:test|spec)\.(js|jsx)$/.test(relPath)
  );
}

function isEmojiPickerPath(relPath) {
  return /emoji[-_]?picker/i.test(relPath);
}

function isEmojiAllowed(relPath, line) {
  if (isTestFile(relPath) || isEmojiPickerPath(relPath)) return true;
  return EMOJI_BASELINE_ALLOWLIST.some((entry) => {
    if (entry.relPath !== relPath) return false;
    return !entry.lineIncludes || line.includes(entry.lineIncludes);
  });
}

function findEnclosingCssSelector(lines, lineIdx) {
  let depth = 0;
  for (let i = lineIdx; i >= 0; i -= 1) {
    const text = lines[i];
    for (let j = text.length - 1; j >= 0; j -= 1) {
      if (text[j] === '}') depth += 1;
      else if (text[j] === '{') {
        if (depth === 0) {
          const header = text.slice(0, j).trim();
          if (header) return header;
          // Selector may be on the previous non-empty line
          for (let k = i - 1; k >= 0; k -= 1) {
            const prev = lines[k].trim();
            if (prev) return prev;
          }
          return '';
        }
        depth -= 1;
      }
    }
  }
  return '';
}

function isAllowedGradient(relPath, lines, lineIdx) {
  if (relPath !== 'index.css') return false;
  const selector = findEnclosingCssSelector(lines, lineIdx);
  return GRADIENT_ALLOWED_CSS_SELECTORS.has(selector);
}

function checkServiceFilenames(srcDir, violations) {
  const serviceDir = path.join(srcDir, 'Service');
  if (!fs.existsSync(serviceDir)) return;
  for (const entry of fs.readdirSync(serviceDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
    if (!SERVICE_FILENAME_RE.test(entry.name)) {
      violations.push({
        file: `Service/${entry.name}`,
        line: 1,
        rule: 'service-camelcase',
        message: `Service filename "${entry.name}" must be camelCase (${SERVICE_FILENAME_RE})`,
      });
    }
  }
}

function checkFile(filePath, srcDir, violations) {
  const relPath = path.relative(srcDir, filePath).split(path.sep).join('/');
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const isAdmin = relPath.startsWith('Admin/');
  const isJsOrJsx = /\.(js|jsx)$/.test(relPath);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const lineNum = i + 1;

    if (/#0b1014\b|#0f172a\b|bg-slate-|bg-indigo-/i.test(line)) {
      violations.push({
        file: relPath,
        line: lineNum,
        rule: 'no-navy-slate',
        message: 'Forbidden navy/slate/indigo color (#0b1014, #0f172a, bg-slate-*, bg-indigo-*)',
      });
    }

    if (/bg-gradient-|linear-gradient\s*\(|radial-gradient\s*\(/i.test(line)) {
      if (!isAllowedGradient(relPath, lines, i)) {
        violations.push({
          file: relPath,
          line: lineNum,
          rule: 'no-gradient',
          message: 'Forbidden gradient outside brand allowlist (.ig-ring-story, .ig-top-gradient-bar)',
        });
      }
    }

    if (/\bbackdrop-blur\b(?!-none)/.test(line)) {
      violations.push({
        file: relPath,
        line: lineNum,
        rule: 'no-backdrop-blur',
        message: 'Forbidden backdrop-blur utility',
      });
    }

    if (/\btransition-all\b|transition\s*:\s*all\b/i.test(line)) {
      violations.push({
        file: relPath,
        line: lineNum,
        rule: 'no-transition-all',
        message: 'Forbidden transition-all / transition: all',
      });
    }

    if (isAdmin && /(?<![.\w$])(?:window\.)?confirm\s*\(/.test(line)) {
      violations.push({
        file: relPath,
        line: lineNum,
        rule: 'no-admin-confirm',
        message: 'Forbidden window.confirm() / confirm() in src/Admin/',
      });
    }

    if (isAdmin) {
      const ADMIN_HEX_ALLOWLIST = new Set([
        '#000',
        '#000000',
        '#0a0a0a',
        '#111',
        '#111111',
        '#161616',
        '#1a1a1a',
        '#2a2a2a',
        '#3a3a3a',
        '#949494',
        '#b4b4b4',
        '#0095f6',
        '#1877f2',
        '#ff3040',
        '#fff',
        '#ffffff',
      ]);
      for (const m of line.matchAll(/#([0-9a-fA-F]{3,8})\b/g)) {
        const hex = `#${m[1].toLowerCase()}`;
        if (!ADMIN_HEX_ALLOWLIST.has(hex)) {
          violations.push({
            file: relPath,
            line: lineNum,
            rule: 'admin-palette',
            message: `Off-palette hex color "${hex}" in src/Admin/ (use true-black Admin palette tokens)`,
          });
        }
      }
    }

    if (
      /text-\[(?:[0-9]|10)(?:\.\d+)?px\]|font-size\s*:\s*(?:[0-9]|10)(?:\.\d+)?px/i.test(
        line,
      )
    ) {
      violations.push({
        file: relPath,
        line: lineNum,
        rule: 'min-font-size',
        message: 'Forbidden font size < 11px',
      });
    }

    if (isJsOrJsx && EMOJI_RE.test(line) && !isEmojiAllowed(relPath, line)) {
      violations.push({
        file: relPath,
        line: lineNum,
        rule: 'no-raw-emoji',
        message: 'Forbidden raw Unicode emoji in UI source',
      });
    }
  }
}

function main() {
  const { srcDir } = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(srcDir)) {
    console.error(`[lint:ui] Source directory not found: ${srcDir}`);
    process.exit(1);
  }

  const violations = [];
  checkServiceFilenames(srcDir, violations);

  const files = walkFiles(srcDir);
  for (const file of files) {
    checkFile(file, srcDir, violations);
  }

  if (violations.length > 0) {
    console.error(`[lint:ui] Found ${violations.length} UI rule violation(s):`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line} [${v.rule}] ${v.message}`);
    }
    process.exit(1);
  }

  console.log(`[lint:ui] OK (${files.length} files checked, 0 violations)`);
}

main();
