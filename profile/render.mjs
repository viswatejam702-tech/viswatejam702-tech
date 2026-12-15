import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAvatarMatrix } from './lib/avatar-grid.mjs';
import {
  renderHeaderCard,
  renderAboutCard,
  renderStackCard
} from './lib/cards-top.mjs';
import {
  renderStatsCard,
  renderLanguagesCard,
  renderStreakCard,
  renderProjectsHeadingCard,
  renderProjectCard,
  renderLinkCard,
  renderFooterCard
} from './lib/cards-bottom.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const AVATAR_PATH = path.join(__dirname, 'avatar.jpg');
const GITHUB_DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

async function loadData(config) {
  try {
    const raw = await fs.readFile(GITHUB_DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && parsed.stats && !parsed.isSample) {
      return { ...parsed, isSample: false };
    }
  } catch (_) {}
  return {
    isSample: true,
    stats: config.sampleData.stats,
    languages: config.sampleData.languages,
    streak: config.sampleData.streak,
    calendar: null
  };
}

function pictureTag(fileBase, alt, widthAttr) {
  return [
    `<picture>`,
    `<source media="(prefers-color-scheme: dark)" srcset="profile/cards/${fileBase}-dark.svg">`,
    `<source media="(prefers-color-scheme: light)" srcset="profile/cards/${fileBase}-light.svg">`,
    `<img alt="${alt.replace(/"/g, '&quot;')}" src="profile/cards/${fileBase}-light.svg" width="${widthAttr}">`,
    `</picture>`
  ].join('');
}

function linkedPictureTag(href, fileBase, alt, widthAttr) {
  return `<a href="${href.replace(/"/g, '&quot;')}">${pictureTag(fileBase, alt, widthAttr)}</a>`;
}

function buildReadme(config) {
  const projects = config.projects || [];
  const links = config.links || [];

  const projectPair1 = projects.slice(0, 2)
    .map((p, idx) => linkedPictureTag(p.url, `project-${idx + 1}`, `${p.name} — ${p.description}`, '49%'))
    .join('\n  ');
  const projectPair2 = projects.slice(2, 4)
    .map((p, idx) => linkedPictureTag(p.url, `project-${idx + 3}`, `${p.name} — ${p.description}`, '49%'))
    .join('\n  ');

  const linkButtons = links
    .map((l, idx) => linkedPictureTag(l.url, `link-${idx + 1}`, `${l.name} (${l.handle || l.url})`, '23%'))
    .join('\n  ');

  return [
    `<p align="center">`,
    `  ${pictureTag('header', `${config.name} — ${config.role} (${config.location})`, '100%')}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag('about', 'About Viswa git log timeline', '100%')}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag('stack', `Technical stack: ${(config.stack || []).join(', ')}`, '100%')}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag('stats', 'GitHub commits, pull requests, issues, stars, and repositories', '49%')}`,
    `  ${pictureTag('languages', 'GitHub programming languages 10x10 percentage grid', '49%')}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag('streak', 'GitHub yearly contribution graph and streak metrics', '100%')}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag('projects-heading', 'Selected GitHub Projects', '100%')}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${projectPair1}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${projectPair2}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${linkButtons}`,
    `</p>`,
    ``,
    `<p align="center">`,
    `  ${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}`,
    `</p>`,
    ``
  ].join('\n');
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = await loadData(config);
  const avatarMatrix = await buildAvatarMatrix(AVATAR_PATH, 40);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const renderTasks = [];
  for (const themeName of ['light', 'dark']) {
    const theme = config.themes[themeName];
    const writeCard = async (name, svgPromise) => {
      const svg = await svgPromise;
      await fs.writeFile(path.join(CARDS_DIR, `${name}-${themeName}.svg`), svg, 'utf8');
    };

    renderTasks.push(writeCard('header', renderHeaderCard(config, avatarMatrix, themeName, theme)));
    renderTasks.push(writeCard('about', renderAboutCard(config, theme)));
    renderTasks.push(writeCard('stack', renderStackCard(config, themeName, theme)));
    renderTasks.push(writeCard('stats', renderStatsCard(config, data, theme)));
    renderTasks.push(writeCard('languages', renderLanguagesCard(config, data, themeName, theme)));
    renderTasks.push(writeCard('streak', renderStreakCard(config, data, themeName, theme)));
    renderTasks.push(writeCard('projects-heading', renderProjectsHeadingCard(config, theme)));

    (config.projects || []).forEach((proj, idx) => {
      renderTasks.push(writeCard(`project-${idx + 1}`, renderProjectCard(config, proj, idx, theme)));
    });

    (config.links || []).forEach((link, idx) => {
      renderTasks.push(writeCard(`link-${idx + 1}`, renderLinkCard(config, link, idx, themeName, theme)));
    });

    renderTasks.push(writeCard('footer', renderFooterCard(config, theme)));
  }

  await Promise.all(renderTasks);

  const readme = buildReadme(config);
  await fs.writeFile(README_PATH, readme, 'utf8');

  console.log(`[render] Generated ${renderTasks.length} animated SVG cards into profile/cards/ and updated README.md (sample=${data.isSample}).`);
}

main().catch((err) => {
  console.error('[render] Error:', err);
  process.exit(1);
});
