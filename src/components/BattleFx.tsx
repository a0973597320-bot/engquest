import { useMemo } from 'react'
import { Heart } from 'lucide-react'
import type { CharacterId, WeaponId } from '../types'
import { getCharacter } from '../data/characters'
import ChiikawaMonsterSvg, { isMonsterId } from './ChiikawaMonsters'

export interface FxItem {
  id: number
  kind: 'dmg' | 'pop' | 'coin'
  text: string
  crit?: boolean
}

export function comboTier(c: number): { cls: string; label: string; frame: string } {
  if (c >= 10) return { cls: 'combo-10', label: '⚡ 無敵討伐!!', frame: 'frame-neon' }
  if (c >= 5) return { cls: 'combo-5', label: '🔥 幹勁全開!!', frame: 'frame-fire' }
  if (c >= 3) return { cls: 'combo-3', label: '✨ 漂亮一擊!', frame: '' }
  return { cls: 'combo-1', label: '', frame: '' }
}

export function ComboBadge({ combo, broken }: { combo: number; broken: number }) {
  if (broken > 0 && combo === 0)
    return (
      <div key={'b' + broken} className="combo-break pointer-events-none absolute left-3 top-[calc(var(--sat)+5.6rem)] z-20 rounded-lg bg-slate-600/90 px-2.5 py-0.5 text-[11px] font-black text-white shadow">
        💔 COMBO BREAK
      </div>
    )
  if (combo <= 0) return null
  const t = comboTier(combo)
  return (
    <div key={combo} className={`combo-pop pointer-events-none absolute left-3 top-[calc(var(--sat)+5.6rem)] z-20 rounded-xl px-2.5 py-1 text-center font-black ${t.cls}`}>
      <div className="text-xs leading-none">{combo} COMBO</div>
      {t.label && <div className="text-[10px] leading-tight">{t.label}</div>}
    </div>
  )
}

export function ComboStars({ burstKey }: { burstKey: number }) {
  const stars = useMemo(
    () => [
      { sx: '-44px', sy: '-36px', left: '26%', top: '58%', size: '18px', delay: '0s' },
      { sx: '12px', sy: '-54px', left: '34%', top: '50%', size: '20px', delay: '.03s' },
      { sx: '48px', sy: '-34px', left: '42%', top: '56%', size: '16px', delay: '.05s' },
      { sx: '-36px', sy: '-48px', left: '64%', top: '52%', size: '18px', delay: '.02s' },
      { sx: '42px', sy: '-44px', left: '72%', top: '56%', size: '20px', delay: '.04s' },
      { sx: '0px', sy: '-58px', left: '50%', top: '48%', size: '22px', delay: '.01s' },
    ],
    [],
  )
  if (burstKey <= 0) return null
  return (
    <div key={'cs' + burstKey} className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {stars.map((s, i) => (
        <span
          key={i}
          className="combo-star"
          style={{
            left: s.left,
            top: s.top,
            fontSize: s.size,
            animationDelay: s.delay,
            ['--sx' as string]: s.sx,
            ['--sy' as string]: s.sy,
          }}
        >
          {i % 2 === 0 ? '⭐' : '✨'}
        </span>
      ))}
    </div>
  )
}

export function Hearts({ hp, max, breaking }: { hp: number; max: number; breaking: number }) {
  return (
    <div className="flex gap-0.5 rounded-full bg-black/35 px-2 py-1 backdrop-blur-[2px]">
      {Array.from({ length: max }, (_, i) => {
        const full = i < hp
        const justBroke = i === hp && breaking > 0
        return (
          <span key={i + '-' + (justBroke ? breaking : 0)} className={justBroke ? 'heart-break' : ''}>
            <Heart size={18} className={full ? 'fill-rose-500 text-rose-500 drop-shadow-sm' : 'text-white/40'} fill={full ? undefined : 'none'} />
          </span>
        )
      })}
    </div>
  )
}

