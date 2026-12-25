import { BattleCondition, Fighter, FightResult } from '../types';
import { simulateMatchup } from './simulator';

const UNIVERSE_ALIASES: Array<[RegExp, string]> = [
  [/^marvel(\s+comics|\s+universe)?$|^mcu$/i, 'Marvel Comics'],
  [/^dc(\s+comics|\s+universe)?$|^dceu$/i, 'DC Comics'],
  [/^dragon\s*ball(\s*z|\s*super|\s*gt)?$/i, 'Dragon Ball'],
  [/^naruto(\s+shippuden)?$|^boruto$/i, 'Naruto'],
  [/^star\s*wars(\s+legends)?$/i, 'Star Wars'],
  [/^one\s*piece$/i, 'One Piece'],
  [/^jujutsu\s*kaisen$/i, 'Jujutsu Kaisen'],
  [/^bleach$/i, 'Bleach'],
  [/^demon\s*slayer|^kimetsu\s+no\s+yaiba/i, 'Demon Slayer'],
  [/^my\s+hero\s+academia|^boku\s+no\s+hero/i, 'My Hero Academia'],
  [/^attack\s+on\s+titan|^shingeki\s+no\s+kyojin/i, 'Attack on Titan'],
  [/^jojo/i, "JoJo's Bizarre Adventure"],
  [/^chainsaw\s*man$/i, 'Chainsaw Man'],
  [/^fairy\s*tail$/i, 'Fairy Tail'],
  [/^hunter\s*[x×]\s*hunter$/i, 'Hunter x Hunter'],
  [/^one[-\s]*punch\s*man$/i, 'One-Punch Man'],
  [/^fullmetal\s+alchemist/i, 'Fullmetal Alchemist'],
  [/^pok[eé]mon$/i, 'Pokémon'],
  [/^(super\s+)?mario/i, 'Super Mario'],
  [/^sonic(\s+the\s+hedgehog)?$/i, 'Sonic the Hedgehog'],
  [/^final\s+fantasy/i, 'Final Fantasy'],
  [/^kingdom\s+hearts$/i, 'Kingdom Hearts'],
  [/^legend\s+of\s+zelda|^the\s+legend\s+of\s+zelda/i, 'The Legend of Zelda'],
  [/^god\s+of\s+war$/i, 'God of War'],
  [/^mortal\s+kombat$/i, 'Mortal Kombat'],
  [/^street\s+fighter$/i, 'Street Fighter'],
  [/^tekken$/i, 'Tekken'],
  [/^resident\s+evil$/i, 'Resident Evil'],
  [/^metal\s+gear/i, 'Metal Gear'],
  [/^devil\s+may\s+cry$/i, 'Devil May Cry'],
  [/^lord\s+of\s+the\s+rings|^middle[-\s]*earth|^tolkien/i, 'Lord of the Rings'],
  [/^harry\s+potter|^wizarding\s+world/i, 'Harry Potter'],
  [/^avatar(\s*:|\s+the\s+last|\s+universe)?$|^the\s+legend\s+of\s+korra$/i, 'Avatar'],
  [/^ben\s*10$/i, 'Ben 10'],
  [/^invincible$/i, 'Invincible'],
  [/^the\s+boys$/i, 'The Boys'],
  [/^monsterverse$|^godzilla$/i, 'MonsterVerse / Kaiju'],
  [/^greek\s+mythology$/i, 'Greek Mythology'],
  [/^norse\s+mythology$/i, 'Norse Mythology'],
  [/^egyptian\s+mythology$/i, 'Egyptian Mythology'],
  [/biblical|abrahamic|judeo[-\s]*christian|bible|demonology/i, 'Biblical & Abrahamic Lore'],
  [/^historical(\s+warrior)?$|^history$/i, 'Historical Warriors'],
  [/^(real\s+life|real\s+world|nature|wildlife|animals?|prehistoric|dinosaurs?)/i, 'Real World & Prehistoric'],
];

export function normalizeUniverseName(raw: string): string {
  const trimmed = (raw || 'Unknown').trim();
  for (const [pattern, canonical] of UNIVERSE_ALIASES) {
    if (pattern.test(trimmed)) return canonical;
  }
  return trimmed;
}

export interface UniverseGroup {
  name: string;
  fighters: Fighter[];
  maxPower: number;
}

export function getUniverseGroups(allFighters: Fighter[]): UniverseGroup[] {
  const map = new Map<string, Fighter[]>();
  for (const f of allFighters) {
    const u = normalizeUniverseName(f.universe);
    const list = map.get(u) ?? [];
    list.push(f);
    map.set(u, list);
  }

  const groups: UniverseGroup[] = [];
  for (const [name, list] of map.entries()) {
    const sorted = [...list].sort((a, b) => a.powerRating - b.powerRating);
    const maxPower = sorted.reduce((m, f) => Math.max(m, f.powerRating), 0);
    groups.push({ name, fighters: sorted, maxPower });
  }

  return groups.sort((a, b) => b.fighters.length - a.fighters.length || b.maxPower - a.maxPower);
}

export interface GauntletStage {
  stageNumber: number;
  opponent: Fighter;
  result: FightResult;
  challengerWon: boolean;
  staminaBefore: number;
  staminaAfter: number;
  reached: boolean;
}

