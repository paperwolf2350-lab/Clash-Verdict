import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Cpu,
  Database,
  Dices,
  Flame,
  Gamepad2,
  Plus,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { FIGHTERS, findFighterByName, normalizeFighterKey } from './data/fighters';
import { simulateMatchup } from './engine/simulator';
import {
  analyzeWithGemini,
  scoutFighterWithGemini,
  scoutMissingVerseFighters,
} from './engine/geminiAnalyzer';
import {
  fetchDeepBreakdownViaServer,
  fetchServerCache,
  fetchServerHealth,
  getSavedDevToken,
  scoutVerseViaServer,
  scoutViaServer,
  ServerHealth,
  setSavedDevToken,
  verifyDevToken,
} from './engine/apiClient';
import {
  checkAndConsumeRateLimit,
  CostMetrics,
  loadCachedAiFighters,
  loadCostMetrics,
  MAX_AI_SCOUTS_PER_HOUR,
  recordAiCall,
  recordCacheHit,
  saveCachedAiFighter,
} from './engine/cacheStore';
import {
  appendMatchHistory,
  clearMatchHistory,
  loadMatchHistory,
  MatchHistoryEntry,
} from './engine/historyStore';
import {
  BATTLE_CONDITIONS,
  BattleCondition,
  Fighter,
  FightResult,
} from './types';
import { FighterInput } from './components/FighterInput';
import { MatchupResults } from './components/MatchupResults';
import { TournamentBracket } from './components/TournamentBracket';
import { MatchHistory } from './components/MatchHistory';
import { SoloVerse } from './components/SoloVerse';
import { QuizModes } from './components/QuizModes';
import { AiSettingsModal, CustomFighterModal } from './components/Modals';

const PRESET_MATCHUPS: Array<[string, string, string]> = [
  ['Superman', 'Son Goku', 'Cosmic Titans'],
  ['Batman', 'Captain America', 'Peak Strategists'],
  ['Kratos', 'Doom Slayer', 'God Slayers'],
  ['Satoru Gojo', 'Ryomen Sukuna', 'JJK Showdown'],
  ['Spartan Hoplite', 'Feudal Samurai', 'Deadliest Warrior'],
  ['Terminator (T-800)', 'Predator (Yautja)', 'Sci-Fi Icons'],
];

const LS_KEY = 'clash_verdict_gemini_key';
const LS_FORCE_AI = 'clash_verdict_force_ai';
const LS_WEB_SEARCH = 'clash_verdict_web_search';

