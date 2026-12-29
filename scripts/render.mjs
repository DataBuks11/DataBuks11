// Renders the profile cards as animated SVG files (light + dark).
// Everything is drawn from squares, like a contribution graph.
// Animation lives inside the SVG (SMIL), so it works in a README.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(root, 'profile/config.json'), 'utf8'));
const logo = JSON.parse(readFileSync(join(root, 'profile/logo-grid.json'), 'utf8'));
let data = { publicRepos: 0, followers: 0, stars: 0, sample: true };
try { data = JSON.parse(readFileSync(join(root, 'profile/data.json'), 'utf8')); } catch {}

const W = 840;
const THEMES = {
  dark:  { bg: '#0d1117', border: '#30363d', text: '#e6edf3', muted: '#8b949e',
           ramp: ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'] },
  light: { bg: '#ffffff', border: '#d0d7de', text: '#1f2328', muted: '#59636e',
           ramp: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'] },
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

function card(t, h, body, label) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${h}" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}">
<rect x="0.5" y="0.5" width="${W - 1}" height="${h - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>
${body}
</svg>
`;
}
function fade(delay, inner) {
  return `<g opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.7s" begin="${delay}s" fill="freeze"/>${inner}</g>`;
}
function title(t, text, y = 42) {
  let squares = '';
  for (let i = 0; i < 5; i++) {
    squares += `<rect x="${28 + i * 16}" y="${y - 11}" width="11" height="11" rx="2" fill="${t.ramp[i]}"><animate attributeName="opacity" values="1;0.35;1" dur="2.4s" begin="${i * 0.18}s" repeatCount="indefinite"/></rect>`;
  }
  return `${squares}<text x="116" y="${y}" font-family="${FONT}" font-size="17" font-weight="bold" fill="${t.text}">${esc(text)}</text>`;
}

// ---------- Header: logo redrawn in squares ----------
function header(t) {
  const size = 7, gap = 2, step = size + gap;
  const gw = logo.cols * step - gap, gh = logo.rows * step - gap;
  const ox = (W - gw) / 2, oy = 30;
  // Merge horizontal runs of the same level into single rects to keep
  // the file small; each run still reads as a row of squares.
  const runsByLevel = [[], [], [], [], []];
  logo.grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const level = Number(row[x]);
      let end = x;
      while (end + 1 < row.length && Number(row[end + 1]) === level) end++;
      runsByLevel[level].push([x, y, end - x + 1]);
      x = end + 1;
    }
  });
  // Background squares come from a pattern fill; logo levels sit on top.
  let body = `<defs><pattern id="bg-squares" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" rx="2" fill="${t.ramp[0]}"/></pattern></defs>` +
    `<rect x="${ox}" y="${oy}" width="${gw}" height="${gh}" fill="url(#bg-squares)" opacity="0"><animate attributeName="opacity" from="0" to="0.55" dur="0.9s" begin="0s" fill="freeze"/></rect>`;
  runsByLevel.forEach((runs, level) => {
    if (!runs.length || level === 0) return;
    const base = level === 0 ? 0.55 : 1;
    const rects = runs.map(([x, y, len]) =>
      `<rect x="${x * step}" y="${y * step}" width="${len * step - gap}" height="${size}" rx="2"/>`).join('');
    body += `<g transform="translate(${ox} ${oy})" fill="${t.ramp[level]}" opacity="0"><animate attributeName="opacity" from="0" to="${base}" dur="0.9s" begin="${level * 0.22}s" fill="freeze"/>${level >= 3 ? `<animate attributeName="opacity" values="${base};0.72;${base}" dur="3.2s" begin="${1.4 + level * 0.3}s" repeatCount="indefinite"/>` : ''}${rects}</g>`;
  });
  const ty = oy + gh + 38;
  body += fade(1.0, `<text x="${W / 2}" y="${ty}" text-anchor="middle" font-family="${FONT}" font-size="16" fill="${t.muted}">${esc(config.tagline)}</text>`);
  body += fade(1.2, `<text x="${W / 2}" y="${ty + 26}" text-anchor="middle" font-family="${FONT}" font-size="13" fill="${t.ramp[3]}">${esc(config.location)} · ${config.projectsDelivered}+ projects delivered</text>`);
  return card(t, ty + 52, body, `${config.name} — ${config.tagline}`);
}

