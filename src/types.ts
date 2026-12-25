export type StatKey =
  | 'strength'
  | 'speed'
  | 'durability'
  | 'battleIQ'
  | 'abilities'
  | 'combatSkill';

export interface FighterStats {
  strength: number;
  speed: number;
  durability: number;
  battleIQ: number;
  abilities: number;
  combatSkill: number;
}

export type Archetype =
  | 'brawler'
  | 'speedster'
  | 'tactician'
  | 'mystic'
  | 'marksman'
  | 'juggernaut';

export interface Fighter {
  id: string;
  name: string;
  aliases?: string[];
  universe: string;
  title: string;
  tier: 'Mortal' | 'Peak Human' | 'Superhuman' | 'Planetary' | 'Cosmic';
  powerRating: number; // 10 - 1000 scale for cross-tier realism
  accent: string;
  monogram: string;
  imageUrl?: string;
  archetype: Archetype;
  stats: FighterStats;
  weapons: string[];
  signatureFeats: string[];
  weaknesses: string[];
  isCustom?: boolean;
  isAiCached?: boolean;
}

export type BattleCondition =
  | 'standard'
  | 'prep-24h'
  | 'bloodlusted'
  | 'equalized-stats';

export interface DecisiveEdge {
  category: string;
  winner: 'A' | 'B' | 'EVEN';
  explanation: string;
}

export interface FightPhase {
  phase: string;
  title: string;
  narrative: string;
  momentum: 'A' | 'B' | 'EVEN';
}

export interface VerdictPillar {
  title: string;
  winner: 'A' | 'B' | 'EVEN';
  verdict: string;
}

export interface PostFightBreakdown {
  pillars: VerdictPillar[];
  loserCase: string;
  decisiveFactor: string;
  closingLine: string;
  isAiDeep?: boolean;
}

export interface FightResult {
  fighterA: Fighter;
  fighterB: Fighter;
  condition: BattleCondition;
  winnerSide: 'A' | 'B';
  winnerName: string;
  winProbability: number; // 50.1 - 99.9
  simWinsA: number; // out of 1000
  simWinsB: number; // out of 1000
  verdictHeadline: string;
  summary: string;
  decisiveEdges: DecisiveEdge[];
  xFactors: string[];
  playByPlay: FightPhase[];
  postFightBreakdown?: PostFightBreakdown;
  source: 'roster-engine' | 'gemini-ai' | 'hybrid-cache';
}

export const STAT_META: Record<
  StatKey,
  { label: string; short: string; description: string }
> = {
  strength: {
    label: 'Strength & AP',
    short: 'STR',
    description: 'Raw striking force, lifting power, and destructive output',
  },
  speed: {
    label: 'Speed & Reflex',
    short: 'SPD',
    description: 'Combat speed, travel velocity, and reaction window',
  },
  durability: {
    label: 'Durability',
    short: 'DUR',
    description: 'Damage absorption, endurance, and recovery under fire',
  },
  battleIQ: {
    label: 'Battle IQ',
    short: 'BIQ',
    description: 'Tactical adaptation, exploitation of flaws, and strategy',
  },
  abilities: {
    label: 'Abilities & Hax',
    short: 'ABL',
    description: 'Special powers, energy projection, arsenal, and exotic counters',
  },
  combatSkill: {
    label: 'Combat Skill',
    short: 'SKL',
    description: 'Martial mastery, weapon proficiency, and fighting technique',
  },
};

export const STAT_KEYS: StatKey[] = [
  'strength',
  'speed',
  'durability',
  'battleIQ',
  'abilities',
  'combatSkill',
];

export const BATTLE_CONDITIONS: Record<
  BattleCondition,
  { label: string; badge: string; description: string }
> = {
  standard: {
    label: 'Random Encounter',
    badge: 'STANDARD',
    description: 'Neutral arena, standard gear, in-character morale.',
  },
  'prep-24h': {
    label: '24h Prep Time',
    badge: 'PREP +24H',
    description: 'Full dossier on opponent; boosts Battle IQ & tactical counters.',
  },
  bloodlusted: {
    label: 'No Holding Back',
    badge: 'BLOODLUSTED',
    description: 'Morals off; fighters open with lethal finishers immediately.',
  },
  'equalized-stats': {
    label: 'Equalized Tier',
    badge: 'SKILL & HAX',
    description: 'Physical tiers equalized — pure skill, IQ, and abilities decide.',
  },
};
