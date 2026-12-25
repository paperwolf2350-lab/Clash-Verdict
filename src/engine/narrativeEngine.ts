import {
  Archetype,
  BattleCondition,
  DecisiveEdge,
  Fighter,
  FightPhase,
  STAT_KEYS,
  STAT_META,
  StatKey,
} from '../types';

function stripPunct(text: string): string {
  return text.trim().replace(/[.!?]+$/, '');
}

function lowerFirst(text: string): string {
  const s = stripPunct(text);
  if (!s) return '';
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function weaponAt(f: Fighter, idx: number): string {
  if (!f.weapons.length) return 'raw combat instincts';
  return f.weapons[idx % f.weapons.length];
}

const STAT_VERBS: Record<StatKey, string[]> = {
  strength: [
    'packs noticeably heavier striking power',
    'generates superior raw destructive output',
    'controls every collision of pure force',
    'hits on a higher impact scale',
  ],
  speed: [
    'dictates the tempo with faster reflexes',
    'operates in a tighter reaction window',
    'consistently beats the opponent to the punch',
    'closes distance and evades with sharper speed',
  ],
  durability: [
    'absorbs punishment far more reliably',
    'can weather hits that would end the bout',
    'holds the endurance edge in a war of attrition',
    'shrugs off damage that forces the rival onto the back foot',
  ],
  battleIQ: [
    'reads the matchup two moves ahead',
    'adapts mid-exchange with sharper tactical instincts',
    'spots and exploits defensive habits faster',
    'out-thinks the opponent when the fight goes off-script',
  ],
  abilities: [
    'brings deeper versatility and exotic counters',
    'commands a more dangerous toolkit of special powers',
    'forces awkward answers with unconventional hax',
    'stretches the battlefield with superior ability depth',
  ],
  combatSkill: [
    'shows cleaner form and martial polish',
    'wins technical exchanges through superior technique',
    'chains offense and defense with sharper mastery',
    'outclasses the opponent in pure fighting craft',
  ],
};

export function buildDecisiveEdges(
  fighterA: Fighter,
  fighterB: Fighter,
  rng: () => number
): DecisiveEdge[] {
  return STAT_KEYS.map((key) => {
    const valA = fighterA.stats[key];
    const valB = fighterB.stats[key];
    const delta = valA - valB;

    if (Math.abs(delta) <= 2) {
      const tieLines = [
        `Dead heat (${valA} vs ${valB}) — neither fighter can claim a clean edge here.`,
        `Virtually even (${valA} vs ${valB}) — this category cancels out under pressure.`,
        `Too close to call (${valA} vs ${valB}) — both combatants trade evenly.`,
      ];
      return {
        category: STAT_META[key].label,
        winner: 'EVEN',
        explanation: pick(tieLines, rng),
      };
    }

    const edgeWinner = delta > 0 ? 'A' : 'B';
    const lead = delta > 0 ? fighterA : fighterB;
    const margin = Math.abs(delta);
    const verb = pick(STAT_VERBS[key], rng);
    const gear = weaponAt(lead, Math.floor(rng() * 2));

    const explanation =
      margin >= 18
        ? `${lead.name} dominates this category (${Math.max(valA, valB)} vs ${Math.min(valA, valB)}) — ${verb}, amplified by ${gear}.`
        : margin >= 9
          ? `${lead.name} holds a clear edge (${Math.max(valA, valB)} vs ${Math.min(valA, valB)}) and ${verb}.`
          : `Slight edge to ${lead.name} (${Math.max(valA, valB)} vs ${Math.min(valA, valB)}), who ${verb}.`;

    return {
      category: STAT_META[key].label,
      winner: edgeWinner,
      explanation,
    };
  });
}

export function buildVerdictSummary(params: {
  winner: Fighter;
  loser: Fighter;
  winProbability: number;
  topEdge1: string;
  topEdge2: string;
  loserBest: string;
  condition: BattleCondition;
  rng: () => number;
}): string {
  const { winner, loser, winProbability, topEdge1, topEdge2, loserBest, condition, rng } = params;
  const wGear = weaponAt(winner, 0);
  const lGear = weaponAt(loser, 0);
  const e1 = topEdge1.toLowerCase();
  const e2 = topEdge2.toLowerCase();
  const lb = loserBest.toLowerCase();

  if (condition === 'prep-24h' && winProbability < 85) {
    return pick(
      [
        `With 24 hours to study the tape, ${winner.name} turns ${e1} into a blueprint for victory (${winProbability}% win rate). ${loser.name}'s ${lGear} still demands respect, but ${winner.name} arrives with counters already in motion.`,
        `Prep time tips the scales to ${winner.name} in ${winProbability}% of bouts. By neutralizing ${loser.name}'s ${lb} early and pressing the edge in ${e1}, ${winner.name} keeps control from bell to bell.`,
      ],
      rng
    );
  }

  if (winProbability >= 85) {
    return pick(
      [
        `This one isn't close — ${winner.name} takes ${winProbability}% of simulated clashes. Superior ${e1} and ${e2} let ${winner.name} shut down ${loser.name}'s ${lGear} before the fight can ever find a second gear.`,
        `${winner.name} operates on a different level here, clearing ${winProbability}% of bouts. Even when ${loser.name} leans into ${lGear}, ${winner.name}'s gap in ${e1} and ${e2} turns every exchange one-sided.`,
        `A decisive mismatch in ${winner.name}'s favor (${winProbability}%). Backed by ${wGear} and overwhelming ${e1}, ${winner.name} dictates range, tempo, and damage output from the opening second.`,
        `${winner.name} runs away with ${winProbability}% of simulations. ${loser.name} simply lacks a consistent answer for ${winner.name}'s ${e1}, allowing ${wGear} to end most encounters swiftly.`,
      ],
      rng
    );
  }

  if (winProbability >= 70) {
    return pick(
      [
        `${winner.name} claims a clear majority (${winProbability}%). While ${loser.name} can steal rounds with ${lb} and ${lGear}, ${winner.name}'s reliability in ${e1} and ${e2} proves too consistent over 1,000 bouts.`,
        `Solid win for ${winner.name} at ${winProbability}%. ${loser.name} makes it competitive early, but ${winner.name}'s edge in ${e1} steadily breaks down ${loser.name}'s game plan.`,
        `${winner.name} controls roughly three out of four encounters (${winProbability}%). ${loser.name}'s ${lGear} keeps the danger real, yet ${winner.name} wins the decisive exchanges through ${e1} and ${e2}.`,
      ],
      rng
    );
  }

  return pick(
    [
      `A razor-thin thriller — ${winner.name} barely edges ${loser.name} (${winProbability}% win rate). ${loser.name} threatens throughout with ${lb} and ${lGear}, but ${winner.name}'s slim advantage in ${e1} swings the closing moments.`,
      `Nearly a coin flip (${winProbability}% to ${winner.name}). Both fighters trade heavy momentum swings, and ${loser.name}'s ${lb} steals nearly half the simulations — yet ${winner.name} clutches the late game via ${e1} and ${wGear}.`,
      `Dead-even fireworks decided by inches: ${winner.name} takes ${winProbability}% of bouts. When ${loser.name} pushes with ${lGear}, ${winner.name}'s composure in ${e1} and ${e2} makes the difference.`,
      `This matchup goes down to the wire (${winProbability}%). ${loser.name} wins plenty of timelines on the back of ${lb}, but ${winner.name}'s edge in ${e1} tips the scales just enough to take the majority.`,
    ],
    rng
  );
}

const ARCHETYPE_OPENERS: Record<Archetype, (actor: Fighter, target: Fighter, gear: string) => string[]> = {
  speedster: (a, b, g) => [
    `${a.name} vanishes from neutral and blitzes ${b.name} with ${g}, testing whether ${b.name} can even track the opening line.`,
    `Before the dust settles, ${a.name} closes the gap in a blur, firing off ${g} from an awkward blind angle.`,
  ],
  mystic: (a, b, g) => [
    `${a.name} immediately warps the rhythm of the arena, unleashing ${g} to force ${b.name} onto unfamiliar ground.`,
    `Skipping a traditional feel-out, ${a.name} opens with ${g}, probing how ${b.name} handles unconventional offense.`,
  ],
  tactician: (a, b, g) => [
    `${a.name} opens with a measured feint, deploying ${g} to map ${b.name}'s reaction speed and defensive habits.`,
    `Staying composed at mid-range, ${a.name} baits an early commitment from ${b.name} using ${g}.`,
  ],
  marksman: (a, b, g) => [
    `${a.name} establishes immediate firing lanes, pinning ${b.name} back with a sharp opening volley of ${g}.`,
    `Refusing to brawl early, ${a.name} zones the arena with ${g}, forcing ${b.name} to fight through suppressive fire.`,
  ],
  juggernaut: (a, b, g) => [
    `${a.name} marches straight through the center line, daring ${b.name} to trade against the sheer weight of ${g}.`,
    `Unbothered by spacing, ${a.name} crashes forward with ${g}, shaking the battlefield on first contact.`,
  ],
  brawler: (a, b, g) => [
    `${a.name} explodes out of the gate with ${g}, looking to turn the clash into a ferocious close-quarters slugfest.`,
    `${a.name} charges straight in behind ${g}, forcing ${b.name} into an immediate high-impact exchange.`,
  ],
};

const ARCHETYPE_FINISHERS: Record<Archetype, (winner: Fighter, loser: Fighter, gear: string) => string[]> = {
  speedster: (w, l, g) => [
    `Moving faster than ${l.name} can guard, ${w.name} chains an unstoppable blitz into ${g} — ending the bout before ${l.name} can reset.`,
    `${w.name} blurs past ${l.name}'s final desperate swing and delivers a pinpoint ${g} to seal the victory.`,
  ],
  mystic: (w, l, g) => [
    `With ${l.name}'s defenses unraveled, ${w.name} invokes ${g} at full output, leaving ${l.name} with no counter left to play.`,
    `${w.name} locks down the arena and closes the curtain with ${g}, overwhelming ${l.name}'s last line of resistance.`,
  ],
  tactician: (w, l, g) => [
    `Having read ${l.name}'s pattern completely, ${w.name} springs the final trap and lands a surgical ${g} for the clean finish.`,
    `${w.name} capitalizes on the exact opening they engineered, driving home ${g} to lock in the verdict.`,
  ],
  marksman: (w, l, g) => [
    `Keeping ${l.name} trapped in the crosshairs, ${w.name} fires a decisive ${g} that punches straight through ${l.name}'s guard.`,
    `With zero room left to dodge, ${l.name} is caught cleanly by ${w.name}'s dead-center ${g} — fight over.`,
  ],
  juggernaut: (w, l, g) => [
    `Shrugging off ${l.name}'s last-ditch counter, ${w.name} powers through with a crushing ${g} that ends the fight on the spot.`,
    `Like an unstoppable force, ${w.name} breaks ${l.name}'s posture and slams home ${g} to claim the arena.`,
  ],
  brawler: (w, l, g) => [
    `Refusing to yield an inch, ${w.name} overwhelms ${l.name} in a furious final flurry capped by a devastating ${g}.`,
    `${w.name} breaks through ${l.name}'s guard at point-blank range and unleashes ${g} at peak power to seal the KO.`,
  ],
};

export function buildPlayByPlay(params: {
  fighterA: Fighter;
  fighterB: Fighter;
  winner: Fighter;
  loser: Fighter;
  winnerSide: 'A' | 'B';
  winProbability: number;
  topEdge1: string;
  loserBest: string;
  condition: BattleCondition;
  rng: () => number;
}): FightPhase[] {
  const {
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
  } = params;

  const isStomp = winProbability >= 82;
  const fasterIsA = fighterA.stats.speed >= fighterB.stats.speed;
  const opener = fasterIsA ? fighterA : fighterB;
  const responder = fasterIsA ? fighterB : fighterA;
  const openerSide: 'A' | 'B' = fasterIsA ? 'A' : 'B';
  const loserSide: 'A' | 'B' = winnerSide === 'A' ? 'B' : 'A';

  const openerGear = weaponAt(opener, 0);
  const responderGear = weaponAt(responder, 0);
  const loserAltGear = weaponAt(loser, 1);
  const winnerFinisherGear = weaponAt(winner, 0);
  const loserWeakness = loser.weaknesses[0] ? lowerFirst(loser.weaknesses[0]) : 'a momentary drop in guard';

  // PHASE 01: Opening Clash
  let p1Title = pick(['Opening Clash', 'First Contact', 'Bell-to-Bell Ignition', 'Opening Exchange'], rng);
  let p1Text: string;

  if (condition === 'bloodlusted') {
    p1Title = pick(['Instant Lethal Intent', 'Zero-Mercy Opening', 'Full-Throttle Blitz'], rng);
    p1Text = `${opener.name} skips all hesitation and goes straight for the kill with ${openerGear}. ${responder.name} barely gets ${responderGear} online in time to meet the shockwave.`;
  } else if (condition === 'prep-24h') {
    p1Title = pick(['Calculated Opening', 'Battlefield Setup', 'Pre-Planned Gambit'], rng);
    p1Text = `Armed with 24 hours of intel, ${opener.name} initiates with ${openerGear} tailored to disrupt ${responder.name}'s rhythm. ${responder.name} answers with ${responderGear}, refusing to fall for the first layer of the plan.`;
  } else {
    const openerLine = pick(ARCHETYPE_OPENERS[opener.archetype](opener, responder, openerGear), rng);
    const responseLine = pick(
      [
        `${responder.name} answers immediately with ${responderGear}, keeping the early exchanges tense.`,
        `${responder.name} braces and fires back using ${responderGear}, refusing to concede center stage.`,
        `${responder.name} deflects the opening burst and counters with ${responderGear} to claim breathing room.`,
      ],
      rng
    );
    p1Text = `${openerLine} ${responseLine}`;
  }

  // PHASE 02: Escalation / Mid-Fight
  let p2Title: string;
  let p2Text: string;
  let p2Mom: 'A' | 'B' | 'EVEN';

  if (isStomp) {
    p2Title = pick(['Desperate Counterplay', 'Uphill Battle', 'Pressure Mounts'], rng);
    p2Text = pick(
      [
        `${loser.name} digs deep and unleashes ${loserAltGear} in an effort to swing momentum via ${loserBest.toLowerCase()}, but ${winner.name} absorbs the threat and keeps marching forward.`,
        `Sensing the gap, ${loser.name} pivots to ${loserAltGear} to test ${winner.name}'s defenses. It buys a brief pause, yet ${winner.name} quickly adapts and regains the initiative.`,
        `${loser.name} throws everything into a ${loserAltGear} counter-burst, forcing ${winner.name} to respect the effort — though the raw disparity remains glaring.`,
      ],
      rng
    );
    p2Mom = winnerSide;
  } else {
    p2Title = pick(['Momentum Swing', 'Mid-Fight Escalation', 'Tactical Counterattack', 'Back-and-Forth'], rng);
    p2Text = pick(
      [
        `${loser.name} flips the script by leaning heavily into ${loserBest.toLowerCase()}. Bringing ${loserAltGear} into play, ${loser.name} puts ${winner.name} on the defensive for a tense stretch.`,
        `Refusing to stay pinned down, ${loser.name} tags ${winner.name} with a sharp ${loserAltGear} sequence, proving why ${loser.name}'s ${loserBest.toLowerCase()} makes this clash dangerous.`,
        `The pace spikes as ${loser.name} chains ${loserAltGear} into an aggressive rally, briefly seizing control of the arena and forcing ${winner.name} to adjust on the fly.`,
      ],
      rng
    );
    p2Mom = loserSide;
  }

  // PHASE 03: The Turning Point
  const p3Title = pick(['The Turning Point', 'Breaking the Stalemate', 'Seizing Control', 'The Cracks Show'], rng);
  const p3Text = pick(
    [
      `As the fight stretches, ${winner.name}'s superiority in ${topEdge1.toLowerCase()} starts to snowball. Pinpointing ${loser.name}'s key flaw (${loserWeakness}), ${winner.name} takes complete command of the exchanges.`,
      `The tide turns decisively when ${winner.name} leverages ${topEdge1.toLowerCase()} to punish ${loser.name}'s biggest vulnerability — ${loserWeakness}. From here, ${loser.name} is fighting purely on instinct.`,
      `${winner.name} shifts into high gear, using ${topEdge1.toLowerCase()} to dismantle ${loser.name}'s rhythm. Once ${loserWeakness} comes into play, ${winner.name} shuts down every escape route.`,
      `A critical opening appears: ${winner.name}'s edge in ${topEdge1.toLowerCase()} exposes ${loserWeakness}, swinging momentum irreversibly in ${winner.name}'s direction.`,
    ],
    rng
  );

  // PHASE 04: Finishing Blow
  const p4Title = pick(['Finishing Blow', 'Final Exchange', 'The Closer', 'Decisive Finish'], rng);
  const p4Text = pick(
    ARCHETYPE_FINISHERS[winner.archetype](winner, loser, winnerFinisherGear),
    rng
  );

  return [
    { phase: 'PHASE 01', title: p1Title, narrative: p1Text, momentum: openerSide },
    { phase: 'PHASE 02', title: p2Title, narrative: p2Text, momentum: p2Mom },
    { phase: 'PHASE 03', title: p3Title, narrative: p3Text, momentum: winnerSide },
    { phase: 'PHASE 04', title: p4Title, narrative: p4Text, momentum: winnerSide },
  ];
}

export function cleanXFactorQuote(text: string): string {
  return stripPunct(text);
}
