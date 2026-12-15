import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4369);

function buildPreviewColumn(mode, config) {
  const suffix = mode === 'dark' ? 'dark' : 'light';
  const img = (base, alt, width) =>
    `<img src="/profile/cards/${base}-${suffix}.svg" alt="${alt.replace(/"/g, '&quot;')}" style="width:${width};height:auto;display:inline-block;vertical-align:top;">`;
  const linked = (href, base, alt, width) =>
    `<a href="${href.replace(/"/g, '&quot;')}" target="_blank" rel="noreferrer" style="display:inline-block;width:${width};vertical-align:top;text-decoration:none;">${img(base, alt, '100%')}</a>`;

  const projects = config.projects || [];
  const links = config.links || [];

  return `
    <section class="gh-frame gh-${mode}">
      <div class="gh-bar">
        <span>${config.username}/README.md · ${mode.toUpperCase()} MODE</span>
        <span>896px GitHub README width</span>
      </div>
      <div class="gh-readme">
        <div class="row full">${img('header', `${config.name} header`, '100%')}</div>
        <div class="row full">${img('about', 'About timeline', '100%')}</div>
        <div class="row full">${img('stack', 'Tech stack', '100%')}</div>
        <div class="row pair">
          ${img('stats', 'GitHub stats', '49%')}
          ${img('languages', 'Languages', '49%')}
        </div>
        <div class="row full">${img('streak', 'Contribution streak', '100%')}</div>
        <div class="row full">${img('projects-heading', 'Projects heading', '100%')}</div>
        <div class="row pair">
          ${projects.slice(0, 2).map((p, i) => linked(p.url, `project-${i + 1}`, p.name, '49%')).join('\n')}
        </div>
        <div class="row pair">
          ${projects.slice(2, 4).map((p, i) => linked(p.url, `project-${i + 3}`, p.name, '49%')).join('\n')}
        </div>
        <div class="row quad">
          ${links.map((l, i) => linked(l.url, `link-${i + 1}`, l.name, '23%')).join('\n')}
        </div>
        <div class="row full">${img('footer', 'Footer status', '100%')}</div>
      </div>
    </section>`;
}

export async function createPreviewServer() {
  const config = JSON.parse(await fs.readFile(path.join(__dirname, 'config.json'), 'utf8'));

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>@${config.username} · GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 20px 60px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      background: #0d1117;
      color: #e6edf3;
    }
    .topbar {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 18px;
      border-radius: 10px;
      background: #161b22;
      border: 1px solid #30363d;
    }
    .tabs { display: flex; gap: 8px; }
    .btn {
      padding: 7px 14px;
      border-radius: 7px;
      border: 1px solid #30363d;
      background: #21262d;
      color: #e6edf3;
      cursor: pointer;
      font-family: inherit;
      font-size: 12px;
    }
    .btn.active { background: #E1141A; border-color: #FF5A5E; color: #FBF3EC; font-weight: 700; }
    .grid {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 896px), 1fr));
      gap: 24px;
    }
    .gh-frame {
      width: 100%;
      max-width: 896px;
      margin: 0 auto;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid #30363d;
    }
    .gh-light { background: #ffffff; color: #1f2328; border-color: #d0d7de; }
    .gh-dark  { background: #0d1117; color: #e6edf3; border-color: #30363d; }
    .gh-bar {
      display: flex;
      justify-content: space-between;
      padding: 10px 16px;
      font-size: 12px;
      border-bottom: 1px solid rgba(128,128,128,0.22);
      opacity: 0.8;
    }
    .gh-readme { padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; }
    .row.pair, .row.quad {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1.5%;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="topbar">
    <div><strong>@${config.username}</strong> — GitHub Profile README Preview (Light &amp; Dark · 896px README width)</div>
    <div class="tabs">
      <button class="btn active" onclick="setView('both', this)">Both Side-by-Side</button>
      <button class="btn" onclick="setView('light', this)">Light Only</button>
      <button class="btn" onclick="setView('dark', this)">Dark Only</button>
    </div>
  </div>
  <div class="grid">
    ${buildPreviewColumn('light', config)}
    ${buildPreviewColumn('dark', config)}
  </div>
  <script>
    function setView(mode, btn) {
      document.querySelectorAll('.btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelector('.gh-light').classList.toggle('hidden', mode === 'dark');
      document.querySelector('.gh-dark').classList.toggle('hidden', mode === 'light');
    }
  </script>
</body>
</html>`;

  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/' || urlPath === '/index.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
      if (urlPath.startsWith('/profile/cards/') && urlPath.endsWith('.svg')) {
        const fileName = path.basename(urlPath);
        const svgPath = path.join(ROOT, 'profile', 'cards', fileName);
        const body = await fs.readFile(svgPath);
        res.writeHead(200, {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'no-cache'
        });
        res.end(body);
        return;
      }
      res.writeHead(404);
      res.end('Not found');
    } catch (_) {
      res.writeHead(500);
      res.end('Server error');
    }
  });

  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const server = await createPreviewServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`[preview] GitHub profile README preview running at http://127.0.0.1:${PORT}`);
  });
}
