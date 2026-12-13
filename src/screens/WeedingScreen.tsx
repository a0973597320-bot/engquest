import { useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useGame } from '../store/GameContext'
import { todayStr } from '../utils/storage'
import { sfx } from '../utils/sfx'

const TOTAL_TUFTS = 12
const MAX_DAILY_ROUNDS = 2

const SURPRISE_LINES = [
  '撿到一顆彈珠汽水糖！',
  '發現躲起來的小花！',
  '找到亮晶晶的鈕扣！',
  '撿到一片幸運小葉子！',
]

type TuftOutcome = {
  kind: 'weed' | 'clover' | 'surprise'
  coins: number
  text?: string
}

interface Props {
  onBack: () => void
  onGoMap: () => void
}

function readWeedingCount(key: string): number {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return 0
    const parsed = JSON.parse(raw) as { date?: string; used?: number }
    return parsed.date === todayStr() ? Math.max(0, Number(parsed.used) || 0) : 0
  } catch {
    return 0
  }
}

function writeWeedingCount(key: string, used: number) {
  try {
    localStorage.setItem(key, JSON.stringify({ date: todayStr(), used }))
  } catch {
    /* ignore */
  }
}

function rollTuft(): TuftOutcome {
  const r = Math.random()
  if (r < 0.15) return { kind: 'clover', coins: 15 }
  if (r < 0.25) {
    return {
      kind: 'surprise',
      coins: 8,
      text: SURPRISE_LINES[Math.floor(Math.random() * SURPRISE_LINES.length)],
    }
  }
  return { kind: 'weed', coins: 3 + Math.floor(Math.random() * 3) }
}

/** Hand-drawn SVG grass clump (unpulled) */
function GrassTuftSvg({ variant }: { variant: number }) {
  const hasFlower = variant % 4 === 1
  return (
    <svg width="64" height="58" viewBox="0 0 64 58" fill="none" aria-hidden="true">
      {/* Soft soil base */}
      <ellipse cx="32" cy="50" rx="22" ry="6" fill="#C9A87C" opacity="0.55" />
      {/* Back blades */}
      <path d="M22 48 C18 32, 11 22, 9 14 C16 20, 22 30, 26 48 Z" fill="#81C784" stroke="#4A3728" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M42 48 C46 32, 53 22, 55 14 C48 20, 42 30, 38 48 Z" fill="#81C784" stroke="#4A3728" strokeWidth="2.2" strokeLinejoin="round" />
      {/* Front lush blades */}
      <path d="M27 49 C24 30, 21 16, 25 8 C30 16, 32 30, 33 49 Z" fill="#A5D6A7" stroke="#4A3728" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M34 49 C35 28, 39 15, 44 10 C42 20, 41 32, 39 49 Z" fill="#A5D6A7" stroke="#4A3728" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M16 49 C12 39, 8 33, 6 28 C14 31, 19 38, 22 49 Z" fill="#9CCC65" stroke="#4A3728" strokeWidth="2" strokeLinejoin="round" />
      <path d="M48 49 C52 39, 56 33, 58 28 C50 31, 45 38, 42 49 Z" fill="#9CCC65" stroke="#4A3728" strokeWidth="2" strokeLinejoin="round" />
      {hasFlower && (
        <g>
          <circle cx="44" cy="22" r="4" fill="#FFF176" stroke="#4A3728" strokeWidth="1.6" />
          <circle cx="44" cy="22" r="1.4" fill="#F59E0B" />
        </g>
      )}
    </svg>
  )
}

