import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const DATA_DIR = path.join(ROOT, 'data');
const SHARED_CACHE_PATH = path.join(DATA_DIR, 'shared-cache.json');
const BREAKDOWN_CACHE_PATH = path.join(DATA_DIR, 'breakdown-cache.json');
const BUDGET_STATE_PATH = path.join(DATA_DIR, 'budget-state.json');
const ENV_PATH = path.join(ROOT, '.env');

// Load .env file if present (for local production testing)
if (fs.existsSync(ENV_PATH)) {
  const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
}

const PORT = Number(process.env.PORT || 8787);
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const DEV_ADMIN_TOKEN = (process.env.DEV_ADMIN_TOKEN || '').trim();
const MODEL = 'gemini-3.5-flash-lite';
const INPUT_RATE_PER_M = 0.30;
const OUTPUT_RATE_PER_M = 2.50;

// === ANTI-DRAIN BUDGET GUARDRAILS ===
const MAX_SCOUTS_PER_IP_HOUR = Number(process.env.MAX_SCOUTS_PER_IP_HOUR || 5);
const MAX_SCOUTS_PER_IP_DAY = Number(process.env.MAX_SCOUTS_PER_IP_DAY || 12);
const MAX_VERSE_FILLS_PER_IP_DAY = Number(process.env.MAX_VERSE_FILLS_PER_IP_DAY || 2);
const MAX_DAILY_AI_CALLS = Number(process.env.MAX_DAILY_AI_CALLS || 200); // ~$0.15/day max
const MAX_MONTHLY_USD = Number(process.env.MAX_MONTHLY_USD || 5.0);       // Hard $5/mo kill-switch

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// === PERSISTENT SHARED CACHE ===
function loadSharedCache() {
  try {
    if (!fs.existsSync(SHARED_CACHE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(SHARED_CACHE_PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSharedCache(list) {
  fs.writeFileSync(SHARED_CACHE_PATH, JSON.stringify(list, null, 2));
}

let sharedCache = loadSharedCache();

function loadBreakdownCache() {
  try {
    if (!fs.existsSync(BREAKDOWN_CACHE_PATH)) return {};
    const parsed = JSON.parse(fs.readFileSync(BREAKDOWN_CACHE_PATH, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveBreakdownCache(obj) {
  fs.writeFileSync(BREAKDOWN_CACHE_PATH, JSON.stringify(obj, null, 2));
}

let breakdownCache = loadBreakdownCache();

// === PERSISTENT GLOBAL BUDGET STATE ===
function todayKey() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}
function monthKey() {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function loadBudgetState() {
  const def = { day: todayKey(), dailyCalls: 0, month: monthKey(), monthlyUsd: 0, totalCalls: 0 };
  try {
    if (!fs.existsSync(BUDGET_STATE_PATH)) return def;
    const raw = JSON.parse(fs.readFileSync(BUDGET_STATE_PATH, 'utf8'));
    return {
      day: raw.day === todayKey() ? raw.day : todayKey(),
      dailyCalls: raw.day === todayKey() ? Number(raw.dailyCalls) || 0 : 0,
      month: raw.month === monthKey() ? raw.month : monthKey(),
      monthlyUsd: raw.month === monthKey() ? Number(raw.monthlyUsd) || 0 : 0,
      totalCalls: Number(raw.totalCalls) || 0,
    };
  } catch {
    return def;
  }
}

let budgetState = loadBudgetState();

function persistBudget() {
  fs.writeFileSync(BUDGET_STATE_PATH, JSON.stringify(budgetState, null, 2));
}

function refreshBudgetWindows() {
  const t = todayKey();
  const m = monthKey();
  if (budgetState.day !== t) {
    budgetState.day = t;
    budgetState.dailyCalls = 0;
  }
  if (budgetState.month !== m) {
    budgetState.month = m;
    budgetState.monthlyUsd = 0;
  }
}

function recordSpend(inputTokens, outputTokens) {
  refreshBudgetWindows();
  const cost =
    (inputTokens / 1_000_000) * INPUT_RATE_PER_M +
    (outputTokens / 1_000_000) * OUTPUT_RATE_PER_M;
  budgetState.dailyCalls += 1;
  budgetState.totalCalls += 1;
  budgetState.monthlyUsd = Number((budgetState.monthlyUsd + cost).toFixed(6));
  persistBudget();
  return cost;
}

// === PER-IP SLIDING WINDOW RATE LIMITER ===
const ipScoutLog = new Map(); // ip -> number[] timestamps
const ipVerseLog = new Map(); // ip -> number[] timestamps

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isAuthorizedDev(req) {
  if (!DEV_ADMIN_TOKEN) return false;
  const provided = String(req.headers['x-dev-token'] || '').trim();
  if (!provided || provided.length !== DEV_ADMIN_TOKEN.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(provided, 'utf8'),
      Buffer.from(DEV_ADMIN_TOKEN, 'utf8')
    );
  } catch {
    return false;
  }
}

function checkRateLimit(ip, kind, isDev = false) {
  refreshBudgetWindows();
  if (isDev) {
    return { ok: true, isDev: true };
  }
  if (budgetState.monthlyUsd >= MAX_MONTHLY_USD) {
    return {
      ok: false,
      status: 429,
      error: 'Monthly AI budget cap reached. All 1,000+ cached fighters remain 100% free to simulate!',
    };
  }
  if (budgetState.dailyCalls >= MAX_DAILY_AI_CALLS) {
    return {
      ok: false,
      status: 429,
      error: 'Daily community AI scout limit reached. Try again tomorrow or simulate any of the 1,000+ cached fighters!',
    };
  }

  const now = Date.now();
  const hourAgo = now - 60 * 60 * 1000;
  const dayAgo = now - 24 * 60 * 60 * 1000;

  if (kind === 'verse') {
    const arr = (ipVerseLog.get(ip) || []).filter((ts) => ts > dayAgo);
    ipVerseLog.set(ip, arr);
    if (arr.length >= MAX_VERSE_FILLS_PER_IP_DAY) {
      return {
        ok: false,
        status: 429,
        error: `Verse fill limit reached (${MAX_VERSE_FILLS_PER_IP_DAY}/day per user). Try again tomorrow!`,
      };
    }
    arr.push(now);
    return { ok: true };
  }

  const arr = (ipScoutLog.get(ip) || []).filter((ts) => ts > dayAgo);
  ipScoutLog.set(ip, arr);
  const lastHour = arr.filter((ts) => ts > hourAgo);
  if (lastHour.length >= MAX_SCOUTS_PER_IP_HOUR) {
    return {
      ok: false,
      status: 429,
      error: `Hourly AI scout limit reached (${MAX_SCOUTS_PER_IP_HOUR}/hr per user). All cached fighters remain unlimited!`,
    };
  }
  if (arr.length >= MAX_SCOUTS_PER_IP_DAY) {
    return {
      ok: false,
      status: 429,
      error: `Daily AI scout limit reached (${MAX_SCOUTS_PER_IP_DAY}/day per user). Come back tomorrow or use Custom Fighter!`,
    };
  }
  arr.push(now);
  return { ok: true };
}

// === IN-FLIGHT DEDUPLICATION ===
const inFlightScouts = new Map();

// === GEMINI SCHEMAS & CALIBRATION ===
const TIER_BANDS = {
  Mortal: [110, 230],
  'Peak Human': [240, 390],
  Superhuman: [410, 680],
  Planetary: [690, 850],
  Cosmic: [860, 995],
};

function clampStat(n) {
  return Math.max(1, Math.min(100, Math.round(Number(n) || 50)));
}

function calibratePowerRating(tier, stats) {
  const [min, max] = TIER_BANDS[tier] || [410, 680];
  const avg =
    (stats.strength + stats.speed + stats.durability + stats.battleIQ + stats.abilities + stats.combatSkill) / 6;
  const t = Math.max(0, Math.min(1, (avg - 30) / 68));
  return Math.round(min + t * (max - min));
}

function normKey(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const SINGLE_FIGHTER_SCHEMA = {
  type: 'object',
  properties: {
    known: { type: 'boolean' },
    notFoundReason: { type: 'string' },
    name: { type: 'string' },
    aliases: { type: 'array', items: { type: 'string' } },
    universe: { type: 'string' },
    title: { type: 'string' },
    tier: { type: 'string', enum: ['Mortal', 'Peak Human', 'Superhuman', 'Planetary', 'Cosmic'] },
    powerRating: { type: 'integer' },
    monogram: { type: 'string' },
    archetype: {
      type: 'string',
      enum: ['brawler', 'speedster', 'tactician', 'mystic', 'marksman', 'juggernaut'],
    },
    stats: {
      type: 'object',
      properties: {
        strength: { type: 'integer' },
        speed: { type: 'integer' },
        durability: { type: 'integer' },
        battleIQ: { type: 'integer' },
        abilities: { type: 'integer' },
        combatSkill: { type: 'integer' },
      },
      required: ['strength', 'speed', 'durability', 'battleIQ', 'abilities', 'combatSkill'],
    },
    weapons: { type: 'array', items: { type: 'string' } },
    signatureFeats: { type: 'array', items: { type: 'string' } },
    weaknesses: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'known',
    'name',
    'universe',
    'title',
    'tier',
    'powerRating',
    'monogram',
    'archetype',
    'stats',
    'weapons',
    'signatureFeats',
    'weaknesses',
  ],
};

const VERSE_BATCH_SCHEMA = {
  type: 'object',
  properties: {
    fighters: { type: 'array', items: SINGLE_FIGHTER_SCHEMA },
  },
  required: ['fighters'],
};

const BREAKDOWN_SCHEMA = {
  type: 'object',
  properties: {
    pillars: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          winner: { type: 'string', enum: ['A', 'B', 'EVEN'] },
          verdict: { type: 'string' },
        },
        required: ['title', 'winner', 'verdict'],
      },
    },
    loserCase: { type: 'string' },
    decisiveFactor: { type: 'string' },
    closingLine: { type: 'string' },
  },
  required: ['pillars', 'loserCase', 'decisiveFactor', 'closingLine'],
};

function buildFighterObj(parsed, fallbackName, prefix = 'srv') {
  const stats = {
    strength: clampStat(parsed.stats?.strength),
    speed: clampStat(parsed.stats?.speed),
    durability: clampStat(parsed.stats?.durability),
    battleIQ: clampStat(parsed.stats?.battleIQ),
    abilities: clampStat(parsed.stats?.abilities),
    combatSkill: clampStat(parsed.stats?.combatSkill),
  };
  const tier = parsed.tier || 'Superhuman';
  const name = parsed.name || fallbackName;
  const aliases = Array.from(
    new Set([fallbackName, ...(Array.isArray(parsed.aliases) ? parsed.aliases : [])])
  ).slice(0, 5);

  return {
    id: `${prefix}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
    name,
    aliases,
    universe: parsed.universe || 'Pop Culture',
    title: parsed.title || 'Challenger',
    tier,
    powerRating: calibratePowerRating(tier, stats),
    accent: '#38bdf8',
    monogram: (parsed.monogram || name.slice(0, 2)).slice(0, 2).toUpperCase(),
    archetype: parsed.archetype || 'brawler',
    stats,
    weapons: Array.isArray(parsed.weapons) ? parsed.weapons.slice(0, 4) : [],
    signatureFeats: Array.isArray(parsed.signatureFeats) ? parsed.signatureFeats.slice(0, 3) : [],
    weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.slice(0, 3) : [],
    isAiCached: true,
  };
}

function addToSharedCache(fighter) {
  const k = normKey(fighter.name);
  sharedCache = [fighter, ...sharedCache.filter((f) => normKey(f.name) !== k)];
  saveSharedCache(sharedCache);
}

const CLASSICAL_LORE_RE =
  /mythology|biblical|abrahamic|theology|bible|demonology|folklore|historical|real life|real world|nature|wildlife|animal|prehistoric/i;

async function lookupPortraitUrl(name, universe) {
  const clean = String(name || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  if (!clean) return undefined;

  const isClassical = CLASSICAL_LORE_RE.test(String(universe || ''));

  const tryWiki = async () => {
    try {
      const wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        clean.replace(/\s+/g, '_')
      )}`;
      const r = await fetch(wikiUrl, {
        headers: { 'User-Agent': 'ClashVerdict/1.0 (https://clashverdict.com)' },
        signal: AbortSignal.timeout(2500),
      });
      if (r.ok) {
        const data = await r.json();
        if (data?.thumbnail?.source && data?.type !== 'disambiguation') {
          return data.thumbnail.source;
        }
      }
    } catch {
      // ignore
    }
    return undefined;
  };

  // For Biblical, mythological, historical & real-world entries, check Wikipedia FIRST for classical art
  if (isClassical) {
    const wikiThumb = await tryWiki();
    if (wikiThumb) return wikiThumb;
  }

  // 1. VS Battles Wiki (best coverage for anime, comics, gaming, cartoons & movies)
  try {
    const q = universe ? `${clean} ${universe}` : clean;
    const vsbUrl = `https://vsbattles.fandom.com/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=3&prop=pageimages&pithumbsize=320&format=json`;
    const r = await fetch(vsbUrl, {
      headers: { 'User-Agent': 'ClashVerdict/1.0 (https://clashverdict.com)' },
      signal: AbortSignal.timeout(2500),
    });
    if (r.ok) {
      const data = await r.json();
      const pages = data?.query?.pages
        ? Object.values(data.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99))
        : [];
      for (const p of pages) {
        if (p?.thumbnail?.source) return p.thumbnail.source;
      }
    }
  } catch {
    // ignore
  }

  // 2. AniList GraphQL (clean anime/manga character portraits — skip for classical lore)
  if (!isClassical) {
    try {
      const r = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'query ($s: String) { Page(page: 1, perPage: 1) { characters(search: $s) { image { large } } } }',
          variables: { s: clean },
        }),
        signal: AbortSignal.timeout(2500),
      });
      if (r.ok) {
        const data = await r.json();
        const url = data?.data?.Page?.characters?.[0]?.image?.large;
        if (url && !url.includes('default.jpg')) return url;
      }
    } catch {
      // ignore
    }
  }

  // 3. Wikipedia fallback for non-classical entries
  if (!isClassical) {
    const wikiThumb = await tryWiki();
    if (wikiThumb) return wikiThumb;
  }

  return undefined;
}