export function HeroView({
  characterId,
  attackKey,
  hurtKey,
  cheerKey = 0,
  skillKey = 0,
  nervous,
  bubble,
}: {
  characterId: CharacterId
  attackKey: number
  hurtKey: number
  cheerKey?: number
  skillKey?: number
  nervous: boolean
  bubble?: string | null
}) {
  const ch = getCharacter(characterId)
  const isAttack = attackKey > 0
  const isHurt = hurtKey > 0
  const isSkill = skillKey > 0
  const isCheer = cheerKey > 0
  const animCls = isAttack
    ? 'hero-attack'
    : isHurt
      ? 'hero-hurt'
      : isSkill
        ? 'hero-skill-glow'
        : isCheer
          ? 'hero-cheer'
          : nervous
            ? 'hero-nervous'
            : 'hero-idle'
  const animKey = isAttack ? `a${attackKey}` : isHurt ? `u${hurtKey}` : isSkill ? `s${skillKey}` : isCheer ? `c${cheerKey}` : 'idle'

  const showChiikawaNervous = characterId === 'chiikawa' && nervous && !isAttack && !isCheer && !isSkill

  return (
    <div className="relative flex h-32 w-32 flex-col items-center justify-end pb-1">
      {bubble && (
        <div className="speech-bubble fade-in pointer-events-none absolute -top-2 left-0 z-30 max-w-[152px] px-2.5 py-1 text-[11px] font-black leading-tight shadow-md">
          {bubble}
        </div>
      )}
      {showChiikawaNervous ? (
        <div key={animKey} className={`relative z-10 ${animCls}`}>
          <img
            src="/assets/characters/chiikawa_nervous.png"
            alt="吉伊含淚緊張"
            className="h-24 w-24 rounded-full border-2 border-[#FFFDF6] object-cover shadow-md"
          />
          <span className="absolute -right-2 -top-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-black text-white shadow">💦 わァ…</span>
        </div>
      ) : (
        <div key={animKey} className={`relative z-10 ${animCls}`}>
          {ch.crop ? (
            <div className="sticker-outline flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-[#FFFDF6] bg-[#FFFDF6] shadow">
              <img src={ch.img} alt={ch.name} className="h-full w-full scale-110 object-cover object-center" />
            </div>
          ) : (
            <img
              src={ch.img}
              alt={ch.name}
              className={`sticker-outline h-28 w-28 object-contain ${ch.flipInBattle ? 'hero-flip' : ''}`}
            />
          )}
        </div>
      )}
      <div className="ground-shadow -mt-2 h-3.5 w-20" />
    </div>
  )
}

export function HachiwareCutIn({ label = '衝啊!!' }: { label?: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[55] flex items-center justify-center overflow-hidden">
      <div className="cutin-banner comic-speedlines flex w-[112%] items-center justify-center gap-3 border-y-4 border-white bg-gradient-to-r from-sky-500 via-cyan-400 to-amber-300 px-6 py-2 shadow-2xl">
        <img
          src="/assets/characters/hachiware_charge.png"
          alt="小八衝啊"
          className="h-24 w-28 rounded-xl border-2 border-white bg-white object-contain shadow-lg"
        />
        <div className="text-left">
          <div className="text-xs font-black tracking-widest text-slate-900">小八支援切入！</div>
          <div className="text-3xl font-black italic text-white" style={{ textShadow: '3px 3px 0 #0f172a, -1px -1px 0 #0f172a' }}>
            {label}
          </div>
        </div>
      </div>
    </div>
  )
}

function WeaponSlashSvg({ weapon, slashKey }: { weapon: WeaponId; slashKey: number }) {
  if (slashKey <= 0) return null
  if (weapon === 'wood') {
    return (
      <svg key={'s' + slashKey} className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 200 140" preserveAspectRatio="xMidYMid meet">
        <path className="fx-slash" d="M 150 20 Q 100 65 48 112" stroke="#fde68a" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path className="fx-slash" d="M 156 32 Q 108 75 62 118" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" fill="none" style={{ animationDelay: '.04s' }} />
      </svg>
    )
  }
  if (weapon === 'iron') {
    return (
      <svg key={'s' + slashKey} className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 200 140" preserveAspectRatio="xMidYMid meet">
        <line className="fx-slash" x1="158" y1="14" x2="46" y2="112" stroke="#e0f2fe" strokeWidth="6" strokeLinecap="round" />
        <line className="fx-slash" x1="170" y1="30" x2="58" y2="128" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" style={{ animationDelay: '.04s' }} />
      </svg>
    )
  }
  if (weapon === 'star') {
    return (
      <svg key={'s' + slashKey} className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 200 140" preserveAspectRatio="xMidYMid meet">
        <path className="fx-slash" d="M 162 16 Q 104 60 40 120" stroke="#f9a8d4" strokeWidth="8" strokeLinecap="round" fill="none" />
        <path className="fx-slash" d="M 46 22 Q 102 68 156 118" stroke="#fde047" strokeWidth="5" strokeLinecap="round" fill="none" style={{ animationDelay: '.05s' }} />
        <text x="86" y="76" fontSize="34" className="pop-big">✨</text>
      </svg>
    )
  }
  return (
    <svg key={'s' + slashKey} className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 200 140" preserveAspectRatio="xMidYMid meet">
      <line className="fx-slash" x1="168" y1="12" x2="36" y2="120" stroke="#fef08a" strokeWidth="9" strokeLinecap="round" />
      <line className="fx-slash" x1="36" y1="16" x2="168" y2="122" stroke="#facc15" strokeWidth="7" strokeLinecap="round" style={{ animationDelay: '.04s' }} />
      <line className="fx-slash" x1="100" y1="6" x2="100" y2="132" stroke="#f472b6" strokeWidth="5" strokeLinecap="round" style={{ animationDelay: '.08s' }} />
    </svg>
  )
}

