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

// Quick parser to extract { id, name, universe } from our two TS roster files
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

const ANIME_RE =
  /dragon ball|naruto|one piece|bleach|jujutsu|demon slayer|my hero|attack on titan|chainsaw man|jojo|one-punch|hunter|fullmetal|berserk|fairy tail|black clover|overlord|sword art|solo leveling|tokyo ghoul|seven deadly|fire force|soul eater|gurren|code geass|death note|trigun|yu yu|inuyasha|sailor moon|saint seiya|fist of the north|baki|hajime|vinland|vagabond|rurouni|gintama|saiki|mob psycho|frieren|spy x family|mashle|kaiju no|dandadan|ghost in the shell|akira|evangelion|yu-gi-oh|digimon|hellsing|cowboy bebop|re:creators|re:zero/i;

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

async function fetchAniListBatch(batch) {
  const fields = batch
    .map((f, idx) => {
      const q = cleanBaseName(f.name).replace(/"/g, '');
      return `c${idx}: Page(page: 1, perPage: 1) { characters(search: "${q}") { image { large } } }`;
    })
    .join('\n');

  const query = `query { ${fields} }`;
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return {};
  const json = await res.json();
  const data = json?.data || {};
  const out = {};
  batch.forEach((f, idx) => {
    const url = data[`c${idx}`]?.characters?.[0]?.image?.large;
    if (url && !url.includes('default.jpg')) {
      out[f.id] = url;
    }
  });
  return out;
}

async function fetchWikiSearchThumb(name, universe) {
  const base = cleanBaseName(name);
  const query = `${base} ${universe || ''}`.trim();
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      query
    )}&gsrlimit=1&prop=pageimages&piprop=thumbnail&pithumbsize=320&format=json&origin=*`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ClashVerdict/1.0 (https://clashverdict.com)' },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
    const thumb = pages[0]?.thumbnail?.source;
    return thumb || null;
  } catch {
    return null;
  }
}

async function fetchWikipediaThumb(name) {
  const base = cleanBaseName(name);
  const candidates = [base];
  if (name !== base) candidates.unshift(name);

  for (const title of candidates) {
    try {
      const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        title.replace(/\s+/g, '_')
      )}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'ClashVerdict/1.0 (https://clashverdict.com)' },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.type === 'disambiguation') {
        // Retry with _(character)
        const charUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
          `${title.replace(/\s+/g, '_')}_(character)`
        )}`;
        const r2 = await fetch(charUrl, {
          headers: { 'User-Agent': 'ClashVerdict/1.0 (https://clashverdict.com)' },
          signal: AbortSignal.timeout(4500),
        });
        if (r2.ok) {
          const d2 = await r2.json();
          if (d2?.thumbnail?.source && d2?.type !== 'disambiguation') {
            return d2.thumbnail.source;
          }
        }
        continue;
      }
      if (data?.thumbnail?.source) {
        return data.thumbnail.source;
      }
    } catch {
      // ignore
    }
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

  const imageMap = fs.existsSync(OUT_PATH)
    ? JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'))
    : {};

  console.log(`\n=== CLASH VERDICT $0 IMAGE ENRICHER ===`);
  console.log(`Total fighters: ${all.length} | Already have image: ${Object.keys(imageMap).length}\n`);

  // PASS 1: Akabab Superhero API (instant bulk)
  const heroMap = await fetchSuperheroApiMap();
  let pass1 = 0;
  for (const f of all) {
    if (imageMap[f.id]) continue;
    const keys = [norm(f.name), norm(cleanBaseName(f.name)), ...(f.aliases || []).map(norm)];
    for (const k of keys) {
      if (heroMap.has(k)) {
        imageMap[f.id] = heroMap.get(k);
        pass1++;
        break;
      }
    }
  }
  console.log(`Pass 1 (Superhero API): +${pass1} portraits`);
  fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));

  // PASS 2: AniList GraphQL (batched 12 per request for Anime/Manga)
  const animeTodo = all.filter((f) => !imageMap[f.id] && ANIME_RE.test(f.universe || ''));
  let pass2 = 0;
  for (let i = 0; i < animeTodo.length; i += 12) {
    const batch = animeTodo.slice(i, i + 12);
    try {
      const found = await fetchAniListBatch(batch);
      for (const [id, url] of Object.entries(found)) {
        imageMap[id] = url;
        pass2++;
      }
    } catch {
      // ignore transient batch error
    }
    await new Promise((r) => setTimeout(r, 750));
  }
  console.log(`Pass 2 (AniList Anime): +${pass2} portraits`);
  fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));

  // PASS 3: Wikipedia REST Summary + Search fallback (movies, games, cartoons, mythology, animals, history)
  const wikiTodo = all.filter((f) => !imageMap[f.id]);
  let pass3 = 0;
  const WIKI_CONCURRENCY = 16;
  for (let i = 0; i < wikiTodo.length; i += WIKI_CONCURRENCY) {
    const batch = wikiTodo.slice(i, i + WIKI_CONCURRENCY);
    const settled = await Promise.all(
      batch.map(async (f) => {
        const thumb =
          (await fetchWikipediaThumb(f.name)) ||
          (await fetchWikiSearchThumb(f.name, f.universe));
        return { id: f.id, thumb };
      })
    );
    for (const { id, thumb } of settled) {
      if (thumb) {
        imageMap[id] = thumb;
        pass3++;
      }
    }
    if ((i / WIKI_CONCURRENCY) % 10 === 0) {
      fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));
    }
  }
  fs.writeFileSync(OUT_PATH, JSON.stringify(imageMap, null, 2));
  console.log(`Pass 3 (Wikipedia REST): +${pass3} portraits`);

  const totalCovered = Object.keys(imageMap).length;
  const pct = ((totalCovered / all.length) * 100).toFixed(1);
  console.log(`\n=== COMPLETE: ${totalCovered} / ${all.length} fighters (${pct}%) have portraits! ($0.00 cost) ===\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
