import {
  esc,
  wrapLines,
  seededRand,
  cardShell,
  headerEyebrow,
  sampleBadge,
  buildBaseStyles,
  collectTextChars
} from './svg-utils.mjs';
import { buildSubsetFontCss } from './font-subset.mjs';
import { renderIconSvg } from './icons.mjs';

async function finalizeSvg(width, height, durationSec, bodyParts, extraCss = '') {
  const usedChars = collectTextChars(bodyParts);
  const fontCss = await buildSubsetFontCss(usedChars);
  const styleBlock = buildBaseStyles(fontCss, durationSec, extraCss);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">\n${styleBlock}\n${bodyParts.join('\n')}\n</svg>\n`;
}

// 4. STATS CARD (half width 630 x 340): towers of stacked blocks that drop in (log scale)
export async function renderStatsCard(config, data, theme) {
  const W = 630;
  const H = 340;
  const dur = config.animation?.durationSeconds || 12;
  const stats = data.stats || {};

  const metrics = [
    { label: 'Commits', value: Number(stats.commits || 0) },
    { label: 'PRs', value: Number(stats.prs || 0) },
    { label: 'Issues', value: Number(stats.issues || 0) },
    { label: 'Stars', value: Number(stats.stars || 0) },
    { label: 'Repos', value: Number(stats.repos || 0) }
  ];

  const extraCss = `
.blkDrop {
  transform-box: fill-box;
  transform-origin: center;
  animation: blockDrop ${dur}s infinite linear;
  animation-fill-mode: both;
}
@keyframes blockDrop {
  0%   { opacity: 0; transform: translateY(-24px) scale(0.7); }
  5%   { opacity: 1; transform: translateY(2px) scale(1.04); }
  8%   { opacity: 1; transform: translateY(0) scale(1); }
  84%  { opacity: 1; transform: translateY(0) scale(1); }
  90%  { opacity: 0; transform: translateY(-14px) scale(0.7); }
  100% { opacity: 0; transform: translateY(-24px) scale(0.7); }
}`;

  const maxBlocks = 11;
  const baseLineY = 278;
  const blockW = 46;
  const blockH = 14;
  const gap = 3.5;
  const colStep = 108;
  const firstCenterX = 96;

  const towers = [];
  metrics.forEach((m, mi) => {
    const cx = firstCenterX + mi * colStep;
    const x = cx - blockW / 2;
    // Log10 scale so small metrics remain clearly visible alongside larger commit counts
    const blocks = Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 3.6)));

    // Ghost empty column skeleton up to maxBlocks
    for (let s = 0; s < maxBlocks; s++) {
      const sy = baseLineY - (s + 1) * (blockH + gap);
      towers.push(`<rect x="${x}" y="${sy.toFixed(1)}" width="${blockW}" height="${blockH}" rx="2.5" fill="${theme.squares[0]}" opacity="0.48"/>`);
    }

    // Active filled blocks dropping in bottom-to-top
    for (let b = 0; b < blocks; b++) {
      const by = baseLineY - (b + 1) * (blockH + gap);
      const shadeIdx = Math.min(4, Math.max(1, 1 + Math.floor((b / Math.max(1, blocks - 1)) * 3)));
      const delay = (0.12 + mi * 0.14 + b * 0.055).toFixed(2);
      towers.push(`<rect class="blkDrop" style="animation-delay:${delay}s" x="${x}" y="${by.toFixed(1)}" width="${blockW}" height="${blockH}" rx="2.5" fill="${theme.squares[shadeIdx]}"/>`);
    }

    const topY = baseLineY - blocks * (blockH + gap) - 10;
    const numDelay = (0.18 + mi * 0.14 + blocks * 0.055).toFixed(2);
    towers.push(`<text class="fadeIn" style="animation-delay:${numDelay}s" x="${cx}" y="${topY.toFixed(1)}" text-anchor="middle" font-size="14" font-weight="700" fill="${theme.text}">${esc(m.value.toLocaleString('en-US'))}</text>`);
    towers.push(`<text x="${cx}" y="302" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.secondary}">${esc(m.label)}</text>`);
  });

  const parts = [
    cardShell(W, H, theme),
    headerEyebrow(28, 36, 'GITHUB STATS (LOG SCALE)', data.isSample ? null : { x: W - 28, text: `@${config.username}` }, theme),
    ...(data.isSample ? [sampleBadge(W - 114, 37, theme)] : []),
    `<line x1="42" y1="${baseLineY + 2}" x2="${W - 42}" y2="${baseLineY + 2}" stroke="${theme.border}" stroke-width="1.5"/>`,
    ...towers
  ];

  return finalizeSvg(W, H, dur, parts, extraCss);
}

