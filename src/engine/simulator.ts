import {
  BattleCondition,
  Fighter,
  FightResult,
  STAT_KEYS,
  STAT_META,
} from '../types';
import {
  buildDecisiveEdges,
  buildLocalPostFightBreakdown,
  buildPlayByPlay,
  buildVerdictSummary,
  cleanXFactorQuote,
} from './narrativeEngine';
import { evaluateHaxMatchup } from './haxEngine';

// Deterministic pseudo-random generator seeded by matchup so results are consistent & reproducible
function createSeededRng(seedStr: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function computeEffectivePower(fighter: Fighter, condition: BattleCondition): number {
  const s = fighter.stats;

  // Weighted stat composite depending on battle condition
  let weightedStats: number;
  if (condition === 'prep-24h') {
    weightedStats =
      s.battleIQ * 0.30 +
      s.abilities * 0.22 +
      s.combatSkill * 0.16 +
      s.speed * 0.12 +
      s.strength * 0.10 +
      s.durability * 0.10;
  } else if (condition === 'bloodlusted') {
    weightedStats =
      s.speed * 0.24 +
      s.strength * 0.24 +
      s.abilities * 0.22 +
      s.durability * 0.14 +
      s.combatSkill * 0.10 +
      s.battleIQ * 0.06;
  } else if (condition === 'equalized-stats') {
    weightedStats =
      s.combatSkill * 0.32 +
      s.battleIQ * 0.28 +
      s.abilities * 0.28 +
      s.speed * 0.04 +
      s.strength * 0.04 +
      s.durability * 0.04;
  } else {
    // Standard random encounter
    weightedStats =
      s.strength * 0.20 +
      s.speed * 0.20 +
      s.durability * 0.18 +
      s.abilities * 0.18 +
      s.combatSkill * 0.12 +
      s.battleIQ * 0.12;
  }

  if (condition === 'equalized-stats') {
    return weightedStats * 8;
  }

  // Blend tier powerRating with weighted stat profile
  const prepBonus =
    condition === 'prep-24h' && fighter.stats.battleIQ >= 90
      ? (fighter.stats.battleIQ - 85) * 9.5
      : 0;

  return fighter.powerRating * 0.72 + weightedStats * 3.1 + prepBonus;
}

function getArchetypeEdge(a: Fighter, b: Fighter): { bonusA: number; note?: string } {
  // Subtle rock-paper-scissors combat dynamics
  if (a.archetype === 'mystic' && b.archetype === 'brawler') {
    return {
      bonusA: 24,
      note: `${a.name}'s exotic abilities & hax disrupt ${b.name}'s direct brawling style.`,
    };
  }
  if (b.archetype === 'mystic' && a.archetype === 'brawler') {
    return {
      bonusA: -24,
      note: `${b.name}'s exotic abilities & hax disrupt ${a.name}'s direct brawling style.`,
    };
  }
  if (a.archetype === 'tactician' && b.archetype === 'juggernaut') {
    return {
      bonusA: 16,
      note: `${a.name}'s tactical adaptability creates openings against ${b.name}'s straightforward power.`,
    };
  }
  if (b.archetype === 'tactician' && a.archetype === 'juggernaut') {
    return {
      bonusA: -16,
      note: `${b.name}'s tactical adaptability creates openings against ${a.name}'s straightforward power.`,
    };
  }
  if (a.archetype === 'speedster' && b.archetype === 'marksman') {
    return {
      bonusA: 18,
      note: `${a.name}'s closing speed negates ${b.name}'s preferred firing range.`,
    };
  }
  if (b.archetype === 'speedster' && a.archetype === 'marksman') {
    return {
      bonusA: -18,
      note: `${b.name}'s closing speed negates ${a.name}'s preferred firing range.`,
    };
  }
  return { bonusA: 0 };
}

export interface FairMatchupSuggestion {
  opponent: Fighter;
  targetWinPct: number; // projected win % for target (near 50%)
  opponentWinPct: number;
  tag: '50/50 TOSS-UP' | 'RAZOR-THIN' | 'EVEN CLASH';
}

export function computeExpectedWinProb(
  fighterA: Fighter,
  fighterB: Fighter,
  condition: BattleCondition
): number {
  const baseA = computeEffectivePower(fighterA, condition);
  const baseB = computeEffectivePower(fighterB, condition);
  const arch = getArchetypeEdge(fighterA, fighterB);
  const hax = evaluateHaxMatchup(fighterA, fighterB);
  const spread = condition === 'equalized-stats' ? 52 : 95;
  const diff = baseA + arch.bonusA + hax.bonusA - baseB;
  const raw = 1 / (1 + Math.exp(-diff / spread));
  return Math.min(0.996, Math.max(0.004, raw));
}

export function findFairOpponents(
  target: Fighter,
  allFighters: Fighter[],
  condition: BattleCondition,
  excludeIds: string[] = [],
  limit = 6
): FairMatchupSuggestion[] {
  const excluded = new Set([target.id, ...excludeIds]);

  const scored = allFighters
    .filter((cand) => !excluded.has(cand.id))
    .map((cand) => {
      const prob = computeExpectedWinProb(target, cand, condition);
      const targetWinPct = Number((prob * 100).toFixed(1));
      const delta = Math.abs(targetWinPct - 50);
      // Slight preference for cross-universe matchups so lists feel exciting & diverse
      const sameUniversePenalty =
        cand.universe.toLowerCase() === target.universe.toLowerCase() ? 2.5 : 0;
      return {
        opponent: cand,
        targetWinPct,
        opponentWinPct: Number((100 - targetWinPct).toFixed(1)),
        sortScore: delta + sameUniversePenalty,
        delta,
      };
    })
    .sort((a, b) => a.sortScore - b.sortScore);

  // Pick top matches while capping same-universe entries to at most 1
  const picked: FairMatchupSuggestion[] = [];
  const universeCounts = new Map<string, number>();

  for (const item of scored) {
    const uKey = item.opponent.universe.toLowerCase();
    const count = universeCounts.get(uKey) ?? 0;
    if (count >= 2 && scored.length > limit * 2) continue;
    universeCounts.set(uKey, count + 1);

    const tag: FairMatchupSuggestion['tag'] =
      item.delta <= 2.5
        ? '50/50 TOSS-UP'
        : item.delta <= 6
          ? 'RAZOR-THIN'
          : 'EVEN CLASH';

    picked.push({
      opponent: item.opponent,
      targetWinPct: item.targetWinPct,
      opponentWinPct: item.opponentWinPct,
      tag,
    });

    if (picked.length >= limit) break;
  }

  return picked;
}

export function simulateMatchup(
  fighterA: Fighter,
  fighterB: Fighter,
  condition: BattleCondition
): FightResult {
  const rng = createSeededRng(`${fighterA.id}-vs-${fighterB.id}-${condition}`);

  const baseA = computeEffectivePower(fighterA, condition);
  const baseB = computeEffectivePower(fighterB, condition);
  const arch = getArchetypeEdge(fighterA, fighterB);
  const hax = evaluateHaxMatchup(fighterA, fighterB);

  const scoreA = baseA + arch.bonusA + hax.bonusA;
  const scoreB = baseB;

  // Logistic win probability per simulated bout
  // Spread factor tuned so close ratings produce 55/45 nail-biters, while 300+ gaps produce 95%+ stomps
  const spread = condition === 'equalized-stats' ? 52 : 95;
  const diff = scoreA - scoreB;
  const rawProbA = 1 / (1 + Math.exp(-diff / spread));
  const clampedProbA = Math.min(0.996, Math.max(0.004, rawProbA));

  // Run 1,000 simulated bouts (Deadliest Warrior style)
  let simWinsA = 0;
  for (let i = 0; i < 1000; i++) {
    // Small per-bout variance representing crits, environment, and openings
    const boutRoll = rng();
    if (boutRoll < clampedProbA) {
      simWinsA++;
    }
  }
  let simWinsB = 1000 - simWinsA;

  // Break exact 500-500 tie cleanly using raw rating
  if (simWinsA === 500) {
    if (scoreA >= scoreB) {
      simWinsA = 504;
      simWinsB = 496;
    } else {
      simWinsA = 496;
      simWinsB = 504;
    }
  }

  const winnerSide: 'A' | 'B' = simWinsA >= simWinsB ? 'A' : 'B';
  const winner = winnerSide === 'A' ? fighterA : fighterB;
  const loser = winnerSide === 'A' ? fighterB : fighterA;
  const winProbability = Number(
    ((Math.max(simWinsA, simWinsB) / 1000) * 100).toFixed(1)
  );

  // Build decisive edges across all 6 stats with varied analytical phrasing
  const decisiveEdges = buildDecisiveEdges(fighterA, fighterB, rng);

  // Identify top 2 stat advantages for winner
  const winnerEdges = STAT_KEYS.map((k) => ({
    key: k,
    diff: winner.stats[k] - loser.stats[k],
  })).sort((a, b) => b.diff - a.diff);

  const topEdge1 = STAT_META[winnerEdges[0].key].label;
  const topEdge2 = STAT_META[winnerEdges[1].key].label;

  const loserEdges = STAT_KEYS.map((k) => ({
    key: k,
    diff: loser.stats[k] - winner.stats[k],
  })).sort((a, b) => b.diff - a.diff);
  const loserBest = STAT_META[loserEdges[0].key].label;

  // X-Factors
  const xFactors: string[] = [];
  for (const hNote of hax.notes.slice(0, 2)) {
    xFactors.push(hNote);
  }
  if (arch.note) xFactors.push(arch.note);
  if (condition === 'prep-24h') {
    xFactors.push(
      `24-Hour Prep heavily favors ${
        fighterA.stats.battleIQ >= fighterB.stats.battleIQ
          ? fighterA.name
          : fighterB.name
      }, enabling targeted exploitation of opponent weaknesses.`
    );
  } else if (condition === 'bloodlusted') {
    xFactors.push(
      `With morals disabled, ${winner.name} bypasses opening feel-out exchanges and opens with ${winner.weapons[0]}.`
    );
  } else if (condition === 'equalized-stats') {
    xFactors.push(
      `With raw physical tiers equalized, ${winner.name}'s ${topEdge1.toLowerCase()} and ${topEdge2.toLowerCase()} become the deciding factors.`
    );
  } else if (Math.abs(fighterA.powerRating - fighterB.powerRating) >= 220) {
    xFactors.push(
      `Major tier gap (${winner.tier} vs ${loser.tier}): ${winner.name}'s baseline scaling dwarfs ${loser.name}'s peak output.`
    );
  }

  if (loser.weaknesses[0]) {
    xFactors.push(`Key Vulnerability: ${loser.name} — "${cleanXFactorQuote(loser.weaknesses[0])}."`);
  }
  if (winner.signatureFeats[0]) {
    xFactors.push(`Proven Benchmark: ${winner.name} — "${cleanXFactorQuote(winner.signatureFeats[0])}."`);
  }

  // Verdict headline
  const dominanceLabel =
    winProbability >= 90
      ? 'TOTAL DOMINANCE'
      : winProbability >= 75
        ? 'DECISIVE VICTORY'
        : winProbability >= 60
          ? 'HARD-FOUGHT WIN'
          : 'RAZOR-THIN UPSET';

  const verdictHeadline = `${dominanceLabel}: ${winner.name.toUpperCase()} TAKES ${Math.max(simWinsA, simWinsB)} OF 1,000 SIMS`;

  const summary = buildVerdictSummary({
    winner,
    loser,
    winProbability,
    topEdge1,
    topEdge2,
    loserBest,
    condition,
    rng,
  });

  // 4-Phase Archetype- & Outcome-Aware Play-by-Play Breakdown
  const playByPlay = buildPlayByPlay({
    fighterA,
    fighterB,
    winner,
    loser,
    winnerSide,
    winProbability,
    topEdge1,
    loserBest,
    condition,
    rng,
  });

  // Death Battle-style Post-Fight Verdict Breakdown ($0 local default)
  const postFightBreakdown = buildLocalPostFightBreakdown({
    fighterA,
    fighterB,
    winner,
    loser,
    winnerSide,
    winProbability,
    topEdge1,
    loserBest,
    haxNotes: hax.notes,
    rng,
  });

  return {
    fighterA,
    fighterB,
    condition,
    winnerSide,
    winnerName: winner.name,
    winProbability,
    simWinsA,
    simWinsB,
    verdictHeadline,
    summary,
    decisiveEdges,
    xFactors,
    playByPlay,
    postFightBreakdown,
    source: 'roster-engine',
  };
}
