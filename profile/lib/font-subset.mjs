import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, '..', 'fonts');

let regularBuf = null;
let boldBuf = null;

async function ensureFontsLoaded() {
  if (!regularBuf) {
    regularBuf = await fs.readFile(path.join(FONTS_DIR, 'JetBrainsMono-Regular.ttf'));
  }
  if (!boldBuf) {
    boldBuf = await fs.readFile(path.join(FONTS_DIR, 'JetBrainsMono-Bold.ttf'));
  }
}

export async function buildSubsetFontCss(usedChars) {
  await ensureFontsLoaded();
  const uniqueChars = Array.from(new Set(String(usedChars || ' '))).join('');

  const [subReg, subBold] = await Promise.all([
    subsetFont(regularBuf, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(boldBuf, uniqueChars, { targetFormat: 'woff2' })
  ]);

  const regB64 = Buffer.from(subReg).toString('base64');
  const boldB64 = Buffer.from(subBold).toString('base64');

  return [
    `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400; src: url(data:font/woff2;base64,${regB64}) format('woff2'); }`,
    `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 700; src: url(data:font/woff2;base64,${boldB64}) format('woff2'); }`
  ].join('\n');
}