// 5. LANGUAGES CARD (half width 630 x 340): 10x10 waffle grid where 1 square = 1% + legend
export async function renderLanguagesCard(config, data, themeName, theme) {
  const W = 630;
  const H = 340;
  const dur = config.animation?.durationSeconds || 12;
  const rawLangs = (data.languages && data.languages.length > 0 ? data.languages : config.sampleData.languages).slice(0, 5);

  const langPalette = themeName === 'dark'
    ? ['#FF5A5E', '#E1141A', '#9A1218', '#5A0D12', '#A98F8B']
    : ['#9A0B10', '#E1141A', '#F08A80', '#F7C6BF', '#7A5E5A'];

  // Expand languages into exact 100 slots
  const slots = [];
  rawLangs.forEach((l, li) => {
    const count = Math.max(0, Math.round(Number(l.percent || 0)));
    for (let k = 0; k < count && slots.length < 100; k++) {
      slots.push({ li, color: langPalette[li % langPalette.length] });
    }
  });
  while (slots.length < 100) {
    slots.push({ li: rawLangs.length - 1, color: langPalette[(rawLangs.length - 1) % langPalette.length] });
  }

  const startX = 34;
  const startY = 74;
  const pitch = 23.2;
  const sq = 18.8;
  const gridRects = [];

  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = (startX + c * pitch).toFixed(1);
    const y = (startY + r * pitch).toFixed(1);
    const delay = (0.06 + i * 0.015).toFixed(2);
    gridRects.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[0]}" opacity="0.5"/>`);
    gridRects.push(`<rect class="pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${slots[i].color}"/>`);
  }

  const legend = rawLangs.map((l, li) => {
    const ly = 96 + li * 42;
    const col = langPalette[li % langPalette.length];
    const delay = (0.25 + li * 0.14).toFixed(2);
    return [
      `<g class="fadeIn" style="animation-delay:${delay}s">`,
      `<rect x="296" y="${ly - 12}" width="16" height="16" rx="3" fill="${col}"/>`,
      `<text x="322" y="${ly}" font-size="13.5" font-weight="700" fill="${theme.text}">${esc(l.name)}</text>`,
      `<text x="594" y="${ly}" text-anchor="end" font-size="13.5" font-weight="700" fill="${theme.secondary}">${esc(l.percent)}%</text>`,
      `<rect x="322" y="${ly + 8}" width="272" height="4" rx="2" fill="${theme.squares[0]}"/>`,
      `<rect x="322" y="${ly + 8}" width="${Math.max(4, Math.round((l.percent / 100) * 272))}" height="4" rx="2" fill="${col}"/>`,
      `</g>`
    ].join('');
  });

  const parts = [
    cardShell(W, H, theme),
    headerEyebrow(28, 36, 'TOP LANGUAGES · 1 SQ = 1%', data.isSample ? null : { x: W - 28, text: '100 squares' }, theme),
    ...(data.isSample ? [sampleBadge(W - 114, 37, theme)] : []),
    ...gridRects,
    ...legend
  ];

  return finalizeSvg(W, H, dur, parts);
}

