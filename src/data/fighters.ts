import { Fighter } from '../types';
import { EXTRA_FIGHTERS } from './extraFighters';
import precachedRaw from './precachedFighters.json';
import imageMapRaw from './fighterImages.json';

const FIGHTER_IMAGES = imageMapRaw as Record<string, string>;

const TIER_BANDS: Record<Fighter['tier'], [number, number]> = {
  Mortal: [110, 230],
  'Peak Human': [240, 390],
  Superhuman: [410, 680],
  Planetary: [690, 850],
  Cosmic: [860, 995],
};

export function calibratePowerRating(fighter: Fighter): number {
  const [min, max] = TIER_BANDS[fighter.tier] ?? [410, 680];
  const s = fighter.stats;
  const avg =
    (s.strength + s.speed + s.durability + s.battleIQ + s.abilities + s.combatSkill) / 6;
  // Map stat average (roughly 30..98) cleanly into [0..1] within the fighter's tier band
  const t = Math.max(0, Math.min(1, (avg - 30) / 68));
  return Math.round(min + t * (max - min));
}

const PRECACHED_FIGHTERS: Fighter[] = (precachedRaw as Fighter[]).map((f) => ({
  ...f,
  powerRating: calibratePowerRating(f),
}));

const CORE_FIGHTERS: Fighter[] = [
  {
    id: 'superman',
    name: 'Superman',
    aliases: ['clark kent', 'kal-el', 'man of steel'],
    universe: 'DC Comics',
    title: 'The Man of Steel',
    tier: 'Cosmic',
    powerRating: 960,
    accent: '#3b82f6',
    monogram: 'SM',
    archetype: 'juggernaut',
    stats: {
      strength: 99,
      speed: 98,
      durability: 99,
      battleIQ: 84,
      abilities: 93,
      combatSkill: 80,
    },
    weapons: ['Solar-Powered Physiology', 'Heat Vision', 'Freeze Breath', 'Super-Flare'],
    signatureFeats: [
      'Bench-pressed the weight of the Earth for 5 days straight',
      'Crossed galaxies in minutes and reacts in attoseconds',
      'Survived supernova explosions and dark-matter blasts',
    ],
    weaknesses: [
      'Kryptonite radiation rapidly drains solar cells',
      'No innate resistance to high-tier magic',
      'Red sunlight depowers him to human levels',
    ],
  },
  {
    id: 'goku',
    name: 'Son Goku',
    aliases: ['goku', 'kakarot', 'ultra instinct goku'],
    universe: 'Dragon Ball',
    title: 'Master of Ultra Instinct',
    tier: 'Cosmic',
    powerRating: 955,
    accent: '#f97316',
    monogram: 'GK',
    archetype: 'brawler',
    stats: {
      strength: 98,
      speed: 98,
      durability: 94,
      battleIQ: 92,
      abilities: 95,
      combatSkill: 98,
    },
    weapons: ['Kamehameha', 'Instant Transmission', 'Mastered Ultra Instinct', 'Senzu Beans'],
    signatureFeats: [
      'Clash with Beerus sent shockwaves threatening the entire macrocosm',
      'Autonomous dodging via Ultra Instinct bypasses conscious reaction time',
      'Adapts mid-fight to rival martial arts prodigies and gods',
    ],
    weaknesses: [
      'Tends to hold back early to test strong opponents',
      'Cannot survive in the vacuum of space',
      'High-tier transformations drain stamina rapidly if prolonged',
    ],
  },
  {
    id: 'saitama',
    name: 'Saitama',
    aliases: ['one punch man', 'caped baldy'],
    universe: 'One-Punch Man',
    title: 'The Caped Baldy',
    tier: 'Cosmic',
    powerRating: 945,
    accent: '#eab308',
    monogram: 'ST',
    archetype: 'brawler',
    stats: {
      strength: 99,
      speed: 96,
      durability: 99,
      battleIQ: 68,
      abilities: 86,
      combatSkill: 64,
    },
    weapons: ['Serious Punch', 'Serious Table Flip', 'Exponential Growth', 'Zero Punch'],
    signatureFeats: [
      'Sneezed away the gaseous atmosphere of Jupiter',
      'Kicked away hyperspace portals with bare feet',
      'Exponentially outscales opponents mid-battle without taking damage',
    ],
    weaknesses: [
      'Zero formal martial arts technique; relies purely on raw stats',
      'Often starts fights apathetic or distracted',
      'Limited ranged or esoteric hax compared to cosmic mystics',
    ],
  },
  {
    id: 'thor',
    name: 'Thor Odinson',
    universe: 'Marvel Comics',
    title: 'God of Thunder',
    tier: 'Cosmic',
    powerRating: 930,
    accent: '#38bdf8',
    monogram: 'TH',
    archetype: 'juggernaut',
    stats: {
      strength: 96,
      speed: 91,
      durability: 97,
      battleIQ: 83,
      abilities: 95,
      combatSkill: 92,
    },
    weapons: ['Mjolnir', 'Stormbreaker', 'Odinforce', 'God Blast'],
    signatureFeats: [
      'Over 1,500 years of battle experience against cosmic entities',
      'God Blast has damaged Galactus and cracked Celestials',
      'Channels planetary-to-stellar lightning and dimensional portals',
    ],
    weaknesses: [
      'Combat speed slightly trails pure speedsters without Mjolnir',
      'Warrior pride can lead him into direct slugfests',
    ],
  },
  {
    id: 'omni-man',
    name: 'Omni-Man',
    universe: 'Invincible',
    title: 'Viltrumite Conqueror',
    tier: 'Planetary',
    powerRating: 760,
    accent: '#ef4444',
    monogram: 'OM',
    archetype: 'brawler',
    stats: {
      strength: 89,
      speed: 88,
      durability: 87,
      battleIQ: 84,
      abilities: 68,
      combatSkill: 88,
    },
    weapons: ['Viltrumite Smart Atoms', 'Hypersonic Flight', 'Brutal CQC'],
    signatureFeats: [
      'Diverted an asteroid the size of Texas',
      'Destroyed the Flaxan civilization by igniting their atmosphere via sheer speed',
      'Helped shatter planet Viltrum by flying straight through its core',
    ],
    weaknesses: [
      'Inner-ear equilibrium disrupted by specific high-frequency sound',
      'No energy projection or magical resistance',
    ],
  },
  {
    id: 'homelander',
    name: 'Homelander',
    universe: 'The Boys',
    title: 'Leader of The Seven',
    tier: 'Superhuman',
    powerRating: 480,
    accent: '#dc2626',
    monogram: 'HL',
    archetype: 'brawler',
    stats: {
      strength: 72,
      speed: 74,
      durability: 71,
      battleIQ: 52,
      abilities: 68,
      combatSkill: 45,
    },
    weapons: ['Heat Vision', 'Supersonic Flight', 'Super-Hearing'],
    signatureFeats: [
      'Outran a C4 explosion at point-blank range',
      'Heat vision effortlessly slices commercial airliners in half',
      'Impervious to conventional modern firearms and explosives',
    ],
    weaknesses: [
      'Minimal actual fighting skill against peers of equal strength',
      'Fragile ego; panics when genuinely hurt or outmatched',
      'Vulnerable to high-decibel sonic attacks',
    ],
  },
  {
    id: 'kratos',
    name: 'Kratos',
    universe: 'God of War',
    title: 'Ghost of Sparta',
    tier: 'Cosmic',
    powerRating: 870,
    accent: '#b91c1c',
    monogram: 'KR',
    archetype: 'juggernaut',
    stats: {
      strength: 94,
      speed: 84,
      durability: 94,
      battleIQ: 90,
      abilities: 89,
      combatSkill: 96,
    },
    weapons: ['Leviathan Axe', 'Blades of Chaos', 'Draupnir Spear', 'Spartan Rage'],
    signatureFeats: [
      'Flipped Tyr’s Temple across nine realms and resisted Cronos’s crush',
      'Slaughtered both the Greek and Norse pantheons',
      'Literally climbed out of the Underworld multiple times through sheer willpower',
    ],
    weaknesses: [
      'Relies primarily on melee and mid-range weaponry',
      'Flightless compared to aerial cosmic fighters',
    ],
  },
  {
    id: 'doom-slayer',
    name: 'Doom Slayer',
    universe: 'DOOM',
    title: 'The Hell Walker',
    tier: 'Planetary',
    powerRating: 810,
    accent: '#16a34a',
    monogram: 'DS',
    archetype: 'juggernaut',
    stats: {
      strength: 88,
      speed: 82,
      durability: 93,
      battleIQ: 85,
      abilities: 86,
      combatSkill: 91,
    },
    weapons: ['Crucible Blade', 'BFG 9000', 'Super Shotgun', 'Praetor Suit'],
    signatureFeats: [
      'Waged a millennia-long one-man war across Hell without rest',
      'Defeated the Icon of Sin and Davoth, creator of his multiverse',
      'Praetor Suit absorbs argent energy from fallen foes to sustain him endlessly',
    ],
    weaknesses: [
      'Lower raw travel speed than cosmic flyers',
      'Relentless forward aggression can be kited by high-tier teleporters',
    ],
  },
  {
    id: 'gojo',
    name: 'Satoru Gojo',
    aliases: ['gojo', 'gojo satoru'],
    universe: 'Jujutsu Kaisen',
    title: 'The Strongest Sorcerer',
    tier: 'Superhuman',
    powerRating: 720,
    accent: '#60a5fa',
    monogram: 'GJ',
    archetype: 'mystic',
    stats: {
      strength: 76,
      speed: 85,
      durability: 78,
      battleIQ: 93,
      abilities: 98,
      combatSkill: 88,
    },
    weapons: ['Limitless (Infinity)', 'Hollow Purple', 'Unlimited Void', 'Six Eyes'],
    signatureFeats: [
      'Infinity creates an impassable spatial barrier against conventional attacks',
      'Unlimited Void floods targets with infinite sensory information',
      'Hollow Purple erases matter along its path',
    ],
    weaknesses: [
      'Spatial-cutting or reality-warping attacks can bypass Infinity',
      'Overconfidence can leave openings against prep-heavy opponents',
    ],
  },
  {
    id: 'naruto',
    name: 'Naruto Uzumaki',
    universe: 'Naruto',
    title: 'Seventh Hokage',
    tier: 'Planetary',
    powerRating: 770,
    accent: '#fb923c',
    monogram: 'NR',
    archetype: 'mystic',
    stats: {
      strength: 86,
      speed: 89,
      durability: 86,
      battleIQ: 87,
      abilities: 93,
      combatSkill: 89,
    },
    weapons: ['Six Paths Sage Mode', 'Rasenshuriken', 'Shadow Clones', 'Truth-Seeking Orbs'],
    signatureFeats: [
      'Dodged Madara’s light-speed Fang of Light at point-blank range',
      'Tanked a moon-splitting beam in Chakra Mode',
      'Can field thousands of Kage-level shadow clones simultaneously',
    ],
    weaknesses: [
      'Baryon Mode severely drains lifespan and stamina',
      'Vulnerable to high-tier space-time or soul manipulation',
    ],
  },
  {
    id: 'darth-vader',
    name: 'Darth Vader',
    aliases: ['vader', 'anakin skywalker', 'anakin'],
    universe: 'Star Wars',
    title: 'Dark Lord of the Sith',
    tier: 'Superhuman',
    powerRating: 610,
    accent: '#e11d48',
    monogram: 'DV',
    archetype: 'mystic',
    stats: {
      strength: 79,
      speed: 75,
      durability: 83,
      battleIQ: 89,
      abilities: 90,
      combatSkill: 94,
    },
    weapons: ['Crimson Lightsaber', 'Force Choke & Crush', 'Force Precognition', 'Cybernetic Armor'],
    signatureFeats: [
      'Held back an ocean’s worth of water pressure with the Force',
      'Pulled a fleeing starship out of mid-air and tore its hull apart',
      'Master of Form V Djem So, cutting down dozens of Jedi Masters',
    ],
    weaknesses: [
      'Life-support suit is vulnerable to intense electrical/EMP disruption',
      'Limited agility compared to acrobatic speedsters',
    ],
  },
  {
    id: 'iron-man',
    name: 'Iron Man',
    aliases: ['tony stark', 'ironman'],
    universe: 'Marvel Comics',
    title: 'Armored Avenger',
    tier: 'Planetary',
    powerRating: 740,
    accent: '#f59e0b',
    monogram: 'IM',
    archetype: 'tactician',
    stats: {
      strength: 84,
      speed: 85,
      durability: 86,
      battleIQ: 96,
      abilities: 92,
      combatSkill: 78,
    },
    weapons: ['Bleeding Edge / Endo-Sym Armor', 'Unibeam', 'Nanotech Arsenal', 'FRIDAY AI'],
    signatureFeats: [
      'Designed specialized Buster armors capable of clashing with Hulk and Phoenix',
      'Survived nuclear blasts at low shield capacity',
      'AI-assisted targeting tracks hypersonic threats in real time',
    ],
    weaknesses: [
      'Suit power reserves can be drained in attritional cosmic fights',
      'Vulnerable to magic and EMPs if caught without specialized shielding',
    ],
  },
  {
    id: 'batman',
    name: 'Batman',
    aliases: ['bruce wayne', 'dark knight'],
    universe: 'DC Comics',
    title: 'The Dark Knight',
    tier: 'Peak Human',
    powerRating: 340,
    accent: '#94a3b8',
    monogram: 'BM',
    archetype: 'tactician',
    stats: {
      strength: 58,
      speed: 62,
      durability: 60,
      battleIQ: 99,
      abilities: 78,
      combatSkill: 98,
    },
    weapons: ['Utility Belt', 'Nth Metal Batarangs', 'EMP & Cryo Pellets', 'Batsuit Armor'],
    signatureFeats: [
      'Mastered 127+ martial arts and routinely outsmarts Justice League-tier foes',
      'Built contingency plans to neutralize Superman, Flash, and Wonder Woman',
      'Dodges gunfire and fights for 28 hours straight without rest',
    ],
    weaknesses: [
      'Biologically human without specialized mech suits (Hellbat/Justice Buster)',
      'Outmatched in raw stats during unprepared random encounters against superhumans',
    ],
  },
  {
    id: 'spider-man',
    name: 'Spider-Man',
    aliases: ['spiderman', 'peter parker', 'spidey'],
    universe: 'Marvel Comics',
    title: 'The Amazing Wall-Crawler',
    tier: 'Superhuman',
    powerRating: 520,
    accent: '#ef4444',
    monogram: 'SP',
    archetype: 'speedster',
    stats: {
      strength: 74,
      speed: 82,
      durability: 72,
      battleIQ: 91,
      abilities: 81,
      combatSkill: 84,
    },
    weapons: ['Web-Shooters', 'Spider-Sense', 'Way of the Spider Martial Art'],
    signatureFeats: [
      'Lifted the Daily Bugle support beam and stopped a speeding train',
      'Spider-Sense grants near-precognitive dodging against light-speed lasers',
      'Genius-level improviser who builds counters on the fly',
    ],
    weaknesses: [
      'Habitually pulls his punches to avoid killing',
      'Vulnerable to overwhelming area-of-effect attacks that bypass agility',
    ],
  },
  {
    id: 'wolverine',
    name: 'Wolverine',
    universe: 'Marvel Comics',
    title: 'Weapon X',
    tier: 'Superhuman',
    powerRating: 510,
    accent: '#facc15',
    monogram: 'WV',
    archetype: 'brawler',
    stats: {
      strength: 68,
      speed: 73,
      durability: 92,
      battleIQ: 82,
      abilities: 80,
      combatSkill: 95,
    },
    weapons: ['Adamantium Claws', 'Adamantium Skeleton', 'Mutant Healing Factor'],
    signatureFeats: [
      'Claws have pierced the Hulk and Thanos',
      'Regenerated from a single drop of blood and survived nuclear fire',
      'Over a century of samurai, covert ops, and warfront combat mastery',
    ],
    weaknesses: [
      'Extreme magnetism immobilizes his adamantium skeleton',
      'Can be incapacitated by drowning or total molecular incineration',
    ],
  },
  {
    id: 'dante',
    name: 'Dante',
    universe: 'Devil May Cry',
    title: 'Legendary Devil Hunter',
    tier: 'Cosmic',
    powerRating: 850,
    accent: '#dc2626',
    monogram: 'DN',
    archetype: 'speedster',
    stats: {
      strength: 91,
      speed: 93,
      durability: 91,
      battleIQ: 86,
      abilities: 94,
      combatSkill: 95,
    },
    weapons: ['Devil Sword Dante', 'Ebony & Ivory', 'Sin Devil Trigger', 'Royal Guard'],
    signatureFeats: [
      'Royal Guard blocks and reflects attacks from demon kings',
      'Moved fast enough to carve thousands of raindrops out of the air',
      'Shrugs off being impaled through the chest as a minor inconvenience',
    ],
    weaknesses: [
      'Playful, cocky attitude can delay him going all-out',
      'Relies on demonic energy reserves for Sin Devil Trigger',
    ],
  },
  {
    id: 'master-chief',
    name: 'Master Chief',
    aliases: ['john-117', 'spartan 117', 'chief'],
    universe: 'Halo',
    title: 'SPARTAN-117',
    tier: 'Superhuman',
    powerRating: 450,
    accent: '#22c55e',
    monogram: 'MC',
    archetype: 'marksman',
    stats: {
      strength: 69,
      speed: 72,
      durability: 78,
      battleIQ: 91,
      abilities: 74,
      combatSkill: 92,
    },
    weapons: ['MJOLNIR Gen 3 Armor', 'Energy Sword', 'Spartan Laser', 'Cortana / Weapon AI'],
    signatureFeats: [
      'Survived orbital re-entry from space using a piece of hull plating',
      'Slapped an anti-tank missile out of mid-air',
      'Decades of tactical warfare against Covenant and Flood empires',
    ],
    weaknesses: [
      'Energy shields require brief recharge window when depleted',
      'Ground-bound compared to high-tier flyers',
    ],
  },
  {
    id: 'solid-snake',
    name: 'Solid Snake',
    universe: 'Metal Gear',
    title: 'The Man Who Makes the Impossible Possible',
    tier: 'Peak Human',
    powerRating: 310,
    accent: '#64748b',
    monogram: 'SS',
    archetype: 'tactician',
    stats: {
      strength: 54,
      speed: 60,
      durability: 62,
      battleIQ: 95,
      abilities: 66,
      combatSkill: 94,
    },
    weapons: ['SOCOM Mk23', 'CQC Mastery', 'Stinger Missile', 'OctoCamo'],
    signatureFeats: [
      'Single-handedly destroyed multiple nuclear-equipped Metal Gears',
      'Defeated superhuman FOXHOUND operatives including Gray Fox and Psycho Mantis',
      'Survived a microwave corridor that would vaporize ordinary soldiers',
    ],
    weaknesses: [
      'Peak human physicals; relies on stealth, grit, and weaponry',
      'Accelerated aging reduces long-term stamina',
    ],
  },
  {
    id: 'john-wick',
    name: 'John Wick',
    universe: 'John Wick',
    title: 'Baba Yaga',
    tier: 'Peak Human',
    powerRating: 260,
    accent: '#cbd5e1',
    monogram: 'JW',
    archetype: 'marksman',
    stats: {
      strength: 48,
      speed: 55,
      durability: 58,
      battleIQ: 88,
      abilities: 54,
      combatSkill: 93,
    },
    weapons: ['Tactical Firearms (Gun-Fu)', 'Bulletproof Suit', 'Improvised Weapons', 'Judo / BJJ'],
    signatureFeats: [
      'Eliminated hundreds of elite High Table assassins over a single week',
      'Turns pencils, books, and horses into lethal battlefield instruments',
      'Survived multiple car impacts, gunshot wounds, and a rooftop fall',
    ],
    weaknesses: [
      'Strictly human physiology — no superhuman armor or powers',
      'Relies on ammunition and close-to-mid-range engagement',
    ],
  },
  {
    id: 'levi',
    name: 'Levi Ackerman',
    universe: 'Attack on Titan',
    title: 'Humanity’s Strongest Soldier',
    tier: 'Peak Human',
    powerRating: 360,
    accent: '#10b981',
    monogram: 'LV',
    archetype: 'speedster',
    stats: {
      strength: 62,
      speed: 76,
      durability: 60,
      battleIQ: 88,
      abilities: 64,
      combatSkill: 96,
    },
    weapons: ['ODM Gear', 'Ultrahard Steel Blades', 'Thunder Spears', 'Ackerman Awakening'],
    signatureFeats: [
      'Shredded the Beast Titan in seconds before Zeke could react',
      'Dodged close-range shotgun and pistol fire from Kenny’s squad',
      'Channels generations of combat instincts via Ackerman lineage',
    ],
    weaknesses: [
      'ODM gear requires anchor points and finite gas/blades',
      'Human durability without body armor',
    ],
  },
  {
    id: 'achilles',
    name: 'Achilles',
    universe: 'Greek Mythology',
    title: 'Champion of Troy',
    tier: 'Superhuman',
    powerRating: 430,
    accent: '#d97706',
    monogram: 'AC',
    archetype: 'brawler',
    stats: {
      strength: 71,
      speed: 74,
      durability: 88,
      battleIQ: 76,
      abilities: 72,
      combatSkill: 95,
    },
    weapons: ['Pelias Ash Spear', 'Hephaestus-Forged Shield', 'Styx Invulnerability'],
    signatureFeats: [
      'Dipped in the River Styx, rendering his body impervious to mortal blades',
      'Fought the river god Scamander single-handedly',
      'Defeated Troy’s greatest champion Hector in single combat',
    ],
    weaknesses: [
      'Unprotected heel is a fatal weak point if discovered',
      'Fierce temper can override tactical caution',
    ],
  },
  {
    id: 'spartan',
    name: 'Spartan Hoplite',
    universe: 'Historical Warrior',
    title: '300 of Thermopylae',
    tier: 'Mortal',
    powerRating: 185,
    accent: '#b45309',
    monogram: 'SP',
    archetype: 'juggernaut',
    stats: {
      strength: 46,
      speed: 44,
      durability: 52,
      battleIQ: 80,
      abilities: 34,
      combatSkill: 88,
    },
    weapons: ['Dory 8ft Spear', 'Bronze Aspis Shield', 'Xiphos Short Sword', 'Corinthian Armor'],
    signatureFeats: [
      'Trained from age 7 in the brutal Agoge military system',
      'Aspis shield doubles as a bone-crushing blunt weapon',
      'Unbreakable discipline and close-quarters phalanx mastery',
    ],
    weaknesses: [
      'Heavy bronze armor restricts long-distance sprinting',
      'Zero ranged firepower beyond thrown spears',
    ],
  },
  {
    id: 'samurai',
    name: 'Feudal Samurai',
    universe: 'Historical Warrior',
    title: 'Master of Bushido',
    tier: 'Mortal',
    powerRating: 190,
    accent: '#be123c',
    monogram: 'SM',
    archetype: 'speedster',
    stats: {
      strength: 44,
      speed: 50,
      durability: 48,
      battleIQ: 82,
      abilities: 38,
      combatSkill: 91,
    },
    weapons: ['Katana', 'Yumi Longbow', 'Naginata Polearm', 'Lamellar O-Yoroi Armor'],
    signatureFeats: [
      'Razor-sharp folded steel katana excels at rapid draw-strikes',
      'Versatile across ranged archery, polearms, and dueling',
      'Lifetime dedication to precision swordsmanship and composure',
    ],
    weaknesses: [
      'Katana struggles against heavy plate or thick bronze shields',
      'Armor prioritizes mobility over full-body impact absorption',
    ],
  },
  {
    id: 'viking',
    name: 'Viking Berserker',
    universe: 'Historical Warrior',
    title: 'Fury of the North',
    tier: 'Mortal',
    powerRating: 182,
    accent: '#0284c7',
    monogram: 'VK',
    archetype: 'brawler',
    stats: {
      strength: 52,
      speed: 45,
      durability: 54,
      battleIQ: 68,
      abilities: 36,
      combatSkill: 82,
    },
    weapons: ['Dane Axe', 'Ulfberht Sword', 'Round Shield', 'Chainmail Hauberk'],
    signatureFeats: [
      'Two-handed Dane Axe delivers devastating armor-cleaving leverage',
      'Berserker trance grants high pain tolerance in brutal melee',
      'Fierce shock-troop momentum breaks enemy formations',
    ],
    weaknesses: [
      'Reckless aggression leaves openings for disciplined counter-strikers',
      'Lighter limb protection than hoplites or knights',
    ],
  },
];