// ---------- About: git log ----------
function about(t) {
  let body = title(t, 'about');
  const x = 52, y0 = 86, dy = 34;
  // branch line of squares
  let line = '';
  for (let y = y0 - 8; y <= y0 + dy * (config.about.length - 1) + 4; y += 14) {
    line += `<rect x="${x - 5}" y="${y}" width="10" height="10" rx="2" fill="${t.ramp[1]}"/>`;
  }
  body += fade(0.2, line);
  config.about.forEach((lineText, i) => {
    const y = y0 + i * dy;
    const hash = ['a1b2c3d', 'e4f5a6b', 'c7d8e9f', '0a1b2c3'][i % 4];
    body += fade(0.35 + i * 0.25,
      `<rect x="${x - 7}" y="${y - 13}" width="14" height="14" rx="3" fill="${t.ramp[4]}"><animate attributeName="opacity" values="1;0.5;1" dur="2.8s" begin="${i * 0.4}s" repeatCount="indefinite"/></rect>` +
      `<text x="${x + 26}" y="${y}" font-family="${FONT}" font-size="15" fill="${t.muted}">${hash}</text>` +
      `<text x="${x + 116}" y="${y}" font-family="${FONT}" font-size="16" fill="${t.text}">${esc(lineText)}</text>`);
  });
  return card(t, y0 + dy * config.about.length + 22, body, 'About DataBuks');
}

// ---------- What we do: service blocks ----------
function services(t) {
  let body = title(t, 'what we do');
  const cols = 3, bw = (W - 56 - (cols - 1) * 16) / cols, bh = 92, x0 = 28, y0 = 66;
  config.services.forEach((svc, i) => {
    const cx = x0 + (i % cols) * (bw + 16), cy = y0 + Math.floor(i / cols) * (bh + 16);
    // mini 3x3 square pattern, deterministic per index
    let pattern = '';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const level = ((i * 7 + r * 3 + c * 5) % 4) + 1;
      pattern += `<rect x="${cx + 16 + c * 15}" y="${cy + 16 + r * 15}" width="11" height="11" rx="2" fill="${t.ramp[level]}"><animate attributeName="opacity" values="1;0.4;1" dur="2.6s" begin="${(i + r + c) * 0.16}s" repeatCount="indefinite"/></rect>`;
    }
    body += fade(0.25 + i * 0.15,
      `<rect x="${cx}" y="${cy}" width="${bw}" height="${bh}" rx="10" fill="none" stroke="${t.border}"/>${pattern}` +
      `<text x="${cx + 16}" y="${cy + bh - 30}" font-family="${FONT}" font-size="16" font-weight="bold" fill="${t.text}">${esc(svc.title)}</text>` +
      `<text x="${cx + 16}" y="${cy + bh - 11}" font-family="${FONT}" font-size="12" fill="${t.muted}">${esc(svc.sub)}</text>`);
  });
  const rows = Math.ceil(config.services.length / cols);
  return card(t, y0 + rows * bh + (rows - 1) * 16 + 28, body, 'What DataBuks does');
}

