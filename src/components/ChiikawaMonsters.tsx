import type { MonsterId } from '../types'

export const MONSTER_NAMES: Record<MonsterId, string> = {
  tofu: '豆腐擬態怪',
  janken_rabbit: '猜拳兔擬態怪',
  beetle: '獨角仙擬態怪',
  giftbox: '禮物盒擬態怪',
  baku: '惡夢貘',
  goblin: '哥布林小隊',
  siren: '賽蓮海妖',
  cockroach: '飛天大強',
  chimera: '粉紅大奇美拉',
  bigbird: '大鳥怪',
  aphasia_lord: '失語異變大魔王',
}

export const MIMIC_IDS: MonsterId[] = ['tofu', 'janken_rabbit', 'beetle', 'giftbox']
export const MINI_BOSS_IDS: MonsterId[] = ['baku', 'goblin', 'siren', 'cockroach']
export const BIG_BOSS_IDS: MonsterId[] = ['chimera', 'bigbird', 'aphasia_lord']

export function isMonsterId(s: string): s is MonsterId {
  return s in MONSTER_NAMES
}

interface Props {
  id: MonsterId
  state: 'idle' | 'hit' | 'dead' | 'rage'
  size?: number
}

const INK = '#3a261c'

/** Reusable face overlays for Mimic monsters: idle cute-creepy, hit > < tearing up, dead @ @ dizzy */
function MimicFace({ state, cy = 78 }: { state: Props['state']; cy?: number }) {
  if (state === 'dead') {
    return (
      <g>
        {/* @ @ dizzy eyes */}
        <g stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round">
          <path d={`M50 ${cy} c0-7 10-7 10 0 c0 5-7 5-7 1 c0-2 3-2 3 0`} />
          <path d={`M80 ${cy} c0-7 10-7 10 0 c0 5-7 5-7 1 c0-2 3-2 3 0`} />
        </g>
        {/* wavy dizzy mouth */}
        <path d={`M62 ${cy + 14} q4-5 8 0 t8 0`} stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        {/* escape bubbles */}
        <circle cx="30" cy="40" r="8" fill="#e0f2fe" stroke={INK} strokeWidth="2.5" opacity="0.9" />
        <circle cx="112" cy="36" r="6" fill="#fce7f3" stroke={INK} strokeWidth="2.5" opacity="0.9" />
        <circle cx="118" cy="60" r="4.5" fill="#e0f2fe" stroke={INK} strokeWidth="2" opacity="0.85" />
      </g>
    )
  }
  if (state === 'hit') {
    return (
      <g>
        {/* > < scrunched eyes */}
        <path d={`M47 ${cy - 6} L59 ${cy} L47 ${cy + 6}`} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={`M93 ${cy - 6} L81 ${cy} L93 ${cy + 6}`} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {/* flying tears */}
        <path d={`M42 ${cy + 2} q-12 2 -16 10`} stroke="#7dd3fc" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="24" cy={cy + 14} r="3.5" fill="#7dd3fc" />
        <path d={`M98 ${cy + 2} q12 2 16 10`} stroke="#7dd3fc" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle cx="116" cy={cy + 14} r="3.5" fill="#7dd3fc" />
        {/* creepy jagged crying mouth */}
        <path d={`M57 ${cy + 14} Q70 ${cy + 4} 83 ${cy + 14} Q70 ${cy + 24} 57 ${cy + 14} Z`} fill="#fca5a5" stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
        <path d={`M63 ${cy + 12} l3 4 l4-4 l4 4 l3-4`} stroke="#fff" strokeWidth="2" fill="none" />
      </g>
    )
  }
  // idle
  return (
    <g>
      <circle cx="54" cy={cy} r="5.5" fill={INK} />
      <circle cx="52" cy={cy - 2} r="2" fill="#fff" />
      <circle cx="86" cy={cy} r="5.5" fill={INK} />
      <circle cx="84" cy={cy - 2} r="2" fill="#fff" />
      <ellipse cx="44" cy={cy + 8} rx="7" ry="4" fill="#fbcfe8" opacity="0.85" />
      <ellipse cx="96" cy={cy + 8} rx="7" ry="4" fill="#fbcfe8" opacity="0.85" />
      <path d={`M63 ${cy + 9} Q70 ${cy + 15} 77 ${cy + 9}`} stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </g>
  )
}