const mergedBase = [...CORE_FIGHTERS, ...EXTRA_FIGHTERS, ...PRECACHED_FIGHTERS];
const seenIds = new Set<string>();
const seenNames = new Set<string>();
export const FIGHTERS: Fighter[] = mergedBase
  .filter((f) => {
    const norm = normalizeFighterKey(f.name);
    if (seenIds.has(f.id) || seenNames.has(norm)) return false;
    seenIds.add(f.id);
    seenNames.add(norm);
    return true;
  })
  .map((f) => ({
    ...f,
    imageUrl: f.imageUrl || FIGHTER_IMAGES[f.id] || FIGHTER_IMAGES[normalizeFighterKey(f.name)],
  }));

export function normalizeFighterKey(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export function parseSeriesHint(query: string): { baseName: string; seriesHint?: string } {
  const trimmed = query.trim();
  // Match "Altair (Re:Creators)"
  const paren = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (paren) {
    return { baseName: paren[1].trim(), seriesHint: normalizeFighterKey(paren[2]) };
  }
  // Match "Altair from Re:Creators"
  const fromMatch = trimmed.match(/^(.+?)\s+from\s+(.+)$/i);
  if (fromMatch) {
    return { baseName: fromMatch[1].trim(), seriesHint: normalizeFighterKey(fromMatch[2]) };
  }
  return { baseName: trimmed };
}

function matchesSeriesHint(f: Fighter, seriesHint: string): boolean {
  const haystack = normalizeFighterKey(
    `${f.universe} ${f.name} ${f.title} ${(f.aliases ?? []).join(' ')}`
  );
  return haystack.includes(seriesHint);
}

export function findFighterByName(query: string, extraFighters: Fighter[] = []): Fighter | undefined {
  const norm = normalizeFighterKey(query);
  if (!norm) return undefined;

  const { baseName, seriesHint } = parseSeriesHint(query);
  const normBase = normalizeFighterKey(baseName);

  const rawAll = [...extraFighters, ...FIGHTERS];
  // If user specified a series (e.g. "Altair from Re:Creators"), only match fighters from that series
  const all = seriesHint
    ? rawAll.filter((f) => matchesSeriesHint(f, seriesHint))
    : rawAll;

  if (all.length === 0) return undefined;

  // 1. Exact match on full query or base name / id / alias
  const exact = all.find(
    (f) =>
      normalizeFighterKey(f.name) === norm ||
      normalizeFighterKey(f.name) === normBase ||
      normalizeFighterKey(f.id) === norm ||
      (f.aliases ?? []).some(
        (al) => normalizeFighterKey(al) === norm || normalizeFighterKey(al) === normBase
      )
  );
  if (exact) return exact;

  // 2. Substring match on name or alias (for queries >= 3 chars)
  const searchKey = seriesHint ? normBase : norm;
  if (searchKey.length >= 3) {
    const partial = all.find(
      (f) =>
        normalizeFighterKey(f.name).includes(searchKey) ||
        (f.aliases ?? []).some((al) => normalizeFighterKey(al).includes(searchKey))
    );
    if (partial) return partial;
  }

  // 3. Fuzzy typo tolerance (Levenshtein distance <= 1 for short names, <= 2 for longer names)
  if (searchKey.length >= 4) {
    const maxDist = searchKey.length >= 7 ? 2 : 1;
    let best: { fighter: Fighter; dist: number } | undefined;
    for (const f of all) {
      const candidates = [f.name, ...(f.aliases ?? [])];
      for (const cand of candidates) {
        const d = levenshtein(searchKey, normalizeFighterKey(cand));
        if (d <= maxDist && (!best || d < best.dist)) {
          best = { fighter: f, dist: d };
        }
      }
    }
    if (best) return best.fighter;
  }

  return undefined;
}
