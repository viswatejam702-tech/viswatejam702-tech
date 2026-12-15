import crypto from 'node:crypto';

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shortHash(text) {
  return crypto.createHash('sha1').update(String(text || '')).digest('hex').slice(0, 7);
}

export function wrapLines(text, maxChars, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxChars - 1))}…`;
  }
  return lines;
}

export function seededRand(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function cardShell(width, height, theme) {
  return `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>`;
}

export function headerEyebrow(x, y, label, rightLabel, theme) {
  const parts = [
    `<rect x="${x}" y="${y - 9}" width="8" height="8" rx="1.5" fill="${theme.squares[3]}"/>`,
    `<text x="${x + 15}" y="${y}" font-size="11.5" font-weight="700" letter-spacing="1.2" fill="${theme.secondary}">${esc(label)}</text>`
  ];
  if (rightLabel) {
    parts.push(`<text x="${rightLabel.x}" y="${y}" text-anchor="end" font-size="11" font-weight="400" fill="${theme.secondary}">${esc(rightLabel.text)}</text>`);
  }
  return parts.join('');
}

export function sampleBadge(x, y, theme) {
  return [
    `<g>`,
    `<rect x="${x}" y="${y - 13}" width="88" height="19" rx="4" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>`,
    `<rect x="${x + 6}" y="${y - 6}" width="5" height="5" rx="1" fill="${theme.squares[2]}"/>`,
    `<text x="${x + 15}" y="${y}" font-size="9.5" font-weight="700" fill="${theme.secondary}">Sample data</text>`,
    `</g>`
  ].join('');
}

export function buildBaseStyles(fontCss, durationSec = 12, extraCss = '') {
  return `<style>
${fontCss}
text, tspan {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.pop {
  transform-box: fill-box;
  transform-origin: center;
  animation: sqPop ${durationSec}s infinite linear;
  animation-fill-mode: both;
}
.fadeIn {
  animation: elFade ${durationSec}s infinite linear;
  animation-fill-mode: both;
}
@keyframes sqPop {
  0%   { opacity: 0.08; transform: scale(0.32); }
  4%   { opacity: 1;    transform: scale(1.12); }
  7%   { opacity: 1;    transform: scale(1); }
  84%  { opacity: 1;    transform: scale(1); }
  89%  { opacity: 0.08; transform: scale(0.32); }
  100% { opacity: 0.08; transform: scale(0.32); }
}
@keyframes elFade {
  0%   { opacity: 0.12; }
  6%   { opacity: 1; }
  84%  { opacity: 1; }
  90%  { opacity: 0.12; }
  100% { opacity: 0.12; }
}
${extraCss}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
}
</style>`;
}

export function collectTextChars(svgFragments) {
  const joined = svgFragments.join('\n');
  const textMatches = joined.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g);
  const chars = new Set(' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:;!?-_/@#()[]->+%=&~*');
  for (const m of textMatches) {
    const clean = m[1]
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
    for (const ch of clean) chars.add(ch);
  }
  return Array.from(chars).join('');
}
