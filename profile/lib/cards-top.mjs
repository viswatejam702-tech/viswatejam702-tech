import {
  esc,
  shortHash,
  wrapLines,
  cardShell,
  headerEyebrow,
  sampleBadge,
  buildBaseStyles,
  collectTextChars
} from './svg-utils.mjs';
import { buildSubsetFontCss } from './font-subset.mjs';
import { renderIconSvg } from './icons.mjs';
import { buildNamePixelGrid } from './pixel-font.mjs';

async function finalizeSvg(width, height, durationSec, bodyParts, extraCss = '') {
  const usedChars = collectTextChars(bodyParts);
  const fontCss = await buildSubsetFontCss(usedChars);
  const styleBlock = buildBaseStyles(fontCss, durationSec, extraCss);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">\n${styleBlock}\n${bodyParts.join('\n')}\n</svg>\n`;
}

// 1. HEADER CARD (1280 x 420)
export async function renderHeaderCard(config, avatarMatrix, themeName, theme) {
  const W = 1280;
  const H = 420;
  const dur = config.animation?.durationSeconds || 12;

  const avatarOriginX = 34;
  const avatarOriginY = 26;
  const avatarPitch = 9.2;
  const avatarSq = 7.7;
  const avatarRects = [];

  for (const c of avatarMatrix.cells) {
    const px = (avatarOriginX + c.x * avatarPitch).toFixed(1);
    const py = (avatarOriginY + c.y * avatarPitch).toFixed(1);
    if (c.bg) {
      avatarRects.push(`<rect x="${px}" y="${py}" width="${avatarSq}" height="${avatarSq}" rx="1.6" fill="${theme.squares[0]}" opacity="0.55"/>`);
    } else {
      const shadeIdx = themeName === 'dark' ? c.shade : c.shade;
      const fill = theme.portraitShades[shadeIdx] || theme.squares[4];
      const delay = (((c.x * 0.55 + c.y * 0.45) / 40) * 1.1).toFixed(2);
      avatarRects.push(`<rect class="pop" style="animation-delay:${delay}s" x="${px}" y="${py}" width="${avatarSq}" height="${avatarSq}" rx="1.6" fill="${fill}"/>`);
    }
  }

  // Right side: 5x7 Pixel Name on Contribution Grid
  const nameGrid = buildNamePixelGrid(config.name || 'VISWA', 41, 11);
  const gX = 438;
  const gY = 30;
  const pitch = 19.6;
  const sq = 16.0;

  const bgGridRects = [];
  const nameRects = [];
  const nameColor = themeName === 'dark' ? theme.squares[4] : theme.squares[3];
  const nameHiColor = themeName === 'dark' ? '#FFFFFF' : '#FFFFFF';

  for (const cell of nameGrid.cells) {
    const cx = (gX + cell.col * pitch).toFixed(1);
    const cy = (gY + cell.row * pitch).toFixed(1);
    bgGridRects.push(`<rect x="${cx}" y="${cy}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[cell.bgLevel]}" opacity="0.62"/>`);

    if (cell.isName) {
      const relCol = cell.col - nameGrid.startCol;
      const delay = (0.12 + relCol * 0.036 + cell.row * 0.012).toFixed(2);
      const sweepDelay = (1.6 + relCol * 0.032).toFixed(2);
      nameRects.push(
        `<rect class="pop" style="animation-delay:${delay}s" x="${cx}" y="${cy}" width="${sq}" height="${sq}" rx="3" fill="${nameColor}"/>`,
        `<rect class="sweep" style="animation-delay:${sweepDelay}s" x="${cx}" y="${cy}" width="${sq}" height="${sq}" rx="3" fill="${nameHiColor}" opacity="0"/>`
      );
    }
  }

  const roleLines = wrapLines(config.role, 58, 2);
  const roleSvg = roleLines
    .map((line, i) => `<text x="440" y="${310 + i * 27}" font-size="18.5" font-weight="700" fill="${theme.text}">${esc(line)}</text>`)
    .join('\n');

  const extraCss = `
.sweep {
  animation: lightSweep ${dur}s infinite linear;
  animation-fill-mode: both;
}
@keyframes lightSweep {
  0%, 10% { opacity: 0; }
  14%     { opacity: 0.42; }
  19%     { opacity: 0; }
  54%     { opacity: 0; }
  58%     { opacity: 0.28; }
  63%, 100% { opacity: 0; }
}`;

  const parts = [
    cardShell(W, H, theme),
    // Subtle frame around 40x40 portrait
    `<rect x="26" y="18" width="383" height="384" rx="10" fill="${theme.card}" stroke="${theme.border}" stroke-width="1"/>`,
    ...avatarRects,
    ...bgGridRects,
    ...nameRects,
    `<rect x="440" y="274" width="10" height="10" rx="2" fill="${theme.squares[3]}"/>`,
    `<text x="458" y="283" font-size="12.5" font-weight="700" fill="${theme.secondary}">@${esc(config.username)}</text>`,
    roleSvg,
    renderIconSvg('pin', 437, 366, 18, theme.squares[3]),
    `<text x="462" y="380" font-size="14" font-weight="400" fill="${theme.secondary}">${esc(config.location)}</text>`
  ];

  return finalizeSvg(W, H, dur, parts, extraCss);
}

