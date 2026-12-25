import type { CharacterId } from '@/types';

interface RigIllustrationProps {
  characterId: CharacterId;
}

/**
 * Clean minimal character previews matching MotionCraft AI's light lavender aesthetic.
 */
export function RigIllustration({ characterId }: RigIllustrationProps) {
  if (characterId === 'skeleton') {
    return (
      <svg viewBox="0 0 240 220" className="h-44 w-full" fill="none" aria-label="Classic Skeleton preview">
        <ellipse cx="120" cy="196" rx="54" ry="8" fill="#DDD6FE" />
        <path
          d="M120 56V116M90 78H150M90 78L78 122M150 78L164 114M104 116H136M104 116L98 158L94 190M136 116L144 156L148 190"
          stroke="#7C3AED"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="120" cy="40" r="14" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="3.5" />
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
      <svg viewBox="0 0 240 220" className="h-44 w-full" fill="none" aria-label="Friendly Robot preview">
        <ellipse cx="120" cy="196" rx="58" ry="8" fill="#DDD6FE" />
        <rect x="92" y="76" width="56" height="58" rx="14" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.5" />
        <rect x="108" y="92" width="24" height="18" rx="5" fill="#F5F3FF" stroke="#7C3AED" strokeWidth="2" />
        <circle cx="120" cy="101" r="4" fill="#7C3AED" />
        <rect x="98" y="28" width="44" height="36" rx="12" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.5" />
        <rect x="105" y="40" width="30" height="11" rx="5.5" fill="#18181B" />
        <circle cx="114" cy="45.5" r="2.8" fill="#A78BFA" />
        <circle cx="126" cy="45.5" r="2.8" fill="#A78BFA" />
        <line x1="120" y1="28" x2="120" y2="18" stroke="#7C3AED" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="120" cy="15" r="4" fill="#7C3AED" />
        <circle cx="84" cy="84" r="8" fill="#7C3AED" />
        <rect x="70" y="90" width="14" height="44" rx="7" transform="rotate(8 77 112)" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2" />
        <circle cx="156" cy="84" r="8" fill="#7C3AED" />
        <rect x="156" y="88" width="14" height="42" rx="7" transform="rotate(-14 163 109)" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2" />
        <rect x="98" y="138" width="18" height="48" rx="8" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.2" />
        <circle cx="107" cy="162" r="5" fill="#7C3AED" />
        <rect x="124" y="138" width="18" height="48" rx="8" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="2.2" />
        <circle cx="133" cy="162" r="5" fill="#7C3AED" />
        <rect x="92" y="182" width="26" height="10" rx="5" fill="#18181B" />
        <rect x="122" y="182" width="26" height="10" rx="5" fill="#18181B" />
      </svg>
    );
  }

  if (characterId === 'realistic') {
    return (
      <svg viewBox="0 0 240 220" className="h-44 w-full" fill="none" aria-label="Realistic Human preview">
        <ellipse cx="120" cy="196" rx="50" ry="8" fill="#DDD6FE" />
        {/* Ponytail */}
        <path d="M132 32C146 34 152 46 146 62C141 56 136 46 132 38" fill="#3F3F46" />
        {/* Head & Neck */}
        <circle cx="120" cy="38" r="15" fill="#F1C7A8" stroke="#E5B391" strokeWidth="1.5" />
        <path d="M107 34C108 23 132 23 133 34C128 29 113 29 107 34Z" fill="#27272A" />
        <rect x="114" y="51" width="12" height="12" rx="4" fill="#F1C7A8" />
        {/* Athletic Top & Torso */}
        <path d="M98 66C106 60 134 60 142 66L138 106H102L98 66Z" fill="#52525B" />
        <path d="M102 106H138L136 116H104L102 106Z" fill="#F1C7A8" />
        {/* Arms */}
        <path d="M98 68L82 114" stroke="#F1C7A8" strokeWidth="11" strokeLinecap="round" />
        <path d="M142 68L158 114" stroke="#F1C7A8" strokeWidth="11" strokeLinecap="round" />
        {/* Athletic Pants */}
        <path d="M102 116H138L142 184H125L120 140L115 184H98L102 116Z" fill="#27272A" />
        {/* Sneakers */}
        <rect x="92" y="182" width="24" height="11" rx="5.5" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.8" />
        <rect x="124" y="182" width="24" height="11" rx="5.5" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 220" className="h-44 w-full" fill="none" aria-label="Shibu Cartoon preview">
      <ellipse cx="120" cy="196" rx="54" ry="8" fill="#DDD6FE" />
      {/* Body */}
      <path d="M94 98C94 82 146 82 146 98L150 142H90L94 98Z" fill="#312E81" />
      <path d="M112 90L120 112L128 90H112Z" fill="#FFFFFF" />
      <path d="M118 96H122L121 116L120 120L119 116L118 96Z" fill="#7C3AED" />
      {/* Head & Stylized Hair */}
      <circle cx="120" cy="56" r="26" fill="#FDE6D2" stroke="#F3D1B4" strokeWidth="1.5" />
      <path d="M92 54C92 30 148 30 148 54C144 40 132 36 120 42C108 36 96 40 92 54Z" fill="#4338CA" />
      <circle cx="110" cy="58" r="3.6" fill="#18181B" />
      <circle cx="130" cy="58" r="3.6" fill="#18181B" />
      <path d="M114 69C117 72 123 72 126 69" stroke="#7C3AED" strokeWidth="2.4" strokeLinecap="round" />
      {/* Arms */}
      <path d="M92 98L74 128" stroke="#312E81" strokeWidth="12" strokeLinecap="round" />
      <path d="M148 98L166 126" stroke="#312E81" strokeWidth="12" strokeLinecap="round" />
      {/* Legs */}
      <path d="M108 142L104 182" stroke="#18181B" strokeWidth="14" strokeLinecap="round" />
      <path d="M132 142L136 182" stroke="#18181B" strokeWidth="14" strokeLinecap="round" />
      <ellipse cx="102" cy="189" rx="13" ry="7" fill="#7C3AED" />
      <ellipse cx="138" cy="189" rx="13" ry="7" fill="#7C3AED" />
    </svg>
  );
}
