import React, { useState } from 'react';
import { KeyRound, Plus, X } from 'lucide-react';
import { Archetype, Fighter, STAT_KEYS, STAT_META, StatKey } from '../types';

interface AiSettingsModalProps {
  apiKey: string;
  forceAi: boolean;
  useWebSearch: boolean;
  onSave: (key: string, forceAi: boolean, useWebSearch: boolean) => void;
  onClose: () => void;
}

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  apiKey,
  forceAi,
  useWebSearch,
  onSave,
  onClose,
}) => {
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftForce, setDraftForce] = useState(forceAi);
  const [draftSearch, setDraftSearch] = useState(useWebSearch);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={20} color="#00d4ff" />
            Gemini AI Matchup Mode
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <p className="modal-sub">
          <strong>Cost-Minimized Eco Mode:</strong> Uses <code>gemini-3.5-flash-lite</code>{' '}
          ($0.30/1M in, $2.50/1M out) to scout <em>only</em> missing characters once
          (~$0.0011 each), caches them permanently in your browser, and runs all 1,000-bout
          simulations locally for $0. Protected by a 15 scouts/hour rate cap.
        </p>

        <div className="form-group">
          <label className="form-label" htmlFor="gemini-key">
            Gemini API Key
          </label>
          <input
            id="gemini-key"
            type="password"
            className="form-input"
            placeholder="AIzaSy..."
            value={draftKey}
            onChange={(e) => setDraftKey(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: '0.85rem',
              color: '#cbd5e1',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={draftSearch}
              onChange={(e) => setDraftSearch(e.target.checked)}
            />
            Google Search Grounding (5,000 free/mo — verifies obscure &amp; new characters like
            &ldquo;Altair from Re:Creators&rdquo;)
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: '0.85rem',
              color: '#cbd5e1',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={draftForce}
              onChange={(e) => setDraftForce(e.target.checked)}
            />
            Use Gemini AI even for built-in roster fighters (custom live commentary)
          </label>
        </div>

        <div className="modal-footer">
          {apiKey && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                onSave('', false, true);
                onClose();
              }}
            >
              Clear Key
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-ai-active"
            onClick={() => {
              onSave(draftKey.trim(), draftForce, draftSearch);
              onClose();
            }}
          >
            Save AI Settings
          </button>
        </div>
      </div>
    </div>
  );
};

interface CustomFighterModalProps {
  initialName?: string;
  onCreate: (fighter: Fighter) => void;
  onClose: () => void;
}

const TIER_POWER: Record<Fighter['tier'], number> = {
  Mortal: 190,
  'Peak Human': 320,
  Superhuman: 540,
  Planetary: 770,
  Cosmic: 940,
};

export const CustomFighterModal: React.FC<CustomFighterModalProps> = ({
  initialName = '',
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState(initialName);
  const [universe, setUniverse] = useState('Custom Universe');
  const [title, setTitle] = useState('Wildcard Challenger');
  const [tier, setTier] = useState<Fighter['tier']>('Superhuman');
  const [archetype, setArchetype] = useState<Archetype>('brawler');
  const [weapon, setWeapon] = useState('Signature Finisher');
  const [feat, setFeat] = useState('Proven combatant across high-stakes battles');
  const [weakness, setWeakness] = useState('Overextends during aggressive combos');
  const [stats, setStats] = useState<Record<StatKey, number>>({
    strength: 75,
    speed: 75,
    durability: 75,
    battleIQ: 75,
    abilities: 75,
    combatSkill: 75,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const fighter: Fighter = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      universe: universe.trim() || 'Custom',
      title: title.trim() || 'Challenger',
      tier,
      powerRating: TIER_POWER[tier],
      accent: '#a855f7',
      monogram: name.trim().slice(0, 2).toUpperCase(),
      archetype,
      stats,
      weapons: weapon
        .split(',')
        .map((w) => w.trim())
        .filter(Boolean),
      signatureFeats: [feat.trim() || 'Custom combat feat'],
      weaknesses: [weakness.trim() || 'No documented weakness'],
      isCustom: true,
    };
    onCreate(fighter);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Plus size={20} color="#f5b700" />
            Create Custom Fighter
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <p className="modal-sub">
          Build your own fighter stat sheet to run through the 1,000-fight simulator — no API key
          required.
        </p>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Fighter Name</label>
              <input
                className="form-input"
                required
                placeholder="e.g. Deadpool"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Universe / Origin</label>
              <input
                className="form-input"
                value={universe}
                onChange={(e) => setUniverse(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Power Tier</label>
              <select
                className="form-select"
                value={tier}
                onChange={(e) => setTier(e.target.value as Fighter['tier'])}
              >
                <option value="Mortal">Mortal (Historical / Real)</option>
                <option value="Peak Human">Peak Human (Batman / Wick)</option>
                <option value="Superhuman">Superhuman (Spider-Man / Vader)</option>
                <option value="Planetary">Planetary (Omni-Man / Naruto)</option>
                <option value="Cosmic">Cosmic (Superman / Goku)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Combat Archetype</label>
              <select
                className="form-select"
                value={archetype}
                onChange={(e) => setArchetype(e.target.value as Archetype)}
              >
                <option value="brawler">Brawler</option>
                <option value="speedster">Speedster</option>
                <option value="tactician">Tactician</option>
                <option value="mystic">Mystic / Hax</option>
                <option value="marksman">Marksman</option>
                <option value="juggernaut">Juggernaut</option>
              </select>
            </div>
          </div>

          <div className="slider-grid">
            {STAT_KEYS.map((key) => (
              <div key={key} className="form-group" style={{ marginBottom: 4 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.75rem',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                >
                  <span style={{ color: '#94a3b8' }}>{STAT_META[key].label}</span>
                  <span style={{ color: '#00d4ff', fontWeight: 700 }}>{stats[key]}</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={stats[key]}
                  onChange={(e) =>
                    setStats((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                />
              </div>
            ))}
          </div>

          <div className="form-group">
            <label className="form-label">Weapons / Abilities (comma-separated)</label>
            <input
              className="form-input"
              value={weapon}
              onChange={(e) => setWeapon(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Signature Feat</label>
            <input
              className="form-input"
              value={feat}
              onChange={(e) => setFeat(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Key Weakness</label>
            <input
              className="form-input"
              value={weakness}
              onChange={(e) => setWeakness(e.target.value)}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-ai-active">
              Add Fighter to Roster
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
