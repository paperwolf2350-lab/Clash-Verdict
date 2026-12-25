import React, { useEffect, useState } from 'react';
import { Fighter } from '../types';

interface FighterAvatarProps {
  fighter: Fighter;
  size?: number;
  accentColor?: string;
}

export const FighterAvatar: React.FC<FighterAvatarProps> = ({
  fighter,
  size = 44,
  accentColor,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  // Reset error state whenever fighter or imageUrl changes
  useEffect(() => {
    setImgFailed(false);
  }, [fighter.id, fighter.imageUrl]);

  const color = accentColor || fighter.accent || '#00d4ff';

  if (fighter.imageUrl && !imgFailed) {
    return (
      <div
        className="fighter-avatar-frame"
        style={{
          width: size,
          height: size,
          borderColor: `${color}88`,
          boxShadow: `0 0 14px ${color}28`,
        }}
      >
        <img
          src={fighter.imageUrl}
          alt={fighter.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="fighter-avatar-img"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className="monogram-badge"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(13, Math.round(size * 0.34)),
        background: `${color}22`,
        border: `1px solid ${color}66`,
        color,
      }}
    >
      {fighter.monogram}
    </div>
  );
};
