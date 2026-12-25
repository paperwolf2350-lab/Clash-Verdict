import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Flame,
  HeartPulse,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Users,
  XCircle,
} from 'lucide-react';
import {
  BATTLE_CONDITIONS,
  BattleCondition,
  Fighter,
} from '../types';
import { findFighterByName } from '../data/fighters';
import {
  getUniverseGroups,
  normalizeUniverseName,
  runVerseSolo,
  VerseSoloReport,
} from '../engine/verseEngine';
import { FighterInput } from './FighterInput';
import { FighterAvatar } from './FighterAvatar';

interface SoloVerseProps {
  allFighters: Fighter[];
  condition: BattleCondition;
  onChangeCondition: (cond: BattleCondition) => void;
  aiEnabled: boolean;
  onOpenAiModal: () => void;
  onScoutVerseMissing: (verseName: string, existingNames: string[]) => Promise<Fighter[]>;
  onInspectMatch: (nameA: string, nameB: string, cond: BattleCondition) => void;
}

const CLASSIC_DEBATES: Array<[string, string]> = [
  ['Son Goku', 'Fairy Tail'],
  ['Saitama', 'Naruto'],
  ['Satoru Gojo', 'Attack on Titan'],
  ['Superman', 'The Boys'],
  ['Kratos', 'Greek Mythology'],
  ['Omni-Man', 'My Hero Academia'],
];