export default function App() {
  const [appMode, setAppMode] = useState<'arena' | 'tournament' | 'solo-verse' | 'quizzes' | 'history'>('arena');
  const [nameA, setNameA] = useState('Superman');
  const [nameB, setNameB] = useState('Son Goku');
  const [condition, setCondition] = useState<BattleCondition>('standard');
  const [history, setHistory] = useState<MatchHistoryEntry[]>(() => loadMatchHistory());

  const [customFighters, setCustomFighters] = useState<Fighter[]>([]);
  const [serverHealth, setServerHealth] = useState<ServerHealth | null>(null);
  const [cachedAiFighters, setCachedAiFighters] = useState<Fighter[]>(() => {
    const builtInNames = new Set(FIGHTERS.map((f) => normalizeFighterKey(f.name)));
    return loadCachedAiFighters().filter(
      (f) => !builtInNames.has(normalizeFighterKey(f.name))
    );
  });
  const [costMetrics, setCostMetrics] = useState<CostMetrics>(() => loadCostMetrics());

  useEffect(() => {
    let active = true;
    (async () => {
      const health = await fetchServerHealth();
      if (!active || !health) return;
      setServerHealth(health);
      const serverFighters = await fetchServerCache();
      if (!active || serverFighters.length === 0) return;
      setCachedAiFighters((prev) => {
        const builtInNames = new Set(FIGHTERS.map((f) => normalizeFighterKey(f.name)));
        const seen = new Set<string>(builtInNames);
        const merged: Fighter[] = [];
        for (const f of [...serverFighters, ...prev]) {
          const k = normalizeFighterKey(f.name);
          if (!seen.has(k)) {
            seen.add(k);
            merged.push(f);
          }
        }
        return merged;
      });
    })();
    return () => {
      active = false;
    };
  }, []);

  const [apiKey, setApiKey] = useState<string>(
    () =>
      localStorage.getItem(LS_KEY) ||
      (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ||
      ''
  );
  const [forceAi, setForceAi] = useState<boolean>(
    () => localStorage.getItem(LS_FORCE_AI) === 'true'
  );
  const [useWebSearch, setUseWebSearch] = useState<boolean>(
    () => localStorage.getItem(LS_WEB_SEARCH) !== 'false'
  );

  const [showAiModal, setShowAiModal] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customModalSeed, setCustomModalSeed] = useState('');
  const [showDevModal, setShowDevModal] = useState(false);
  const [devModeActive, setDevModeActive] = useState<boolean>(() => Boolean(getSavedDevToken()));
  const [devDraft, setDevDraft] = useState<string>(() => getSavedDevToken());
  const [devStatus, setDevStatus] = useState<string | null>(null);
  const [brandClicks, setBrandClicks] = useState(0);

  // Hidden keyboard shortcut: Ctrl + Shift + D opens Owner Dev Mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setShowDevModal((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('RUNNING 1,000 COMBAT SIMULATIONS...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const extraFighters = useMemo(
    () => [...customFighters, ...cachedAiFighters],
    [customFighters, cachedAiFighters]
  );

  const allFighters = useMemo(() => {
    const seen = new Set<string>();
    const combined = [...customFighters, ...FIGHTERS, ...cachedAiFighters];
    return combined.filter((f) => {
      const key = normalizeFighterKey(f.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [customFighters, cachedAiFighters]);

  const matchedA = useMemo(
    () => findFighterByName(nameA, extraFighters),
    [nameA, extraFighters]
  );
  const matchedB = useMemo(
    () => findFighterByName(nameB, extraFighters),
    [nameB, extraFighters]
  );

  // Initial default matchup ready immediately on load ($0 local sim)
  const [result, setResult] = useState<FightResult | null>(() =>
    simulateMatchup(FIGHTERS[0], FIGHTERS[1], 'standard')
  );

  const serverAiReady = Boolean(serverHealth?.ok && serverHealth.aiConfigured);
  const aiEnabled = serverAiReady || Boolean(apiKey.trim());

  const saveAiSettings = (key: string, force: boolean, webSearch: boolean) => {
    setApiKey(key);
    setForceAi(force);
    setUseWebSearch(webSearch);
    if (key) {
      localStorage.setItem(LS_KEY, key);
    } else {
      localStorage.removeItem(LS_KEY);
    }
    localStorage.setItem(LS_FORCE_AI, String(force));
    localStorage.setItem(LS_WEB_SEARCH, String(webSearch));
  };

  const runSimulation = async (
    overrideA?: string,
    overrideB?: string,
    overrideCond?: BattleCondition
  ) => {
    const targetA = (overrideA ?? nameA).trim();
    const targetB = (overrideB ?? nameB).trim();
    const targetCond = overrideCond ?? condition;

    setErrorMsg(null);

    if (!targetA || !targetB) {
      setErrorMsg('Enter both fighter names to run the combat simulation.');
      return;
    }

    if (targetA.toLowerCase() === targetB.toLowerCase()) {
      setErrorMsg('Pick two different fighters — mirror matches end in an endless stalemate.');
      return;
    }

    // 1. Optional Full-AI override (only if explicitly toggled on by user with local key)
    if (!serverAiReady && apiKey.trim() && forceAi) {
      const rate = checkAndConsumeRateLimit();
      if (!rate.allowed) {
        setErrorMsg(
          `Hourly AI guardrail reached (${MAX_AI_SCOUTS_PER_HOUR}/hr). Disable "Full AI" or use cached/built-in fighters for $0.`
        );
        return;
      }
      setLoadingLabel('RUNNING LIVE GEMINI FLASH-LITE ANALYSIS...');
      setLoading(true);
      try {
        const aiResult = await analyzeWithGemini(
          targetA,
          targetB,
          targetCond,
          apiKey.trim()
        );
        setCostMetrics(recordAiCall('full'));
        setResult(aiResult);
        setHistory(appendMatchHistory(aiResult));
      } catch (err: any) {
        setErrorMsg(
          `Gemini AI analysis failed: ${err?.message || 'Check your API key and connection.'}`
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    // 2. Check $0 local roster + permanent AI cache + custom fighters (with aliases & typo tolerance)
    let fA = findFighterByName(targetA, extraFighters);
    let fB = findFighterByName(targetB, extraFighters);

    // 3. If both exist locally -> $0 instant simulation!
    if (fA && fB) {
      setCostMetrics(recordCacheHit());
      setLoadingLabel('RUNNING 1,000 COMBAT SIMULATIONS...');
      setLoading(true);
      setTimeout(() => {
        const sim = simulateMatchup(fA!, fB!, targetCond);
        if (fA!.isAiCached || fB!.isAiCached) {
          sim.source = 'hybrid-cache';
        }
        setResult(sim);
        setHistory(appendMatchHistory(sim));
        setLoading(false);
      }, 220);
      return;
    }

    // 4. Missing fighter(s) & no API key -> guide user cleanly
    if (!aiEnabled) {
      const missing = [!fA ? targetA : null, !fB ? targetB : null]
        .filter(Boolean)
        .join(' & ');
      setErrorMsg(
        `"${missing}" is not in the 40-fighter local roster yet. Enable Eco Gemini AI Mode (~$0.001/character, cached forever) or click "+ Custom Fighter".`
      );
      return;
    }

    // 5. ECO SCOUT-ONCE MODE: Only call gemini-3.5-flash-lite for the missing character(s),
    //    cache them permanently, then simulate 1,000 bouts locally for $0!
    const missingNames = [!fA ? targetA : null, !fB ? targetB : null].filter(
      Boolean
    ) as string[];

    setLoadingLabel(
      `SCOUTING ${missingNames.join(' & ').toUpperCase()}...`
    );
    setLoading(true);

    try {
      let updatedCache = cachedAiFighters;
      let latestMetrics = costMetrics;

      if (!fA) {
        if (serverAiReady) {
          const res = await scoutViaServer(targetA);
          fA = res.fighter;
          updatedCache = saveCachedAiFighter(fA);
          if (!res.fromCache) latestMetrics = recordAiCall('scout');
        } else {
          const rate = checkAndConsumeRateLimit();
          if (!rate.allowed) {
            throw new Error(
              `Hourly AI guardrail reached (${MAX_AI_SCOUTS_PER_HOUR} new scouts/hr) to protect your budget.`
            );
          }
          fA = await scoutFighterWithGemini(targetA, apiKey.trim(), useWebSearch);
          updatedCache = saveCachedAiFighter(fA);
          latestMetrics = recordAiCall('scout');
        }
      }

      if (!fB) {
        if (serverAiReady) {
          const res = await scoutViaServer(targetB);
          fB = res.fighter;
          updatedCache = saveCachedAiFighter(fB);
          if (!res.fromCache) latestMetrics = recordAiCall('scout');
        } else {
          const rate = checkAndConsumeRateLimit();
          if (!rate.allowed) {
            throw new Error(
              `Hourly AI guardrail reached (${MAX_AI_SCOUTS_PER_HOUR} new scouts/hr) to protect your budget.`
            );
          }
          fB = await scoutFighterWithGemini(targetB, apiKey.trim(), useWebSearch);
          updatedCache = saveCachedAiFighter(fB);
          latestMetrics = recordAiCall('scout');
        }
      }

      setCachedAiFighters(updatedCache);
      setCostMetrics(latestMetrics);

      const sim = simulateMatchup(fA, fB, targetCond);
      sim.source = 'hybrid-cache';
      setResult(sim);
      setHistory(appendMatchHistory(sim));
    } catch (err: any) {
      setErrorMsg(
        `Eco AI Scout failed: ${err?.message || 'Check your API key and connection.'}`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRandomize = () => {
    const idxA = Math.floor(Math.random() * allFighters.length);
    let idxB = Math.floor(Math.random() * allFighters.length);
    while (idxB === idxA) {
      idxB = Math.floor(Math.random() * allFighters.length);
    }
    const fA = allFighters[idxA];
    const fB = allFighters[idxB];
    setNameA(fA.name);
    setNameB(fB.name);
    runSimulation(fA.name, fB.name, condition);
  };

  const handleSwap = () => {
    setNameA(nameB);
    setNameB(nameA);
  };

  return (
    <>
      {/* TOP BROADCAST HEADER */}
      <header className="topbar">
        <div className="topbar-inner">
          <div
            className="brand"
            style={{ cursor: 'pointer', userSelect: 'none' }}
            onClick={() => {
              const next = brandClicks + 1;
              if (next >= 3) {
                setBrandClicks(0);
                setShowDevModal(true);
              } else {
                setBrandClicks(next);
                setTimeout(() => setBrandClicks(0), 1200);
              }
            }}
          >
            <div className="brand-mark">
              <Swords size={20} />
            </div>
            <div>
              <div className="brand-title">CLASH VERDICT</div>
              <div className="brand-sub">Combat Simulation &amp; Stat Analytics</div>
            </div>
          </div>

          <div className="topbar-actions">
            {devModeActive && (
              <button
                type="button"
                className="tier-pill"
                style={{
                  border: '1px solid rgba(245, 183, 0, 0.55)',
                  background: 'rgba(245, 183, 0, 0.14)',
                  color: '#fde047',
                  cursor: 'pointer',
                  padding: '6px 10px',
                }}
                title="Owner Dev Mode active — rate limits bypassed. Click to manage."
                onClick={() => setShowDevModal(true)}
              >
                DEV MODE
              </button>
            )}
            <div
              className="tier-pill"
              title="Total fighters available for instant 1,000-bout simulation"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 10px',
                border: '1px solid rgba(148, 163, 184, 0.2)',
              }}
            >
              <Database size={13} color="#22c55e" />
              <span>{allFighters.length.toLocaleString()} FIGHTERS</span>
            </div>

            <button
              type="button"
              className="btn"
              onClick={() => {
                setCustomModalSeed(
                  !matchedA && nameA.trim()
                    ? nameA.trim()
                    : !matchedB && nameB.trim()
                      ? nameB.trim()
                      : ''
                );
                setShowCustomModal(true);
              }}
            >
              <Plus size={15} />
              Custom Fighter
            </button>

            {!serverAiReady && (
              <button
                type="button"
                className={`btn ${aiEnabled ? 'btn-ai-active' : ''}`}
                onClick={() => setShowAiModal(true)}
              >
                {aiEnabled ? <Sparkles size={15} /> : <Cpu size={15} />}
                {aiEnabled ? 'Eco AI: ON' : 'Eco AI Mode'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="container">
        {/* TOP MODE SWITCHER */}
        <nav className="mode-switcher" aria-label="Arena Modes">
          <button
            type="button"
            className={`mode-btn ${appMode === 'arena' ? 'active' : ''}`}
            onClick={() => setAppMode('arena')}
          >
            <Swords size={16} />
            1v1 Arena
          </button>
          <button
            type="button"
            className={`mode-btn ${appMode === 'tournament' ? 'active' : ''}`}
            onClick={() => setAppMode('tournament')}
          >
            <Trophy size={16} />
            8-Fighter Tournament
          </button>
          <button
            type="button"
            className={`mode-btn ${appMode === 'solo-verse' ? 'active' : ''}`}
            onClick={() => setAppMode('solo-verse')}
          >
            <Flame size={16} />
            Solo the Verse
          </button>
          <button
            type="button"
            className={`mode-btn ${appMode === 'quizzes' ? 'active' : ''}`}
            onClick={() => setAppMode('quizzes')}
          >
            <Gamepad2 size={16} />
            Quizzes
          </button>
          <button
            type="button"
            className={`mode-btn ${appMode === 'history' ? 'active' : ''}`}
            onClick={() => setAppMode('history')}
          >
            <Clock size={16} />
            Match History
            {history.length > 0 && <span className="mode-count">{history.length}</span>}
          </button>
        </nav>

        {appMode === 'tournament' ? (
          <TournamentBracket
            allFighters={allFighters}
            condition={condition}
            onChangeCondition={setCondition}
            onInspectMatch={(a, b, cond) => {
              setNameA(a);
              setNameB(b);
              setCondition(cond);
              setAppMode('arena');
              runSimulation(a, b, cond);
            }}
            onRecordFinal={(finalResult) => {
              setHistory(appendMatchHistory(finalResult));
            }}
          />
        ) : appMode === 'solo-verse' ? (
          <SoloVerse
            allFighters={allFighters}
            condition={condition}
            onChangeCondition={setCondition}
            aiEnabled={aiEnabled}
            onOpenAiModal={() => setShowAiModal(true)}
            onScoutVerseMissing={async (verseName, existingNames) => {
              let added: Fighter[];
              if (serverAiReady) {
                added = await scoutVerseViaServer(verseName, existingNames);
              } else {
                const rate = checkAndConsumeRateLimit();
                if (!rate.allowed) {
                  throw new Error(
                    `Hourly AI guardrail reached (${MAX_AI_SCOUTS_PER_HOUR} scouts/hr) to protect your budget.`
                  );
                }
                added = await scoutMissingVerseFighters(
                  verseName,
                  existingNames,
                  apiKey.trim(),
                  useWebSearch
                );
              }
              let updated = cachedAiFighters;
              for (const f of added) {
                updated = saveCachedAiFighter(f);
              }
              setCachedAiFighters(updated);
              setCostMetrics(recordAiCall('full'));
              return added;
            }}
            onInspectMatch={(a, b, cond) => {
              setNameA(a);
              setNameB(b);
              setCondition(cond);
              setAppMode('arena');
              runSimulation(a, b, cond);
            }}
          />
        ) : appMode === 'quizzes' ? (
          <QuizModes
            allFighters={allFighters}
            onInspectMatch={(a, b, cond) => {
              setNameA(a);
              setNameB(b);
              setCondition(cond);
              setAppMode('arena');
              runSimulation(a, b, cond);
            }}
          />
        ) : appMode === 'history' ? (
          <MatchHistory
            entries={history}
            onReplay={(a, b, cond) => {
              setNameA(a);
              setNameB(b);
              setCondition(cond);
              setAppMode('arena');
              runSimulation(a, b, cond);
            }}
            onClear={() => setHistory(clearMatchHistory())}
          />
        ) : (
          <>
            {/* ARENA MATCHUP SELECTOR */}
            <section className="hud-panel arena-hero">
          <div className="arena-grid">
            <FighterInput
              side="A"
              value={nameA}
              onChange={setNameA}
              matchedFighter={matchedA}
              allFighters={allFighters}
              aiEnabled={aiEnabled}
            />

            <div className="vs-column">
              <div className="vs-emblem">VS</div>
              <div className="vs-mini-actions">
                <button
                  type="button"
                  className="icon-btn"
                  title="Swap Corners"
                  aria-label="Swap Corners"
                  onClick={handleSwap}
                >
                  <ArrowLeftRight size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Random Matchup"
                  aria-label="Random Matchup"
                  onClick={handleRandomize}
                >
                  <Dices size={15} />
                </button>
              </div>
            </div>

            <FighterInput
              side="B"
              value={nameB}
              onChange={setNameB}
              matchedFighter={matchedB}
              allFighters={allFighters}
              aiEnabled={aiEnabled}
            />
          </div>

          {/* Battle Conditions & Launch Button */}
          <div className="controls-bar">
            <div className="condition-pills" role="group" aria-label="Battle Conditions">
              {(Object.keys(BATTLE_CONDITIONS) as BattleCondition[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`condition-pill ${condition === key ? 'active' : ''}`}
                  title={BATTLE_CONDITIONS[key].description}
                  onClick={() => {
                    setCondition(key);
                    if (matchedA && matchedB && !forceAi) {
                      runSimulation(nameA, nameB, key);
                    }
                  }}
                >
                  {BATTLE_CONDITIONS[key].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={loading}
              onClick={() => runSimulation()}
            >
              <Swords size={18} />
              {loading ? 'SIMULATING...' : 'SIMULATE 1,000 FIGHTS'}
            </button>
          </div>

          {/* Iconic Preset Matchups */}
          <div className="presets-row">
            <span className="presets-label">Featured Clashes:</span>
            {PRESET_MATCHUPS.map(([a, b, tag]) => (
              <button
                key={`${a}-${b}`}
                type="button"
                className="preset-chip"
                onClick={() => {
                  setNameA(a);
                  setNameB(b);
                  runSimulation(a, b, condition);
                }}
              >
                {a} vs {b} <span style={{ opacity: 0.55 }}>• {tag}</span>
              </button>
            ))}
          </div>

          {/* Error / Actionable Notice */}
          {errorMsg && (
            <div className="notice-banner error-banner">
              <span>{errorMsg}</span>
              {!aiEnabled && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ai-active"
                    onClick={() => setShowAiModal(true)}
                  >
                    Enable Eco AI
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setCustomModalSeed(!matchedA ? nameA.trim() : nameB.trim());
                      setShowCustomModal(true);
                    }}
                  >
                    + Build Custom Stat Sheet
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* SIMULATION RESULTS OR LOADING STATE */}
        {loading ? (
          <section className="hud-panel sim-loading">
            <div className="spinner-ring" />
            <div
              style={{
                fontFamily: 'Chakra Petch, sans-serif',
                fontSize: '1.15rem',
                fontWeight: 700,
                letterSpacing: '0.1em',
              }}
            >
              {loadingLabel}
            </div>
            <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              Evaluating physical scaling, arsenal counters, weaknesses, and battle IQ
            </div>
          </section>
            ) : (
              result && (
                <MatchupResults
                  result={result}
                  allFighters={allFighters}
                  canRequestDeepAi={serverAiReady}
                  onRequestDeepBreakdown={async (res) => {
                    const { breakdown } = await fetchDeepBreakdownViaServer(res);
                    return breakdown;
                  }}
                  onSelectMatchup={(a, b) => {
                    setNameA(a);
                    setNameB(b);
                    runSimulation(a, b, condition);
                  }}
                />
              )
            )}
          </>
        )}
      </main>

      {/* MODALS */}
      {showAiModal && (
        <AiSettingsModal
          apiKey={apiKey}
          forceAi={forceAi}
          useWebSearch={useWebSearch}
          onSave={saveAiSettings}
          onClose={() => setShowAiModal(false)}
        />
      )}

      {showDevModal && (
        <div className="modal-backdrop" onClick={() => setShowDevModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Owner Dev Mode</div>
            <p className="modal-sub">
              Enter your <code>DEV_ADMIN_TOKEN</code> (set in Railway Variables) to bypass per-IP
              and daily API limits from this browser. Regular visitors remain protected.
            </p>
            <div className="form-group">
              <label className="form-label" htmlFor="dev-token-input">
                Dev Admin Token
              </label>
              <input
                id="dev-token-input"
                type="password"
                className="form-input"
                placeholder="Enter your secret DEV_ADMIN_TOKEN..."
                value={devDraft}
                onChange={(e) => setDevDraft(e.target.value)}
              />
            </div>
            {devStatus && (
              <div
                className={`notice-banner ${devStatus.startsWith('Unlocked') ? '' : 'error-banner'}`}
                style={{ marginTop: 8, marginBottom: 8 }}
              >
                {devStatus}
              </div>
            )}
            <div className="modal-footer">
              {devModeActive && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSavedDevToken('');
                    setDevDraft('');
                    setDevModeActive(false);
                    setDevStatus('Dev Mode disabled on this browser.');
                  }}
                >
                  Lock / Disable
                </button>
              )}
              <button type="button" className="btn" onClick={() => setShowDevModal(false)}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-ai-active"
                onClick={async () => {
                  if (!devDraft.trim()) return;
                  const res = await verifyDevToken(devDraft.trim());
                  if (res.ok) {
                    setSavedDevToken(devDraft.trim());
                    setDevModeActive(true);
                    setDevStatus(
                      `Unlocked! Unlimited scouts active. (Server stats: ${res.sharedCachedCount} shared fighters, ${res.breakdownCachedCount} AI breakdowns, $${(res.monthlySpentUsd ?? 0).toFixed(4)} est. month spend)`
                    );
                  } else {
                    setDevStatus(res.error || 'Invalid token.');
                  }
                }}
              >
                Verify &amp; Unlock
              </button>
            </div>
          </div>
        </div>
      )}

      {showCustomModal && (
        <CustomFighterModal
          initialName={customModalSeed}
          onCreate={(fighter) => {
            setCustomFighters((prev) => [fighter, ...prev]);
            if (!matchedA && nameA.trim().toLowerCase() === fighter.name.toLowerCase()) {
              setNameA(fighter.name);
            } else if (!matchedB && nameB.trim().toLowerCase() === fighter.name.toLowerCase()) {
              setNameB(fighter.name);
            } else {
              setNameB(fighter.name);
            }
          }}
          onClose={() => setShowCustomModal(false)}
        />
      )}
    </>
  );
}
