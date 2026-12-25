import type { CharacterId } from '@/types';

interface RigIllustrationProps {
  characterId: CharacterId;
}

/**
 * Original minimal geometric illustrations representing each procedural rig style.
 * Clearly labeled in the UI as procedural rig concepts (not live AI capture outputs).
 */
export function RigIllustration({ characterId }: RigIllustrationProps) {
  if (characterId === 'skeleton') {
    return (
      <svg viewBox="0 0 240 220" className="h-44 w-full" fill="none" aria-label="3D Skeleton rig concept">
        <ellipse cx="120" cy="196" rx="54" ry="8" fill="#EDE9FE" />
        {/* Bones */}
        <path
          d="M120 56V116M90 78H150M90 78L78 122M150 78L164 114M104 116H136M104 116L98 158L94 190M136 116L144 156L148 190"
          stroke="#7C3AED"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Head */}
        <circle cx="120" cy="40" r="14" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="3.5" />
        {/* Key joints */}
        {[
          [90, 78],
          [150, 78],
          [120, 78],
          [84, 100],
          [157, 96],
          [78, 122],
          [164, 114],
          [104, 116],
          [136, 116],
          [98, 158],
          [144, 156],
          [94, 190],
          [148, 190],
        ].map(([cx, cy]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r="5.5"
            fill="#FFFFFF"
            stroke="#7C3AED"
            strokeWidth="2.8"
          />
        ))}
      </svg>
    );
  }

  if (characterId === 'robot') {
    return (
      <svg viewBox="0 0 240 220" className="h-44 w-full" fill="none" aria-label="Unit-M Robot rig concept">
        <ellipse cx="120" cy="196" rx="58" ry="8" fill="#EDE9FE" />
        {/* Torso */}
        <rect x="92" y="76" width="56" height="58" rx="14" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.5" />
        <rect x="108" y="92" width="24" height="18" rx="5" fill="#F5F3FF" stroke="#7C3AED" strokeWidth="2" />
        <circle cx="120" cy="101" r="4" fill="#7C3AED" />
        {/* Head */}
        <rect x="98" y="28" width="44" height="36" rx="12" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.5" />
        <rect x="105" y="40" width="30" height="11" rx="5.5" fill="#18181B" />
        <circle cx="114" cy="45.5" r="2.8" fill="#A78BFA" />
        <circle cx="126" cy="45.5" r="2.8" fill="#A78BFA" />
        {/* Antenna */}
        <line x1="120" y1="28" x2="120" y2="18" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="120" cy="15" r="4" fill="#7C3AED" />
        {/* Arms */}
        <circle cx="84" cy="84" r="8" fill="#7C3AED" />
        <rect x="70" y="90" width="14" height="44" rx="7" transform="rotate(8 77 112)" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2" />
        <circle cx="156" cy="84" r="8" fill="#7C3AED" />
        <rect x="156" y="88" width="14" height="42" rx="7" transform="rotate(-14 163 109)" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2" />
        {/* Legs */}
        <rect x="98" y="138" width="18" height="48" rx="8" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.2" />
        <circle cx="107" cy="162" r="5" fill="#7C3AED" />
        <rect x="124" y="138" width="18" height="48" rx="8" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.2" />
        <circle cx="133" cy="162" r="5" fill="#7C3AED" />
        <rect x="92" y="182" width="26" height="10" rx="5" fill="#18181B" />
        <rect x="122" y="182" width="26" height="10" rx="5" fill="#18181B" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 220" className="h-44 w-full" fill="none" aria-label="Pipo Cartoon rig concept">
      <ellipse cx="120" cy="196" rx="54" ry="8" fill="#EDE9FE" />
      {/* Body */}
      <ellipse cx="120" cy="116" rx="34" ry="38" fill="#7C3AED" />
      <ellipse cx="120" cy="120" rx="20" ry="22" fill="#F5F3FF" />
      {/* Head */}
      <circle cx="120" cy="56" r="28" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.5" />
      <circle cx="110" cy="54" r="4" fill="#18181B" />
      <circle cx="130" cy="54" r="4" fill="#18181B" />
      <path d="M112 65C116 69 124 69 128 65" stroke="#7C3AED" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="96" cy="36" r="9" fill="#A78BFA" />
      <circle cx="144" cy="36" r="9" fill="#A78BFA" />
      {/* Arms */}
      <path d="M88 104C72 98 64 114 68 128" stroke="#A78BFA" strokeWidth="14" strokeLinecap="round" />
      <path d="M152 104C168 94 176 78 172 64" stroke="#A78BFA" strokeWidth="14" strokeLinecap="round" />
      {/* Legs */}
      <path d="M107 148L102 184" stroke="#A78BFA" strokeWidth="15" strokeLinecap="round" />
      <path d="M133 148L138 184" stroke="#A78BFA" strokeWidth="15" strokeLinecap="round" />
      <ellipse cx="99" cy="189" rx="14" ry="7" fill="#18181B" />
      <ellipse cx="141" cy="189" rx="14" ry="7" fill="#18181B" />
    </svg>
  );
}
