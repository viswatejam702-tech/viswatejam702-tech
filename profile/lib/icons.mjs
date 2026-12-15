import * as si from 'simple-icons';

const SIMPLE_ICON_EXPORTS = {
  'python': 'siPython',
  'pytorch': 'siPytorch',
  'typescript': 'siTypescript',
  'react': 'siReact',
  'tailwind css': 'siTailwindcss',
  'node.js': 'siNodedotjs',
  'scikit-learn': 'siScikitlearn',
  'keras': 'siKeras',
  'streamlit': 'siStreamlit',
  'framer motion': 'siFramer',
  'firebase': 'siFirebase',
  'git': 'siGit',
  'github actions': 'siGithubactions',
  'docker': 'siDocker',
  'hugging face': 'siHuggingface',
  'instagram': 'siInstagram',
  'github': 'siGithub'
};

// Clean 24x24 geometric line icons when simple-icons lacks a mark (e.g. OpenAI, LinkedIn, Email)
const LINE_ICONS = {
  'openai': `
    <circle cx="12" cy="12" r="3.2" fill="none" stroke="COLOR" stroke-width="1.75"/>
    <path d="M12 3.2v4.2M12 16.6v4.2M4.4 7.6l3.6 2.1M16 14.3l3.6 2.1M19.6 7.6L16 9.7M8 14.3l-3.6 2.1" stroke="COLOR" stroke-width="1.75" stroke-linecap="round"/>
    <circle cx="12" cy="12" r="8.8" fill="none" stroke="COLOR" stroke-width="1.4" stroke-dasharray="3.2 2.4"/>`,
  'linkedin': `
    <rect x="3.5" y="3.5" width="17" height="17" rx="3.2" fill="none" stroke="COLOR" stroke-width="1.8"/>
    <path d="M8 10.6V16M8 7.8v.2M12 16v-5.4M12 12.6a2.4 2.4 0 0 1 4.5 1.1V16" fill="none" stroke="COLOR" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>`,
  'email': `
    <rect x="3" y="5.5" width="18" height="13" rx="2.4" fill="none" stroke="COLOR" stroke-width="1.8"/>
    <path d="M4.2 7l7.8 5.6L19.8 7" fill="none" stroke="COLOR" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  'repo': `
    <rect x="4" y="3.5" width="16" height="17" rx="2.2" fill="none" stroke="COLOR" stroke-width="1.75"/>
    <path d="M8 3.5v17M11.5 8.5h5M11.5 12.5h4" fill="none" stroke="COLOR" stroke-width="1.75" stroke-linecap="round"/>`,
  'pin': `
    <path d="M12 21s-6-5.2-6-10.2a6 6 0 1 1 12 0C18 15.8 12 21 12 21z" fill="none" stroke="COLOR" stroke-width="1.8"/>
    <rect x="10.2" y="8.8" width="3.6" height="3.6" rx="0.8" fill="COLOR"/>`
};

export function renderIconSvg(name, x, y, size, color) {
  const key = String(name || '').trim().toLowerCase();
  const exportName = SIMPLE_ICON_EXPORTS[key];
  const iconObj = exportName ? si[exportName] : null;
  const scale = size / 24;

  if (iconObj?.path) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${iconObj.path}" fill="${color}"/></g>`;
  }

  const lineBody = LINE_ICONS[key] || LINE_ICONS['repo'];
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${lineBody.replace(/COLOR/g, color)}</g>`;
}
