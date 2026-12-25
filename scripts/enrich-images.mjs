import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PRECACHED_PATH = path.join(ROOT, 'src', 'data', 'precachedFighters.json');
const CORE_PATH = path.join(ROOT, 'src', 'data', 'fighters.ts');
const EXTRA_PATH = path.join(ROOT, 'src', 'data', 'extraFighters.ts');
const OUT_PATH = path.join(ROOT, 'src', 'data', 'fighterImages.json');

function norm(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanBaseName(name) {
  return String(name || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTsFighters(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const results = [];
  const blockRe = /\{\s*id:\s*'([^']+)'[\s\S]*?name:\s*'([^']+)'[\s\S]*?universe:\s*'([^']+)'/g;
  let m;
  while ((m = blockRe.exec(src)) !== null) {
    results.push({ id: m[1], name: m[2], universe: m[3], aliases: [] });
  }
  return results;
}

const REAL_OR_MYTH_RE =
  /real life|real world|nature|wildlife|animal|prehistoric|dinosaur|historical|history|mythology|folklore/i;

function titleMatchesCharacter(pageTitle, charName) {
  const p = norm(cleanBaseName(pageTitle));
  const c = norm(cleanBaseName(charName));
  if (!p || !c) return false;
  if (p === c || p.includes(c) || c.includes(p)) return true;
  // Check token overlap (e.g. "Monkey D. Luffy" vs "Luffy")
  const cTokens = c.split(' ').filter((t) => t.length >= 3);
  const pTokens = new Set(p.split(' '));
  return cTokens.some((t) => pTokens.has(t));
}

async function fetchSuperheroApiMap() {
  const map = new Map();
  try {
    const res = await fetch(
      'https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/all.json',
      { signal: AbortSignal.timeout(15000) }
    );
    if (!res.ok) return map;
    const list = await res.json();
    for (const item of list) {
      const img = item?.images?.md || item?.images?.sm;
      if (!img || img.includes('no-portrait')) continue;
      if (item.name) map.set(norm(item.name), img);
      if (item.biography?.fullName) {
        const fn = norm(item.biography.fullName);
        if (fn && !map.has(fn)) map.set(fn, img);
      }
    }
  } catch (err) {
    console.warn('Superhero API fetch skipped:', err?.message);
  }
  return map;
}

async function fetchVsBattlesThumb(name, universe) {
  const base = cleanBaseName(name);
  const queries = [];
  if (universe && !REAL_OR_MYTH_RE.test(universe)) {
    queries.push(`${base} ${universe}`);
  }
  queries.push(base);

  for (const q of queries) {
    try {
      const url = `https://vsbattles.fandom.com/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        q
      )}&gsrlimit=4&prop=pageimages&pithumbsize=320&format=json`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'ClashVerdict/1.0 (https://clashverdict.com)' },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const pages = data?.query?.pages
        ? Object.values(data.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99))
        : [];
      for (const p of pages) {
        const thumb = p?.thumbnail?.source;
        if (thumb && titleMatchesCharacter(p.title, name)) {
          return thumb;
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

async function fetchAniListBatch(batch) {
  const fields = batch
    .map((f, idx) => {
      const q = cleanBaseName(f.name).replace(/"/g, '');
      return `c${idx}: Page(page: 1, perPage: 1) { characters(search: "${q}") { name { full } image { large } } }`;
    })
    .join('\n');

  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query: `query { ${fields} }` }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return {};
  const json = await res.json();
  const data = json?.data || {};
  const out = {};
  batch.forEach((f, idx) => {
    const ch = data[`c${idx}`]?.characters?.[0];
    const url = ch?.image?.large;
    if (url && !url.includes('default.jpg') && titleMatchesCharacter(ch?.name?.full, f.name)) {
      out[f.id] = url;
    }
  });
  return out;
}

async function fetchWikipediaThumb(name) {
  const base = cleanBaseName(name);
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      base.replace(/\s+/g, '_')
    )}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ClashVerdict/1.0 (https://clashverdict.com)' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.type !== 'disambiguation' && data?.thumbnail?.source) {
      return data.thumbnail.source;
    }
  } catch {
    // ignore
  }
  return null;
}

async function main() {
  const core = extractTsFighters(CORE_PATH);
  const extra = extractTsFighters(EXTRA_PATH);
  const precached = JSON.parse(fs.readFileSync(PRECACHED_PATH, 'utf8'));

  const seen = new Set();
  const all = [];
  for (const f of [...core, ...extra, ...precached]) {
    if (!f.id || seen.has(f.id)) continue;
    seen.add(f.id);
    all.push(f);
  }

  // Fresh rebuild to clear any bad Wikipedia OS/series icons from earlier pass
  const imageMap = {};

  console.log(`\n=== CLASH VERDICT $0 IMAGE ENRICHER v2 ===`);
  console.log(`Total fighters: ${all.length}\n`);

  // PASS 1: Akabab Superhero API (instant clean Marvel/DC/Star Wars)
  const heroMap = await fetchSuperheroApiMap();
  let pass1 = 0;
  for (const f of all) {
    const keys = [norm(f.name), norm(cleanBaseName(f.name)), ...(f.aliases || []).map(norm)];
    for (const k of keys) {
      if (heroMap.has(k)) {
        imageMap[f.id] = heroMap.get(k);
        pass1++;
        break;
      }
    }
  }
  console.log(`Pass 1 (Superhero API):    +${pass1} portraits`);
  fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));

  // PASS 2: VS Battles Wiki (Fandom MediaWiki API — covers Anime, Cartoons, Games, Movies, Comics)
  const vsbTodo = all.filter((f) => !imageMap[f.id]);
  let pass2 = 0;
  const CONCURRENCY = 14;
  for (let i = 0; i < vsbTodo.length; i += CONCURRENCY) {
    const batch = vsbTodo.slice(i, i + CONCURRENCY);
    const settled = await Promise.all(
      batch.map(async (f) => ({
        id: f.id,
        thumb: await fetchVsBattlesThumb(f.name, f.universe),
      }))
    );
    for (const { id, thumb } of settled) {
      if (thumb) {
        imageMap[id] = thumb;
        pass2++;
      }
    }
    if ((i / CONCURRENCY) % 10 === 0) {
      fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));
    }
  }
  console.log(`Pass 2 (VS Battles Wiki):  +${pass2} portraits`);
  fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));

  // PASS 3: AniList GraphQL (for remaining anime/fictional misses, paced nicely)
  const aniTodo = all.filter((f) => !imageMap[f.id] && !REAL_OR_MYTH_RE.test(f.universe || ''));
  let pass3 = 0;
  for (let i = 0; i < aniTodo.length; i += 8) {
    const batch = aniTodo.slice(i, i + 8);
    try {
      const found = await fetchAniListBatch(batch);
      for (const [id, url] of Object.entries(found)) {
        imageMap[id] = url;
        pass3++;
      }
    } catch {
      // ignore
    }
    await new Promise((r) => setTimeout(r, 900));
  }
  console.log(`Pass 3 (AniList Anime):    +${pass3} portraits`);
  fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));

  // PASS 4: Strict Wikipedia ONLY for real animals, dinosaurs, historical warriors & mythology
  const wikiTodo = all.filter((f) => !imageMap[f.id] && REAL_OR_MYTH_RE.test(f.universe || ''));
  let pass4 = 0;
  for (let i = 0; i < wikiTodo.length; i += 12) {
    const batch = wikiTodo.slice(i, i + 12);
    const settled = await Promise.all(
      batch.map(async (f) => ({
        id: f.id,
        thumb: await fetchWikipediaThumb(f.name),
      }))
    );
    for (const { id, thumb } of settled) {
      if (thumb) {
        imageMap[id] = thumb;
        pass4++;
      }
    }
  }
  console.log(`Pass 4 (Strict Wikipedia): +${pass4} portraits`);
  fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));

  const totalCovered = Object.keys(imageMap).length;
  const pct = ((totalCovered / all.length) * 100).toFixed(1);
  console.log(`\n=== COMPLETE: ${totalCovered} / ${all.length} fighters (${pct}%) have verified portraits! ($0.00 cost) ===\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