// 2. ABOUT CARD: git log --graph panel (1280 x 320)
export async function renderAboutCard(config, theme) {
  const W = 1280;
  const H = 320;
  const dur = config.animation?.durationSeconds || 12;
  const commits = config.about || [];

  const rowStartY = 86;
  const rowStep = 56;
  const lineX = 52;
  const lineStartY = rowStartY - 2;
  const lineEndY = rowStartY + (Math.max(1, commits.length - 1)) * rowStep;
  const totalLen = Math.max(10, lineEndY - lineStartY);

  const extraCss = `
.gitLine {
  stroke-dasharray: ${totalLen};
  stroke-dashoffset: 0;
  animation: drawBranch ${dur}s infinite linear;
  animation-fill-mode: both;
}
@keyframes drawBranch {
  0%   { stroke-dashoffset: ${totalLen}; }
  12%  { stroke-dashoffset: 0; }
  84%  { stroke-dashoffset: 0; }
  90%  { stroke-dashoffset: ${totalLen}; }
  100% { stroke-dashoffset: ${totalLen}; }
}`;

  const commitRows = [];
  for (let i = 0; i < commits.length; i++) {
    const c = commits[i];
    const y = rowStartY + i * rowStep;
    const hash = shortHash(`${c.message}|${c.date}`);
    const delay = (0.14 + i * 0.24).toFixed(2);
    const nodeColor = i === 0 ? theme.squares[4] : theme.squares[3];
    const isHead = i === 0 && (c.ref || 'HEAD -> main');

    commitRows.push(`<g class="fadeIn" style="animation-delay:${delay}s">`);
    // Row subtle card strip
    commitRows.push(`<rect x="78" y="${y - 24}" width="1166" height="44" rx="8" fill="${theme.squares[0]}" opacity="${i === 0 ? '0.65' : '0.35'}"/>`);
    // Node square
    commitRows.push(`<rect class="pop" style="animation-delay:${delay}s" x="${lineX - 7}" y="${y - 9}" width="14" height="14" rx="3" fill="${nodeColor}" stroke="${theme.card}" stroke-width="2"/>`);
    // Hash badge
    commitRows.push(`<rect x="92" y="${y - 14}" width="72" height="24" rx="5" fill="${theme.card}" stroke="${theme.border}" stroke-width="1"/>`);
    commitRows.push(`<text x="128" y="${y + 2}" text-anchor="middle" font-size="12" font-weight="700" fill="${theme.squares[3]}">${esc(hash)}</text>`);

    let msgX = 178;
    if (isHead) {
      const refText = `(${c.ref || 'HEAD -> main'})`;
      const pillW = refText.length * 7.6 + 18;
      commitRows.push(`<rect x="${msgX}" y="${y - 14}" width="${pillW.toFixed(0)}" height="24" rx="5" fill="${theme.squares[3]}"/>`);
      commitRows.push(`<text x="${(msgX + pillW / 2).toFixed(1)}" y="${y + 2}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#FBF3EC">${esc(refText)}</text>`);
      msgX += pillW + 12;
    }

    const maxMsgChars = isHead ? 72 : 88;
    const msg = c.message.length > maxMsgChars ? `${c.message.slice(0, maxMsgChars - 1)}…` : c.message;
    commitRows.push(`<text x="${msgX}" y="${y + 3}" font-size="14" font-weight="${i === 0 ? '700' : '400'}" fill="${theme.text}">${esc(msg)}</text>`);

    // Date pill right aligned
    commitRows.push(`<rect x="1126" y="${y - 13}" width="102" height="22" rx="5" fill="${theme.card}" stroke="${theme.border}" stroke-width="1"/>`);
    commitRows.push(`<text x="1177" y="${y + 2}" text-anchor="middle" font-size="11" font-weight="400" fill="${theme.secondary}">${esc(c.date)}</text>`);
    commitRows.push(`</g>`);
  }

  const parts = [
    cardShell(W, H, theme),
    headerEyebrow(34, 38, 'ABOUT ME', { x: W - 34, text: 'git log --graph --oneline -4' }, theme),
    `<line x1="${lineX}" y1="${lineStartY}" x2="${lineX}" y2="${lineEndY}" stroke="${theme.border}" stroke-width="3" stroke-linecap="round"/>`,
    `<line class="gitLine" x1="${lineX}" y1="${lineStartY}" x2="${lineX}" y2="${lineEndY}" stroke="${theme.squares[3]}" stroke-width="3" stroke-linecap="round"/>`,
    ...commitRows
  ];

  return finalizeSvg(W, H, dur, parts, extraCss);
}

