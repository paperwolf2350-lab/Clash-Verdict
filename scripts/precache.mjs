import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');
const SEED_PATH = path.join(__dirname, 'seed-list.json');
const OUT_PATH = path.join(ROOT, 'src', 'data', 'precachedFighters.json');

// gemini-3.5-flash-lite pricing (USD per 1M tokens)
const MODEL = 'gemini-3.5-flash-lite';
const INPUT_RATE_PER_M = 0.30;
const OUTPUT_RATE_PER_M = 2.50;
const CONCURRENCY = 10;
const MAX_RETRIES = 3;

const SINGLE_FIGHTER_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    aliases: { type: 'array', items: { type: 'string' } },
    universe: { type: 'string' },
    title: { type: 'string' },
    tier: {
      type: 'string',
      enum: ['Mortal', 'Peak Human', 'Superhuman', 'Planetary', 'Cosmic'],
    },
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

function loadEnvKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  if (fs.existsSync(ENV_PATH)) {
    const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*(?:VITE_)?GEMINI_API_KEY\s*=\s*(.+)\s*$/);
      if (m) return m[1].replace(/^["']|["']$/g, '').trim();
    }
  }
  return '';
}

function normKey(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function clampStat(n) {
  return Math.max(1, Math.min(100, Math.round(Number(n) || 50)));
}

const TIER_BANDS = {
  Mortal: [110, 230],
  'Peak Human': [240, 390],
  Superhuman: [410, 680],
  Planetary: [690, 850],
  Cosmic: [860, 995],
};

function calibratePowerRating(tier, stats) {
  const [min, max] = TIER_BANDS[tier] || [410, 680];
  const avg =
    (stats.strength + stats.speed + stats.durability + stats.battleIQ + stats.abilities + stats.combatSkill) / 6;
  const t = Math.max(0, Math.min(1, (avg - 30) / 68));
  return Math.round(min + t * (max - min));
}

const ACCENTS = ['#38bdf8', '#f43f5e', '#f59e0b', '#22c55e', '#a855f7', '#ec4899', '#14b8a6', '#eab308'];

async function scoutOne(ai, characterName, idx) {
  const prompt = `Create a concise Death Battle / Deadliest Warrior combat stat sheet for "${characterName}".
Rules:
- Score stats 1-100 on a universal scale (Mortal ~20-55, Peak Human ~50-65, Superhuman ~65-82, Planetary ~82-92, Cosmic ~92-100).
- powerRating: integer 50-1000 matching tier.
- Provide 2-3 common aliases, 3-4 signature weapons/abilities, 3 short canon feats, and 2 real weaknesses.
- Keep text crisp and concise.`;

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: SINGLE_FIGHTER_SCHEMA,
    },
  });

  const rawText = interaction.output_text;
  if (!rawText) throw new Error('Empty output_text');
  const parsed = JSON.parse(rawText);

  const usage = interaction.usage || {};
  const inputTokens =
    Number(usage.total_input_tokens ?? usage.input_tokens ?? 0);
  const outputTokens =
    Number(usage.total_output_tokens ?? usage.output_tokens ?? 0);

  const stats = {
    strength: clampStat(parsed.stats?.strength),
    speed: clampStat(parsed.stats?.speed),
    durability: clampStat(parsed.stats?.durability),
    battleIQ: clampStat(parsed.stats?.battleIQ),
    abilities: clampStat(parsed.stats?.abilities),
    combatSkill: clampStat(parsed.stats?.combatSkill),
  };
  const tier = parsed.tier || 'Superhuman';

  const fighter = {
    id: `pre-${characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
    name: parsed.name || characterName,
    aliases: Array.from(
      new Set([characterName, ...(Array.isArray(parsed.aliases) ? parsed.aliases : [])])
    ).slice(0, 5),
    universe: parsed.universe || 'Pop Culture',
    title: parsed.title || 'Challenger',
    tier,
    powerRating: calibratePowerRating(tier, stats),
    accent: ACCENTS[idx % ACCENTS.length],
    monogram: (parsed.monogram || characterName.slice(0, 2)).slice(0, 2).toUpperCase(),
    archetype: parsed.archetype || 'brawler',
    stats,
    weapons: Array.isArray(parsed.weapons) ? parsed.weapons.slice(0, 4) : [],
    signatureFeats: Array.isArray(parsed.signatureFeats) ? parsed.signatureFeats.slice(0, 3) : [],
    weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.slice(0, 3) : [],
  };

  return { fighter, inputTokens, outputTokens };
}

async function scoutOneWithRetry(ai, characterName, idx) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await scoutOne(ai, characterName, idx);
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        const waitMs = 1200 * Math.pow(2, attempt - 1);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  throw lastErr;
}

async function main() {
  const apiKey = loadEnvKey();
  if (!apiKey) {
    console.error('ERROR: Missing GEMINI_API_KEY.');
    console.error('Create a .env file in the project root with:');
    console.error('  GEMINI_API_KEY=your_api_key_here');
    process.exit(1);
  }

  const seedList = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  const existing = fs.existsSync(OUT_PATH)
    ? JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'))
    : [];

  const existingKeys = new Set();
  for (const f of existing) {
    existingKeys.add(normKey(f.name));
    for (const al of f.aliases || []) existingKeys.add(normKey(al));
  }

  const todo = seedList.filter((name) => !existingKeys.has(normKey(name)));

  console.log(`\n=== CLASH VERDICT PRE-CACHE (${MODEL}) ===`);
  console.log(`Seed list: ${seedList.length} | Already cached: ${existing.length} | To generate: ${todo.length}\n`);

  if (todo.length === 0) {
    console.log('All fighters in scripts/seed-list.json are already precached!');
    return;
  }

  const ai = new GoogleGenAI({ apiKey });
  const results = [...existing];
  let totalIn = 0;
  let totalOut = 0;
  let succeeded = 0;
  let failed = 0;
  const startedAt = Date.now();

  for (let i = 0; i < todo.length; i += CONCURRENCY) {
    const batch = todo.slice(i, i + CONCURRENCY);
    const settled = await Promise.allSettled(
      batch.map((name, offset) => scoutOneWithRetry(ai, name, i + offset))
    );

    settled.forEach((res, offset) => {
      const name = batch[offset];
      if (res.status === 'fulfilled') {
        const { fighter, inputTokens, outputTokens } = res.value;
        results.push(fighter);
        totalIn += inputTokens;
        totalOut += outputTokens;
        succeeded++;
        console.log(
          `[${succeeded}/${todo.length}] ✓ ${fighter.name} (${fighter.tier}, PWR ${fighter.powerRating}) — ${inputTokens} in / ${outputTokens} out`
        );
      } else {
        failed++;
        console.error(`[FAIL] ${name}: ${res.reason?.message || res.reason}`);
      }
    });

    // Save after every batch so progress is never lost
    fs.writeFileSync(OUT_PATH, JSON.stringify(results, null, 2));
  }

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  const inputCost = (totalIn / 1_000_000) * INPUT_RATE_PER_M;
  const outputCost = (totalOut / 1_000_000) * OUTPUT_RATE_PER_M;
  const totalCost = inputCost + outputCost;
  const perCharCost = succeeded > 0 ? totalCost / succeeded : 0;

  console.log('\n=== PRE-CACHE COMPLETE ===');
  console.log(`Generated:       ${succeeded} fighters (${failed} failed) in ${elapsedSec}s`);
  console.log(`Total in file:   ${results.length} precached fighters`);
  console.log(`Tokens used:     ${totalIn.toLocaleString()} input / ${totalOut.toLocaleString()} output`);
  console.log(
    `Avg per fighter: ${succeeded ? Math.round(totalIn / succeeded) : 0} in / ${succeeded ? Math.round(totalOut / succeeded) : 0} out`
  );
  console.log(`Exact API cost:  $${totalCost.toFixed(5)} ($${perCharCost.toFixed(6)} per fighter)`);
  console.log(`Est. 1,000 more: $${(perCharCost * 1000).toFixed(2)}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
