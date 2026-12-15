import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        forkCount
        isPrivate
        primaryLanguage {
          name
          color
        }
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

function levelToIndex(level) {
  switch (level) {
    case 'FIRST_QUARTILE': return 1;
    case 'SECOND_QUARTILE': return 2;
    case 'THIRD_QUARTILE': return 3;
    case 'FOURTH_QUARTILE': return 4;
    default: return 0;
  }
}

function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const dt = new Date(`${isoDate}T00:00:00Z`);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function computeStreaks(days) {
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let longestDates = [];

  let run = 0;
  let runStart = null;
  let runDates = [];

  for (const d of days) {
    if (d.count > 0) {
      if (run === 0) runStart = d.date;
      run += 1;
      runDates.push(d.date);
      if (run >= longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = d.date;
        longestDates = [...runDates];
      }
    } else {
      run = 0;
      runStart = null;
      runDates = [];
    }
  }

  // Current streak: count backwards from today (allow today being 0 if yesterday > 0)
  let current = 0;
  let curEnd = null;
  let curStart = null;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) {
    idx -= 1;
  }
  while (idx >= 0 && days[idx].count > 0) {
    if (current === 0) curEnd = days[idx].date;
    curStart = days[idx].date;
    current += 1;
    idx -= 1;
  }

  return {
    currentStreak: current,
    currentRange: current > 0 ? `${formatShortDate(curStart)} – ${formatShortDate(curEnd)}` : 'No active streak',
    longestStreak: longest,
    longestRange: longest > 0 ? `${formatShortDate(longestStart)} – ${formatShortDate(longestEnd)}` : 'None',
    longestDates
  };
}

function computeLanguagePercentages(repoNodes) {
  const bytesByLang = new Map();
  for (const repo of repoNodes || []) {
    if (repo.isPrivate) continue;
    for (const edge of repo.languages?.edges || []) {
      const name = edge?.node?.name;
      const size = Number(edge?.size || 0);
      if (!name || size <= 0) continue;
      bytesByLang.set(name, (bytesByLang.get(name) || 0) + size);
    }
  }
  const totalBytes = Array.from(bytesByLang.values()).reduce((a, b) => a + b, 0);
  if (totalBytes === 0) return [];

  const sorted = Array.from(bytesByLang.entries()).sort((a, b) => b[1] - a[1]);
  const top4 = sorted.slice(0, 4);
  const restBytes = sorted.slice(4).reduce((s, [, v]) => s + v, 0);

  const items = top4.map(([name, bytes]) => ({
    name,
    bytes,
    percent: Math.max(1, Math.round((bytes / totalBytes) * 100))
  }));
  if (restBytes > 0) {
    items.push({
      name: 'Other',
      bytes: restBytes,
      percent: Math.max(1, Math.round((restBytes / totalBytes) * 100))
    });
  }

  // Normalize exact sum to 100 for the 10x10 1%-per-square grid
  let sum = items.reduce((a, b) => a + b.percent, 0);
  if (items.length > 0 && sum !== 100) {
    items[0].percent = Math.max(1, items[0].percent + (100 - sum));
  }
  return items;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const token = process.env.GITHUB_TOKEN?.trim();

  if (!token) {
    console.log('[fetch] GITHUB_TOKEN not set — skipping live fetch. Existing cache or sample fallback will be used.');
    process.exit(0);
  }

  const resp = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${config.username}-profile-cards`
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: config.username }
    })
  });

  if (!resp.ok) {
    const body = await resp.text();
    throw new Error(`GitHub GraphQL HTTP ${resp.status}: ${body.slice(0, 300)}`);
  }

  const payload = await resp.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${config.username}" not found`);
  }

  const repoNodes = user.repositories?.nodes || [];
  const totalStars = repoNodes.reduce((sum, r) => sum + Number(r.stargazerCount || 0), 0);
  const cc = user.contributionsCollection || {};
  const weeksRaw = cc.contributionCalendar?.weeks || [];

  const weeks = weeksRaw.map((w) =>
    (w.contributionDays || []).map((d) => ({
      date: d.date,
      count: Number(d.contributionCount || 0),
      level: levelToIndex(d.contributionLevel)
    }))
  );
  const flatDays = weeks.flat();
  const streaks = computeStreaks(flatDays);
  const languages = computeLanguagePercentages(repoNodes);

  const output = {
    isSample: false,
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits: Number(cc.totalCommitContributions || 0) + Number(cc.restrictedContributionsCount || 0),
      prs: Number(cc.totalPullRequestContributions || 0),
      issues: Number(cc.totalIssueContributions || 0),
      stars: totalStars,
      repos: Number(user.repositories?.totalCount || repoNodes.length),
      followers: Number(user.followers?.totalCount || 0)
    },
    languages,
    streak: {
      totalContributions: Number(cc.contributionCalendar?.totalContributions || 0),
      currentStreak: streaks.currentStreak,
      currentRange: streaks.currentRange,
      longestStreak: streaks.longestStreak,
      longestRange: streaks.longestRange,
      longestDates: streaks.longestDates
    },
    calendar: weeks
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(output, null, 2), 'utf8');
  console.log(`[fetch] Saved live GitHub GraphQL data for @${user.login} -> ${path.relative(ROOT, OUT_PATH)}`);
}

main().catch((err) => {
  console.error('[fetch] Error:', err.message);
  process.exit(1);
});
