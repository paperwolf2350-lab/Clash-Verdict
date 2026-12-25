import { GoogleGenAI } from '@google/genai';
import { calibratePowerRating } from '../data/fighters';
import {
  BATTLE_CONDITIONS,
  BattleCondition,
  Fighter,
  FightResult,
} from '../types';

// Cost-optimized model: $0.30 / 1M input, $2.50 / 1M output
export const COST_OPTIMIZED_MODEL = 'gemini-3.5-flash-lite';

const SINGLE_FIGHTER_SCHEMA = {
  type: 'object',
  properties: {
    known: { type: 'boolean' },
    notFoundReason: { type: 'string' },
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

const MATCHUP_SCHEMA = {
  type: 'object',
  properties: {
    fighterA: SINGLE_FIGHTER_SCHEMA,
    fighterB: SINGLE_FIGHTER_SCHEMA,
    winnerSide: { type: 'string', enum: ['A', 'B'] },
    simWinsA: { type: 'integer' },
    simWinsB: { type: 'integer' },
    verdictHeadline: { type: 'string' },
    summary: { type: 'string' },
    decisiveEdges: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          winner: { type: 'string', enum: ['A', 'B', 'EVEN'] },
          explanation: { type: 'string' },
        },
        required: ['category', 'winner', 'explanation'],
      },
    },
    xFactors: { type: 'array', items: { type: 'string' } },
    playByPlay: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          phase: { type: 'string' },
          title: { type: 'string' },
          narrative: { type: 'string' },
          momentum: { type: 'string', enum: ['A', 'B', 'EVEN'] },
        },
        required: ['phase', 'title', 'narrative', 'momentum'],
      },
    },
  },
  required: [
    'fighterA',
    'fighterB',
    'winnerSide',
    'simWinsA',
    'simWinsB',
    'verdictHeadline',
    'summary',
    'decisiveEdges',
    'xFactors',
    'playByPlay',
  ],
};

function clampStat(n: number): number {
  return Math.max(1, Math.min(100, Math.round(Number(n) || 50)));
}