export const SoloVerse: React.FC<SoloVerseProps> = ({
  allFighters,
  condition,
  onChangeCondition,
  aiEnabled,
  onOpenAiModal,
  onScoutVerseMissing,
  onInspectMatch,
}) => {
  const [challengerName, setChallengerName] = useState('Son Goku');
  const [verseInput, setVerseInput] = useState('Fairy Tail');
  const [attrition, setAttrition] = useState(true);
  const [verseDropdownOpen, setVerseDropdownOpen] = useState(false);

  const [scouting, setScouting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const universeGroups = useMemo(() => getUniverseGroups(allFighters), [allFighters]);

  const challenger = useMemo(
    () => findFighterByName(challengerName, allFighters),
    [challengerName, allFighters]
  );

  const canonicalVerse = normalizeUniverseName(verseInput);
  const activeGroup = useMemo(() => {
    const q = canonicalVerse.toLowerCase();
    return universeGroups.find((g) => g.name.toLowerCase() === q);
  }, [canonicalVerse, universeGroups]);

  const verseFighters = activeGroup?.fighters ?? [];

  const [report, setReport] = useState<VerseSoloReport | null>(() => {
    const goku = findFighterByName('Son Goku', allFighters);
    const ft = getUniverseGroups(allFighters).find((g) => g.name === 'Fairy Tail');
    if (goku && ft && ft.fighters.length > 0) {
      return runVerseSolo(goku, ft.name, ft.fighters, 'standard', true);
    }
    return null;
  });

  const filteredUniverses = useMemo(() => {
    const q = verseInput.trim().toLowerCase();
    return universeGroups
      .filter((g) => !q || g.name.toLowerCase().includes(q))
      .slice(0, 12);
  }, [verseInput, universeGroups]);

  const handleRun = (
    overrideChallenger?: string,
    overrideVerse?: string,
    overrideCond?: BattleCondition,
    overrideAttrition?: boolean,
    overrideFighters?: Fighter[]
  ) => {
    setErrorMsg(null);
    setStatusMsg(null);

    const cName = overrideChallenger ?? challengerName;
    const vName = normalizeUniverseName(overrideVerse ?? verseInput);
    const cond = overrideCond ?? condition;
    const attr = overrideAttrition ?? attrition;

    const cFighter = findFighterByName(cName, allFighters);
    if (!cFighter) {
      setErrorMsg(
        `Challenger "${cName}" isn't in the roster yet. Pick a fighter from the roster or scout them in 1v1 Arena first.`
      );
      return;
    }

    const pool =
      overrideFighters ??
      getUniverseGroups(allFighters).find(
        (g) => g.name.toLowerCase() === vName.toLowerCase()
      )?.fighters ??
      [];

    const opponents = pool.filter((f) => f.id !== cFighter.id);
    if (opponents.length === 0) {
      setErrorMsg(
        `No opponents found in "${vName}" yet. Click "+ Fill Missing Fighters (Eco AI)" to scout the top heavy hitters of ${vName}!`
      );
      return;
    }

    setReport(runVerseSolo(cFighter, vName, pool, cond, attr));
  };

  const handleFillMissing = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!aiEnabled) {
      onOpenAiModal();
      return;
    }
    const targetVerse = canonicalVerse.trim();
    if (!targetVerse) return;

    setScouting(true);
    try {
      const existingNames = verseFighters.map((f) => f.name);
      const added = await onScoutVerseMissing(targetVerse, existingNames);
      if (added.length === 0) {
        setStatusMsg(`No additional fighters were returned for ${targetVerse}.`);
      } else {
        setStatusMsg(
          `Added & cached ${added.length} fighters to ${targetVerse}: ${added
            .map((f) => f.name)
            .join(', ')}.`
        );
        const mergedPool = [...verseFighters, ...added];
        if (challenger) {
          handleRun(challenger.name, targetVerse, condition, attrition, mergedPool);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to scout missing fighters.');
    } finally {
      setScouting(false);
    }
  };

  return (
    <>
      {/* SETUP PANEL */}
      <section className="hud-panel arena-hero">
        <div className="panel-header" style={{ flexWrap: 'wrap' }}>
          <h2 className="panel-title">
            <Flame size={17} color="#f5b700" />
            Solo the Verse — Gauntlet Ladder &amp; All-At-Once Raid
          </h2>
          <span className="tier-pill">{universeGroups.length} UNIVERSES READY</span>
        </div>

        <div className="verse-setup-grid">
          {/* Challenger Input */}
          <FighterInput
            side="A"
            value={challengerName}
            onChange={setChallengerName}
            matchedFighter={challenger}
            allFighters={allFighters}
            aiEnabled={aiEnabled}
          />

          {/* Target Verse Picker */}
          <div className="corner-card corner-b">
            <div className="corner-label">
              <span className="corner-label-tag">TARGET UNIVERSE // GAUNTLET</span>
              <span style={{ color: '#64748b' }}>
                {verseFighters.length} FIGHTERS CACHED
              </span>
            </div>

            <div className="fighter-input-wrap">
              <input
                className="fighter-input"
                type="text"
                value={verseInput}
                placeholder="Pick or type a verse (e.g. Fairy Tail, Naruto, Marvel)..."
                onFocus={() => setVerseDropdownOpen(true)}
                onBlur={() => setTimeout(() => setVerseDropdownOpen(false), 160)}
                onChange={(e) => {
                  setVerseInput(e.target.value);
                  setVerseDropdownOpen(true);
                }}
              />

              {verseDropdownOpen && filteredUniverses.length > 0 && (
                <div className="autocomplete-list">
                  {filteredUniverses.map((g) => (
                    <button
                      key={g.name}
                      type="button"
                      className="autocomplete-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setVerseInput(g.name);
                        setVerseDropdownOpen(false);
                      }}
                    >
                      <div>
                        <div className="autocomplete-name">{g.name}</div>
                        <div className="autocomplete-meta">
                          Final Boss: {g.fighters[g.fighters.length - 1]?.name} (PWR {g.maxPower})
                        </div>
                      </div>
                      <span className="tier-pill">{g.fighters.length} FIGHTERS</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Verse Roster Preview + Fill Missing Button */}
            <div className="fighter-preview-strip" style={{ flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.78rem', color: '#cbd5e1', flex: 1, minWidth: 180 }}>
                {verseFighters.length > 0 ? (
                  <>
                    <strong>Lineup ({verseFighters.length}):</strong>{' '}
                    {verseFighters
                      .slice(0, 5)
                      .map((f) => f.name)
                      .join(', ')}
                    {verseFighters.length > 5 ? ` +${verseFighters.length - 5} more` : ''}
                  </>
                ) : (
                  <span style={{ color: '#94a3b8' }}>
                    0 cached fighters in &ldquo;{canonicalVerse || '...'}&rdquo;. Use Eco AI to
                    scout its top 5 heavy hitters!
                  </span>
                )}
              </div>

              <button
                type="button"
                className="btn btn-ai-active"
                style={{ padding: '6px 10px', fontSize: '0.74rem' }}
                disabled={scouting}
                onClick={handleFillMissing}
              >
                <Sparkles size={13} />
                {scouting ? 'Scouting...' : '+ Scout Missing Fighters'}
              </button>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="controls-bar">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="condition-pills">
              {(Object.keys(BATTLE_CONDITIONS) as BattleCondition[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`condition-pill ${condition === key ? 'active' : ''}`}
                  onClick={() => {
                    onChangeCondition(key);
                    handleRun(challengerName, verseInput, key, attrition);
                  }}
                >
                  {BATTLE_CONDITIONS[key].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`condition-pill ${attrition ? 'active' : ''}`}
              title="When ON, tough fights drain stamina across the gauntlet"
              onClick={() => {
                const next = !attrition;
                setAttrition(next);
                handleRun(challengerName, verseInput, condition, next);
              }}
            >
              <HeartPulse size={13} style={{ marginRight: 5, verticalAlign: -2 }} />
              {attrition ? 'No-Heal Attrition: ON' : 'Fresh Each Round'}
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            disabled={scouting}
            onClick={() => handleRun()}
          >
            <Swords size={18} />
            TEST: SOLO THE VERSE
          </button>
        </div>

        {/* Classic Debates */}
        <div className="presets-row">
          <span className="presets-label">Classic Debates:</span>
          {CLASSIC_DEBATES.map(([c, v]) => (
            <button
              key={`${c}-${v}`}
              type="button"
              className="preset-chip"
              onClick={() => {
                setChallengerName(c);
                setVerseInput(v);
                handleRun(c, v, condition, attrition);
              }}
            >
              Can {c} solo {v}?
            </button>
          ))}
        </div>

        {statusMsg && <div className="notice-banner">{statusMsg}</div>}
        {errorMsg && <div className="notice-banner error-banner">{errorMsg}</div>}
      </section>

      {/* RESULTS REPORT */}
      {report && (
        <>
          {/* DUAL VERDICT CARDS: 1v1 GAUNTLET vs ALL-AT-ONCE RAID */}
          <section className="verse-verdict-grid">
            {/* 1. GAUNTLET VERDICT */}
            <div
              className="hud-panel"
              style={{
                borderTop: `3px solid ${report.solosGauntlet ? '#00d4ff' : '#ff2e55'}`,
              }}
            >
              <div className="verdict-kicker">
                <Shield size={14} />
                1-BY-1 GAUNTLET LADDER • {report.attrition ? 'NO-HEAL ATTRITION' : 'FRESH HEALS'}
              </div>
              <div
                style={{
                  fontFamily: 'Chakra Petch, sans-serif',
                  fontSize: '1.65rem',
                  fontWeight: 700,
                  color: report.solosGauntlet ? '#00d4ff' : '#ff2e55',
                  marginBottom: 6,
                }}
              >
                {report.solosGauntlet
                  ? `${report.challenger.name.toUpperCase()} SOLOS ${report.verseName.toUpperCase()}!`
                  : `STOPPED AT STAGE ${report.clearedCount + 1} / ${report.totalOpponents}`}
              </div>
              <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                {report.solosGauntlet
                  ? `${report.challenger.name} cleared all ${report.totalOpponents} cached fighters in ${report.verseName} back-to-back, defeating final boss ${
                      report.stages[report.stages.length - 1]?.opponent.name
                    }.`
                  : `${report.challenger.name} defeated ${report.clearedCount} of ${report.totalOpponents} fighters before being stopped by ${report.stoppedBy?.name} (${report.stoppedBy?.tier}, PWR ${report.stoppedBy?.powerRating}).`}
              </p>

              {/* Progress Bar */}
              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: '0.74rem',
                    marginBottom: 6,
                    color: '#94a3b8',
                  }}
                >
                  <span>GAUNTLET PROGRESS</span>
                  <span>
                    {report.clearedCount} / {report.totalOpponents} CLEARED
                  </span>
                </div>
                <div className="sim-bar-track" style={{ height: 14 }}>
                  <div
                    className="sim-bar-a"
                    style={{
                      width: `${
                        report.totalOpponents > 0
                          ? (report.clearedCount / report.totalOpponents) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* 2. ALL-AT-ONCE RAID VERDICT */}
            <div
              className="hud-panel"
              style={{
                borderTop: `3px solid ${report.solosRaid ? '#22c55e' : '#ff2e55'}`,
              }}
            >
              <div className="verdict-kicker">
                <Users size={14} />
                ALL-AT-ONCE VERSE RAID (EVERYONE JUMPS THEM)
              </div>
              <div
                style={{
                  fontFamily: 'Chakra Petch, sans-serif',
                  fontSize: '1.65rem',
                  fontWeight: 700,
                  color: report.solosRaid ? '#22c55e' : '#ff2e55',
                  marginBottom: 6,
                }}
              >
                {report.solosRaid
                  ? `SURVIVES THE JUMP (${report.raidResult.winProbability}%)`
                  : `OVERWHELMED BY THE VERSE (${report.raidResult.winProbability}%)`}
              </div>
              <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.55 }}>
                {report.solosRaid
                  ? `Even with all ${report.totalOpponents} ${report.verseName} fighters attacking simultaneously (Combined Raid PWR ${report.raidResult.fighterB.powerRating}), ${report.challenger.name} wins ${report.raidResult.simWinsA} of 1,000 sims.`
                  : `When all ${report.totalOpponents} ${report.verseName} fighters jump ${report.challenger.name} at once (Combined Raid PWR ${report.raidResult.fighterB.powerRating}), the verse overwhelms them in ${report.raidResult.simWinsB} of 1,000 sims.`}
              </p>

              <div style={{ marginTop: 14 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: '0.74rem',
                    marginBottom: 6,
                  }}
                >
                  <span style={{ color: '#00d4ff' }}>
                    {report.challenger.name}: {report.raidResult.simWinsA}
                  </span>
                  <span style={{ color: '#ff2e55' }}>
                    {report.verseName} Raid: {report.raidResult.simWinsB}
                  </span>
                </div>
                <div className="sim-bar-track" style={{ height: 14 }}>
                  <div
                    className="sim-bar-a"
                    style={{ width: `${(report.raidResult.simWinsA / 1000) * 100}%` }}
                  />
                  <div className="sim-bar-midline" />
                  <div
                    className="sim-bar-b"
                    style={{ width: `${(report.raidResult.simWinsB / 1000) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* STAGE-BY-STAGE GAUNTLET LADDER */}
          <section className="hud-panel">
            <div className="panel-header">
              <h3 className="panel-title">
                <Swords size={16} color="#00d4ff" />
                Stage-by-Stage Gauntlet Ladder (Weakest → Final Boss)
              </h3>
              <span className="tier-pill">{report.totalOpponents} STAGES</span>
            </div>

            <div className="gauntlet-list">
              {report.stages.map((st) => {
                const statusCls = !st.reached
                  ? 'stage-locked'
                  : st.challengerWon
                    ? 'stage-win'
                    : 'stage-loss';
                return (
                  <div key={st.opponent.id} className={`gauntlet-row ${statusCls}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <span className="stage-num">#{st.stageNumber}</span>
                      {!st.reached ? (
                        <Lock size={17} color="#64748b" />
                      ) : st.challengerWon ? (
                        <CheckCircle2 size={17} color="#22c55e" />
                      ) : (
                        <XCircle size={17} color="#ff2e55" />
                      )}
                      <FighterAvatar fighter={st.opponent} size={36} />
                      <div style={{ minWidth: 0 }}>
                        <div className="gauntlet-opp-name">
                          {st.opponent.name}
                          {st.stageNumber === report.totalOpponents && (
                            <span className="lopsided-badge" style={{ marginLeft: 8 }}>
                              FINAL BOSS
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                          {st.opponent.title} • {st.opponent.tier} (PWR {st.opponent.powerRating})
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                      {report.attrition && st.reached && (
                        <span
                          style={{
                            fontFamily: 'JetBrains Mono, monospace',
                            fontSize: '0.72rem',
                            color: st.staminaAfter < 50 ? '#fb923c' : '#94a3b8',
                          }}
                        >
                          STAMINA {st.staminaBefore}% → {st.staminaAfter}%
                        </span>
                      )}

                      <span
                        style={{
                          fontFamily: 'JetBrains Mono, monospace',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: !st.reached
                            ? '#64748b'
                            : st.challengerWon
                              ? '#00d4ff'
                              : '#ff2e55',
                        }}
                      >
                        {st.reached
                          ? `${st.result.simWinsA} – ${st.result.simWinsB} (${
                              st.challengerWon ? 'WIN' : 'STOPPED'
                            })`
                          : 'UNREACHED'}
                      </span>

                      <button
                        type="button"
                        className="btn"
                        style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                        onClick={() =>
                          onInspectMatch(report.challenger.name, st.opponent.name, condition)
                        }
                      >
                        1v1 <ExternalLink size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </>
  );
};