async function runGeminiScout(characterName) {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const prompt = `Create a concise Death Battle / Deadliest Warrior combat stat sheet for "${characterName}".
Rules:
- If you cannot recognize or verify this character/creature/warrior (e.g. random gibberish or unknown OC), set known=false and explain briefly in notFoundReason. Otherwise set known=true.
- If a series/universe is specified (e.g. "Altair from Re:Creators" or "Lucifer (Biblical)"), strictly use THAT exact character and include the series in the name if it disambiguates them.
- If the user asks for an Archangel, Biblical figure, or classical demon/mythological entity (e.g. "Archangel Gabriel", "Raphael", "Uriel", "Beelzebub", "Asmodeus", "Abaddon", "Metatron") without naming an anime/comic/show, use classical Biblical / Abrahamic / Demonology lore (universe: "Biblical & Abrahamic Lore") — DO NOT substitute an anime or TV adaptation.
- Score stats 1-100 on a universal scale (Mortal ~20-55, Peak Human ~50-65, Superhuman ~65-82, Planetary ~82-92, Cosmic ~92-100).
- powerRating: integer 50-1000 matching tier.
- Provide 2-4 common aliases (including "${characterName}"), 3-4 signature weapons/abilities, 3 short canon feats, and 2 real weaknesses.`;

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      tools: [{ type: 'google_search' }],
      response_format: { type: 'text', mime_type: 'application/json', schema: SINGLE_FIGHTER_SCHEMA },
    });
  } catch {
    interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      response_format: { type: 'text', mime_type: 'application/json', schema: SINGLE_FIGHTER_SCHEMA },
    });
  }

  const usage = interaction.usage || {};
  recordSpend(
    Number(usage.total_input_tokens ?? usage.input_tokens ?? 180),
    Number(usage.total_output_tokens ?? usage.output_tokens ?? 300)
  );

  const parsed = JSON.parse(interaction.output_text || '{}');
  if (parsed.known === false) {
    throw new Error(
      parsed.notFoundReason ||
        `Could not verify "${characterName}". Try adding their series name (e.g., "Altair from Re:Creators").`
    );
  }

  const fighter = buildFighterObj(parsed, characterName, 'srv');
  fighter.imageUrl = await lookupPortraitUrl(fighter.name, fighter.universe);
  addToSharedCache(fighter);
  return fighter;
}

