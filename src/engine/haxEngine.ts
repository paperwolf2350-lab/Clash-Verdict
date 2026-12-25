import { Fighter } from '../types';

export interface HaxProfile {
  realityWarp: boolean;
  mindSoulHax: boolean;
  timeHax: boolean;
  immortalRegen: boolean;
  heavyMech: boolean;
  highMagic: boolean;
  magicVulnerable: boolean;
}

const RE_REALITY =
  /reality\s*(warp|manipulat|alter|bend|rewrite)|warped\s+reality|existence\s+erasure|conceptual|omnipoten|toon\s*(force|physics)|backward\s*(speech|incantation|magic)|holopsicon|chaos\s+magic|wish\s+grant/i;

const RE_MIND_SOUL =
  /geass|absolute\s+obedience|mind\s*control|telepath|death\s*note|soul\s*(manipulat|rip|steal|eat|erasure)|genjutsu|unlimited\s+void|malevolent\s+shrine|control\s+devil|hypno/i;

const RE_TIME =
  /time\s*(stop|manipulat|travel|freeze|skip|erasure)|stop\s+time|zero\s+punch|speed\s+force|king\s+crimson|made\s+in\s+heaven|the\s+world/i;

const RE_REGEN =
  /immortal|regenerat|healing\s+factor|unkillable|invulnerab|styx|resurrect|undying/i;

const RE_MECH =
  /knightmare|gundam|mech\b|eva-01|hulkbuster|bleeding\s+edge|endo-sym|praetor\s+suit|mjolnir\s+gen/i;

const RE_MAGIC =
  /magic|sorcer|wizard|witch|mystic|incantation|spell|enchant|divine|god\s+blast|odinforce|cursed\s+technique/i;

const RE_MAGIC_WEAK =
  /no\s+innate\s+resistance\s+to.*magic|vulnerable\s+to\s+magic|weak.*magic/i;

export function extractHaxProfile(fighter: Fighter): HaxProfile {
  const offenseText = [
    fighter.title,
    ...fighter.weapons,
    ...fighter.signatureFeats,
  ].join(' ');
  const weakText = fighter.weaknesses.join(' ');

  return {
    realityWarp: RE_REALITY.test(offenseText),
    mindSoulHax: RE_MIND_SOUL.test(offenseText),
    timeHax: RE_TIME.test(offenseText),
    immortalRegen: RE_REGEN.test(offenseText),
    heavyMech: RE_MECH.test(offenseText),
    highMagic: RE_MAGIC.test(offenseText) && fighter.stats.abilities >= 80,
    magicVulnerable: RE_MAGIC_WEAK.test(weakText),
  };
}

/**
 * Peak-weighted stat score (72% top 3 stats + 28% bottom 3 stats) so glass-cannon
 * mages, tacticians, and hax specialists aren't tanked by low physical strength.
 */
export function computePeakWeightedPower(fighter: Fighter): number {
  const TIER_BANDS: Record<Fighter['tier'], [number, number]> = {
    Mortal: [110, 230],
    'Peak Human': [240, 390],
    Superhuman: [410, 680],
    Planetary: [690, 850],
    Cosmic: [860, 995],
  };

  const [min, max] = TIER_BANDS[fighter.tier] ?? [410, 680];
  const s = fighter.stats;
  const sorted = [
    s.strength,
    s.speed,
    s.durability,
    s.battleIQ,
    s.abilities,
    s.combatSkill,
  ].sort((a, b) => b - a);

  const top3 = (sorted[0] + sorted[1] + sorted[2]) / 3;
  const bot3 = (sorted[3] + sorted[4] + sorted[5]) / 3;
  const weighted = top3 * 0.72 + bot3 * 0.28;
  const t = Math.max(0, Math.min(1, (weighted - 32) / 66));

  let rating = Math.round(min + t * (max - min));

  // Correct tier under-placement for obvious hax/arsenal specialists
  const hax = extractHaxProfile(fighter);
  if (hax.realityWarp && fighter.stats.abilities >= 85 && rating < 740) {
    rating = Math.min(820, rating + 145);
  } else if ((hax.mindSoulHax || hax.heavyMech) && fighter.tier === 'Mortal') {
    rating = Math.min(310, rating + 95);
  }

  return Math.min(995, rating);
}

export interface HaxMatchupEvaluation {
  bonusA: number;
  notes: string[];
}

/**
 * Evaluates contextual ability / win-condition interactions between two fighters.
 */