// ---------- Stats: square towers ----------
function stats(t) {
  let body = title(t, 'stats');
  const items = [
    { value: `${config.projectsDelivered}+`, num: config.projectsDelivered, label: 'projects delivered' },
    { value: String(data.publicRepos), num: data.publicRepos, label: 'public repos' },
    { value: String(data.followers), num: data.followers, label: 'followers' },
    { value: String(data.stars), num: data.stars, label: 'stars' },
  ];
  const maxNum = Math.max(...items.map((i) => i.num), 1);
  const baseY = 216, colW = (W - 56) / items.length;
  items.forEach((item, i) => {
    const cx = 28 + colW * i + colW / 2;
    const levels = Math.max(1, Math.round(9 * Math.sqrt(item.num / maxNum)));
    let tower = '';
    for (let l = 0; l < levels; l++) {
      const level = Math.min(4, 1 + Math.floor((l / 9) * 4));
      const y = baseY - (l + 1) * 15;
      tower += `<rect x="${cx - 26}" y="${y}" width="52" height="11" rx="2" fill="${t.ramp[level]}" opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.35s" begin="${0.3 + i * 0.15 + l * 0.09}s" fill="freeze"/></rect>`;
    }
    body += tower;
    body += fade(0.5 + i * 0.15,
      `<text x="${cx}" y="${baseY - levels * 15 - 14}" text-anchor="middle" font-family="${FONT}" font-size="26" font-weight="bold" fill="${t.text}">${esc(item.value)}</text>` +
      `<text x="${cx}" y="${baseY + 26}" text-anchor="middle" font-family="${FONT}" font-size="13" fill="${t.muted}">${esc(item.label)}</text>`);
  });
  if (data.sample) {
    body += `<text x="${W - 28}" y="42" text-anchor="end" font-family="${FONT}" font-size="12" fill="${t.muted}">sample data</text>`;
  }
  return card(t, baseY + 52, body, 'DataBuks stats');
}

// ---------- Tech stack blocks ----------
function stack(t) {
  let body = title(t, 'tech stack');
  const perRow = 5, bw = (W - 56 - (perRow - 1) * 14) / perRow, bh = 64, x0 = 28, y0 = 66;
  config.stack.forEach((name, i) => {
    const cx = x0 + (i % perRow) * (bw + 14), cy = y0 + Math.floor(i / perRow) * (bh + 14);
    let dots = '';
    for (let c = 0; c < 4; c++) {
      const level = ((i * 3 + c * 7) % 4) + 1;
      dots += `<rect x="${cx + 14 + c * 15}" y="${cy + 13}" width="11" height="11" rx="2" fill="${t.ramp[level]}"><animate attributeName="opacity" values="1;0.4;1" dur="2.4s" begin="${(i + c) * 0.14}s" repeatCount="indefinite"/></rect>`;
    }
    body += fade(0.2 + i * 0.1,
      `<rect x="${cx}" y="${cy}" width="${bw}" height="${bh}" rx="10" fill="none" stroke="${t.border}"/>${dots}` +
      `<text x="${cx + 14}" y="${cy + bh - 14}" font-family="${FONT}" font-size="15" font-weight="bold" fill="${t.text}">${esc(name)}</text>`);
  });
  const rows = Math.ceil(config.stack.length / perRow);
  return card(t, y0 + rows * bh + (rows - 1) * 14 + 28, body, 'Tech stack');
}

// ---------- Links + footer ----------
function footer(t) {
  let body = '';
  const links = config.links.map((l) => l.label).join('   ·   ');
  body += fade(0.2, `<text x="${W / 2}" y="44" text-anchor="middle" font-family="${FONT}" font-size="16" font-weight="bold" fill="${t.ramp[3]}">${esc(links)}</text>`);
  body += fade(0.45, `<text x="28" y="86" font-family="${FONT}" font-size="14" fill="${t.muted}">$ git push origin main</text>`);
  // progress bar of squares
  const n = 36, bw = (W - 56 - (n - 1) * 4) / n;
  let bar = '';
  for (let i = 0; i < n; i++) {
    const level = 1 + Math.floor((i / n) * 4);
    bar += `<rect x="${28 + i * (bw + 4)}" y="100" width="${bw}" height="12" rx="2" fill="${t.ramp[Math.min(4, level)]}" opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.25s" begin="${0.6 + i * 0.045}s" fill="freeze"/></rect>`;
  }
  body += bar;
  body += fade(2.4, `<text x="28" y="140" font-family="${FONT}" font-size="14" fill="${t.text}">Everything up-to-date</text>`);
  return card(t, 166, body, 'Links');
}

const builders = { header, about, services, stats, stack, footer };
mkdirSync(join(root, 'assets/cards'), { recursive: true });
for (const [themeName, t] of Object.entries(THEMES)) {
  for (const [name, build] of Object.entries(builders)) {
    const svg = build(t);
    writeFileSync(join(root, `assets/cards/${name}-${themeName}.svg`), svg);
    console.log(`${name}-${themeName}.svg`, svg.length, 'bytes');
  }
}
