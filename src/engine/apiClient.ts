import { Fighter, FightResult, PostFightBreakdown } from '../types';

const LS_DEV_TOKEN = 'clash_verdict_dev_token';

export function getSavedDevToken(): string {
  try {
    return (localStorage.getItem(LS_DEV_TOKEN) || '').trim();
  } catch {
    return '';
  }
}

export function setSavedDevToken(token: string) {
  try {
    if (token.trim()) {
      localStorage.setItem(LS_DEV_TOKEN, token.trim());
    } else {
      localStorage.removeItem(LS_DEV_TOKEN);
    }
  } catch {
    // ignore
  }
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const devToken = getSavedDevToken();
  if (devToken) headers['X-Dev-Token'] = devToken;
  return headers;
}

export async function verifyDevToken(token: string): Promise<{
  ok: boolean;
  dailyCalls?: number;
  monthlySpentUsd?: number;
  sharedCachedCount?: number;
  breakdownCachedCount?: number;
  error?: string;
}> {
  const res = await fetch('/api/dev-verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Dev-Token': token.trim(),
    },
    body: '{}',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error || `Error (${res.status})` };
  }
  return data;
}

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
    headers: buildHeaders(),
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
    headers: buildHeaders(),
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
    headers: buildHeaders(),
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