/** Hand-drawn SVG pulled result icon */
function PulledIconSvg({ kind }: { kind: TuftOutcome['kind'] }) {
  if (kind === 'clover') {
    return (
      <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <circle cx="22" cy="14" r="6.5" fill="#66BB6A" stroke="#4A3728" strokeWidth="2" />
        <circle cx="22" cy="28" r="6.5" fill="#66BB6A" stroke="#4A3728" strokeWidth="2" />
        <circle cx="15" cy="21" r="6.5" fill="#81C784" stroke="#4A3728" strokeWidth="2" />
        <circle cx="29" cy="21" r="6.5" fill="#81C784" stroke="#4A3728" strokeWidth="2" />
        <circle cx="22" cy="21" r="2.5" fill="#FFF176" />
        <path d="M22 29 C22 35, 25 38, 28 40" stroke="#4A3728" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M7 9 L9 4 L11 9 L16 11 L11 13 L9 18 L7 13 L2 11 Z" fill="#FFD54F" />
      </svg>
    )
  }
  if (kind === 'surprise') {
    return (
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="11" fill="#F8BBD0" stroke="#4A3728" strokeWidth="2" />
        <circle cx="16" cy="16" r="3" fill="#FFFDF7" opacity="0.8" />
        <path d="M30 8 L31.5 11.5 L35 13 L31.5 14.5 L30 18 L28.5 14.5 L25 13 L28.5 11.5 Z" fill="#FFD54F" />
      </svg>
    )
  }
  return (
    <svg width="36" height="28" viewBox="0 0 40 30" fill="none" aria-hidden="true">
      <ellipse cx="20" cy="21" rx="14" ry="5" fill="#D7BA93" stroke="#8C6D4F" strokeWidth="1.6" strokeDasharray="3 3" />
      <path d="M16 18 L19 13 L22 18" stroke="#66BB6A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function WeedingScreen({ onBack, onGoMap }: Props) {
  const g = useGame()
  const { save, content, profileId } = g
  const storageKey = `engquest_weeding_${profileId}`

  const [usedToday, setUsedToday] = useState(() => readWeedingCount(storageKey))
  const [pulled, setPulled] = useState<Array<TuftOutcome | null>>(() => Array(TOTAL_TUFTS).fill(null))
  const [bannerText, setBannerText] = useState<string | null>(null)
  const [summary, setSummary] = useState<{
    weedCount: number
    cloverCount: number
    surpriseCount: number
    baseTotal: number
    bonusCoins: number
    grandTotal: number
  } | null>(null)

  // TOEIC certification linkage: +10% wage bonus per cleared TOEIC chapter (max +50%)
  const clearedToeicChapters = useMemo(() => {
    const toeicChapters = content.byMode('toeic').chapters
    return toeicChapters.filter((ch) => (save.stars[ch.id]?.[4] ?? 0) > 0).length
  }, [content, save.stars])
  const bonusPct = Math.min(50, clearedToeicChapters * 10)
  const remaining = Math.max(0, MAX_DAILY_ROUNDS - usedToday)
  const pulledCount = pulled.filter(Boolean).length

  const pullTuft = (index: number) => {
    if (pulled[index] || summary || remaining <= 0) return
    const outcome = rollTuft()
    const next = [...pulled]
    next[index] = outcome
    setPulled(next)

    if (outcome.kind === 'clover') {
      sfx.starPop(2)
      setBannerText('✨ 拔到稀有四葉草！報酬 +15！')
    } else if (outcome.kind === 'surprise') {
      sfx.heal()
      setBannerText(`✨ ${outcome.text}（+8 報酬）`)
    } else {
      sfx.click()
      setBannerText(null)
    }

    // Check if all 12 tufts are cleared
    if (next.every(Boolean)) {
      const all = next as TuftOutcome[]
      const weedCount = all.filter((x) => x.kind === 'weed').length
      const cloverCount = all.filter((x) => x.kind === 'clover').length
      const surpriseCount = all.filter((x) => x.kind === 'surprise').length
      const baseTotal = all.reduce((sum, x) => sum + x.coins, 0)
      const bonusCoins = Math.round(baseTotal * (bonusPct / 100))
      const grandTotal = baseTotal + bonusCoins

      const nextUsed = usedToday + 1
      setUsedToday(nextUsed)
      writeWeedingCount(storageKey, nextUsed)
      g.addCoins(grandTotal)
      sfx.victory()

      window.setTimeout(() => {
        setSummary({ weedCount, cloverCount, surpriseCount, baseTotal, bonusCoins, grandTotal })
      }, 280)
    }
  }

  const startNextRound = () => {
    sfx.click()
    setPulled(Array(TOTAL_TUFTS).fill(null))
    setBannerText(null)
    setSummary(null)
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-[#E6F6FB] via-[#F4FCEB] to-[#E6F4DC]">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 px-3.5 pb-2 pt-3">
        <button
          onClick={() => {
            sfx.click()
            onBack()
          }}
          className="inline-flex items-center gap-1 rounded-full border-2 border-[#6B4E3D] bg-[#FFFDF6] px-3 py-1 text-xs font-black text-[#4A3728] shadow-sm active:scale-95"
        >
          <ArrowLeft size={14} /> 生活村
        </button>
        <div className="text-center">
          <h2 className="text-base font-black text-[#4A3728]">除草草原・今日打工</h2>
        </div>
        <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-1 text-xs font-black text-[#6B4E3D]">
          👝 {save.coins.toLocaleString()}
        </div>
      </div>

      {/* Certification Bonus & Daily Limit Strip */}
      <div className="space-y-1.5 px-3.5 pb-2">
        <div className="flex items-center justify-between rounded-2xl border-2 border-[#A6C99B] bg-[#FFFDF6]/95 px-3 py-2 text-xs shadow-sm">
          <span className="font-black text-[#2F6834]">
            除草檢定證照加成：+{bonusPct}%
          </span>
          <span className="rounded-full bg-[#E4F4E5] px-2 py-0.5 text-[10px] font-black text-[#2F6834]">
            {clearedToeicChapters > 0 ? `已通關 ${clearedToeicChapters} 章檢定` : '通關檢定每章 +10%'}
          </span>
        </div>
        <div className="flex items-center justify-between px-1 text-xs font-black text-[#5C4D44]">
          <span>今日剩餘打工次數：{remaining} / {MAX_DAILY_ROUNDS}</span>
          {remaining > 0 && !summary && (
            <span className="text-[#3E7B42]">已拔除 {pulledCount} / {TOTAL_TUFTS} 叢</span>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="scroll-y flex flex-1 flex-col justify-center px-3.5 pb-4">
        {remaining <= 0 && !summary ? (
          /* Daily limit reached cozy rest card */
          <div className="voucher-slide-in reward-voucher mx-auto w-full max-w-sm p-2">
            <div className="rounded-[1.1rem] border-[1.5px] border-dashed border-[#D6BA9E] px-5 py-6 text-center">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#8CC690] bg-[#E8F6E9]">
                <PulledIconSvg kind="clover" />
              </div>
              <h3 className="text-lg font-black text-[#4A3728]">今天辛苦啦！</h3>
              <p className="mt-2 text-sm font-bold leading-relaxed text-[#7A6352]">
                今天的草都拔得亮晶晶了！明天再來或去勞動受理處接討伐委託吧。
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    sfx.click()
                    onBack()
                  }}
                  className="btn-3d btn-butter !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-xs"
                >
                  返回生活村
                </button>
                <button
                  onClick={() => {
                    sfx.click()
                    onGoMap()
                  }}
                  className="btn-3d btn-pink !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-xs"
                >
                  前往委託板 ▶
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* 4x3 Interactive Grass Field Card */
          <div className="w-full space-y-2.5">
            {/* Surprise / Clover feedback toast slot */}
            <div className="flex min-h-[28px] items-center justify-center">
              {bannerText ? (
                <span className="fade-in rounded-full border border-[#D8A93A] bg-[#FFF4CC] px-3.5 py-1 text-xs font-black text-[#7A4B11] shadow-sm">
                  {bannerText}
                </span>
              ) : (
                <span className="text-xs font-bold text-[#6E7F65]">輕點草叢拔除雜草，尋找閃亮四葉草吧！</span>
              )}
            </div>

            <div className="rounded-3xl border-[3px] border-[#78A66E] bg-gradient-to-b from-[#DDF3D4] to-[#C6E8B8] p-3 shadow-inner">
              <div className="grid grid-cols-4 gap-2">
                {pulled.map((res, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={!!res || !!summary}
                    onClick={() => pullTuft(idx)}
                    className={`relative flex h-24 flex-col items-center justify-center rounded-2xl border-2 transition-all ${
                      res
                        ? res.kind === 'clover'
                          ? 'border-[#E6B84C] bg-[#FFF9DB]/95'
                          : res.kind === 'surprise'
                            ? 'border-[#E59CB4] bg-[#FFF0F5]/95'
                            : 'border-[#B9D6AE] bg-[#EDF8E8]/85'
                        : 'border-[#78A66E] border-b-4 bg-[#F7FDF3] active:translate-y-1 active:border-b-2'
                    }`}
                  >
                    {!res ? (
                      <GrassTuftSvg variant={idx} />
                    ) : (
                      <div className="star-pop flex flex-col items-center justify-center">
                        <PulledIconSvg kind={res.kind} />
                        <span
                          className={`mt-0.5 text-xs font-black ${
                            res.kind === 'clover'
                              ? 'text-[#B4690E]'
                              : res.kind === 'surprise'
                                ? 'text-[#B84A63]'
                                : 'text-[#3B733F]'
                          }`}
                        >
                          +{res.coins}
                        </span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Work Settlement Paper Slip Modal */}
      {summary && (
        <div className="fade-in absolute inset-0 z-40 flex items-center justify-center bg-black/45 p-5 backdrop-blur-[1px]">
          <div className="voucher-slide-in reward-voucher w-full max-w-[330px] p-2">
            <div className="rounded-[1.1rem] border-[1.5px] border-dashed border-[#D6BA9E] px-4 py-4">
              <div className="text-center">
                <div className="text-[10px] font-black tracking-[0.2em] text-[#9A7E6B]">除草草原・今日工資</div>
                <h3 className="mt-0.5 text-xl font-black text-[#4A3728]">打工結算小紙條</h3>
              </div>

              <div className="my-2.5 border-t border-dashed border-[#D6BA9E]" />

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between font-bold text-[#7A6352]">
                  <span>一般雜草</span>
                  <span className="font-black text-[#4A3728]">× {summary.weedCount} 叢</span>
                </div>
                <div className="flex justify-between font-bold text-[#7A6352]">
                  <span>稀有四葉草</span>
                  <span className="font-black text-[#B4690E]">× {summary.cloverCount} 株</span>
                </div>
                <div className="flex justify-between font-bold text-[#7A6352]">
                  <span>意外小驚喜</span>
                  <span className="font-black text-[#B84A63]">× {summary.surpriseCount} 次</span>
                </div>
              </div>

              <div className="my-2.5 border-t border-dashed border-[#D6BA9E]" />

              <div className="space-y-1 text-xs">
                <div className="flex justify-between font-bold text-[#7A6352]">
                  <span>基本工資</span>
                  <span className="font-black text-[#4A3728]">+{summary.baseTotal}</span>
                </div>
                {bonusPct > 0 && (
                  <div className="flex justify-between font-bold text-[#2F6834]">
                    <span>除草檢定加成（+{bonusPct}%）</span>
                    <span className="font-black">+{summary.bonusCoins}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-black text-[#4A3728]">實領報酬</span>
                  <span className="text-xl font-black text-[#B45E14]">👝 +{summary.grandTotal}</span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2">
                {remaining > 0 && (
                  <button
                    onClick={startNextRound}
                    className="btn-3d btn-grass w-full !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-sm"
                  >
                    再拔一輪（今日剩餘 {remaining} 次）
                  </button>
                )}
                <button
                  onClick={() => {
                    sfx.click()
                    onBack()
                  }}
                  className="btn-3d btn-butter w-full !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-sm"
                >
                  返回生活村
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
