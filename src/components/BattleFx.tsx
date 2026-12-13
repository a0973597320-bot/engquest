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
      <div key={'b' + broken} className="combo-break absolute left-3 top-3 z-20 rounded-lg bg-slate-500 px-3 py-1 text-sm font-black text-white">
        💔 COMBO BREAK
      </div>
    )
  if (combo <= 0) return null
  const t = comboTier(combo)
  return (
    <div key={combo} className={`combo-pop absolute left-3 top-3 z-20 rounded-xl px-3 py-1 text-center font-black ${t.cls}`}>
      <div className="text-lg leading-none">{combo} COMBO</div>
      {t.label && <div className="text-[11px] leading-tight">{t.label}</div>}
    </div>
  )
}

export function Hearts({ hp, max, breaking }: { hp: number; max: number; breaking: number }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: max }, (_, i) => {
        const full = i < hp
        const justBroke = i === hp && breaking > 0
        return (
          <span key={i + '-' + (justBroke ? breaking : 0)} className={justBroke ? 'heart-break' : ''}>
            <Heart size={22} className={full ? 'fill-rose-500 text-rose-500' : 'text-slate-600'} fill={full ? undefined : 'none'} />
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
  nervous,
  bubble,
}: {
  characterId: CharacterId
  attackKey: number
  hurtKey: number
  nervous: boolean
  bubble?: string | null
}) {
  const ch = getCharacter(characterId)
  const isAttack = attackKey > 0
  const isHurt = hurtKey > 0
  const animCls = isAttack ? 'hero-attack' : isHurt ? 'hero-hurt' : nervous ? 'hero-nervous' : 'hero-idle'
  const animKey = isAttack ? `a${attackKey}` : isHurt ? `u${hurtKey}` : 'idle'

  const showChiikawaNervous = characterId === 'chiikawa' && nervous && !isAttack

  return (
    <div className="relative flex h-36 w-32 items-end justify-center pb-1">
      {bubble && (
        <div className="fade-in pointer-events-none absolute -top-1 left-1 z-30 max-w-[140px] rounded-xl border-2 border-[#5C4033] bg-[#FFFDF7] px-2 py-1 text-[11px] font-black leading-tight text-[#4A3728] shadow-md">
          {bubble}
        </div>
      )}
      {showChiikawaNervous ? (
        <div key={animKey} className={`relative ${animCls}`}>
          <img
            src="/assets/characters/chiikawa_nervous.png"
            alt="吉伊含淚緊張"
            className="sticker-outline h-24 w-24 rounded-2xl border-2 border-white/90 object-cover"
          />
          <span className="absolute -right-2 -top-2 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-black text-white shadow">💦 わァ…</span>
        </div>
      ) : (
        <div key={animKey} className={animCls}>
          {ch.crop ? (
            <div className="sticker-outline flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white shadow">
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

const MINI_BOSS_IMGS = ['/assets/monsters/anoko_heart.png', '/assets/monsters/siren.png', '/assets/monsters/anoko_ramen.png']
const BIG_BOSS_IMGS = ['/assets/monsters/chimera_squad.png', '/assets/monsters/chimera_party.png', '/assets/monsters/chimera_trio.png']

export function getBossImage(stage: number, chapterIndex: number, rage = false): string | undefined {
  if (stage === 3) {
    if (chapterIndex === 2) return '/assets/monsters/siren.png'
    return MINI_BOSS_IMGS[(chapterIndex - 1) % MINI_BOSS_IMGS.length]
  }
  if (stage === 5) {
    if (rage) return '/assets/monsters/chimera_rage.png'
    return BIG_BOSS_IMGS[(chapterIndex - 1) % BIG_BOSS_IMGS.length]
  }
  return undefined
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
        const d = 60 + Math.random() * 55
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, c: PCOLORS[i % PCOLORS.length] }
      }),
    [killKey], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const svgState = dead ? 'dead' : hitVisual ? 'hit' : rage ? 'rage' : 'idle'
  const isCustomSvg = !bossImg && isMonsterId(emoji)

  return (
    <div className="relative flex h-36 flex-1 items-center justify-center">
      {(!dead || isCustomSvg) && (
        <div key={'e' + enterKey} className={boss ? '' : 'mon-enter'}>
          <div key={'h' + hitKey} className={hitKey && !dead ? 'mon-hit' : ''}>
            <div className={`${dead ? '' : 'mon-idle'} select-none ${rage && !dead ? 'boss-rage-aura' : ''}`}>
              {bossImg ? (
                <img
                  src={bossImg}
                  alt="討伐 Boss"
                  className={`sticker-outline object-contain transition-transform duration-300 ${rage ? 'h-32 w-32 scale-110' : 'h-32 w-32'}`}
                />
              ) : isCustomSvg ? (
                <ChiikawaMonsterSvg id={emoji} state={svgState} size={boss ? 132 : 114} />
              ) : (
                <span style={{ fontSize: boss ? 104 : 80, lineHeight: 1 }}>{emoji}</span>
              )}
            </div>
          </div>
        </div>
      )}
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
          <span key={it.id} className={`float-up absolute left-1/2 top-2 z-20 font-black ${it.crit ? 'text-4xl text-amber-300' : 'text-3xl text-white'}`} style={{ textShadow: '0 2px 0 #000, 0 0 10px #f59e0b' }}>
            -{it.text}
          </span>
        ) : it.kind === 'coin' ? (
          <span key={it.id} className="float-up absolute left-[68%] top-12 z-20 text-2xl font-black text-yellow-300" style={{ textShadow: '0 2px 0 #000' }}>
            👝 +{it.text}
          </span>
        ) : (
          <span key={it.id} className="pop-big absolute left-1/2 top-1/3 z-30 whitespace-nowrap text-3xl font-black text-yellow-300">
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