async function runGeminiVerseFill(verseName, existingNames) {
  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const alreadyHave =
    existingNames.length > 0
      ? `We ALREADY have these fighters (DO NOT repeat them): ${existingNames.slice(0, 40).join(', ')}.`
      : `We currently have 0 fighters from this universe.`;

  const prompt = `Provide up to 5 of the most iconic, powerful, or important combat characters from "${verseName}" for a Death Battle / Solo-the-Verse gauntlet.
${alreadyHave}
Rules:
- Set known=true for every real fighter.
- Set universe="${verseName}" for each fighter.
- Score stats 1-100 on a universal scale (Mortal ~20-55, Peak Human ~50-65, Superhuman ~65-82, Planetary ~82-92, Cosmic ~92-100).
- Include 2-3 aliases, 3 signature weapons/abilities, 2-3 short canon feats, and 2 real weaknesses per fighter.`;

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      tools: [{ type: 'google_search' }],
      response_format: { type: 'text', mime_type: 'application/json', schema: VERSE_BATCH_SCHEMA },
    });
  } catch {
    interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      response_format: { type: 'text', mime_type: 'application/json', schema: VERSE_BATCH_SCHEMA },
    });
  }

  const usage = interaction.usage || {};
  recordSpend(
    Number(usage.total_input_tokens ?? usage.input_tokens ?? 300),
    Number(usage.total_output_tokens ?? usage.output_tokens ?? 1100)
  );

  const parsed = JSON.parse(interaction.output_text || '{}');
  const rawList = Array.isArray(parsed.fighters) ? parsed.fighters : [];
  const added = rawList
    .filter((item) => item && item.known !== false && item.name)
    .slice(0, 5)
    .map((item) => {
      const f = buildFighterObj(item, item.name, 'srv-v');
      f.universe = verseName;
      addToSharedCache(f);
      return f;
    });
  return added;
}