export function evaluateHaxMatchup(
  fighterA: Fighter,
  fighterB: Fighter
): HaxMatchupEvaluation {
  const hA = extractHaxProfile(fighterA);
  const hB = extractHaxProfile(fighterB);

  let bonusA = 0;
  const notes: string[] = [];

  // 1. Reality Warping vs opponent without reality/cosmic hax counter
  const bResistsReality = hB.realityWarp || fighterB.stats.abilities >= 90;
  const aResistsReality = hA.realityWarp || fighterA.stats.abilities >= 90;
  if (hA.realityWarp && !bResistsReality) {
    bonusA += 150;
    notes.push(
      `Reality-Warping Edge: ${fighterA.name}'s reality manipulation (${fighterA.weapons[0] ?? 'hax'}) overwhelms ${fighterB.name}'s conventional kit.`
    );
  } else if (hB.realityWarp && !aResistsReality) {
    bonusA -= 150;
    notes.push(
      `Reality-Warping Edge: ${fighterB.name}'s reality manipulation (${fighterB.weapons[0] ?? 'hax'}) overwhelms ${fighterA.name}'s conventional kit.`
    );
  }

  // 2. Instant Mind / Soul Hax (Geass, Death Note, Telepathy, Domain) vs no mental counter
  const bResistsMind = hB.mindSoulHax || hB.realityWarp || fighterB.stats.abilities >= 84;
  const aResistsMind = hA.mindSoulHax || hA.realityWarp || fighterA.stats.abilities >= 84;
  if (hA.mindSoulHax && !bResistsMind) {
    bonusA += 130;
    notes.push(
      `Win-Condition Hax: ${fighterA.name}'s ${fighterA.weapons[0] ?? 'mental/soul hax'} bypasses ${fighterB.name}'s physical durability completely.`
    );
  } else if (hB.mindSoulHax && !aResistsMind) {
    bonusA -= 130;
    notes.push(
      `Win-Condition Hax: ${fighterB.name}'s ${fighterB.weapons[0] ?? 'mental/soul hax'} bypasses ${fighterA.name}'s physical durability completely.`
    );
  }

  // 3. Time Manipulation vs no time/speed counter
  const bResistsTime = hB.timeHax || hB.realityWarp || fighterB.stats.speed >= 94;
  const aResistsTime = hA.timeHax || hA.realityWarp || fighterA.stats.speed >= 94;
  if (hA.timeHax && !bResistsTime) {
    bonusA += 75;
    notes.push(
      `Temporal Advantage: ${fighterA.name}'s time manipulation leaves ${fighterB.name} with minimal counterplay.`
    );
  } else if (hB.timeHax && !aResistsTime) {
    bonusA -= 75;
    notes.push(
      `Temporal Advantage: ${fighterB.name}'s time manipulation leaves ${fighterA.name} with minimal counterplay.`
    );
  }

  // 4. Heavy Mech / Power Armor vs mortal/street fighter
  if (hA.heavyMech && !hB.heavyMech && fighterB.powerRating < 340 && fighterB.stats.abilities < 75) {
    bonusA += 95;
    notes.push(
      `Hardware Gap: ${fighterA.name}'s mechanized arsenal outclasses ${fighterB.name}'s ground-level gear.`
    );
  } else if (hB.heavyMech && !hA.heavyMech && fighterA.powerRating < 340 && fighterA.stats.abilities < 75) {
    bonusA -= 95;
    notes.push(
      `Hardware Gap: ${fighterB.name}'s mechanized arsenal outclasses ${fighterA.name}'s ground-level gear.`
    );
  }

  // 5. Immortality / High Regen vs opponent with no erasure/hax answer
  const bCountersRegen = hB.realityWarp || hB.mindSoulHax || fighterB.stats.abilities >= 82;
  const aCountersRegen = hA.realityWarp || hA.mindSoulHax || fighterA.stats.abilities >= 82;
  if (hA.immortalRegen && !hB.immortalRegen && !bCountersRegen) {
    bonusA += 55;
    notes.push(
      `Attrition Wall: ${fighterB.name} lacks a clean way to permanently put down ${fighterA.name}'s regeneration/immortality.`
    );
  } else if (hB.immortalRegen && !hA.immortalRegen && !aCountersRegen) {
    bonusA -= 55;
    notes.push(
      `Attrition Wall: ${fighterA.name} lacks a clean way to permanently put down ${fighterB.name}'s regeneration/immortality.`
    );
  }

  // 6. Explicit Magic Vulnerability exploited by high-tier magic user
  if (hA.highMagic && hB.magicVulnerable) {
    bonusA += 55;
    notes.push(
      `Weakness Exploit: ${fighterA.name}'s high-tier magic directly targets ${fighterB.name}'s documented lack of magical resistance.`
    );
  } else if (hB.highMagic && hA.magicVulnerable) {
    bonusA -= 55;
    notes.push(
      `Weakness Exploit: ${fighterB.name}'s high-tier magic directly targets ${fighterA.name}'s documented lack of magical resistance.`
    );
  }

  return { bonusA, notes };
}
