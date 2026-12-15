import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

const EXPECTED_CARDS = [
  'header',
  'about',
  'stack',
  'stats',
  'languages',
  'streak',
  'projects-heading',
  'project-1',
  'project-2',
  'project-3',
  'project-4',
  'link-1',
  'link-2',
  'link-3',
  'link-4',
  'footer'
];

async function verifyAll() {
  const files = await fs.readdir(CARDS_DIR);
  const expectedFiles = EXPECTED_CARDS.flatMap((c) => [`${c}-light.svg`, `${c}-dark.svg`]);

  for (const ef of expectedFiles) {
    if (!files.includes(ef)) {
      throw new Error(`Missing expected SVG card: ${ef}`);
    }
  }

  let totalBytes = 0;
  for (const file of expectedFiles) {
    const full = path.join(CARDS_DIR, file);
    const svg = await fs.readFile(full, 'utf8');
    totalBytes += Buffer.byteLength(svg, 'utf8');

    if (!svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"') || !svg.trim().endsWith('</svg>')) {
      throw new Error(`${file}: invalid SVG root envelope`);
    }
    if (/<script\b/i.test(svg)) {
      throw new Error(`${file}: contains forbidden <script> tag`);
    }
    if (/:hover\b/i.test(svg)) {
      throw new Error(`${file}: contains forbidden :hover CSS rule`);
    }
    if (/<(image|foreignObject)\b/i.test(svg)) {
      throw new Error(`${file}: contains forbidden external/HTML embed element`);
    }
    if (!svg.includes('data:font/woff2;base64,')) {
      throw new Error(`${file}: missing embedded base64 JetBrains Mono subset font`);
    }
    if (!svg.includes('@media (prefers-reduced-motion: reduce)')) {
      throw new Error(`${file}: missing prefers-reduced-motion fallback`);
    }
    if (!/12s infinite/i.test(svg)) {
      throw new Error(`${file}: missing 12s infinite animation loop (10-14s target)`);
    }
    // Simple tag balance sanity check on opening vs closing <g>/<svg>
    const openG = (svg.match(/<g[\s>]/g) || []).length;
    const closeG = (svg.match(/<\/g>/g) || []).length;
    if (openG !== closeG) {
      throw new Error(`${file}: unbalanced <g> tags (${openG} vs ${closeG})`);
    }
  }

  const readme = await fs.readFile(README_PATH, 'utf8');
  const picCount = (readme.match(/<picture>/g) || []).length;
  const imgTags = readme.match(/<img\s+[^>]*>/g) || [];
  if (picCount !== EXPECTED_CARDS.length) {
    throw new Error(`README.md expected ${EXPECTED_CARDS.length} <picture> blocks, found ${picCount}`);
  }
  for (const img of imgTags) {
    if (!/\balt="[^"]+"/.test(img)) {
      throw new Error(`README.md <img> missing non-empty alt attribute: ${img}`);
    }
  }
  if (!readme.includes('width="100%"') || !readme.includes('width="49%"') || !readme.includes('width="23%"')) {
    throw new Error('README.md missing required 100%, 49%, and 23% layout widths');
  }

  console.log(`✅ VERIFY PASSED: ${expectedFiles.length} valid self-contained SVGs (${(totalBytes / 1024).toFixed(1)} KB total) + README.md (${picCount} <picture> cards)`);
}

verifyAll().catch((err) => {
  console.error('❌ VERIFY FAILED:', err.message);
  process.exit(1);
});