async function runGeminiBreakdown(payload) {
  const { fighterA, fighterB, winnerSide, winProbability, condition } = payload;
  const winner = winnerSide === 'A' ? fighterA : fighterB;
  const loser = winnerSide === 'A' ? fighterB : fighterA;

  const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
  const prompt = `Write a sharp, entertaining Death Battle-style post-fight verdict breakdown explaining why ${winner.name} beats ${loser.name} (${winProbability}% across 1,000 sims, condition: ${condition}).

Fighter A: ${fighterA.name} (${fighterA.universe}, ${fighterA.tier})
- Weapons/Powers: ${(fighterA.weapons || []).join(', ')}
- Feats: ${(fighterA.signatureFeats || []).join('; ')}
- Weaknesses: ${(fighterA.weaknesses || []).join('; ')}

Fighter B: ${fighterB.name} (${fighterB.universe}, ${fighterB.tier})
- Weapons/Powers: ${(fighterB.weapons || []).join(', ')}
- Feats: ${(fighterB.signatureFeats || []).join('; ')}
- Weaknesses: ${(fighterB.weaknesses || []).join('; ')}

Rules:
- pillars: exactly 4 items titled "Physicals", "Arsenal & Hax", "Skill & Battle IQ", and "Win Conditions & Counters". Compare specific canon abilities/feats between these two exact fighters.
- loserCase: 2-3 sentences acknowledging ${loser.name}'s best arguments and win-conditions, and why they still fall short.
- decisiveFactor: 2-3 sentences explaining the exact nail-in-the-coffin interaction (specific hax, stat gap, or weakness exploit).
- closingLine: 1-2 punchy Wiz & Boomstick-style closing lines ending with "The winner is ${winner.name}!"`;

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: BREAKDOWN_SCHEMA,
    },
  });

  const usage = interaction.usage || {};
  recordSpend(
    Number(usage.total_input_tokens ?? usage.input_tokens ?? 300),
    Number(usage.total_output_tokens ?? usage.output_tokens ?? 450)
  );

  const parsed = JSON.parse(interaction.output_text || '{}');
  return {
    pillars: Array.isArray(parsed.pillars) ? parsed.pillars.slice(0, 4) : [],
    loserCase: parsed.loserCase || '',
    decisiveFactor: parsed.decisiveFactor || '',
    closingLine: parsed.closingLine || `The winner is ${winner.name}!`,
    isAiDeep: true,
  };
}