function normalizeFighter(
  raw: any,
  fallbackName: string,
  accent: string,
  idPrefix: string
): Fighter {
  const fighter: Fighter = {
    id: `${idPrefix}-${fallbackName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: raw.name || fallbackName,
    aliases: Array.isArray(raw.aliases) ? raw.aliases.slice(0, 4) : [fallbackName],
    universe: raw.universe || 'Unknown Universe',
    title: raw.title || 'Challenger',
    tier: raw.tier || 'Superhuman',
    powerRating: 500,
    accent,
    monogram: (raw.monogram || fallbackName.slice(0, 2)).slice(0, 2).toUpperCase(),
    archetype: raw.archetype || 'brawler',
    stats: {
      strength: clampStat(raw.stats?.strength),
      speed: clampStat(raw.stats?.speed),
      durability: clampStat(raw.stats?.durability),
      battleIQ: clampStat(raw.stats?.battleIQ),
      abilities: clampStat(raw.stats?.abilities),
      combatSkill: clampStat(raw.stats?.combatSkill),
    },
    weapons: Array.isArray(raw.weapons) ? raw.weapons.slice(0, 4) : [],
    signatureFeats: Array.isArray(raw.signatureFeats) ? raw.signatureFeats.slice(0, 3) : [],
    weaknesses: Array.isArray(raw.weaknesses) ? raw.weaknesses.slice(0, 3) : [],
    isAiCached: true,
  };
  fighter.powerRating = calibratePowerRating(fighter);
  return fighter;
}

/**
 * COST-MINIMIZED SCOUTING (~$0.0011 per brand-new fighter):
 * Generates a single character stat sheet once using gemini-3.5-flash-lite,
 * which is then cached permanently so future matchups run 100% locally for $0.
 */
export async function scoutFighterWithGemini(
  characterName: string,
  apiKey: string,
  useWebSearch = true
): Promise<Fighter> {
  const ai = new GoogleGenAI({ apiKey });

  const prompt = `Create a concise Death Battle / Deadliest Warrior combat stat sheet for "${characterName}".
Rules:
- If you cannot recognize or verify this character/creature/warrior (e.g. random gibberish or unknown OC), set known=false and explain briefly in notFoundReason. Otherwise set known=true.
- If a series/universe is specified (e.g. "Altair from Re:Creators"), strictly use THAT exact character and include the series in the name if it disambiguates them (e.g. "Altair (Re:Creators)").
- Score stats 1-100 on a universal scale (Mortal ~20-55, Peak Human ~50-65, Superhuman ~65-82, Planetary ~82-92, Cosmic ~92-100).
- powerRating: integer 50-1000 matching tier.
- Provide 2-4 common aliases (including "${characterName}"), 3-4 signature weapons/abilities, 3 short canon feats, and 2 real weaknesses.
- Keep text crisp and concise.`;

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: COST_OPTIMIZED_MODEL,
      input: prompt,
      tools: useWebSearch ? [{ type: 'google_search' }] : undefined,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SINGLE_FIGHTER_SCHEMA,
      },
    });
  } catch (err) {
    // Graceful fallback without google_search if search tool is unavailable on key/tier
    if (useWebSearch) {
      interaction = await ai.interactions.create({
        model: COST_OPTIMIZED_MODEL,
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SINGLE_FIGHTER_SCHEMA,
        },
      });
    } else {
      throw err;
    }
  }

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error(`Gemini returned an empty stat sheet for "${characterName}".`);
  }

  const parsed = JSON.parse(rawText);
  if (parsed.known === false) {
    throw new Error(
      parsed.notFoundReason ||
        `Could not verify "${characterName}". Try adding their series name (e.g., "Altair from Re:Creators") or build a Custom Fighter.`
    );
  }

  const fighter = normalizeFighter(parsed, characterName, '#38bdf8', 'ai');
  // Ensure the exact query string is saved as an alias for future $0 cache hits
  if (!fighter.aliases?.includes(characterName)) {
    fighter.aliases = [characterName, ...(fighter.aliases ?? [])].slice(0, 5);
  }
  return fighter;
}

const VERSE_BATCH_SCHEMA = {
  type: 'object',
  properties: {
    fighters: {
      type: 'array',
      items: SINGLE_FIGHTER_SCHEMA,
    },
  },
  required: ['fighters'],
};

/**
 * Scouts up to 5 missing heavy hitters from a universe in ONE cheap flash-lite call (~$0.004)
 * so incomplete verses (or brand-new verses) can be stocked permanently.
 */
export async function scoutMissingVerseFighters(
  verseName: string,
  existingNames: string[],
  apiKey: string,
  useWebSearch = true
): Promise<Fighter[]> {
  const ai = new GoogleGenAI({ apiKey });

  const alreadyHave =
    existingNames.length > 0
      ? `We ALREADY have these fighters (DO NOT repeat them): ${existingNames.join(', ')}.`
      : `We currently have 0 fighters from this universe.`;

  const prompt = `Provide up to 5 of the most iconic, powerful, or important combat characters from "${verseName}" for a Death Battle / Solo-the-Verse gauntlet.
${alreadyHave}
Rules:
- Set known=true for every real fighter.
- Set universe="${verseName}" for each fighter so they group cleanly together.
- Score stats 1-100 on a universal scale (Mortal ~20-55, Peak Human ~50-65, Superhuman ~65-82, Planetary ~82-92, Cosmic ~92-100).
- Include 2-3 aliases, 3 signature weapons/abilities, 2-3 short canon feats, and 2 real weaknesses per fighter.`;

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: COST_OPTIMIZED_MODEL,
      input: prompt,
      tools: useWebSearch ? [{ type: 'google_search' }] : undefined,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: VERSE_BATCH_SCHEMA,
      },
    });
  } catch (err) {
    if (useWebSearch) {
      interaction = await ai.interactions.create({
        model: COST_OPTIMIZED_MODEL,
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: VERSE_BATCH_SCHEMA,
        },
      });
    } else {
      throw err;
    }
  }

  const rawText = interaction.output_text;
  if (!rawText) throw new Error(`Gemini returned an empty roster for "${verseName}".`);

  const parsed = JSON.parse(rawText);
  const rawList = Array.isArray(parsed.fighters) ? parsed.fighters : [];
  return rawList
    .filter((item: any) => item && item.known !== false && item.name)
    .slice(0, 5)
    .map((item: any) => {
      const f = normalizeFighter(item, item.name, '#a855f7', 'ai-verse');
      f.universe = verseName;
      return f;
    });
}

/**
 * Optional full-matchup AI analysis (only used if the user explicitly opts in).
 */
export async function analyzeWithGemini(
  nameA: string,
  nameB: string,
  condition: BattleCondition,
  apiKey: string
): Promise<FightResult> {
  const ai = new GoogleGenAI({ apiKey });
  const condMeta = BATTLE_CONDITIONS[condition];

  const prompt = `You are the lead combat analyst for a Death Battle & Deadliest Warrior versus broadcast.
Analyze a fight between Fighter A ("${nameA}") and Fighter B ("${nameB}").
Battle Condition: ${condMeta.label} — ${condMeta.description}.

Rules:
- Score stats 1-100 on a universal scale (Mortal ~20-55, Peak Human ~50-65, Superhuman ~65-82, Planetary ~82-92, Cosmic ~92-100).
- powerRating: integer 50-1000.
- simWinsA + simWinsB MUST equal 1000 and match winnerSide.
- Provide 6 decisiveEdges, 3 xFactors, and 4 concise playByPlay phases ("PHASE 01"-"PHASE 04").`;

  const interaction = await ai.interactions.create({
    model: COST_OPTIMIZED_MODEL,
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: MATCHUP_SCHEMA,
    },
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  const parsed = JSON.parse(rawText);

  const fighterA = normalizeFighter(parsed.fighterA, nameA, '#38bdf8', 'ai-a');
  const fighterB = normalizeFighter(parsed.fighterB, nameB, '#f43f5e', 'ai-b');

  let simWinsA = Math.max(1, Math.min(999, Math.round(Number(parsed.simWinsA) || 500)));
  let simWinsB = 1000 - simWinsA;
  const winnerSide: 'A' | 'B' = parsed.winnerSide === 'B' ? 'B' : 'A';
  if (winnerSide === 'A' && simWinsA <= simWinsB) {
    simWinsA = Math.max(505, simWinsB);
    simWinsB = 1000 - simWinsA;
  } else if (winnerSide === 'B' && simWinsB <= simWinsA) {
    simWinsB = Math.max(505, simWinsA);
    simWinsA = 1000 - simWinsB;
  }

  const winProbability = Number(((Math.max(simWinsA, simWinsB) / 1000) * 100).toFixed(1));

  return {
    fighterA,
    fighterB,
    condition,
    winnerSide,
    winnerName: winnerSide === 'A' ? fighterA.name : fighterB.name,
    winProbability,
    simWinsA,
    simWinsB,
    verdictHeadline:
      parsed.verdictHeadline ||
      `${(winnerSide === 'A' ? fighterA.name : fighterB.name).toUpperCase()} WINS ${Math.max(simWinsA, simWinsB)} OF 1,000 SIMS`,
    summary: parsed.summary || 'Matchup analysis complete.',
    decisiveEdges: Array.isArray(parsed.decisiveEdges) ? parsed.decisiveEdges : [],
    xFactors: Array.isArray(parsed.xFactors) ? parsed.xFactors : [],
    playByPlay: Array.isArray(parsed.playByPlay) ? parsed.playByPlay : [],
    source: 'gemini-ai',
  };
}
