// Renders the profile cards as animated SVG files (dark theme).
// Everything is drawn from squares, like a contribution graph.
// Animation lives inside the SVG (SMIL), so it works in a README.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(root, 'profile/config.json'), 'utf8'));
const logo = JSON.parse(readFileSync(join(root, 'profile/logo-grid.json'), 'utf8'));
let data = { publicRepos: 0, sample: true };
try { data = JSON.parse(readFileSync(join(root, 'profile/data.json'), 'utf8')); } catch {}

const W = 840;
const THEMES = {
  dark:  { bg: '#0d1117', border: '#30363d', text: '#e6edf3', muted: '#8b949e',
           ramp: ['#161b22', '#5a0f14', '#991b1b', '#dc2626', '#f87171'] },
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
  return `<g opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.7s" begin="${delay}s" fill="freeze"/><animateTransform attributeName="transform" type="translate" from="0 10" to="0 0" dur="0.7s" begin="${delay}s" fill="freeze"/>${inner}</g>`;
}
function cursor(x, y, t, delay = 0) {
  return `<rect x="${x}" y="${y - 13}" width="9" height="16" fill="${t.ramp[4]}" opacity="0"><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.1;0.55;0.65" dur="1.1s" begin="${delay}s" repeatCount="indefinite"/></rect>`;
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
  let body = `<defs><pattern id="bg-squares" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><rect width="${size}" height="${size}" rx="2" fill="${t.ramp[0]}"/></pattern>` +
    `<linearGradient id="scan" x1="0" x2="1"><stop offset="0" stop-color="${t.ramp[4]}" stop-opacity="0"/><stop offset="0.5" stop-color="${t.ramp[4]}" stop-opacity="0.28"/><stop offset="1" stop-color="${t.ramp[4]}" stop-opacity="0"/></linearGradient></defs>` +
    `<rect x="${ox}" y="${oy}" width="${gw}" height="${gh}" fill="url(#bg-squares)" opacity="0"><animate attributeName="opacity" from="0" to="0.55" dur="0.9s" begin="0s" fill="freeze"/></rect>`;
  // Group runs into vertical buckets so the wordmark lights up in a
  // left-to-right wave, then keeps shimmering bucket by bucket.
  const buckets = 16, bucketW = Math.ceil(logo.cols / buckets);
  const byBucket = Array.from({ length: buckets }, () => []);
  runsByLevel.forEach((runs, level) => {
    if (!runs.length || level === 0) return;
    runs.forEach(([x, y, len]) => {
      // split long runs at bucket boundaries
      let cx = x, remaining = len;
      while (remaining > 0) {
        const b = Math.min(buckets - 1, Math.floor(cx / bucketW));
        const take = Math.min(remaining, (b + 1) * bucketW - cx);
        byBucket[b].push(`<rect x="${cx * step}" y="${y * step}" width="${take * step - gap}" height="${size}" rx="2" fill="${t.ramp[level]}"/>`);
        cx += take; remaining -= take;
      }
    });
  });
  byBucket.forEach((rects, b) => {
    if (!rects.length) return;
    const begin = (b * 0.09).toFixed(2);
    body += `<g transform="translate(${ox} ${oy})" opacity="0">` +
      `<animate attributeName="opacity" from="0" to="1" dur="0.45s" begin="${begin}s" fill="freeze"/>` +
      `<animate attributeName="opacity" values="1;0.55;1" dur="2.8s" begin="${(1.8 + b * 0.14).toFixed(2)}s" repeatCount="indefinite"/>` +
      rects.join('') + `</g>`;
  });
  // scanning light sweep across the wordmark, looping
  body += `<rect x="${ox - 90}" y="${oy - 6}" width="90" height="${gh + 12}" fill="url(#scan)" opacity="0">` +
    `<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.9;1" dur="3.6s" begin="2s" repeatCount="indefinite"/>` +
    `<animate attributeName="x" from="${ox - 90}" to="${ox + gw}" dur="3.6s" begin="2s" repeatCount="indefinite"/></rect>`;
  const ty = oy + gh + 38;
  body += fade(1.0, `<text x="${W / 2}" y="${ty}" text-anchor="middle" font-family="${FONT}" font-size="16" fill="${t.muted}">${esc(config.tagline)}</text>`);
  body += fade(1.2, `<text x="${W / 2}" y="${ty + 26}" text-anchor="middle" font-family="${FONT}" font-size="13" fill="${t.ramp[4]}">${config.projectsDelivered}+ projects delivered</text>`);
  return card(t, ty + 52, body, `${config.name} — ${config.tagline}`);
}