// Helper: deterministic 53-week calendar for sample fallback + longest streak dates
export function buildSampleCalendarAndStreak(sampleStreak) {
  const rnd = seededRand(7022026);
  const weeks = [];
  const totalDays = 52 * 7 + 4;
  const endDate = new Date('2026-12-15T00:00:00Z');
  const startMs = endDate.getTime() - (totalDays - 1) * 86400000;

  // Pick a clear 42-day longest streak block ending around week 39 and 19-day current streak ending today
  const longestLen = sampleStreak.longestStreak || 42;
  const longestStartIdx = 220;
  const longestEndIdx = longestStartIdx + longestLen - 1;
  const currentLen = sampleStreak.currentStreak || 19;
  const currentStartIdx = totalDays - currentLen;

  const longestDates = [];
  let curWeek = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(startMs + i * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    let level = 0;
    if (i >= longestStartIdx && i <= longestEndIdx) {
      level = 2 + Math.floor(rnd() * 3);
      longestDates.push(iso);
    } else if (i >= currentStartIdx) {
      level = 2 + Math.floor(rnd() * 3);
    } else {
      const r = rnd();
      level = r < 0.42 ? 0 : r < 0.68 ? 1 : r < 0.85 ? 2 : r < 0.95 ? 3 : 4;
    }
    curWeek.push({ date: iso, count: level * 2, level });
    if (curWeek.length === 7 || i === totalDays - 1) {
      weeks.push(curWeek);
      curWeek = [];
    }
  }
  return { weeks, longestDates };
}

