import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, UserCheck } from 'lucide-react';
import { Fighter } from '../types';

interface FighterInputProps {
  side: 'A' | 'B';
  value: string;
  onChange: (name: string) => void;
  matchedFighter?: Fighter;
  allFighters: Fighter[];
  aiEnabled: boolean;
}

export const FighterInput: React.FC<FighterInputProps> = ({
  side,
  value,
  onChange,
  matchedFighter,
  allFighters,
  aiEnabled,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const query = value.trim().toLowerCase();
  const suggestions = allFighters
    .filter(
      (f) =>
        !query ||
        f.name.toLowerCase().includes(query) ||
        f.universe.toLowerCase().includes(query) ||
        (f.aliases ?? []).some((al) => al.toLowerCase().includes(query))
    )
    .slice(0, 8);

  const cornerColor = side === 'A' ? '#00d4ff' : '#ff2e55';

  return (
    <div className={`corner-card ${side === 'A' ? 'corner-a' : 'corner-b'}`}>
      <div className="corner-label">
        <span className="corner-label-tag">
          {side === 'A' ? 'CORNER A // BLUE' : 'CORNER B // RED'}
        </span>
        <span style={{ color: '#64748b' }}>
          {matchedFighter ? `PWR ${matchedFighter.powerRating}` : aiEnabled ? 'AI READY' : 'SELECT OR TYPE'}
        </span>
      </div>

      <div className="fighter-input-wrap" ref={wrapRef}>
        <input
          className="fighter-input"
          type="text"
          value={value}
          placeholder={
            side === 'A'
              ? 'Enter fighter (e.g. Goku, Altair from Re:Creators)...'
              : 'Enter opponent (e.g. Superman, SpongeBob, Gojo)...'
          }
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          aria-label={`Fighter ${side} name`}
        />

        {open && suggestions.length > 0 && (
          <div className="autocomplete-list">
            {suggestions.map((f) => (
              <button
                key={f.id}
                type="button"
                className="autocomplete-item"
                onClick={() => {
                  onChange(f.name);
                  setOpen(false);
                }}
              >
                <div>
                  <div className="autocomplete-name">{f.name}</div>
                  <div className="autocomplete-meta">
                    {f.universe} • {f.title}
                  </div>
                </div>
                <span className="tier-pill">{f.tier}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Status Preview Strip */}
      <div className="fighter-preview-strip">
        {matchedFighter ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                className="monogram-badge"
                style={{
                  background: `${cornerColor}22`,
                  border: `1px solid ${cornerColor}66`,
                  color: cornerColor,
                }}
              >
                {matchedFighter.monogram}
              </div>
              <div>
                <div
                  style={{
                    fontFamily: 'Chakra Petch, sans-serif',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <UserCheck size={14} color={cornerColor} />
                  {matchedFighter.universe}
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                  {matchedFighter.title}
                </div>
              </div>
            </div>
            <span className="tier-pill">{matchedFighter.tier}</span>
          </>
        ) : value.trim() ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
            <Sparkles size={18} color={aiEnabled ? '#00d4ff' : '#f5b700'} />
            <div style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
              {aiEnabled ? (
                <>
                  <strong>AI Scout</strong> will analyze &amp; add{' '}
                  <strong>{value.trim()}</strong> to the arena live.
                </>
              ) : (
                <>
                  Not in built-in roster. Enable <strong>AI Mode</strong> or{' '}
                  <strong>+ Custom Fighter</strong> to use &ldquo;{value.trim()}&rdquo;.
                </>
              )}
            </div>
          </div>
        ) : (
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Pick from 40+ built-in fighters (aliases &amp; typos supported) or type anyone.
          </div>
        )}
      </div>
    </div>
  );
};