export default function ChiikawaMonsterSvg({ id, state, size = 128 }: Props) {
  const isRage = state === 'rage'
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      className={`sticker-outline select-none ${state === 'dead' ? 'mimic-escape' : ''}`}
      aria-label={MONSTER_NAMES[id]}
    >
      {/* 1. 豆腐擬態怪 */}
      {id === 'tofu' && (
        <g>
          {/* little legs */}
          <ellipse cx="50" cy="118" rx="9" ry="6" fill="#fffdf7" stroke={INK} strokeWidth="4" />
          <ellipse cx="90" cy="118" rx="9" ry="6" fill="#fffdf7" stroke={INK} strokeWidth="4" />
          {/* soft tofu cube */}
          <rect x="28" y="34" width="84" height="82" rx="20" fill="#fffdf7" stroke={INK} strokeWidth="4.5" />
          {/* subtle shading */}
          <path d="M32 96 Q70 106 108 96 L108 100 Q108 114 94 114 L46 114 Q32 114 32 100 Z" fill="#fef3c7" opacity="0.6" />
          {/* green onion + ginger garnish on head */}
          <ellipse cx="64" cy="34" rx="11" ry="6" fill="#86efac" stroke={INK} strokeWidth="3.5" />
          <ellipse cx="78" cy="36" rx="9" ry="5" fill="#4ade80" stroke={INK} strokeWidth="3.5" />
          <circle cx="52" cy="38" r="5" fill="#fde68a" stroke={INK} strokeWidth="3" />
          <MimicFace state={state} cy={76} />
        </g>
      )}

      {/* 2. 猜拳兔擬態怪 */}
      {id === 'janken_rabbit' && (
        <g>
          {/* long ears */}
          <ellipse cx="52" cy="30" rx="10" ry="26" transform="rotate(-12 52 30)" fill="#fce7f3" stroke={INK} strokeWidth="4.5" />
          <ellipse cx="52" cy="32" rx="4.5" ry="15" transform="rotate(-12 52 32)" fill="#f9a8d4" />
          <ellipse cx="88" cy="30" rx="10" ry="26" transform="rotate(12 88 30)" fill="#fce7f3" stroke={INK} strokeWidth="4.5" />
          <ellipse cx="88" cy="32" rx="4.5" ry="15" transform="rotate(12 88 32)" fill="#f9a8d4" />
          {/* body */}
          <ellipse cx="70" cy="84" rx="42" ry="38" fill="#fdf2f8" stroke={INK} strokeWidth="4.5" />
          {/* janken scissors hand */}
          <g transform="translate(100, 74)">
            <circle cx="10" cy="12" r="10" fill="#fdf2f8" stroke={INK} strokeWidth="4" />
            <path d="M8 4 L4 -8 M14 4 L20 -7" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          </g>
          <MimicFace state={state} cy={80} />
        </g>
      )}

      {/* 3. 獨角仙擬態怪 (カブトムシ / 甲蟲風) */}
      {id === 'beetle' && (
        <g>
          {/* cute horn */}
          <path d="M70 42 L70 16 M70 22 L58 14 M70 22 L82 14" stroke={INK} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* little legs */}
          <path d="M34 94 L20 100 M36 106 L24 114 M106 94 L120 100 M104 106 L116 114" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          {/* round caramel body */}
          <ellipse cx="70" cy="82" rx="43" ry="39" fill="#f5d0a9" stroke={INK} strokeWidth="4.5" />
          {/* shell rim */}
          <path d="M32 66 Q70 52 108 66" stroke={INK} strokeWidth="3.5" fill="none" />
          <MimicFace state={state} cy={84} />
        </g>
      )}

      {/* 4. 禮物盒擬態怪 */}
      {id === 'giftbox' && (
        <g>
          {/* ribbon bow */}
          <ellipse cx="56" cy="28" rx="14" ry="9" transform="rotate(-20 56 28)" fill="#f472b6" stroke={INK} strokeWidth="4" />
          <ellipse cx="84" cy="28" rx="14" ry="9" transform="rotate(20 84 28)" fill="#f472b6" stroke={INK} strokeWidth="4" />
          <circle cx="70" cy="30" r="6" fill="#fbcfe8" stroke={INK} strokeWidth="3.5" />
          {/* box body */}
          <rect x="28" y="38" width="84" height="78" rx="14" fill="#fef08a" stroke={INK} strokeWidth="4.5" />
          {/* ribbon stripes */}
          <rect x="62" y="38" width="16" height="78" fill="#f9a8d4" stroke={INK} strokeWidth="3" />
          <rect x="28" y="64" width="84" height="14" fill="#f9a8d4" stroke={INK} strokeWidth="3" />
          {/* peeking monster eyes panel */}
          <rect x="38" y="60" width="64" height="44" rx="12" fill="#fffbeb" stroke={INK} strokeWidth="3.5" />
          <MimicFace state={state} cy={80} />
        </g>
      )}

      {/* 5. 惡夢貘 (第 3 關小 Boss) */}
      {id === 'baku' && (
        <g>
          {/* nightmare bubbles */}
          <circle cx="24" cy="34" r="10" fill="#c4b5fd" stroke={INK} strokeWidth="3.5" opacity="0.9" />
          <circle cx="116" cy="30" r="12" fill="#ddd6fe" stroke={INK} strokeWidth="3.5" opacity="0.9" />
          <text x="111" y="35" fontSize="13" fontWeight="900" fill={INK}>Z</text>
          {/* ears */}
          <ellipse cx="42" cy="40" rx="12" ry="15" fill="#e9d5ff" stroke={INK} strokeWidth="4.5" />
          <ellipse cx="98" cy="40" rx="12" ry="15" fill="#e9d5ff" stroke={INK} strokeWidth="4.5" />
          {/* chunky baku body */}
          <ellipse cx="70" cy="80" rx="46" ry="42" fill="#f3e8ff" stroke={INK} strokeWidth="4.5" />
          {/* dark belly */}
          <path d="M28 88 Q70 76 112 88 Q106 120 70 122 Q34 120 28 88 Z" fill="#a78bfa" stroke={INK} strokeWidth="3.5" />
          {/* sleepy eerie eyes */}
          <path d={state === 'hit' ? 'M44 64 L56 70 L44 76' : 'M42 70 Q50 62 58 70'} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d={state === 'hit' ? 'M96 64 L84 70 L96 76' : 'M82 70 Q90 62 98 70'} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
          {/* trunk snout */}
          <path d="M62 74 Q70 70 78 74 Q82 96 70 100 Q58 96 62 74 Z" fill="#d8b4fe" stroke={INK} strokeWidth="4" />
          <circle cx="67" cy="92" r="2.2" fill={INK} />
          <circle cx="73" cy="92" r="2.2" fill={INK} />
        </g>
      )}

      {/* 6. 哥布林小隊 (第 3 關小 Boss) */}
      {id === 'goblin' && (
        <g>
          {/* pointed goblin ears */}
          <path d="M32 62 L12 46 L28 78 Z" fill="#bbf7d0" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M108 62 L128 46 L112 78 Z" fill="#bbf7d0" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          {/* fork weapon */}
          <path d="M116 32 L116 105 M108 32 L108 46 L124 46 L124 32" stroke="#94a3b8" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          {/* round goblin body */}
          <ellipse cx="68" cy="78" rx="42" ry="40" fill="#bbf7d0" stroke={INK} strokeWidth="4.5" />
          {/* loincloth / overalls */}
          <path d="M32 94 Q68 88 104 94 Q98 118 68 118 Q38 118 32 94 Z" fill="#fde68a" stroke={INK} strokeWidth="3.5" />
          {/* mischievous eyebrows & eyes */}
          <path d="M44 58 L58 64 M92 58 L78 64" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <circle cx="52" cy="70" r="5" fill={INK} />
          <circle cx="84" cy="70" r="5" fill={INK} />
          {/* pointy grin */}
          <path d="M52 84 Q68 94 84 84" stroke={INK} strokeWidth="3.8" fill="none" strokeLinecap="round" />
          <path d="M58 86 L61 91 L64 87 M72 87 L75 91 L78 86" fill="#fff" stroke={INK} strokeWidth="2" />
        </g>
      )}

      {/* 7. 賽蓮海妖 (第 3 關小 Boss，聽力特化) */}
      {id === 'siren' && (
        <g>
          {/* floating musical notes */}
          <text x="14" y="42" fontSize="22" fontWeight="900" fill="#67e8f9" stroke={INK} strokeWidth="1.2">♪</text>
          <text x="108" y="38" fontSize="22" fontWeight="900" fill="#f9a8d4" stroke={INK} strokeWidth="1.2">♫</text>
          {/* mermaid tail */}
          <path d="M70 104 Q102 108 118 88 Q122 104 110 116 Q92 126 70 116 Z" fill="#67e8f9" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          {/* hair */}
          <ellipse cx="66" cy="64" rx="40" ry="38" fill="#a5f3fc" stroke={INK} strokeWidth="4.5" />
          {/* pale face */}
          <ellipse cx="66" cy="68" rx="30" ry="27" fill="#fff1f2" stroke={INK} strokeWidth="4" />
          {/* starfish clip */}
          <circle cx="90" cy="40" r="9" fill="#fda4af" stroke={INK} strokeWidth="3.5" />
          {/* mysterious eyes */}
          <ellipse cx="54" cy="68" rx="5.5" ry="6.5" fill={INK} />
          <circle cx="52" cy="65" r="2.2" fill="#fff" />
          <ellipse cx="78" cy="68" rx="5.5" ry="6.5" fill={INK} />
          <circle cx="76" cy="65" r="2.2" fill="#fff" />
          <ellipse cx="44" cy="75" rx="6" ry="3.5" fill="#fbcfe8" />
          <ellipse cx="88" cy="75" rx="6" ry="3.5" fill="#fbcfe8" />
          <path d="M60 80 Q66 86 72 80" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </g>
      )}

      {/* 8. 飛天大強 (第 3 關小 Boss) */}
      {id === 'cockroach' && (
        <g>
          {/* antennae */}
          <path d="M56 36 Q38 14 18 18 M84 36 Q102 14 122 18" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
          {/* buzzing wings */}
          <ellipse cx="32" cy="74" rx="22" ry="12" transform="rotate(-24 32 74)" fill="#fed7aa" stroke={INK} strokeWidth="4" opacity="0.9" />
          <ellipse cx="108" cy="74" rx="22" ry="12" transform="rotate(24 108 74)" fill="#fed7aa" stroke={INK} strokeWidth="4" opacity="0.9" />
          {/* glossy brown body */}
          <ellipse cx="70" cy="78" rx="34" ry="44" fill="#92400e" stroke={INK} strokeWidth="4.5" />
          <ellipse cx="70" cy="54" rx="26" ry="18" fill="#b45309" stroke={INK} strokeWidth="3.5" />
          {/* highlight */}
          <ellipse cx="58" cy="84" rx="6" ry="14" fill="#d97706" opacity="0.5" />
          {/* startled eyes */}
          <circle cx="58" cy="52" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
          <circle cx="58" cy="52" r="2.5" fill={INK} />
          <circle cx="82" cy="52" r="6" fill="#fff" stroke={INK} strokeWidth="3" />
          <circle cx="82" cy="52" r="2.5" fill={INK} />
          <path d="M62 63 Q70 59 78 63" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </g>
      )}

      {/* 9. 粉紅大奇美拉 (第 5 關大 Boss) */}
      {id === 'chimera' && (
        <g>
          {/* bat wings */}
          <path d="M30 68 Q6 40 16 24 Q30 34 38 48 Z" fill={isRage ? '#be123c' : '#f472b6'} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M110 68 Q134 40 124 24 Q110 34 102 48 Z" fill={isRage ? '#be123c' : '#f472b6'} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          {/* devil tail */}
          <path d="M104 104 Q126 106 126 90 L132 86" stroke={INK} strokeWidth="4.5" fill="none" strokeLinecap="round" />
          {/* fluffy giant pink body */}
          <ellipse cx="70" cy="78" rx="48" ry="44" fill={isRage ? '#fda4af' : '#fbcfe8'} stroke={INK} strokeWidth="5" />
          {/* round ears */}
          <circle cx="38" cy="36" r="14" fill={isRage ? '#fda4af' : '#fbcfe8'} stroke={INK} strokeWidth="4.5" />
          <circle cx="102" cy="36" r="14" fill={isRage ? '#fda4af' : '#fbcfe8'} stroke={INK} strokeWidth="4.5" />
          {/* intimidating eyes */}
          <circle cx="52" cy="68" r="8" fill="#fff" stroke={INK} strokeWidth="3.5" />
          <circle cx="53" cy="68" r="4" fill={isRage ? '#dc2626' : INK} />
          <circle cx="88" cy="68" r="8" fill="#fff" stroke={INK} strokeWidth="3.5" />
          <circle cx="87" cy="68" r="4" fill={isRage ? '#dc2626' : INK} />
          {/* furrowed rage brows */}
          <path d="M40 54 L60 60 M100 54 L80 60" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          {/* jagged chimera mouth */}
          <path d="M48 88 Q70 108 92 88 Q70 94 48 88 Z" fill="#9f1239" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M56 90 L60 97 L64 91 M76 91 L80 97 L84 90" fill="#fff" stroke={INK} strokeWidth="2" />
        </g>
      )}

      {/* 10. 大鳥怪 (第 5 關大 Boss) */}
      {id === 'bigbird' && (
        <g>
          {/* giant wings */}
          <path d="M28 74 Q4 52 14 34 Q32 42 40 60 Z" fill={isRage ? '#f97316' : '#fde047'} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M112 74 Q136 52 126 34 Q108 42 100 60 Z" fill={isRage ? '#f97316' : '#fde047'} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          {/* talons */}
          <path d="M52 118 L46 130 M52 118 L56 130 M88 118 L84 130 M88 118 L94 130" stroke="#ea580c" strokeWidth="4.5" strokeLinecap="round" />
          {/* crest */}
          <path d="M60 34 L54 16 L68 28 L76 14 L80 34" fill="#fb923c" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          {/* round bird body */}
          <ellipse cx="70" cy="78" rx="45" ry="43" fill={isRage ? '#fed7aa' : '#fef08a'} stroke={INK} strokeWidth="5" />
          {/* fierce eyes */}
          <circle cx="52" cy="64" r="7.5" fill="#fff" stroke={INK} strokeWidth="3.5" />
          <circle cx="52" cy="64" r="3.5" fill={isRage ? '#dc2626' : INK} />
          <circle cx="88" cy="64" r="7.5" fill="#fff" stroke={INK} strokeWidth="3.5" />
          <circle cx="88" cy="64" r="3.5" fill={isRage ? '#dc2626' : INK} />
          <path d="M40 52 L60 58 M100 52 L80 58" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
          {/* big sharp beak */}
          <path d="M56 76 L70 98 L84 76 Z" fill="#fb923c" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        </g>
      )}

      {/* 11. 失語異變大魔王 (第 5 關大 Boss) */}
      {id === 'aphasia_lord' && (
        <g>
          {/* floating broken word shards */}
          <text x="10" y="34" fontSize="16" fontWeight="900" fill="#e879f9" stroke={INK} strokeWidth="1">A?</text>
          <text x="110" y="36" fontSize="16" fontWeight="900" fill="#f472b6" stroke={INK} strokeWidth="1">!?</text>
          {/* jagged dark-pastel crown horns */}
          <path d="M36 44 L22 18 L52 34 M104 44 L118 18 L88 34" fill="#c084fc" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          {/* giant mutated silhouette */}
          <ellipse cx="70" cy="80" rx="48" ry="44" fill={isRage ? '#a21caf' : '#d8b4fe'} stroke={INK} strokeWidth="5" />
          {/* third eye */}
          <ellipse cx="70" cy="52" rx="9" ry="6" fill="#fef08a" stroke={INK} strokeWidth="3.5" />
          <circle cx="70" cy="52" r="3" fill={isRage ? '#dc2626' : INK} />
          {/* main eyes */}
          <circle cx="48" cy="74" r="8" fill="#fff" stroke={INK} strokeWidth="3.5" />
          <circle cx="49" cy="74" r="4" fill={isRage ? '#dc2626' : INK} />
          <circle cx="92" cy="74" r="8" fill="#fff" stroke={INK} strokeWidth="3.5" />
          <circle cx="91" cy="74" r="4" fill={isRage ? '#dc2626' : INK} />
          {/* creepy X mouth (aphasia) */}
          <path d="M54 96 L86 96 M62 90 L78 102 M78 90 L62 102" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}