// 3. STACK CARD: 8 square tiles per row, logo + name, flipping in one by one (1280 x 300)
export async function renderStackCard(config, themeName, theme) {
  const W = 1280;
  const H = 300;
  const dur = config.animation?.durationSeconds || 12;
  const tools = config.stack || [];

  const extraCss = `
.tileFlip {
  transform-box: fill-box;
  transform-origin: center;
  animation: tileFlipAnim ${dur}s infinite linear;
  animation-fill-mode: both;
}
@keyframes tileFlipAnim {
  0%   { opacity: 0.08; transform: perspective(500px) rotateY(90deg) scale(0.86); }
  5%   { opacity: 1;    transform: perspective(500px) rotateY(0deg) scale(1); }
  84%  { opacity: 1;    transform: perspective(500px) rotateY(0deg) scale(1); }
  90%  { opacity: 0.08; transform: perspective(500px) rotateY(-90deg) scale(0.86); }
  100% { opacity: 0.08; transform: perspective(500px) rotateY(90deg) scale(0.86); }
}`;

  const cols = 8;
  const tileW = 138;
  const tileH = 98;
  const gapX = 16;
  const gapY = 16;
  const startX = 32;
  const startY = 62;

  const tiles = tools.map((tool, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = startX + c * (tileW + gapX);
    const y = startY + r * (tileH + gapY);
    const delay = (0.08 + i * 0.09).toFixed(2);
    const iconColor = themeName === 'dark' ? theme.squares[4] : theme.squares[3];
    const sqColor = theme.squares[(i % 3) + 2];

    return [
      `<g class="tileFlip" style="animation-delay:${delay}s">`,
      `<rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="8" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>`,
      `<rect x="${x + 10}" y="${y + 10}" width="6" height="6" rx="1.5" fill="${sqColor}"/>`,
      renderIconSvg(tool, x + tileW / 2 - 15, y + 22, 30, iconColor),
      `<text x="${x + tileW / 2}" y="${y + 78}" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.text}">${esc(tool)}</text>`,
      `</g>`
    ].join('');
  });

  const parts = [
    cardShell(W, H, theme),
    headerEyebrow(34, 38, 'TECH STACK', { x: W - 34, text: `${tools.length} tools · 2 x 8 square grid` }, theme),
    ...tiles
  ];

  return finalizeSvg(W, H, dur, parts, extraCss);
}