// 6. STREAK CARD (1280 x 340): full year graph + longest streak highlight + stats
export async function renderStreakCard(config, data, themeName, theme) {
  const W = 1280;
  const H = 340;
  const dur = config.animation?.durationSeconds || 12;

  let weeks = data.calendar;
  let streak = data.streak || config.sampleData.streak;
  let longestDates = new Set(streak.longestDates || []);

  if (!weeks || weeks.length === 0) {
    const gen = buildSampleCalendarAndStreak(streak);
    weeks = gen.weeks;
    longestDates = new Set(gen.longestDates);
  }

  const extraCss = `
.streakDay {
  transform-box: fill-box;
  transform-origin: center;
  animation: streakPulse ${dur}s infinite linear;
  animation-fill-mode: both;
}
@keyframes streakPulse {
  0%, 10% { opacity: 0; transform: scale(0.4); }
  13%     { opacity: 1; transform: scale(1.22); }
  16%     { opacity: 1; transform: scale(1.06); }
  84%     { opacity: 1; transform: scale(1.06); }
  90%, 100% { opacity: 0; transform: scale(0.4); }
}`;

  const gridX = 56;
  const gridY = 114;
  const pitch = 15.0;
  const sq = 12.0;
  const cellsSvg = [];
  const streakOverlaySvg = [];
  const monthLabels = [];
  let lastMonth = -1;
  let longestOrderIdx = 0;

  weeks.forEach((week, wi) => {
    const wx = gridX + wi * pitch;
    const firstDayDate = week[0]?.date;
    if (firstDayDate) {
      const m = new Date(`${firstDayDate}T00:00:00Z`).getUTCMonth();
      if (m !== lastMonth && wi < weeks.length - 2) {
        lastMonth = m;
        const mLabel = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m];
        monthLabels.push(`<text x="${wx.toFixed(1)}" y="${gridY - 12}" font-size="10.5" fill="${theme.secondary}">${mLabel}</text>`);
      }
    }

    week.forEach((day, di) => {
      const dx = wx.toFixed(1);
      const dy = (gridY + di * pitch).toFixed(1);
      const lvl = Math.min(4, Math.max(0, Number(day.level || 0)));
      const delay = (0.04 + (wi / Math.max(1, weeks.length)) * 0.92).toFixed(2);
      cellsSvg.push(`<rect x="${dx}" y="${dy}" width="${sq}" height="${sq}" rx="2.2" fill="${theme.squares[0]}" opacity="0.42"/>`);
      if (lvl > 0) {
        cellsSvg.push(`<rect class="pop" style="animation-delay:${delay}s" x="${dx}" y="${dy}" width="${sq}" height="${sq}" rx="2.2" fill="${theme.squares[lvl]}"/>`);
      }
      if (longestDates.has(day.date)) {
        const sDelay = (1.15 + longestOrderIdx * 0.032).toFixed(2);
        longestOrderIdx += 1;
        const hiFill = themeName === 'dark' ? '#FF5A5E' : '#9A0B10';
        const hiStroke = themeName === 'dark' ? '#FBF3EC' : '#1E0B0C';
        streakOverlaySvg.push(`<rect class="streakDay" style="animation-delay:${sDelay}s" x="${dx}" y="${dy}" width="${sq}" height="${sq}" rx="2.2" fill="${hiFill}" stroke="${hiStroke}" stroke-width="1"/>`);
      }
    });
  });

  // Stat boxes on the right side
  const panelX = 886;
  const panelW = 360;
  const boxH = 74;
  const statBoxes = [
    { label: 'TOTAL CONTRIBUTIONS', value: Number(streak.totalContributions || 0).toLocaleString('en-US'), sub: 'Past 12 months', highlight: false },
    { label: 'CURRENT STREAK', value: `${streak.currentStreak || 0} days`, sub: streak.currentRange || '', highlight: false },
    { label: 'LONGEST STREAK', value: `${streak.longestStreak || 0} days`, sub: streak.longestRange || '', highlight: true }
  ].map((st, idx) => {
    const by = 72 + idx * (boxH + 12);
    const delay = (0.25 + idx * 0.2).toFixed(2);
    const borderCol = st.highlight ? theme.squares[3] : theme.border;
    return [
      `<g class="fadeIn" style="animation-delay:${delay}s">`,
      `<rect x="${panelX}" y="${by}" width="${panelW}" height="${boxH}" rx="9" fill="${theme.squares[0]}" opacity="0.6" stroke="${borderCol}" stroke-width="${st.highlight ? 1.6 : 1}"/>`,
      `<rect x="${panelX + 14}" y="${by + 16}" width="7" height="7" rx="1.5" fill="${st.highlight ? theme.squares[4] : theme.squares[2]}"/>`,
      `<text x="${panelX + 28}" y="${by + 24}" font-size="10.5" font-weight="700" fill="${theme.secondary}">${esc(st.label)}</text>`,
      `<text x="${panelX + 14}" y="${by + 53}" font-size="22" font-weight="700" fill="${st.highlight ? theme.squares[3] : theme.text}">${esc(st.value)}</text>`,
      `<text x="${panelX + panelW - 14}" y="${by + 51}" text-anchor="end" font-size="11" fill="${theme.secondary}">${esc(st.sub)}</text>`,
      `</g>`
    ].join('');
  });

  // Legend underneath contribution grid
  const legendY = 266;
  const legendSquares = theme.squares
    .map((c, idx) => `<rect x="${740 + idx * 18}" y="${legendY - 10}" width="12" height="12" rx="2" fill="${c}"/>`)
    .join('');

  const parts = [
    cardShell(W, H, theme),
    headerEyebrow(34, 38, 'CONTRIBUTION GRAPH & STREAK', data.isSample ? null : { x: W - 34, text: `@${config.username}` }, theme),
    ...(data.isSample ? [sampleBadge(W - 122, 39, theme)] : []),
    `<rect x="34" y="72" width="834" height="222" rx="9" fill="${theme.card}" stroke="${theme.border}" stroke-width="1"/>`,
    ...monthLabels,
    `<text x="49" y="${gridY + 24}" font-size="9.5" fill="${theme.secondary}" text-anchor="end">M</text>`,
    `<text x="49" y="${gridY + 55}" font-size="9.5" fill="${theme.secondary}" text-anchor="end">W</text>`,
    `<text x="49" y="${gridY + 86}" font-size="9.5" fill="${theme.secondary}" text-anchor="end">F</text>`,
    ...cellsSvg,
    ...streakOverlaySvg,
    `<text x="56" y="${legendY}" font-size="10.5" fill="${theme.secondary}">Highlighted cells = Longest streak sequence</text>`,
    `<text x="728" y="${legendY}" text-anchor="end" font-size="10" fill="${theme.secondary}">Less</text>`,
    legendSquares,
    `<text x="836" y="${legendY}" font-size="10" fill="${theme.secondary}">More</text>`,
    ...statBoxes
  ];

  return finalizeSvg(W, H, dur, parts, extraCss);
}

