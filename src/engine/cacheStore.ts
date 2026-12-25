import { Fighter } from '../types';
import { normalizeFighterKey } from '../data/fighters';

const CACHE_STORAGE_KEY = 'clash_verdict_ai_fighters_v1';
const METRICS_STORAGE_KEY = 'clash_verdict_cost_metrics_v1';
const RATE_STORAGE_KEY = 'clash_verdict_ai_rate_v1';

// Guardrail: cap brand-new AI character generations per hour per client
export const MAX_AI_SCOUTS_PER_HOUR = 15;

// gemini-3.5-flash-lite pricing: $0.30 / 1M input, $2.50 / 1M output
const EST_COST_SINGLE_SCOUT_USD = 0.0011;
const EST_COST_FULL_MATCHUP_USD = 0.0029;

export interface CostMetrics {
  aiScoutsCount: number;
  cacheHitsCount: number;
  estimatedSpendUsd: number;
}

export function loadCachedAiFighters(): Fighter[] {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCachedAiFighter(fighter: Fighter): Fighter[] {
  const existing = loadCachedAiFighters();
  const normNew = normalizeFighterKey(fighter.name);
  const filtered = existing.filter((f) => normalizeFighterKey(f.name) !== normNew);
  const updated = [{ ...fighter, isAiCached: true }, ...filtered];
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function loadCostMetrics(): CostMetrics {
  try {
    const raw = localStorage.getItem(METRICS_STORAGE_KEY);
    if (!raw) return { aiScoutsCount: 0, cacheHitsCount: 0, estimatedSpendUsd: 0 };
    const parsed = JSON.parse(raw);
    return {
      aiScoutsCount: Number(parsed.aiScoutsCount) || 0,
      cacheHitsCount: Number(parsed.cacheHitsCount) || 0,
      estimatedSpendUsd: Number(parsed.estimatedSpendUsd) || 0,
    };
  } catch {
    return { aiScoutsCount: 0, cacheHitsCount: 0, estimatedSpendUsd: 0 };
  }
}

function persistMetrics(m: CostMetrics): CostMetrics {
  try {
    localStorage.setItem(METRICS_STORAGE_KEY, JSON.stringify(m));
  } catch {
    // ignore
  }
  return m;
}

export function recordCacheHit(): CostMetrics {
  const m = loadCostMetrics();
  return persistMetrics({
    ...m,
    cacheHitsCount: m.cacheHitsCount + 1,
  });
}

export function recordAiCall(kind: 'scout' | 'full'): CostMetrics {
  const m = loadCostMetrics();
  const delta = kind === 'scout' ? EST_COST_SINGLE_SCOUT_USD : EST_COST_FULL_MATCHUP_USD;
  return persistMetrics({
    ...m,
    aiScoutsCount: m.aiScoutsCount + 1,
    estimatedSpendUsd: Number((m.estimatedSpendUsd + delta).toFixed(5)),
  });
}

export function checkAndConsumeRateLimit(): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;
  let timestamps: number[] = [];
  try {
    const raw = localStorage.getItem(RATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        timestamps = parsed.filter((ts) => typeof ts === 'number' && ts > oneHourAgo);
      }
    }
  } catch {
    timestamps = [];
  }

  if (timestamps.length >= MAX_AI_SCOUTS_PER_HOUR) {
    return { allowed: false, remaining: 0 };
  }

  timestamps.push(now);
  try {
    localStorage.setItem(RATE_STORAGE_KEY, JSON.stringify(timestamps));
  } catch {
    // ignore
  }
  return { allowed: true, remaining: MAX_AI_SCOUTS_PER_HOUR - timestamps.length };
}
