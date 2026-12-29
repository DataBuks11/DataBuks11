// Fetches public GitHub numbers for the profile cards.
// Uses GITHUB_TOKEN when present (the workflow provides one);
// falls back to existing data so the build never breaks.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(root, 'profile/config.json'), 'utf8'));
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'profile-cards' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function get(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

try {
  const user = await get(`/users/${config.username}`);
  const data = { publicRepos: user.public_repos, sample: false };
  writeFileSync(join(root, 'profile/data.json'), JSON.stringify(data) + '\n');
  console.log('data.json updated', data);
} catch (err) {
  console.warn('Fetch failed, keeping existing data:', err.message);
  try { readFileSync(join(root, 'profile/data.json'), 'utf8'); }
  catch {
    writeFileSync(join(root, 'profile/data.json'),
      JSON.stringify({ publicRepos: 0, sample: true }) + '\n');
  }
}