const BOSS_IMG_MAP: Record<string, string> = {
  siren: '/assets/monsters/siren.png',
  anoko_heart: '/assets/monsters/anoko_heart.png',
  anoko_ramen: '/assets/monsters/anoko_ramen.png',
  chimera_squad: '/assets/monsters/chimera_squad.png',
  chimera_party: '/assets/monsters/chimera_party.png',
  chimera_trio: '/assets/monsters/chimera_trio.png',
  chimera_rage: '/assets/monsters/chimera_rage.png',
}

export function getBossImage(emojiKey: string, isBig = false, rage = false): string | undefined {
  if (isBig && rage) return '/assets/monsters/chimera_rage.png'
  return BOSS_IMG_MAP[emojiKey]
}

const PCOLORS = ['#fbbf24', '#f9a8d4', '#7dd3fc', '#c4b5fd', '#86efac', '#fde047']

interface MonsterProps {
  emoji: string
  bossImg?: string
  boss: boolean
  dead: boolean
  hitVisual: boolean
  killKey: number
  hitKey: number
  slashKey: number
  enterKey: number
  rage: boolean
  weapon: WeaponId
  items: FxItem[]
}

export function MonsterView({ emoji, bossImg, boss, dead, hitVisual, killKey, hitKey, slashKey, enterKey, rage, weapon, items }: MonsterProps) {
  const particles = useMemo(
    () =>
      Array.from({ length: 10 + Math.floor(Math.random() * 4) }, (_, i) => {
        const a = (Math.PI * 2 * i) / 11 + Math.random() * 0.4
        const d = 55 + Math.random() * 50
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, c: PCOLORS[i % PCOLORS.length] }
      }),
    [killKey], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const svgState = dead ? 'dead' : hitVisual ? 'hit' : rage ? 'rage' : 'idle'
  const isCustomSvg = !bossImg && isMonsterId(emoji)

  return (
    <div className="relative flex h-32 flex-1 flex-col items-center justify-end pb-1">
      <div key={'e' + enterKey} className={`relative z-10 ${boss ? '' : 'mon-enter'}`}>
        <div key={'h' + hitKey} className={dead ? 'mon-vanish' : hitKey ? 'mon-hit' : ''}>
          <div className={`${dead ? '' : 'mon-idle'} select-none ${rage && !dead ? 'boss-rage-aura' : ''}`}>
            {bossImg ? (
              <img
                src={bossImg}
                alt="討伐 Boss"
                className={`sticker-outline object-contain transition-transform duration-300 ${rage ? 'h-32 w-32 scale-105' : 'h-28 w-28'}`}
              />
            ) : isCustomSvg ? (
              <ChiikawaMonsterSvg id={emoji} state={svgState} size={boss ? 124 : 108} />
            ) : (
              <span style={{ fontSize: boss ? 96 : 76, lineHeight: 1 }}>{emoji}</span>
            )}
          </div>
        </div>
      </div>

      {/* Soft ground shadow beneath monster feet */}
      <div
        className="ground-shadow -mt-2 h-3.5 w-24 transition-opacity duration-200"
        style={{ opacity: dead ? 0 : 1 }}
      />

      {dead && (
        <div key={'k' + killKey} className="pointer-events-none absolute inset-0">
          {particles.map((p, i) => (
            <span key={i} className="particle rounded-full" style={{ background: p.c, ['--dx' as string]: p.dx + 'px', ['--dy' as string]: p.dy + 'px' }} />
          ))}
        </div>
      )}
      <WeaponSlashSvg weapon={weapon} slashKey={slashKey} />
      {items.map((it) =>
        it.kind === 'dmg' ? (
          <span key={it.id} className={`float-up absolute left-1/2 top-0 z-20 font-black ${it.crit ? 'text-4xl text-amber-300' : 'text-3xl text-white'}`} style={{ textShadow: '0 2px 0 #000, 0 0 10px #f59e0b' }}>
            -{it.text}
          </span>
        ) : it.kind === 'coin' ? (
          <span key={it.id} className="float-up absolute left-[68%] top-10 z-20 text-xl font-black text-yellow-300" style={{ textShadow: '0 2px 0 #000' }}>
            👝 +{it.text}
          </span>
        ) : (
          <span key={it.id} className="pop-big absolute left-1/2 top-1/3 z-30 whitespace-nowrap text-2xl font-black text-yellow-300">
            {it.text}
          </span>
        ),
      )}
    </div>
  )
}

export function Celebrate() {
  const bits = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.4,
        icon: i % 3 === 0 ? '👝' : i % 3 === 1 ? '⭐' : '✨',
      })),
    [],
  )
  return (
    <div className="pointer-events-none absolute inset-0 z-50 overflow-hidden">
      {bits.map((b, i) => (
        <span key={i} className="coin-rain" style={{ left: b.left + '%', animationDelay: b.delay + 's' }}>
          {b.icon}
        </span>
      ))}
    </div>
  )
}
