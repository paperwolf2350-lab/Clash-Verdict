import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Flame,
  Gamepad2,
  HelpCircle,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import { BattleCondition, Fighter, FightResult, STAT_META, StatKey } from '../types';
import { computeExpectedWinProb, simulateMatchup } from '../engine/simulator';
import { FighterAvatar } from './FighterAvatar';

interface QuizModesProps {
  allFighters: Fighter[];
  onInspectMatch: (nameA: string, nameB: string, cond: BattleCondition) => void;
}

const LS_WWW_BEST = 'clash_verdict_quiz_www_best';
const LS_HL_BEST = 'clash_verdict_quiz_hl_best';

type HigherLowerMetric = 'powerRating' | StatKey;

const METRIC_LABELS: Record<HigherLowerMetric, string> = {
  powerRating: 'Power Rating',
  strength: STAT_META.strength.label,
  speed: STAT_META.speed.label,
  durability: STAT_META.durability.label,
  battleIQ: STAT_META.battleIQ.label,
  abilities: STAT_META.abilities.label,
  combatSkill: STAT_META.combatSkill.label,
};

function getMetricValue(f: Fighter, metric: HigherLowerMetric): number {
  return metric === 'powerRating' ? f.powerRating : f.stats[metric];
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Picks two evenly matched fighters (projected win rate 53%–68%) for a fun, fair "Who Would Win?" round.
 */
function pickCloseMatchup(pool: Fighter[], excludeIds: Set<string> = new Set()): [Fighter, Fighter] {
  const candidates = pool.filter((f) => !excludeIds.has(f.id));
  const list = candidates.length >= 2 ? candidates : pool;

  for (let attempt = 0; attempt < 30; attempt++) {
    const a = pickRandom(list);
    // Find opponents close in expected win rate (53%–68% either way — close enough to debate, clear enough to have a real winner)
    const closeOpps = list.filter((b) => {
      if (b.id === a.id) return false;
      const p = computeExpectedWinProb(a, b, 'standard') * 100;
      const dist = Math.abs(p - 50);
      return dist >= 3 && dist <= 18;
    });

    if (closeOpps.length > 0) {
      // Prefer cross-universe matchups
      const cross = closeOpps.filter(
        (b) => b.universe.toLowerCase() !== a.universe.toLowerCase()
      );
      const b = pickRandom(cross.length > 0 ? cross : closeOpps);
      return [a, b];
    }
  }

  // Fallback: any two distinct fighters
  const a = pickRandom(list);
  const b = pickRandom(list.filter((f) => f.id !== a.id)) ?? list[0];
  return [a, b];
}

/**
 * Picks a challenger for Higher or Lower with a different metric value (never an unfair tie!)
 * and prefers challengers within a fun, challenging range.
 */
function pickHigherLowerOpponent(
  anchor: Fighter,
  pool: Fighter[],
  metric: HigherLowerMetric,
  recentIds: Set<string>
): Fighter {
  const anchorVal = getMetricValue(anchor, metric);
  const valid = pool.filter(
    (f) => f.id !== anchor.id && !recentIds.has(f.id) && getMetricValue(f, metric) !== anchorVal
  );
  const fallbackValid =
    valid.length > 0
      ? valid
      : pool.filter((f) => f.id !== anchor.id && getMetricValue(f, metric) !== anchorVal);

  const range = metric === 'powerRating' ? 220 : 22;
  const spicy = fallbackValid.filter(
    (f) => Math.abs(getMetricValue(f, metric) - anchorVal) <= range
  );

  // 75% of the time pick from the spicy close band; 25% pick anywhere for surprise swings
  if (spicy.length > 0 && Math.random() < 0.78) {
    return pickRandom(spicy);
  }
  return pickRandom(fallbackValid.length > 0 ? fallbackValid : pool);
}

export const QuizModes: React.FC<QuizModesProps> = ({ allFighters, onInspectMatch }) => {
  const [subMode, setSubMode] = useState<'www' | 'hl'>('www');

  // === WHO WOULD WIN STATE ===
  const [wwwPair, setWwwPair] = useState<[Fighter, Fighter]>(() =>
    pickCloseMatchup(allFighters)
  );
  const [wwwGuess, setWwwGuess] = useState<'A' | 'B' | null>(null);
  const [wwwResult, setWwwResult] = useState<FightResult | null>(null);
  const [wwwStreak, setWwwStreak] = useState(0);
  const [wwwBest, setWwwBest] = useState<number>(
    () => Number(localStorage.getItem(LS_WWW_BEST) || 0)
  );
  const [wwwTotalCorrect, setWwwTotalCorrect] = useState(0);
  const [wwwTotalPlayed, setWwwTotalPlayed] = useState(0);

  // === HIGHER OR LOWER STATE ===
  const [hlMetric, setHlMetric] = useState<HigherLowerMetric>('powerRating');
  const [hlAnchor, setHlAnchor] = useState<Fighter>(() => pickRandom(allFighters));
  const [hlChallenger, setHlChallenger] = useState<Fighter>(() =>
    pickHigherLowerOpponent(hlAnchor, allFighters, 'powerRating', new Set())
  );
  const [hlRecentIds, setHlRecentIds] = useState<Set<string>>(() => new Set([hlAnchor.id]));
  const [hlGuess, setHlGuess] = useState<'higher' | 'lower' | null>(null);
  const [hlCorrect, setHlCorrect] = useState<boolean | null>(null);
  const [hlStreak, setHlStreak] = useState(0);
  const [hlBest, setHlBest] = useState<number>(
    () => Number(localStorage.getItem(LS_HL_BEST) || 0)
  );

  const wwwIsCorrect =
    wwwGuess !== null && wwwResult !== null && wwwResult.winnerSide === wwwGuess;

  // Handlers: Who Would Win
  const handleWwwPick = (side: 'A' | 'B') => {
    if (wwwGuess !== null) return;
    const sim = simulateMatchup(wwwPair[0], wwwPair[1], 'standard');
    setWwwGuess(side);
    setWwwResult(sim);
    setWwwTotalPlayed((n) => n + 1);

    if (sim.winnerSide === side) {
      setWwwTotalCorrect((n) => n + 1);
      setWwwStreak((prev) => {
        const next = prev + 1;
        if (next > wwwBest) {
          setWwwBest(next);
          localStorage.setItem(LS_WWW_BEST, String(next));
        }
        return next;
      });
    } else {
      setWwwStreak(0);
    }
  };

  const handleWwwNext = () => {
    const exclude = new Set([wwwPair[0].id, wwwPair[1].id]);
    setWwwPair(pickCloseMatchup(allFighters, exclude));
    setWwwGuess(null);
    setWwwResult(null);
  };

  // Handlers: Higher or Lower
  const anchorVal = useMemo(() => getMetricValue(hlAnchor, hlMetric), [hlAnchor, hlMetric]);
  const challengerVal = useMemo(
    () => getMetricValue(hlChallenger, hlMetric),
    [hlChallenger, hlMetric]
  );

  const handleHlPick = (choice: 'higher' | 'lower') => {
    if (hlGuess !== null) return;
    const isActuallyHigher = challengerVal > anchorVal;
    const correct =
      (choice === 'higher' && isActuallyHigher) || (choice === 'lower' && !isActuallyHigher);

    setHlGuess(choice);
    setHlCorrect(correct);

    if (correct) {
      setHlStreak((prev) => {
        const next = prev + 1;
        if (next > hlBest) {
          setHlBest(next);
          localStorage.setItem(LS_HL_BEST, String(next));
        }
        return next;
      });
    }
  };

  const handleHlAdvance = () => {
    if (hlCorrect) {
      // Challenger becomes the new Anchor!
      const nextAnchor = hlChallenger;
      const nextRecent = new Set(hlRecentIds);
      nextRecent.add(nextAnchor.id);
      if (nextRecent.size > 40) nextRecent.clear();
      const nextChallenger = pickHigherLowerOpponent(nextAnchor, allFighters, hlMetric, nextRecent);
      setHlAnchor(nextAnchor);
      setHlChallenger(nextChallenger);
      setHlRecentIds(nextRecent);
      setHlGuess(null);
      setHlCorrect(null);
    } else {
      // Game over -> restart fresh run
      const freshAnchor = pickRandom(allFighters);
      const freshChallenger = pickHigherLowerOpponent(
        freshAnchor,
        allFighters,
        hlMetric,
        new Set([freshAnchor.id])
      );
      setHlAnchor(freshAnchor);
      setHlChallenger(freshChallenger);
      setHlRecentIds(new Set([freshAnchor.id]));
      setHlStreak(0);
      setHlGuess(null);
      setHlCorrect(null);
    }
  };

  const handleChangeHlMetric = (metric: HigherLowerMetric) => {
    setHlMetric(metric);
    const freshAnchor = pickRandom(allFighters);
    const freshChallenger = pickHigherLowerOpponent(
      freshAnchor,
      allFighters,
      metric,
      new Set([freshAnchor.id])
    );
    setHlAnchor(freshAnchor);
    setHlChallenger(freshChallenger);
    setHlRecentIds(new Set([freshAnchor.id]));
    setHlStreak(0);
    setHlGuess(null);
    setHlCorrect(null);
  };

  return (
    <section className="hud-panel">
      {/* Quiz Sub-Mode Header */}
      <div className="panel-header" style={{ flexWrap: 'wrap' }}>
        <div className="results-tabs" role="tablist" aria-label="Quiz Games">
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'www'}
            className={`results-tab ${subMode === 'www' ? 'active' : ''}`}
            onClick={() => setSubMode('www')}
          >
            <HelpCircle size={16} />
            Who Would Win?
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === 'hl'}
            className={`results-tab ${subMode === 'hl' ? 'active' : ''}`}
            onClick={() => setSubMode('hl')}
          >
            <Gamepad2 size={16} />
            Higher or Lower
          </button>
        </div>

        {/* Scoreboard */}
        <div className="quiz-scoreboard">
          <div className="quiz-score-pill">
            <Flame size={14} color="#f5b700" />
            <span>
              STREAK: <strong>{subMode === 'www' ? wwwStreak : hlStreak}</strong>
            </span>
          </div>
          <div className="quiz-score-pill">
            <Trophy size={14} color="#00d4ff" />
            <span>
              BEST: <strong>{subMode === 'www' ? wwwBest : hlBest}</strong>
            </span>
          </div>
          {subMode === 'www' && wwwTotalPlayed > 0 && (
            <div className="quiz-score-pill">
              <span>
                ACC:{' '}
                <strong>{Math.round((wwwTotalCorrect / wwwTotalPlayed) * 100)}%</strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* === MODE 1: WHO WOULD WIN? === */}
      {subMode === 'www' ? (
        <div className="quiz-stage">
          <p className="quiz-prompt">
            Two closely matched fighters enter the arena — stats are hidden.{' '}
            <strong>Pick who wins the 1,000-bout simulation!</strong>
          </p>

          <div className="quiz-cards-grid">
            {([0, 1] as const).map((idx) => {
              const side = idx === 0 ? 'A' : 'B';
              const fighter = wwwPair[idx];
              const accent = side === 'A' ? '#00d4ff' : '#ff2e55';
              const revealed = wwwResult !== null;
              const isWinner = revealed && wwwResult.winnerSide === side;
              const isPicked = wwwGuess === side;
              const wins = revealed
                ? side === 'A'
                  ? wwwResult.simWinsA
                  : wwwResult.simWinsB
                : null;

              return (
                <button
                  key={fighter.id}
                  type="button"
                  disabled={revealed}
                  className={`quiz-fighter-card ${side === 'A' ? 'quiz-card-a' : 'quiz-card-b'} ${
                    revealed ? (isWinner ? 'quiz-winner' : 'quiz-loser') : 'quiz-clickable'
                  } ${isPicked ? 'quiz-picked' : ''}`}
                  onClick={() => handleWwwPick(side)}
                >
                  <div className="corner-label" style={{ width: '100%' }}>
                    <span style={{ color: accent }}>
                      {side === 'A' ? 'CORNER A' : 'CORNER B'}
                    </span>
                    <span style={{ color: '#64748b' }}>
                      {revealed ? `${fighter.tier} • PWR ${fighter.powerRating}` : 'STATS HIDDEN'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%' }}>
                    <FighterAvatar fighter={fighter} size={64} accentColor={accent} />
                    <div>
                      <div className="quiz-fighter-name">{fighter.name}</div>
                      <div className="quiz-fighter-meta">
                        {fighter.universe} • {fighter.title}
                      </div>
                    </div>
                  </div>

                  <div className="weapon-tags" style={{ marginTop: 8 }}>
                    {fighter.weapons.slice(0, 3).map((w, i) => (
                      <span key={i} className="weapon-tag">
                        {w}
                      </span>
                    ))}
                  </div>

                  {revealed ? (
                    <div className="quiz-reveal-stat" style={{ color: accent }}>
                      {wins} / 1,000 WINS ({((wins! / 1000) * 100).toFixed(1)}%)
                    </div>
                  ) : (
                    <div className="quiz-pick-cta" style={{ borderColor: `${accent}55`, color: accent }}>
                      PICK {fighter.name.toUpperCase()}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {wwwResult && (
            <div className={`quiz-feedback ${wwwIsCorrect ? 'correct' : 'wrong'}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {wwwIsCorrect ? (
                  <CheckCircle2 size={24} color="#22c55e" />
                ) : (
                  <XCircle size={24} color="#ff2e55" />
                )}
                <div>
                  <div
                    style={{
                      fontFamily: 'Chakra Petch, sans-serif',
                      fontSize: '1.15rem',
                      fontWeight: 700,
                      color: wwwIsCorrect ? '#4ade80' : '#fda4af',
                    }}
                  >
                    {wwwIsCorrect
                      ? `CORRECT! ${wwwResult.winnerName.toUpperCase()} TAKES IT (${wwwResult.winProbability}%)`
                      : `WRONG! ${wwwResult.winnerName.toUpperCase()} WINS (${wwwResult.winProbability}%)`}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#cbd5e1', marginTop: 2 }}>
                    {wwwResult.summary}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onInspectMatch(wwwPair[0].name, wwwPair[1].name, 'standard')}
                >
                  Full 1v1 <ExternalLink size={13} />
                </button>
                <button type="button" className="btn btn-primary" onClick={handleWwwNext}>
                  Next Matchup <ArrowRight size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* === MODE 2: HIGHER OR LOWER === */
        <div className="quiz-stage">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 14,
            }}
          >
            <p className="quiz-prompt" style={{ marginBottom: 0 }}>
              Is <strong>{hlChallenger.name}</strong> stronger (Higher) or weaker (Lower) than{' '}
              <strong>{hlAnchor.name}</strong> in <strong>{METRIC_LABELS[hlMetric]}</strong>?
            </p>

            <div className="condition-pills">
              {(['powerRating', 'strength', 'speed', 'battleIQ'] as HigherLowerMetric[]).map(
                (m) => (
                  <button
                    key={m}
                    type="button"
                    className={`condition-pill ${hlMetric === m ? 'active' : ''}`}
                    onClick={() => handleChangeHlMetric(m)}
                  >
                    {METRIC_LABELS[m]}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="quiz-cards-grid">
            {/* LEFT CARD: KNOWN BENCHMARK */}
            <div className="quiz-fighter-card quiz-card-a">
              <div className="corner-label" style={{ width: '100%' }}>
                <span style={{ color: '#00d4ff' }}>BENCHMARK</span>
                <span style={{ color: '#64748b' }}>{hlAnchor.tier}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%' }}>
                <FighterAvatar fighter={hlAnchor} size={64} accentColor="#00d4ff" />
                <div>
                  <div className="quiz-fighter-name">{hlAnchor.name}</div>
                  <div className="quiz-fighter-meta">
                    {hlAnchor.universe} • {hlAnchor.title}
                  </div>
                </div>
              </div>
              <div className="weapon-tags" style={{ marginTop: 8 }}>
                {hlAnchor.weapons.slice(0, 3).map((w, i) => (
                  <span key={i} className="weapon-tag">
                    {w}
                  </span>
                ))}
              </div>
              <div className="hl-big-number" style={{ color: '#00d4ff' }}>
                {anchorVal}
                <span className="hl-metric-sub">{METRIC_LABELS[hlMetric].toUpperCase()}</span>
              </div>
            </div>

            {/* RIGHT CARD: CHALLENGER (HIDDEN UNTIL PICK) */}
            <div
              className={`quiz-fighter-card quiz-card-b ${
                hlCorrect === true
                  ? 'quiz-winner'
                  : hlCorrect === false
                    ? 'quiz-loser'
                    : ''
              }`}
            >
              <div className="corner-label" style={{ width: '100%' }}>
                <span style={{ color: '#ff2e55' }}>CHALLENGER</span>
                <span style={{ color: '#64748b' }}>
                  {hlGuess ? hlChallenger.tier : 'TIER HIDDEN'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, width: '100%' }}>
                <FighterAvatar fighter={hlChallenger} size={64} accentColor="#ff2e55" />
                <div>
                  <div className="quiz-fighter-name">{hlChallenger.name}</div>
                  <div className="quiz-fighter-meta">
                    {hlChallenger.universe} • {hlChallenger.title}
                  </div>
                </div>
              </div>
              <div className="weapon-tags" style={{ marginTop: 8 }}>
                {hlChallenger.weapons.slice(0, 3).map((w, i) => (
                  <span key={i} className="weapon-tag">
                    {w}
                  </span>
                ))}
              </div>

              {hlGuess === null ? (
                <div className="hl-actions">
                  <button
                    type="button"
                    className="btn hl-btn-higher"
                    onClick={() => handleHlPick('higher')}
                  >
                    <ArrowUp size={18} />
                    HIGHER (STRONGER)
                  </button>
                  <button
                    type="button"
                    className="btn hl-btn-lower"
                    onClick={() => handleHlPick('lower')}
                  >
                    <ArrowDown size={18} />
                    LOWER (WEAKER)
                  </button>
                </div>
              ) : (
                <div
                  className="hl-big-number"
                  style={{ color: hlCorrect ? '#4ade80' : '#ff2e55' }}
                >
                  {challengerVal}
                  <span className="hl-metric-sub">{METRIC_LABELS[hlMetric].toUpperCase()}</span>
                </div>
              )}
            </div>
          </div>

          {hlGuess !== null && (
            <div className={`quiz-feedback ${hlCorrect ? 'correct' : 'wrong'}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {hlCorrect ? (
                  <CheckCircle2 size={24} color="#22c55e" />
                ) : (
                  <XCircle size={24} color="#ff2e55" />
                )}
                <div>
                  <div
                    style={{
                      fontFamily: 'Chakra Petch, sans-serif',
                      fontSize: '1.15rem',
                      fontWeight: 700,
                      color: hlCorrect ? '#4ade80' : '#fda4af',
                    }}
                  >
                    {hlCorrect
                      ? `NAILED IT! ${hlChallenger.name} (${challengerVal}) is ${
                          challengerVal > anchorVal ? 'HIGHER' : 'LOWER'
                        } than ${hlAnchor.name} (${anchorVal})`
                      : `STREAK OVER (${hlStreak})! ${hlChallenger.name} is ${challengerVal} vs ${hlAnchor.name}'s ${anchorVal}`}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#cbd5e1', marginTop: 2 }}>
                    {hlCorrect
                      ? `${hlChallenger.name} now becomes your new benchmark for round ${hlStreak + 1}.`
                      : `Best streak: ${hlBest}. Want to see who actually wins a 1v1 between them?`}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onInspectMatch(hlAnchor.name, hlChallenger.name, 'standard')}
                >
                  Sim 1v1 <ExternalLink size={13} />
                </button>
                <button type="button" className="btn btn-primary" onClick={handleHlAdvance}>
                  {hlCorrect ? (
                    <>
                      Next Round <ArrowRight size={15} />
                    </>
                  ) : (
                    <>
                      <RotateCcw size={15} /> Play Again
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