// ---------- About: git log ----------
function about(t) {
  let body = title(t, 'about');
  const x = 52, y0 = 86, dy = 34;
  // branch line of squares
  let line = '';
  for (let y = y0 - 8; y <= y0 + dy * (config.about.length - 1) + 4; y += 14) {
    line += `<rect x="${x - 5}" y="${y}" width="10" height="10" rx="2" fill="${t.ramp[1]}"><animate attributeName="opacity" values="0.45;1;0.45" dur="2.2s" begin="${((y - y0) / 14 * 0.12).toFixed(2)}s" repeatCount="indefinite"/></rect>`;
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
  const lastY = y0 + (config.about.length - 1) * dy;
  body += cursor(x + 116 + config.about[config.about.length - 1].length * 9.6 + 8, lastY, t, 1.6);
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
      `<rect x="${cx}" y="${cy}" width="${bw}" height="${bh}" rx="10" fill="none" stroke="${t.border}"><animate attributeName="stroke" values="${t.border};${t.ramp[2]};${t.border}" dur="3.4s" begin="${i * 0.3}s" repeatCount="indefinite"/></rect>${pattern}` +
      `<text x="${cx + 16}" y="${cy + bh - 30}" font-family="${FONT}" font-size="${svc.title.length > 24 ? 13 : svc.title.length > 19 ? 14.5 : 16}" font-weight="bold" fill="${t.text}">${esc(svc.title)}</text>` +
      `<text x="${cx + 16}" y="${cy + bh - 11}" font-family="${FONT}" font-size="12" fill="${t.muted}">${esc(svc.sub)}</text>`);
  });
  const rows = Math.ceil(config.services.length / cols);
  return card(t, y0 + rows * bh + (rows - 1) * 16 + 28, body, 'What DataBuks does');
}

// ---------- Stats: square towers ----------
function stats(t) {
  let body = title(t, 'stats');
  const items = [
    { value: `${config.projectsDelivered}+`, visual: 8, label: 'projects delivered' },
    { value: config.yearsExperience, visual: 5, label: 'years of experience' },
    { value: 'AI', visual: 9, label: 'native infrastructure' },
    { value: String(data.contributions ?? 987), visual: 10, label: 'contributions' },
    { value: String(data.publicRepos), visual: 6, label: 'public repos' },
  ];
  const baseY = 226, colW = (W - 56) / items.length;
  // baseline of squares
  let base = '';
  for (let x = 28; x < W - 40; x += 16) {
    base += `<rect x="${x}" y="${baseY + 4}" width="11" height="11" rx="2" fill="${t.ramp[1]}"><animate attributeName="opacity" values="0.4;1;0.4" dur="2.6s" begin="${((x - 28) / 16 * 0.07).toFixed(2)}s" repeatCount="indefinite"/></rect>`;
  }
  body += base;
  items.forEach((item, i) => {
    const cx = 28 + colW * i + colW / 2;
    const levels = item.visual;
    let tower = '';
    for (let l = 0; l < levels; l++) {
      const level = Math.min(4, 1 + Math.floor((l / 10) * 4));
      const y = baseY - (l + 1) * 15;
      const begin = (0.3 + i * 0.16 + l * 0.08).toFixed(2);
      tower += `<rect x="${cx - 26}" y="${y}" width="52" height="11" rx="2" fill="${t.ramp[level]}" opacity="0">` +
        `<animate attributeName="opacity" from="0" to="1" dur="0.3s" begin="${begin}s" fill="freeze"/>` +
        `<animate attributeName="y" values="${y + 14};${y - 3};${y}" keyTimes="0;0.7;1" dur="0.45s" begin="${begin}s" fill="freeze"/>` +
        (l === levels - 1 ? `<animate attributeName="opacity" values="1;0.55;1" dur="2s" begin="${(1.6 + i * 0.25).toFixed(2)}s" repeatCount="indefinite"/>` : '') +
        `</rect>`;
    }
    body += tower;
    body += fade(0.6 + i * 0.16,
      `<text x="${cx}" y="${baseY - levels * 15 - 14}" text-anchor="middle" font-family="${FONT}" font-size="26" font-weight="bold" fill="${t.text}">${esc(item.value)}</text>` +
      `<text x="${cx}" y="${baseY + 38}" text-anchor="middle" font-family="${FONT}" font-size="13" fill="${t.muted}">${esc(item.label)}</text>`);
  });
  return card(t, baseY + 64, body, 'DataBuks stats');
}

