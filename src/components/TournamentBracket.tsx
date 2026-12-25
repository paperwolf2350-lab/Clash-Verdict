import React, { useMemo, useState } from 'react';
import {
  Dices,
  ExternalLink,
  Play,
  RotateCcw,
  Shuffle,
  Trophy,
} from 'lucide-react';
import {
  BATTLE_CONDITIONS,
  BattleCondition,
  Fighter,
  FightResult,
} from '../types';
import { findFighterByName } from '../data/fighters';
import { simulateMatchup } from '../engine/simulator';

interface TournamentBracketProps {
  allFighters: Fighter[];
  condition: BattleCondition;
  onChangeCondition: (cond: BattleCondition) => void;
  onInspectMatch: (nameA: string, nameB: string, cond: BattleCondition) => void;
  onRecordFinal?: (result: FightResult) => void;
}

interface BracketSlot {
  fighterA?: Fighter;
  fighterB?: Fighter;
  result?: FightResult;
}

const PRESET_BRACKETS: Array<{ label: string; names: string[] }> = [
  {
    label: 'Cosmic Titans',
    names: [
      'Superman',
      'Son Goku',
      'Saitama',
      'Thor Odinson',
      'Thanos',
      'Sun Wukong',
      'Sephiroth',
      'The Flash',
    ],
  },
  {
    label: 'Anime All-Stars',
    names: [
      'Son Goku',
      'Naruto Uzumaki',
      'Monkey D. Luffy',
      'Ichigo Kurosaki',
      'Satoru Gojo',
      'Ryomen Sukuna',
      'Sasuke Uchiha',
      'Vegeta',
    ],
  },
  {
    label: 'Peak Tacticians',
    names: [
      'Batman',
      'Captain America',
      'Solid Snake',
      'John Wick',
      'Geralt of Rivia',
      'Levi Ackerman',
      'Daredevil',
      'Deathstroke',
    ],
  },
  {
    label: 'Deadliest Warriors',
    names: [
      'Spartan Hoplite',
      'Feudal Samurai',
      'Viking Berserker',
      'Feudal Ninja',
      'Medieval Knight',
      'Roman Gladiator',
      'Achilles',
      'Predator (Yautja)',
    ],
  },
];

function resolveSeeds(names: string[], allFighters: Fighter[]): Fighter[] {
  const picked: Fighter[] = [];
  const used = new Set<string>();
  for (const name of names) {
    const f = findFighterByName(name, allFighters);
    if (f && !used.has(f.id)) {
      picked.push(f);
      used.add(f.id);
    }
  }
  for (const f of allFighters) {
    if (picked.length >= 8) break;
    if (!used.has(f.id)) {
      picked.push(f);
      used.add(f.id);
    }
  }
  return picked.slice(0, 8);
}

function sampleRandom8(pool: Fighter[]): Fighter[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 8);
}