// 7A. PROJECTS HEADING CARD (1280 x 72)
export async function renderProjectsHeadingCard(config, theme) {
  const W = 1280;
  const H = 72;
  const dur = config.animation?.durationSeconds || 12;
  const miniSquares = Array.from({ length: 8 }, (_, idx) => {
    const c = theme.squares[(idx % 4) + 1];
    const delay = (idx * 0.08).toFixed(2);
    return `<rect class="pop" style="animation-delay:${delay}s" x="${W - 180 + idx * 18}" y="30" width="12" height="12" rx="2" fill="${c}"/>`;
  });

  const parts = [
    cardShell(W, H, theme),
    headerEyebrow(34, 41, 'SELECTED PROJECTS · CLICK ANY CARD TO OPEN REPOSITORY', null, theme),
    ...miniSquares
  ];
  return finalizeSvg(W, H, dur, parts);
}

// 7B. PROJECT CARD (half width 630 x 236)
export async function renderProjectCard(config, project, index, theme) {
  const W = 630;
  const H = 236;
  const dur = config.animation?.durationSeconds || 12;

  const cornerSquares = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const shade = ((index + r + c) % 4) + 1;
      const delay = (0.1 + (r * 3 + c) * 0.06).toFixed(2);
      cornerSquares.push(
        `<rect class="pop" style="animation-delay:${delay}s" x="${W - 68 + c * 14}" y="${22 + r * 14}" width="11" height="11" rx="2" fill="${theme.squares[shade]}"/>`
      );
    }
  }

  const descLines = wrapLines(project.description, 56, 3);
  const descSvg = descLines
    .map((line, i) => `<text x="28" y="${92 + i * 23}" font-size="13.5" fill="${theme.secondary}">${esc(line)}</text>`)
    .join('\n');

  const langDotColor = project.language?.toLowerCase() === 'typescript' ? theme.squares[4] : theme.squares[3];
  let tagX = 165;
  const tagsSvg = (project.tags || []).slice(0, 4).map((tag, ti) => {
    const tw = tag.length * 7.2 + 20;
    const tx = tagX;
    tagX += tw + 8;
    const delay = (0.28 + ti * 0.09).toFixed(2);
    return [
      `<g class="fadeIn" style="animation-delay:${delay}s">`,
      `<rect x="${tx}" y="182" width="${tw.toFixed(0)}" height="24" rx="5" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>`,
      `<text x="${(tx + tw / 2).toFixed(1)}" y="198" text-anchor="middle" font-size="11" fill="${theme.secondary}">${esc(tag)}</text>`,
      `</g>`
    ].join('');
  });

  const parts = [
    cardShell(W, H, theme),
    ...cornerSquares,
    renderIconSvg('repo', 28, 28, 22, theme.squares[3]),
    `<text x="58" y="45" font-size="17" font-weight="700" fill="${theme.text}">${esc(project.name)}</text>`,
    descSvg,
    `<line x1="28" y1="166" x2="${W - 28}" y2="166" stroke="${theme.border}" stroke-width="1"/>`,
    `<rect x="28" y="188" width="12" height="12" rx="3" fill="${langDotColor}"/>`,
    `<text x="48" y="199" font-size="12.5" font-weight="700" fill="${theme.text}">${esc(project.language)}</text>`,
    ...tagsSvg
  ];

  return finalizeSvg(W, H, dur, parts);
}

