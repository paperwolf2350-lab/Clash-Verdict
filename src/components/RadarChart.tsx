import React from 'react';
import { Fighter, STAT_KEYS, STAT_META } from '../types';

interface RadarChartProps {
  fighterA: Fighter;
  fighterB: Fighter;
}

export const RadarChart: React.FC<RadarChartProps> = ({ fighterA, fighterB }) => {
  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 104;
  const levels = [25, 50, 75, 100];

  const angleFor = (index: number) =>
    (Math.PI * 2 * index) / STAT_KEYS.length - Math.PI / 2;

  const pointAt = (index: number, value: number) => {
    const angle = angleFor(index);
    const r = (value / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const polygonPoints = (fighter: Fighter) =>
    STAT_KEYS.map((key, idx) => {
      const pt = pointAt(idx, fighter.stats[key]);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    }).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        style={{ width: '100%', maxWidth: 300, height: 'auto', overflow: 'visible' }}
        aria-label="Combat Stats Radar Chart"
      >
        {/* Concentric grid webs */}
        {levels.map((lvl) => {
          const pts = STAT_KEYS.map((_, idx) => {
            const pt = pointAt(idx, lvl);
            return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth={lvl === 100 ? 1.4 : 1}
            />
          );
        })}

        {/* Axis spokes */}
        {STAT_KEYS.map((key, idx) => {
          const end = pointAt(idx, 100);
          const labelPos = pointAt(idx, 122);
          return (
            <g key={key}>
              <line
                x1={cx}
                y1={cy}
                x2={end.x}
                y2={end.y}
                stroke="rgba(148, 163, 184, 0.16)"
                strokeWidth={1}
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#94a3b8"
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {STAT_META[key].short}
              </text>
            </g>
          );
        })}

        {/* Fighter A Polygon */}
        <polygon
          points={polygonPoints(fighterA)}
          fill="rgba(0, 212, 255, 0.22)"
          stroke="#00d4ff"
          strokeWidth={2.2}
        />

        {/* Fighter B Polygon */}
        <polygon
          points={polygonPoints(fighterB)}
          fill="rgba(255, 46, 85, 0.22)"
          stroke="#ff2e55"
          strokeWidth={2.2}
        />

        {/* Vertex Dots */}
        {STAT_KEYS.map((key, idx) => {
          const ptA = pointAt(idx, fighterA.stats[key]);
          const ptB = pointAt(idx, fighterB.stats[key]);
          return (
            <g key={`dots-${key}`}>
              <circle cx={ptA.x} cy={ptA.y} r={3.5} fill="#00d4ff" />
              <circle cx={ptB.x} cy={ptB.y} r={3.5} fill="#ff2e55" />
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div
        style={{
          display: 'flex',
          gap: 18,
          fontSize: '0.78rem',
          fontFamily: 'JetBrains Mono, monospace',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 2,
              background: '#00d4ff',
              display: 'inline-block',
            }}
          />
          <span style={{ color: '#e2e8f0' }}>{fighterA.name}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 2,
              background: '#ff2e55',
              display: 'inline-block',
            }}
          />
          <span style={{ color: '#e2e8f0' }}>{fighterB.name}</span>
        </div>
      </div>
    </div>
  );
};