// === HTTP HELPERS ===
function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Frontend not built yet. Run "npm run build" first.');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
  });
  fs.createReadStream(filePath).pipe(res);
}

// === SERVER ===
const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  try {
    // 1. Health status (internal budget numbers stay server-side only)
    if (req.method === 'GET' && urlPath === '/api/health') {
      refreshBudgetWindows();
      return sendJson(res, 200, {
        ok: true,
        aiConfigured: Boolean(GEMINI_API_KEY),
        sharedCachedCount: sharedCache.length,
        limits: {
          perIpHour: MAX_SCOUTS_PER_IP_HOUR,
          perIpDay: MAX_SCOUTS_PER_IP_DAY,
          dailyRemaining: Math.max(0, MAX_DAILY_AI_CALLS - budgetState.dailyCalls),
        },
      });
    }

    // 1b. Verify Owner Dev Token
    if (req.method === 'POST' && urlPath === '/api/dev-verify') {
      if (!DEV_ADMIN_TOKEN) {
        return sendJson(res, 503, {
          ok: false,
          error: 'DEV_ADMIN_TOKEN is not set in Railway Variables yet.',
        });
      }
      if (!isAuthorizedDev(req)) {
        return sendJson(res, 401, { ok: false, error: 'Invalid dev token.' });
      }
      refreshBudgetWindows();
      return sendJson(res, 200, {
        ok: true,
        dailyCalls: budgetState.dailyCalls,
        monthlySpentUsd: budgetState.monthlyUsd,
        sharedCachedCount: sharedCache.length,
        breakdownCachedCount: Object.keys(breakdownCache).length,
      });
    }

    // 2. Shared server-side fighter cache (downloaded once on page load -> $0 for all users!)
    if (req.method === 'GET' && urlPath === '/api/cache') {
      return sendJson(res, 200, { fighters: sharedCache });
    }

    // 3. Scout single missing character (server-side key + shared cache + rate limit + dedupe)
    if (req.method === 'POST' && urlPath === '/api/scout') {
      if (!GEMINI_API_KEY) {
        return sendJson(res, 503, { error: 'Server AI key is not configured.' });
      }
      const body = await readJsonBody(req);
      const rawName = typeof body.name === 'string' ? body.name.trim() : '';
      if (!rawName || rawName.length < 2 || rawName.length > 70) {
        return sendJson(res, 400, { error: 'Character name must be between 2 and 70 characters.' });
      }

      const key = normKey(rawName);
      // Check shared server cache FIRST (costs $0, doesn't count against rate limit!)
      const cached = sharedCache.find(
        (f) => normKey(f.name) === key || (f.aliases || []).some((al) => normKey(al) === key)
      );
      if (cached) {
        return sendJson(res, 200, { fighter: cached, fromCache: true });
      }

      // Check in-flight deduplication
      if (inFlightScouts.has(key)) {
        const fighter = await inFlightScouts.get(key);
        return sendJson(res, 200, { fighter, fromCache: true });
      }

      const ip = getClientIp(req);
      const gate = checkRateLimit(ip, 'scout', isAuthorizedDev(req));
      if (!gate.ok) {
        return sendJson(res, gate.status, { error: gate.error });
      }

      const promise = runGeminiScout(rawName);
      inFlightScouts.set(key, promise);
      try {
        const fighter = await promise;
        return sendJson(res, 200, { fighter, fromCache: false });
      } finally {
        inFlightScouts.delete(key);
      }
    }

    // 4. Scout missing heavy hitters for a universe (rate-limited to 2/day/IP)
    if (req.method === 'POST' && urlPath === '/api/scout-verse') {
      if (!GEMINI_API_KEY) {
        return sendJson(res, 503, { error: 'Server AI key is not configured.' });
      }
      const body = await readJsonBody(req);
      const verseName = typeof body.verseName === 'string' ? body.verseName.trim() : '';
      const existingNames = Array.isArray(body.existingNames) ? body.existingNames : [];
      if (!verseName || verseName.length < 2 || verseName.length > 60) {
        return sendJson(res, 400, { error: 'Invalid universe name.' });
      }

      const ip = getClientIp(req);
      const gate = checkRateLimit(ip, 'verse', isAuthorizedDev(req));
      if (!gate.ok) {
        return sendJson(res, gate.status, { error: gate.error });
      }

      const fighters = await runGeminiVerseFill(verseName, existingNames);
      return sendJson(res, 200, { fighters });
    }

    // 4b. Cached on-demand Death Battle-style Deep AI Breakdown
    if (req.method === 'POST' && urlPath === '/api/breakdown') {
      if (!GEMINI_API_KEY) {
        return sendJson(res, 503, { error: 'Server AI key is not configured.' });
      }
      const body = await readJsonBody(req, 32 * 1024);
      const { fighterA, fighterB, winnerSide, winProbability, condition } = body;
      if (!fighterA?.name || !fighterB?.name) {
        return sendJson(res, 400, { error: 'Missing fighter data.' });
      }

      const pairKey = `${normKey(fighterA.name)}__vs__${normKey(fighterB.name)}__${condition || 'standard'}`;
      if (breakdownCache[pairKey]) {
        return sendJson(res, 200, { breakdown: breakdownCache[pairKey], fromCache: true });
      }

      const ip = getClientIp(req);
      const gate = checkRateLimit(ip, 'scout', isAuthorizedDev(req));
      if (!gate.ok) {
        return sendJson(res, gate.status, { error: gate.error });
      }

      const breakdown = await runGeminiBreakdown({
        fighterA,
        fighterB,
        winnerSide: winnerSide === 'B' ? 'B' : 'A',
        winProbability: Number(winProbability) || 55,
        condition: condition || 'standard',
      });
      breakdownCache[pairKey] = breakdown;
      saveBreakdownCache(breakdownCache);
      return sendJson(res, 200, { breakdown, fromCache: false });
    }

    // 5. Static frontend assets (SPA fallback)
    if (req.method === 'GET') {
      return serveStatic(req, res);
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error('[API ERROR]', err);
    sendJson(res, 500, { error: err?.message || 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`\n=== CLASH VERDICT SERVER RUNNING ===`);
  console.log(`URL:             http://localhost:${PORT}`);
  console.log(`AI Configured:   ${Boolean(GEMINI_API_KEY) ? 'YES (gemini-3.5-flash-lite)' : 'NO (local roster only)'}`);
  console.log(`Shared Cache:    ${sharedCache.length} fighters`);
  console.log(`Guardrails:      ${MAX_SCOUTS_PER_IP_HOUR}/hr & ${MAX_SCOUTS_PER_IP_DAY}/day per IP | ${MAX_DAILY_AI_CALLS}/day global | $${MAX_MONTHLY_USD}/mo hard cap\n`);
});
