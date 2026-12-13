import type { WeaponId } from '../types'

const INK = '#4a3228'

/** Hand-drawn Chiikawa-style double-prong Sasumata (討伐棒) SVG */
export default function WeaponSvg({ id, size = 40 }: { id: WeaponId; size?: number }) {
  const cfg: Record<WeaponId, { shaft: string; prong: string; accent: string; spikes?: boolean; star?: boolean; crown?: boolean }> = {
    wood: { shaft: '#e6b87d', prong: '#d49a5a', accent: '#fef3c7' },
    iron: { shaft: '#cbd5e1', prong: '#7dd3fc', accent: '#e0f2fe', spikes: true },
    star: { shaft: '#fbcfe8', prong: '#f472b6', accent: '#fde047', spikes: true, star: true },
    golden: { shaft: '#fde047', prong: '#f59e0b', accent: '#fffbeb', spikes: true, star: true, crown: true },
  }
  const c = cfg[id]
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="select-none" aria-label={id}>
      {/* Diagonal shaft */}
      <line x1="12" y1="54" x2="38" y2="28" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <line x1="12" y1="54" x2="38" y2="28" stroke={c.shaft} strokeWidth="4.5" strokeLinecap="round" />
      {/* Grip band */}
      <line x1="16" y1="50" x2="21" y2="45" stroke={c.accent} strokeWidth="5" strokeLinecap="round" />
      {/* U-shaped Sasumata prongs */}
      <path
        d="M 30 12 Q 40 24 38 28 Q 42 26 54 34"
        fill="none"
        stroke={INK}
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 30 12 Q 40 24 38 28 Q 42 26 54 34"
        fill="none"
        stroke={c.prong}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Prong tips */}
      <path d="M 30 12 L 42 6" stroke={INK} strokeWidth="8.5" strokeLinecap="round" />
      <path d="M 30 12 L 42 6" stroke={c.prong} strokeWidth="4.2" strokeLinecap="round" />
      <path d="M 54 34 L 58 22" stroke={INK} strokeWidth="8.5" strokeLinecap="round" />
      <path d="M 54 34 L 58 22" stroke={c.prong} strokeWidth="4.2" strokeLinecap="round" />
      {/* Spikes for iron / star / golden */}
      {c.spikes && (
        <g fill={c.accent} stroke={INK} strokeWidth="1.6" strokeLinejoin="round">
          <polygon points="35,14 40,18 33,19" />
          <polygon points="46,29 50,24 52,30" />
        </g>
      )}
      {/* Star charm */}
      {c.star && (
        <polygon
          points="48,14 50,18 54,18 51,21 52,25 48,22.5 44,25 45,21 42,18 46,18"
          fill="#fde047"
          stroke={INK}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {/* Golden aura sparkle */}
      {c.crown && (
        <g stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round">
          <line x1="20" y1="12" x2="20" y2="20" />
          <line x1="16" y1="16" x2="24" y2="16" />
          <line x1="52" y1="46" x2="52" y2="52" />
          <line x1="49" y1="49" x2="55" y2="49" />
        </g>
      )}
    </svg>
  )
}
