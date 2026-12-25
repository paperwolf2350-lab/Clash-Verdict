import { Fighter, FightResult, PostFightBreakdown } from '../types';

export interface ServerHealth {
  ok: boolean;
  aiConfigured: boolean;
  sharedCachedCount: number;
  limits: {
    perIpHour: number;
    perIpDay: number;
    dailyRemaining: number;
  };
}

export async function fetchServerHealth(): Promise<ServerHealth | null> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.ok ? (data as ServerHealth) : null;
  } catch {
    return null;
  }
}

export async function fetchServerCache(): Promise<Fighter[]> {
  try {
    const res = await fetch('/api/cache', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.fighters) ? (data.fighters as Fighter[]) : [];
  } catch {
    return [];
  }
}

export async function scoutViaServer(
  name: string
): Promise<{ fighter: Fighter; fromCache: boolean }> {
  const res = await fetch('/api/scout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Server error (${res.status})`);
  }
  return { fighter: data.fighter as Fighter, fromCache: Boolean(data.fromCache) };
}

export async function scoutVerseViaServer(
  verseName: string,
  existingNames: string[]
): Promise<Fighter[]> {
  const res = await fetch('/api/scout-verse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verseName, existingNames }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Server error (${res.status})`);
  }
  return Array.isArray(data?.fighters) ? (data.fighters as Fighter[]) : [];
}

export async function fetchDeepBreakdownViaServer(
  result: FightResult
): Promise<{ breakdown: PostFightBreakdown; fromCache: boolean }> {
  const res = await fetch('/api/breakdown', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fighterA: result.fighterA,
      fighterB: result.fighterB,
      winnerSide: result.winnerSide,
      winProbability: result.winProbability,
      condition: result.condition,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Server error (${res.status})`);
  }
  return {
    breakdown: data.breakdown as PostFightBreakdown,
    fromCache: Boolean(data.fromCache),
  };
}
