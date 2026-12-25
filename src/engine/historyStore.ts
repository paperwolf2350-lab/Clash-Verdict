import { BattleCondition, FightResult } from '../types';

const HISTORY_STORAGE_KEY = 'clash_verdict_history_v1';
const MAX_HISTORY_ITEMS = 50;

export interface MatchHistoryEntry {
  id: string;
  timestamp: number;
  fighterAName: string;
  fighterAMonogram: string;
  fighterATier: string;
  fighterBName: string;
  fighterBMonogram: string;
  fighterBTier: string;
  winnerSide: 'A' | 'B';
  winnerName: string;
  simWinsA: number;
  simWinsB: number;
  winProbability: number;
  condition: BattleCondition;
  source: FightResult['source'];
}

export function loadMatchHistory(): MatchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendMatchHistory(result: FightResult): MatchHistoryEntry[] {
  const existing = loadMatchHistory();
  const entry: MatchHistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    fighterAName: result.fighterA.name,
    fighterAMonogram: result.fighterA.monogram,
    fighterATier: result.fighterA.tier,
    fighterBName: result.fighterB.name,
    fighterBMonogram: result.fighterB.monogram,
    fighterBTier: result.fighterB.tier,
    winnerSide: result.winnerSide,
    winnerName: result.winnerName,
    simWinsA: result.simWinsA,
    simWinsB: result.simWinsB,
    winProbability: result.winProbability,
    condition: result.condition,
    source: result.source,
  };

  // Avoid duplicate back-to-back identical entry within 2 seconds
  const deduped = existing.filter(
    (e, idx) =>
      !(
        idx === 0 &&
        e.fighterAName === entry.fighterAName &&
        e.fighterBName === entry.fighterBName &&
        e.condition === entry.condition &&
        Date.now() - e.timestamp < 2500
      )
  );

  const updated = [entry, ...deduped].slice(0, MAX_HISTORY_ITEMS);
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota errors
  }
  return updated;
}

export function clearMatchHistory(): MatchHistoryEntry[] {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // ignore
  }
  return [];
}