// ---------- Tech stack blocks ----------
function stack(t) {
  let body = title(t, 'tech stack');
  const perRow = 3, bw = (W - 56 - (perRow - 1) * 14) / perRow, bh = 64, x0 = 28, y0 = 66;
  config.stack.forEach((name, i) => {
    const cx = x0 + (i % perRow) * (bw + 14), cy = y0 + Math.floor(i / perRow) * (bh + 14);
    let dots = '';
    for (let c = 0; c < 4; c++) {
      const level = ((i * 3 + c * 7) % 4) + 1;
      dots += `<rect x="${cx + 14 + c * 15}" y="${cy + 13}" width="11" height="11" rx="2" fill="${t.ramp[level]}"><animate attributeName="opacity" values="1;0.4;1" dur="2.4s" begin="${(i + c) * 0.14}s" repeatCount="indefinite"/></rect>`;
    }
    body += fade(0.2 + i * 0.1,
      `<rect x="${cx}" y="${cy}" width="${bw}" height="${bh}" rx="10" fill="none" stroke="${t.border}"><animate attributeName="stroke" values="${t.border};${t.ramp[2]};${t.border}" dur="3s" begin="${i * 0.25}s" repeatCount="indefinite"/></rect>${dots}` +
      `<text x="${cx + 14}" y="${cy + bh - 14}" font-family="${FONT}" font-size="${name.length > 22 ? 13.5 : 15}" font-weight="bold" fill="${t.text}">${esc(name)}</text>`);
  });
  const rows = Math.ceil(config.stack.length / perRow);
  return card(t, y0 + rows * bh + (rows - 1) * 14 + 28, body, 'Tech stack');
}

// ---------- Links + footer ----------
function footer(t) {
  let body = '';
  const links = config.links.map((l) => l.label).join('   ·   ');
  body += fade(0.2, `<text x="${W / 2}" y="44" text-anchor="middle" font-family="${FONT}" font-size="16" font-weight="bold" fill="${t.ramp[4]}">${esc(links)}</text>`);
  body += fade(0.45, `<text x="28" y="86" font-family="${FONT}" font-size="14" fill="${t.muted}">$ git push origin main</text>`);
  // progress bar of squares
  const n = 36, bw = (W - 56 - (n - 1) * 4) / n;
  let bar = '';
  for (let i = 0; i < n; i++) {
    const level = 1 + Math.floor((i / n) * 4);
    bar += `<rect x="${28 + i * (bw + 4)}" y="100" width="${bw}" height="12" rx="2" fill="${t.ramp[Math.min(4, level)]}" opacity="0"><animate attributeName="opacity" from="0" to="1" dur="0.25s" begin="${0.6 + i * 0.045}s" fill="freeze"/><animate attributeName="opacity" values="1;0.45;1" dur="2.4s" begin="${(2.6 + i * 0.06).toFixed(2)}s" repeatCount="indefinite"/></rect>`;
  }
  body += bar;
  body += fade(2.4, `<text x="28" y="140" font-family="${FONT}" font-size="14" fill="${t.text}">Everything up-to-date</text>`);
  body += cursor(28 + 21 * 8.4 + 6, 140, t, 2.8);
  body += fade(2.6, `<text x="${W - 28}" y="140" text-anchor="end" font-family="${FONT}" font-size="11" fill="${t.muted}">${esc(config.footerNote)}</text>`);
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