export interface VerseSoloReport {
  challenger: Fighter;
  verseName: string;
  condition: BattleCondition;
  attrition: boolean;
  stages: GauntletStage[];
  clearedCount: number;
  totalOpponents: number;
  solosGauntlet: boolean;
  stoppedBy?: Fighter;
  raidResult: FightResult;
  solosRaid: boolean;
}

export function runVerseSolo(
  challenger: Fighter,
  verseName: string,
  verseFighters: Fighter[],
  condition: BattleCondition,
  attrition: boolean
): VerseSoloReport {
  // Exclude challenger themselves if testing their own verse; sort weakest -> final boss
  const opponents = [...verseFighters]
    .filter((f) => f.id !== challenger.id)
    .sort((a, b) => a.powerRating - b.powerRating);

  let stamina = 100;
  let stopped = false;
  let stoppedBy: Fighter | undefined;
  let clearedCount = 0;

  const stages: GauntletStage[] = opponents.map((opponent, idx) => {
    const staminaBefore = Math.round(stamina);
    // Fatigue can swing peer-tier fights (up to ~20% dip at 0 stamina) without dropping a Cosmic god two tiers
    const factor = attrition ? 0.8 + 0.2 * (stamina / 100) : 1;

    const effectiveChallenger: Fighter =
      attrition && stamina < 100
        ? {
            ...challenger,
            powerRating: Math.round(challenger.powerRating * factor),
            stats: {
              ...challenger.stats,
              strength: Math.max(10, Math.round(challenger.stats.strength * factor)),
              speed: Math.max(10, Math.round(challenger.stats.speed * factor)),
              durability: Math.max(10, Math.round(challenger.stats.durability * factor)),
            },
          }
        : challenger;

    const result = simulateMatchup(effectiveChallenger, opponent, condition);
    const challengerWon = result.winnerSide === 'A';
    const reached = !stopped;

    if (reached) {
      if (challengerWon) {
        clearedCount++;
        if (attrition) {
          // Close fights drain stamina; one-sided stomps barely scratch stamina
          const oppRate = result.simWinsB / 1000;
          const drain = oppRate < 0.08 ? 0.4 : oppRate * 24;
          stamina = Math.max(20, stamina - drain);
        }
      } else {
        stopped = true;
        stoppedBy = opponent;
      }
    }

    return {
      stageNumber: idx + 1,
      opponent,
      result,
      challengerWon,
      staminaBefore,
      staminaAfter: Math.round(stamina),
      reached,
    };
  });

  // === ALL-AT-ONCE VERSE RAID ===
  // Combine top fighters of the verse into a coordinated raid force
  const topByPower = [...opponents].sort((a, b) => b.powerRating - a.powerRating);
  const anchor = topByPower[0] ?? challenger;
  const supportSquad = topByPower.slice(1, 10);

  // Diminishing synergy bonus: caps at +85 PWR so jumping a peer-tier fighter is lethal,
  // while a lower-tier verse can't magically outscale a vastly higher Cosmic titan.
  let synergyPower = 0;
  for (const ally of supportSquad) {
    const gap = Math.max(0, anchor.powerRating - ally.powerRating);
    const relevance = Math.exp(-gap / 140);
    synergyPower += 15 * relevance;
  }
  synergyPower = Math.min(85, synergyPower);

  const raidPower = Math.min(1040, Math.round(anchor.powerRating + synergyPower));
  const maxStat = (key: keyof Fighter['stats']) =>
    Math.min(
      100,
      Math.max(...topByPower.slice(0, 8).map((f) => f.stats[key])) +
        (supportSquad.length >= 3 ? 2 : 0)
    );

  const raidFighter: Fighter = {
    id: `raid-${verseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: `Entire ${verseName} Verse (${opponents.length})`,
    universe: verseName,
    title: `Combined Raid Force — Led by ${anchor.name}`,
    tier: anchor.tier,
    powerRating: raidPower,
    accent: '#ff2e55',
    monogram: 'VS',
    archetype: anchor.archetype,
    stats: {
      strength: maxStat('strength'),
      speed: maxStat('speed'),
      durability: maxStat('durability'),
      battleIQ: maxStat('battleIQ'),
      abilities: maxStat('abilities'),
      combatSkill: maxStat('combatSkill'),
    },
    weapons: topByPower
      .slice(0, 4)
      .map((f) => `${f.name}'s ${f.weapons[0] ?? 'Signature Power'}`),
    signatureFeats: [
      `Coordinated all-out assault by ${opponents.length} fighters led by ${anchor.name}`,
      ...(anchor.signatureFeats.slice(0, 2) ?? []),
    ],
    weaknesses: [
      'Cross-team friendly fire and coordination limits against vastly higher tiers',
    ],
  };

  const raidResult = simulateMatchup(challenger, raidFighter, condition);

  return {
    challenger,
    verseName,
    condition,
    attrition,
    stages,
    clearedCount,
    totalOpponents: opponents.length,
    solosGauntlet: !stopped && opponents.length > 0,
    stoppedBy,
    raidResult,
    solosRaid: raidResult.winnerSide === 'A',
  };
}
