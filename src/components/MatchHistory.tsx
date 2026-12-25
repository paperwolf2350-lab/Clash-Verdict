import React from 'react';
import { Clock, ExternalLink, Flame, Scale, Trash2 } from 'lucide-react';
import { MatchHistoryEntry } from '../engine/historyStore';
import { BATTLE_CONDITIONS, BattleCondition } from '../types';

interface MatchHistoryProps {
  entries: MatchHistoryEntry[];
  onReplay: (nameA: string, nameB: string, cond: BattleCondition) => void;
  onClear: () => void;
}

function formatTimeAgo(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const MatchHistory: React.FC<MatchHistoryProps> = ({
  entries,
  onReplay,
  onClear,
}) => {
  const closestFight =
    entries.length > 0
      ? [...entries].sort((a, b) => a.winProbability - b.winProbability)[0]
      : null;

  const biggestStomp =
    entries.length > 0
      ? [...entries].sort((a, b) => b.winProbability - a.winProbability)[0]
      : null;

  return (
    <section className="hud-panel">
      <div className="panel-header" style={{ flexWrap: 'wrap' }}>
        <h2 className="panel-title">
          <Clock size={17} color="#00d4ff" />
          Matchup History ({entries.length} Logged)
        </h2>
        {entries.length > 0 && (
          <button type="button" className="btn" onClick={onClear}>
            <Trash2 size={14} />
            Clear History
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div
          style={{
            padding: '44px 20px',
            textAlign: 'center',
            color: '#94a3b8',
            fontSize: '0.92rem',
          }}
        >
          No fights logged yet. Run any 1v1 simulation or Tournament Final and it will appear here
          automatically for one-click replay.
        </div>
      ) : (
        <>
          {/* Highlights Strip */}
          <div className="history-stats-grid">
            <div className="history-stat-box">
              <div className="dossier-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Scale size={13} color="#00d4ff" />
                Closest Nail-Biter
              </div>
              {closestFight && (
                <div>
                  <div style={{ fontFamily: 'Chakra Petch, sans-serif', fontWeight: 700 }}>
                    {closestFight.fighterAName} vs {closestFight.fighterBName}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    {closestFight.winnerName} won {closestFight.winProbability}% ({closestFight.simWinsA}–
                    {closestFight.simWinsB})
                  </div>
                </div>
              )}
            </div>

            <div className="history-stat-box">
              <div className="dossier-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Flame size={13} color="#ff2e55" />
                Biggest Stomp
              </div>
              {biggestStomp && (
                <div>
                  <div style={{ fontFamily: 'Chakra Petch, sans-serif', fontWeight: 700 }}>
                    {biggestStomp.fighterAName} vs {biggestStomp.fighterBName}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    {biggestStomp.winnerName} dominated {biggestStomp.winProbability}% ({biggestStomp.simWinsA}–
                    {biggestStomp.simWinsB})
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* History Log List */}
          <div className="history-list">
            {entries.map((entry) => {
              const winColor = entry.winnerSide === 'A' ? '#00d4ff' : '#ff2e55';
              return (
                <div key={entry.id} className="history-row">
                  <div className="history-row-main">
                    <div className="history-matchup-title">
                      <span style={{ color: entry.winnerSide === 'A' ? '#00d4ff' : '#cbd5e1' }}>
                        {entry.fighterAName}
                      </span>
                      <span style={{ color: '#64748b', margin: '0 8px', fontSize: '0.82rem' }}>
                        VS
                      </span>
                      <span style={{ color: entry.winnerSide === 'B' ? '#ff2e55' : '#cbd5e1' }}>
                        {entry.fighterBName}
                      </span>
                    </div>
                    <div className="history-meta-row">
                      <span style={{ color: winColor, fontWeight: 700 }}>
                        WINNER: {entry.winnerName.toUpperCase()} ({entry.winProbability}%)
                      </span>
                      <span>•</span>
                      <span>
                        {entry.simWinsA}–{entry.simWinsB}
                      </span>
                      <span>•</span>
                      <span className="tier-pill">{BATTLE_CONDITIONS[entry.condition].badge}</span>
                      <span>•</span>
                      <span>{formatTimeAgo(entry.timestamp)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      onReplay(entry.fighterAName, entry.fighterBName, entry.condition)
                    }
                  >
                    Replay <ExternalLink size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
