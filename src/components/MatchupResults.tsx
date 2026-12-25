import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Flame,
  Scale,
  ShieldAlert,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import {
  BATTLE_CONDITIONS,
  Fighter,
  FightResult,
  PostFightBreakdown,
  STAT_KEYS,
  STAT_META,
} from '../types';
import { findFairOpponents } from '../engine/simulator';
import { RadarChart } from './RadarChart';
import { FighterAvatar } from './FighterAvatar';

interface MatchupResultsProps {
  result: FightResult;
  allFighters: Fighter[];
  canRequestDeepAi?: boolean;
  onRequestDeepBreakdown?: (result: FightResult) => Promise<PostFightBreakdown>;
  onSelectMatchup: (nameA: string, nameB: string) => void;
}

export const MatchupResults: React.FC<MatchupResultsProps> = ({
  result,
  allFighters,
  canRequestDeepAi = false,
  onRequestDeepBreakdown,
  onSelectMatchup,
}) => {
  const [activeTab, setActiveTab] = useState<'analytics' | 'fair-fights'>('analytics');
  const [deepBreakdown, setDeepBreakdown] = useState<PostFightBreakdown | null>(null);
  const [deepLoading, setDeepLoading] = useState(false);
  const [deepError, setDeepError] = useState<string | null>(null);

  useEffect(() => {
    setDeepBreakdown(null);
    setDeepError(null);
    setDeepLoading(false);
  }, [result.fighterA.id, result.fighterB.id, result.condition]);

  const activeBreakdown = deepBreakdown ?? result.postFightBreakdown;
  const loserName =
    result.winnerSide === 'A' ? result.fighterB.name : result.fighterA.name;

  const { fighterA, fighterB, simWinsA, simWinsB, winnerSide } = result;
  const pctA = (simWinsA / 1000) * 100;
  const pctB = (simWinsB / 1000) * 100;
  const winnerColor = winnerSide === 'A' ? '#00d4ff' : '#ff2e55';
  const isLopsided = result.winProbability >= 75;

  const fairForA = useMemo(
    () => findFairOpponents(fighterA, allFighters, result.condition, [fighterB.id], 6),
    [fighterA, fighterB.id, allFighters, result.condition]
  );

  const fairForB = useMemo(
    () => findFairOpponents(fighterB, allFighters, result.condition, [fighterA.id], 6),
    [fighterB, fighterA.id, allFighters, result.condition]
  );

  return (
    <>
      {/* 1. VERDICT & 1,000-FIGHT SIMULATION TELEMETRY */}
      <section className="hud-panel verdict-panel">
        <div className="verdict-top">
          <div>
            <div className="verdict-kicker">
              <Award size={15} />
              OFFICIAL COMBAT VERDICT • {BATTLE_CONDITIONS[result.condition].badge}
              <span
                className="tier-pill"
                style={{
                  background:
                    result.source === 'gemini-ai'
                      ? 'rgba(0, 212, 255, 0.16)'
                      : 'rgba(245, 183, 0, 0.14)',
                  color: result.source === 'gemini-ai' ? '#7dd3fc' : '#fde047',
                }}
              >
                {result.source === 'gemini-ai'
                  ? 'AI ANALYSIS'
                  : result.source === 'hybrid-cache'
                    ? 'AI SCOUTED'
                    : '1,000-SIM ENGINE'}
              </span>
            </div>
            <h2 className="verdict-winner-name" style={{ color: winnerColor }}>
              {result.winnerName} WINS
            </h2>
            <div className="verdict-headline">{result.verdictHeadline}</div>
          </div>

          <div className="prob-badge">
            <div className="prob-value" style={{ color: winnerColor }}>
              {result.winProbability}%
            </div>
            <div className="prob-label">WIN PROBABILITY</div>
          </div>
        </div>

        {/* Deadliest Warrior style 1,000-Fight Split Gauge */}
        <div className="sim-gauge-wrap">
          <div className="sim-gauge-labels">
            <span style={{ color: '#00d4ff', fontWeight: 700 }}>
              {fighterA.name.toUpperCase()} — {simWinsA} WINS ({pctA.toFixed(1)}%)
            </span>
            <span style={{ color: '#ff2e55', fontWeight: 700 }}>
              ({pctB.toFixed(1)}%) {simWinsB} WINS — {fighterB.name.toUpperCase()}
            </span>
          </div>
          <div
            className="sim-bar-track"
            role="img"
            aria-label={`1000 simulations: ${simWinsA} to ${simWinsB}`}
          >
            <div className="sim-bar-a" style={{ width: `${pctA}%` }} />
            <div className="sim-bar-midline" />
            <div className="sim-bar-b" style={{ width: `${pctB}%` }} />
          </div>
        </div>

        <p className="verdict-summary">{result.summary}</p>
      </section>

      {/* RESULTS VIEW TABS */}
      <div className="results-tabs" role="tablist" aria-label="Matchup Analysis Views">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'analytics'}
          className={`results-tab ${activeTab === 'analytics' ? 'active' : ''}`}
          onClick={() => setActiveTab('analytics')}
        >
          <Activity size={16} />
          Combat Analytics &amp; Play-by-Play
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'fair-fights'}
          className={`results-tab ${activeTab === 'fair-fights' ? 'active' : ''} ${
            isLopsided && activeTab !== 'fair-fights' ? 'highlight-fair' : ''
          }`}
          onClick={() => setActiveTab('fair-fights')}
        >
          <Scale size={16} />
          Fair Fights (Even Matchups)
          {isLopsided && <span className="lopsided-badge">LOPSIDED FIGHT</span>}
        </button>
      </div>

      {activeTab === 'fair-fights' ? (
        /* FAIR FIGHT MATCHMAKER TAB */
        <section className="hud-panel">
          <div className="panel-header">
            <h3 className="panel-title">
              <Scale size={16} color="#f5b700" />
              Fair Fight Matchmaker — Closest 50/50 Rivals ({BATTLE_CONDITIONS[result.condition].badge})
            </h3>
            <span className="tier-pill">CLICK ANY CARD TO FIGHT</span>
          </div>

          <p style={{ fontSize: '0.88rem', color: '#94a3b8', marginBottom: 18 }}>
            {isLopsided
              ? `${fighterA.name} vs ${fighterB.name} was a ${result.winProbability}% stomp. Here are the most evenly matched opponents in the ${allFighters.length}-fighter database for each combatant:`
              : `Want more razor-thin clashes? Here are the closest ~50/50 matchups in the ${allFighters.length}-fighter database for each combatant:`}
          </p>

          <div className="fair-grid">
            {[
              {
                fighter: fighterA,
                suggestions: fairForA,
                color: '#00d4ff',
                cornerCls: 'fair-col-a',
                side: 'A' as const,
              },
              {
                fighter: fighterB,
                suggestions: fairForB,
                color: '#ff2e55',
                cornerCls: 'fair-col-b',
                side: 'B' as const,
              },
            ].map(({ fighter, suggestions, color, cornerCls, side }) => (
              <div key={fighter.id} className={`fair-col ${cornerCls}`}>
                <div className="fair-col-header">
                  <div>
                    <div
                      style={{
                        fontFamily: 'Chakra Petch, sans-serif',
                        fontSize: '1.1rem',
                        fontWeight: 700,
                        color,
                      }}
                    >
                      Even Fights for {fighter.name}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                      {fighter.tier} • PWR {fighter.powerRating}
                    </div>
                  </div>
                  <span className="tier-pill">TOP {suggestions.length}</span>
                </div>

                <div className="fair-list">
                  {suggestions.map((s) => (
                    <button
                      key={s.opponent.id}
                      type="button"
                      className="fair-card"
                      onClick={() => {
                        if (side === 'A') {
                          onSelectMatchup(fighter.name, s.opponent.name);
                        } else {
                          onSelectMatchup(s.opponent.name, fighter.name);
                        }
                        setActiveTab('analytics');
                      }}
                    >
                      <div className="fair-card-top">
                        <div>
                          <div className="fair-card-name">
                            {fighter.name} <span style={{ color: '#f5b700' }}>vs</span>{' '}
                            {s.opponent.name}
                          </div>
                          <div className="fair-card-meta">
                            {s.opponent.universe} • {s.opponent.tier} (PWR {s.opponent.powerRating})
                          </div>
                        </div>
                        <span className="fair-tag">{s.tag}</span>
                      </div>

                      <div className="fair-split-row">
                        <span style={{ color }}>
                          {fighter.monogram} {s.targetWinPct}%
                        </span>
                        <div className="fair-mini-bar">
                          <div
                            style={{
                              width: `${s.targetWinPct}%`,
                              background: color,
                              height: '100%',
                            }}
                          />
                        </div>
                        <span style={{ color: '#cbd5e1' }}>
                          {s.opponentWinPct}% {s.opponent.monogram}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <>
          {/* 2. HEAD-TO-HEAD COMBAT ANALYTICS (RADAR + STAT BARS) */}
          <section className="analytics-grid">
            <div className="hud-panel">
              <div className="panel-header">
                <h3 className="panel-title">
                  <Activity size={16} color="#00d4ff" />
                  Stat Profile Overlay
                </h3>
                <span className="tier-pill">6-AXIS</span>
              </div>
              <RadarChart fighterA={fighterA} fighterB={fighterB} />
            </div>

            <div className="hud-panel">
              <div className="panel-header">
                <h3 className="panel-title">
                  <Swords size={16} color="#f5b700" />
                  Head-to-Head Category Breakdown
                </h3>
                <span className="tier-pill">SCALE 1–100</span>
              </div>

              <div>
                {STAT_KEYS.map((key, idx) => {
                  const valA = fighterA.stats[key];
                  const valB = fighterB.stats[key];
                  const edge = result.decisiveEdges[idx];
                  const delta = valA - valB;

                  return (
                    <div key={key} className="stat-row">
                      <div className="stat-row-top">
                        <span className="stat-num-a">
                          {valA}
                          {delta > 2 && (
                            <span style={{ fontSize: '0.7rem', marginLeft: 4, opacity: 0.8 }}>
                              +{delta}
                            </span>
                          )}
                        </span>
                        <span className="stat-center-label">{STAT_META[key].label}</span>
                        <span className="stat-num-b">
                          {delta < -2 && (
                            <span style={{ fontSize: '0.7rem', marginRight: 4, opacity: 0.8 }}>
                              +{Math.abs(delta)}
                            </span>
                          )}
                          {valB}
                        </span>
                      </div>

                      <div className="stat-dual-bars">
                        <div className="stat-track-left">
                          <div className="stat-fill-a" style={{ width: `${valA}%` }} />
                        </div>
                        <div className="stat-track-right">
                          <div className="stat-fill-b" style={{ width: `${valB}%` }} />
                        </div>
                      </div>

                      {edge && <div className="stat-edge-note">{edge.explanation}</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. PLAY-BY-PLAY SIMULATION & X-FACTORS */}
          <section className="breakdown-grid">
            <div className="hud-panel">
              <div className="panel-header">
                <h3 className="panel-title">
                  <Flame size={16} color="#ff2e55" />
                  Simulated Fight Play-by-Play
                </h3>
                <span className="tier-pill">4 PHASES</span>
              </div>

              <div className="timeline">
                {result.playByPlay.map((step, idx) => (
                  <div
                    key={idx}
                    className={`phase-card ${
                      step.momentum === 'A' ? 'mom-a' : step.momentum === 'B' ? 'mom-b' : ''
                    }`}
                  >
                    <div className="phase-head">
                      <div>
                        <span className="phase-tag">{step.phase}</span>
                        <span className="phase-title">{step.title}</span>
                      </div>
                      <span
                        className="tier-pill"
                        style={{
                          color:
                            step.momentum === 'A'
                              ? '#00d4ff'
                              : step.momentum === 'B'
                                ? '#ff2e55'
                                : '#94a3b8',
                        }}
                      >
                        {step.momentum === 'A'
                          ? `${fighterA.monogram} ADV`
                          : step.momentum === 'B'
                            ? `${fighterB.monogram} ADV`
                            : 'EVEN'}
                      </span>
                    </div>
                    <p className="phase-narrative">{step.narrative}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="hud-panel">
              <div className="panel-header">
                <h3 className="panel-title">
                  <Zap size={16} color="#f5b700" />
                  Decisive X-Factors
                </h3>
                <span className="tier-pill">KEY EDGES</span>
              </div>

              <div className="xfactor-list">
                {result.xFactors.map((factor, idx) => (
                  <div key={idx} className="xfactor-item">
                    {factor}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 3.5 DEATH BATTLE POST-FIGHT VERDICT BREAKDOWN */}
          {activeBreakdown && (
            <section className="hud-panel verdict-breakdown-panel">
              <div className="panel-header" style={{ flexWrap: 'wrap' }}>
                <h3 className="panel-title">
                  <BookOpen size={16} color="#f5b700" />
                  Post-Fight Breakdown — Why {result.winnerName} Won
                  {activeBreakdown.isAiDeep && (
                    <span
                      className="tier-pill"
                      style={{
                        background: 'rgba(0, 212, 255, 0.16)',
                        color: '#7dd3fc',
                      }}
                    >
                      DEEP AI ANALYSIS
                    </span>
                  )}
                </h3>

                {canRequestDeepAi && onRequestDeepBreakdown && !activeBreakdown.isAiDeep && (
                  <button
                    type="button"
                    className="btn btn-ai-active"
                    style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                    disabled={deepLoading}
                    onClick={async () => {
                      setDeepLoading(true);
                      setDeepError(null);
                      try {
                        const deep = await onRequestDeepBreakdown(result);
                        setDeepBreakdown(deep);
                      } catch (err: any) {
                        setDeepError(err?.message || 'Could not generate deep breakdown.');
                      } finally {
                        setDeepLoading(false);
                      }
                    }}
                  >
                    <Sparkles size={13} />
                    {deepLoading ? 'Writing Breakdown...' : 'Write Deep AI Breakdown'}
                  </button>
                )}
              </div>

              {deepError && (
                <div className="notice-banner error-banner" style={{ marginTop: 0, marginBottom: 14 }}>
                  {deepError}
                </div>
              )}

              {/* 4 Verdict Pillars */}
              <div className="pillars-grid">
                {activeBreakdown.pillars.map((p, idx) => {
                  const pColor =
                    p.winner === 'A'
                      ? '#00d4ff'
                      : p.winner === 'B'
                        ? '#ff2e55'
                        : '#94a3b8';
                  const pLabel =
                    p.winner === 'A'
                      ? `EDGE: ${fighterA.monogram}`
                      : p.winner === 'B'
                        ? `EDGE: ${fighterB.monogram}`
                        : 'EVEN';
                  return (
                    <div
                      key={idx}
                      className="pillar-card"
                      style={{ borderTopColor: pColor }}
                    >
                      <div className="pillar-head">
                        <span className="pillar-title">{p.title}</span>
                        <span className="tier-pill" style={{ color: pColor }}>
                          {pLabel}
                        </span>
                      </div>
                      <p className="pillar-text">{p.verdict}</p>
                    </div>
                  );
                })}
              </div>

              {/* Counter-Argument + Decisive Factor */}
              <div className="verdict-essays-grid">
                <div className="essay-box">
                  <div className="dossier-section-title">
                    Could {loserName} Have Won?
                  </div>
                  <p className="essay-text">{activeBreakdown.loserCase}</p>
                </div>

                <div className="essay-box essay-decisive">
                  <div className="dossier-section-title" style={{ color: '#f5b700' }}>
                    The Decisive Factor
                  </div>
                  <p className="essay-text">{activeBreakdown.decisiveFactor}</p>
                </div>
              </div>

              {/* Closing Broadcast Call */}
              <div className="closing-verdict-call">
                <Award size={18} color="#f5b700" style={{ flexShrink: 0 }} />
                <span>{activeBreakdown.closingLine}</span>
              </div>
            </section>
          )}

          {/* 4. TALE OF THE TAPE DOSSIERS */}
          <section className="hud-panel">
            <div className="panel-header">
              <h3 className="panel-title">
                <Sparkles size={16} color="#00d4ff" />
                Tale of the Tape — Arsenals, Feats &amp; Vulnerabilities
              </h3>
            </div>

            <div className="dossier-grid">
              {[
                { fighter: fighterA, cls: 'dossier-a', color: '#00d4ff' },
                { fighter: fighterB, cls: 'dossier-b', color: '#ff2e55' },
              ].map(({ fighter, cls, color }) => (
                <div key={fighter.id} className={`dossier-card ${cls}`}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <FighterAvatar fighter={fighter} size={52} accentColor={color} />
                      <div>
                        <h4
                          style={{
                            fontFamily: 'Chakra Petch, sans-serif',
                            fontSize: '1.25rem',
                            fontWeight: 700,
                            color,
                          }}
                        >
                          {fighter.name}
                        </h4>
                        <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                          {fighter.universe} • {fighter.title}
                        </div>
                      </div>
                    </div>
                    <span className="tier-pill">
                      {fighter.tier} ({fighter.powerRating})
                    </span>
                  </div>

                  <div>
                    <div className="dossier-section-title">Signature Arsenal &amp; Powers</div>
                    <div className="weapon-tags">
                      {fighter.weapons.map((w, i) => (
                        <span key={i} className="weapon-tag">
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="dossier-section-title">Verified Canon Feats</div>
                    <ul className="bullet-list">
                      {fighter.signatureFeats.map((feat, i) => (
                        <li key={i}>{feat}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div
                      className="dossier-section-title"
                      style={{ display: 'flex', alignItems: 'center', gap: 5 }}
                    >
                      <ShieldAlert size={13} color="#ff2e55" />
                      Exploitable Weaknesses
                    </div>
                    <ul className="bullet-list weakness-list">
                      {fighter.weaknesses.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
};