// 8. LINK BUTTON CARD (quarter width 305 x 86)
export async function renderLinkCard(config, link, index, themeName, theme) {
  const W = 305;
  const H = 86;
  const dur = config.animation?.durationSeconds || 12;
  const delay = (0.1 + index * 0.12).toFixed(2);
  const iconColor = themeName === 'dark' ? theme.squares[4] : theme.squares[3];

  const miniCols = Array.from({ length: 4 }, (_, k) => {
    const c = theme.squares[(k % 3) + 2];
    return `<rect class="pop" style="animation-delay:${(Number(delay) + k * 0.06).toFixed(2)}s" x="${W - 30 - (k % 2) * 10}" y="${26 + Math.floor(k / 2) * 10}" width="7" height="7" rx="1.5" fill="${c}"/>`;
  });

  const parts = [
    cardShell(W, H, theme),
    `<g class="fadeIn" style="animation-delay:${delay}s">`,
    `<rect x="18" y="19" width="48" height="48" rx="9" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>`,
    renderIconSvg(link.name, 29, 30, 26, iconColor),
    `<text x="80" y="39" font-size="15" font-weight="700" fill="${theme.text}">${esc(link.name)}</text>`,
    `<text x="80" y="59" font-size="11.5" fill="${theme.secondary}">${esc(link.handle || link.url)}</text>`,
    ...miniCols,
    `</g>`
  ];

  return finalizeSvg(W, H, dur, parts);
}

// 9. FOOTER CARD (1280 x 116): "git push origin main", bar of squares filling up, then "Everything up-to-date"
export async function renderFooterCard(config, theme) {
  const W = 1280;
  const H = 116;
  const dur = config.animation?.durationSeconds || 12;

  const extraCss = `
.statusUp {
  animation: statusReady ${dur}s infinite linear;
  animation-fill-mode: both;
}
@keyframes statusReady {
  0%, 16% { opacity: 0.12; transform: translateX(4px); }
  21%     { opacity: 1;    transform: translateX(0); }
  84%     { opacity: 1;    transform: translateX(0); }
  90%, 100% { opacity: 0.12; transform: translateX(4px); }
}`;

  const barCount = 24;
  const barX = 338;
  const barY = 47;
  const barStep = 22;
  const barSq = 17;
  const barSquares = [];

  for (let i = 0; i < barCount; i++) {
    const x = barX + i * barStep;
    const shade = 1 + Math.floor((i / barCount) * 4);
    const delay = (0.14 + i * 0.068).toFixed(2);
    barSquares.push(`<rect x="${x}" y="${barY}" width="${barSq}" height="${barSq}" rx="3" fill="${theme.squares[0]}" opacity="0.5"/>`);
    barSquares.push(`<rect class="pop" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${barSq}" height="${barSq}" rx="3" fill="${theme.squares[Math.min(4, shade)]}"/>`);
  }

  const parts = [
    cardShell(W, H, theme),
    `<rect x="34" y="47" width="12" height="12" rx="2.5" fill="${theme.squares[3]}"/>`,
    `<text x="58" y="59" font-size="15.5" font-weight="700" fill="${theme.text}">$ git push origin main</text>`,
    ...barSquares,
    `<g class="statusUp">`,
    `<rect x="896" y="38" width="350" height="36" rx="7" fill="${theme.squares[0]}" stroke="${theme.squares[3]}" stroke-width="1.2"/>`,
    `<rect x="914" y="50" width="11" height="11" rx="2.5" fill="${theme.squares[4]}"/>`,
    `<text x="935" y="61" font-size="14" font-weight="700" fill="${theme.text}">Everything up-to-date</text>`,
    `</g>`
  ];

  return finalizeSvg(W, H, dur, parts, extraCss);
}
