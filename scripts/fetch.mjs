// Fetches public GitHub numbers for the profile cards.
// Uses GITHUB_TOKEN when present (the workflow provides one);
// falls back to existing data so the build never breaks or zeroes.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(readFileSync(join(root, 'profile/config.json'), 'utf8'));
const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'profile-cards' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

let existing = { publicRepos: 0, contributions: 987, sample: true };
try { existing = { ...existing, ...JSON.parse(readFileSync(join(root, 'profile/data.json'), 'utf8')) }; } catch {}

async function get(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

async function contributions() {
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions}}}}`;
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: config.username } }),
  });
  if (!res.ok) throw new Error(`graphql -> ${res.status}`);
  const json = await res.json();
  const total = json?.data?.user?.contributionsCollection?.contributionCalendar?.totalContributions;
  if (typeof total !== 'number' || total <= 0) throw new Error('no contribution total in response');
  return total;
}

const data = { ...existing };
try {
  const user = await get(`/users/${config.username}`);
  if (typeof user.public_repos === 'number') data.publicRepos = user.public_repos;
  data.sample = false;
} catch (err) {
  console.warn('Repo fetch failed, keeping existing value:', err.message);
}
try {
  data.contributions = await contributions();
  data.sample = false;
} catch (err) {
  console.warn('Contributions fetch failed, keeping existing value:', err.message);
}
writeFileSync(join(root, 'profile/data.json'), JSON.stringify(data) + '\n');
console.log('data.json updated', data);