export const TournamentBracket: React.FC<TournamentBracketProps> = ({
  allFighters,
  condition,
  onChangeCondition,
  onInspectMatch,
  onRecordFinal,
}) => {
  const [seeds, setSeeds] = useState<Fighter[]>(() =>
    resolveSeeds(PRESET_BRACKETS[0].names, allFighters)
  );
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [qf, setQf] = useState<BracketSlot[]>([{}, {}, {}, {}]);
  const [sf, setSf] = useState<BracketSlot[]>([{}, {}]);
  const [finalSlot, setFinalSlot] = useState<BracketSlot>({});

  const champion = finalSlot.result
    ? finalSlot.result.winnerSide === 'A'
      ? finalSlot.result.fighterA
      : finalSlot.result.fighterB
    : null;

  const qfDone = qf.every((m) => Boolean(m.result));
  const sfDone = sf.every((m) => Boolean(m.result));

  const resetResults = () => {
    setQf([{}, {}, {}, {}]);
    setSf([{}, {}]);
    setFinalSlot({});
  };

  const applyPreset = (names: string[]) => {
    setSeeds(resolveSeeds(names, allFighters));
    resetResults();
  };

  const applyBalancedRandom = () => {
    const tiers: Fighter['tier'][] = ['Cosmic', 'Planetary', 'Superhuman', 'Peak Human'];
    const chosenTier = tiers[Math.floor(Math.random() * tiers.length)];
    const pool = allFighters.filter((f) => f.tier === chosenTier);
    const chosen = sampleRandom8(pool.length >= 8 ? pool : allFighters);
    setSeeds(chosen);
    resetResults();
  };

  const applyChaosRandom = () => {
    setSeeds(sampleRandom8(allFighters));
    resetResults();
  };

  const runQuarterfinals = () => {
    const nextQf: BracketSlot[] = [0, 1, 2, 3].map((i) => {
      const a = seeds[i * 2];
      const b = seeds[i * 2 + 1];
      return { fighterA: a, fighterB: b, result: simulateMatchup(a, b, condition) };
    });
    setQf(nextQf);
    setSf([{}, {}]);
    setFinalSlot({});
    return nextQf;
  };

  const runSemifinals = (currentQf: BracketSlot[] = qf) => {
    const winners = currentQf.map((m) =>
      m.result ? (m.result.winnerSide === 'A' ? m.result.fighterA : m.result.fighterB) : undefined
    );
    if (winners.some((w) => !w)) return null;
    const nextSf: BracketSlot[] = [0, 1].map((i) => {
      const a = winners[i * 2]!;
      const b = winners[i * 2 + 1]!;
      return { fighterA: a, fighterB: b, result: simulateMatchup(a, b, condition) };
    });
    setSf(nextSf);
    setFinalSlot({});
    return nextSf;
  };

  const runFinal = (currentSf: BracketSlot[] = sf) => {
    const wA = currentSf[0].result
      ? currentSf[0].result.winnerSide === 'A'
        ? currentSf[0].result.fighterA
        : currentSf[0].result.fighterB
      : undefined;
    const wB = currentSf[1].result
      ? currentSf[1].result.winnerSide === 'A'
        ? currentSf[1].result.fighterA
        : currentSf[1].result.fighterB
      : undefined;
    if (!wA || !wB) return;
    const res = simulateMatchup(wA, wB, condition);
    setFinalSlot({ fighterA: wA, fighterB: wB, result: res });
    if (onRecordFinal) onRecordFinal(res);
  };

  const runFullTournament = () => {
    const nextQf = runQuarterfinals();
    const nextSf = runSemifinals(nextQf);
    if (nextSf) runFinal(nextSf);
  };

  const runNextRound = () => {
    if (!qfDone) {
      runQuarterfinals();
    } else if (!sfDone) {
      runSemifinals();
    } else if (!finalSlot.result) {
      runFinal();
    } else {
      resetResults();
    }
  };

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allFighters
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          f.universe.toLowerCase().includes(q) ||
          (f.aliases ?? []).some((al) => al.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [searchQuery, allFighters]);

  const renderMatchBox = (
    title: string,
    slot: BracketSlot,
    fallbackA?: Fighter,
    fallbackB?: Fighter,
    seedIdxA?: number,
    seedIdxB?: number
  ) => {
    const fA = slot.fighterA ?? fallbackA;
    const fB = slot.fighterB ?? fallbackB;
    const res = slot.result;

    return (
      <div className={`bracket-match ${res ? 'completed' : ''}`}>
        <div className="bracket-match-head">
          <span>{title}</span>
          {res && (
            <button
              type="button"
              className="bracket-inspect-btn"
              onClick={() => onInspectMatch(res.fighterA.name, res.fighterB.name, condition)}
            >
              Inspect <ExternalLink size={11} />
            </button>
          )}
        </div>

        {[
          { f: fA, side: 'A' as const, wins: res?.simWinsA, seedIdx: seedIdxA },
          { f: fB, side: 'B' as const, wins: res?.simWinsB, seedIdx: seedIdxB },
        ].map(({ f, side, wins, seedIdx }) => {
          const isWinner = res && res.winnerSide === side;
          const isLoser = res && res.winnerSide !== side;
          return (
            <div
              key={side}
              className={`bracket-row ${isWinner ? 'winner' : ''} ${isLoser ? 'loser' : ''}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                {seedIdx !== undefined && (
                  <span className="seed-num">#{seedIdx + 1}</span>
                )}
                {f ? (
                  <button
                    type="button"
                    className="bracket-fighter-btn"
                    disabled={seedIdx === undefined}
                    title={seedIdx !== undefined ? 'Click to change seed' : undefined}
                    onClick={() => {
                      if (seedIdx !== undefined) {
                        setEditingIndex(seedIdx);
                        setSearchQuery('');
                      }
                    }}
                  >
                    <span className="bracket-fighter-name">{f.name}</span>
                    <span className="bracket-fighter-tier">{f.tier}</span>
                  </button>
                ) : (
                  <span style={{ color: '#475569', fontSize: '0.82rem' }}>TBD</span>
                )}
              </div>
              <span className="bracket-score">
                {wins !== undefined ? wins : f ? `PWR ${f.powerRating}` : '—'}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <section className="hud-panel">
      <div className="panel-header" style={{ flexWrap: 'wrap' }}>
        <h2 className="panel-title">
          <Trophy size={17} color="#f5b700" />
          8-Fighter Knockout Tournament (7,000 Total Simulations)
        </h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={applyBalancedRandom}>
            <Shuffle size={14} />
            Balanced Random 8
          </button>
          <button type="button" className="btn" onClick={applyChaosRandom}>
            <Dices size={14} />
            Chaos Random 8
          </button>
          <button type="button" className="btn" onClick={resetResults}>
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </div>

      {/* Preset Brackets */}
      <div className="presets-row" style={{ marginTop: 0, marginBottom: 14 }}>
        <span className="presets-label">Preset Brackets:</span>
        {PRESET_BRACKETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className="preset-chip"
            onClick={() => applyPreset(p.names)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Conditions & Action Buttons */}
      <div className="controls-bar" style={{ marginTop: 0, paddingTop: 12, marginBottom: 20 }}>
        <div className="condition-pills">
          {(Object.keys(BATTLE_CONDITIONS) as BattleCondition[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`condition-pill ${condition === key ? 'active' : ''}`}
              onClick={() => {
                onChangeCondition(key);
                resetResults();
              }}
            >
              {BATTLE_CONDITIONS[key].label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={runNextRound}>
            <Play size={14} />
            {!qfDone
              ? 'Sim Quarterfinals'
              : !sfDone
                ? 'Sim Semifinals'
                : !finalSlot.result
                  ? 'Sim Grand Final'
                  : 'Clear & Re-Run'}
          </button>
          <button type="button" className="btn btn-primary" onClick={runFullTournament}>
            <Trophy size={16} />
            RUN FULL BRACKET
          </button>
        </div>
      </div>

      {/* Champion Banner */}
      {champion && finalSlot.result && (
        <div className="champion-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="champion-trophy">
              <Trophy size={26} color="#f5b700" />
            </div>
            <div>
              <div className="verdict-kicker" style={{ marginBottom: 2 }}>
                TOURNAMENT CHAMPION • {BATTLE_CONDITIONS[condition].badge}
              </div>
              <div
                style={{
                  fontFamily: 'Chakra Petch, sans-serif',
                  fontSize: '1.65rem',
                  fontWeight: 700,
                  color: '#fde047',
                  textTransform: 'uppercase',
                }}
              >
                {champion.name}
              </div>
              <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
                {champion.universe} • {champion.title} — Won the Final{' '}
                {Math.max(finalSlot.result.simWinsA, finalSlot.result.simWinsB)}–
                {Math.min(finalSlot.result.simWinsA, finalSlot.result.simWinsB)} (
                {finalSlot.result.winProbability}%)
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ai-active"
            onClick={() =>
              onInspectMatch(
                finalSlot.result!.fighterA.name,
                finalSlot.result!.fighterB.name,
                condition
              )
            }
          >
            Inspect Championship Final <ExternalLink size={14} />
          </button>
        </div>
      )}

      {/* 3-Column Bracket Tree */}
      <div className="bracket-tree">
        <div className="bracket-col">
          <div className="bracket-col-title">QUARTERFINALS (Click any seed to swap)</div>
          {renderMatchBox('QF 1', qf[0], seeds[0], seeds[1], 0, 1)}
          {renderMatchBox('QF 2', qf[1], seeds[2], seeds[3], 2, 3)}
          {renderMatchBox('QF 3', qf[2], seeds[4], seeds[5], 4, 5)}
          {renderMatchBox('QF 4', qf[3], seeds[6], seeds[7], 6, 7)}
        </div>

        <div className="bracket-col bracket-col-center">
          <div className="bracket-col-title">SEMIFINALS</div>
          {renderMatchBox('SEMI 1', sf[0])}
          {renderMatchBox('SEMI 2', sf[1])}
        </div>

        <div className="bracket-col bracket-col-center">
          <div className="bracket-col-title">CHAMPIONSHIP FINAL</div>
          {renderMatchBox('GRAND FINAL', finalSlot)}
        </div>
      </div>

      {/* Inline Seed Picker Modal */}
      {editingIndex !== null && (
        <div className="modal-backdrop" onClick={() => setEditingIndex(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Select Seed #{editingIndex + 1}</div>
            <p className="modal-sub">
              Search across all {allFighters.length} fighters (supports nicknames &amp; series).
            </p>
            <input
              autoFocus
              className="form-input"
              style={{ width: '100%', marginBottom: 12 }}
              placeholder="Search fighter (e.g. Ben 10, Godzilla, Sasuke)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
              {filteredSearch.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className="autocomplete-item"
                  style={{ borderRadius: 8, border: '1px solid rgba(148,163,184,0.14)' }}
                  onClick={() => {
                    setSeeds((prev) => {
                      const next = [...prev];
                      next[editingIndex] = f;
                      return next;
                    });
                    resetResults();
                    setEditingIndex(null);
                  }}
                >
                  <div>
                    <div className="autocomplete-name">{f.name}</div>
                    <div className="autocomplete-meta">
                      {f.universe} • PWR {f.powerRating}
                    </div>
                  </div>
                  <span className="tier-pill">{f.tier}</span>
                </button>
              ))}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setEditingIndex(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
