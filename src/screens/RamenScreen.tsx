import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, Check, HelpCircle, Receipt, Sparkles, UtensilsCrossed, X } from 'lucide-react'
import { useGame } from '../store/GameContext'
import { CHARACTERS, getCharacter, STARTER_CHARACTERS } from '../data/characters'
import type { CharacterId } from '../types'
import { DAILY_CHAR_IMG } from '../utils/companionAssets'
import { sfx } from '../utils/sfx'
import RamenKitchenView from '../components/RamenKitchenView'
import RamenSceneStage from '../components/RamenSceneStage'
import { TutorialModalGuide, type GuideStep } from '../components/TutorialOverlay'
import {
  DINING_QUOTES,
  MAX_DAILY_RAMEN_SHIFTS,
  RAMEN_DINING_CHAR_IMG,
  RAMEN_MENU,
  SHISA_POSE_IMG,
  TOPPING_LABELS,
  calcDiningUnitPrice,
  createWorkRound,
  emptyBowl,
  getRamenQuota,
  readRamenStore,
  recordDiningPayment,
  startOrResumeFormalRound,
  type DiningReceipt,
  type RamenSizeId,
  type RamenStore,
  type RamenWorkRound,
  type ToppingLevel,
} from '../utils/ramenStore'
import { setTutorialStatus, shouldAutoStartTutorial } from '../utils/tutorialStore'
import { spendServerEconomy, startServerWorkSession } from '../lib/economyClient'

interface Props {
  onBack: () => void
}

type ViewMode = 'entrance' | 'dining' | 'kitchen'
type DiningStep = 'order' | 'serving' | 'eating'

const TOPPING_OPTIONS: ToppingLevel[] = ['none', 'normal', 'extra']

/**
 * Pixel-calibrated anchor for each 640x640 dining sprite onto ramen_dining_close.png (941x1672).
 * - tableTopY: exact % down the 640x640 sprite where its red table back-line starts
 * - widthPct: sprite box width in scene % (visible alpha width stays ~39-42% of scene width)
 */
const DINING_SPRITE_CALIB: Record<CharacterId, { tableTopY: number; widthPct: number }> = {
  chiikawa: { tableTopY: 84.2, widthPct: 44 },
  hachiware: { tableTopY: 84.2, widthPct: 44 },
  usagi: { tableTopY: 86.1, widthPct: 49 },
  shisa: { tableTopY: 85.6, widthPct: 44 },
  momonga: { tableTopY: 85.3, widthPct: 44 },
  kurimanju: { tableTopY: 84.1, widthPct: 44 },
  furuhonya: { tableTopY: 83.9, widthPct: 44 },
  rakko: { tableTopY: 84.5, widthPct: 44 },
}

const SCENE_ASPECT_W_OVER_H = 941 / 1672 // 0.5628
const DINING_TABLE_BACK_Y = 71.0 // exact % down ramen_dining_close.png where red tabletop starts

const ENTRANCE_GREETINGS = [
  '歡迎光臨拉麵店「郎」！今天想來吃碗熱呼呼的拉麵，還是來幫忙打工呢？',
  '拉麵盔甲先生：「湯頭已經熬得超香了，隨時都能出餐喔！」',
  '獅薩：「師父教我的煮麵秘訣，待會一起來大顯身手吧！」',
]

const DINING_GUIDE_STEPS: GuideStep[] = [
  {
    title: '邀請夥伴一起聚餐',
    text: '可以選擇 1～2 位已招募的夥伴同行，每位夥伴都會點一碗熱呼呼的郎拉麵！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.welcome,
  },
  {
    title: '選擇份量與客製口味',
    text: '可自由挑選迷你（30）、經典（50）或超大份（80），並調整大蒜、蔬菜與叉燒（加量每項 +5）。',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.serving,
  },
  {
    title: '確認付款與餐點圖鑑',
    text: '付款前會清楚列出總額與餘額；付款後會先上菜展示並欣賞夥伴吃麵，首次品嘗還會收錄至餐點圖鑑喔！',
    speaker: '拉麵盔甲先生',
    avatarImg: '/assets/characters/ramen/armor_ramen.png',
  },
]

function createRamenTutorialRound(): RamenWorkRound {
  return {
    id: `ramen_tut_${Date.now().toString(36)}`,
    startDate: new Date().toISOString().slice(0, 10),
    orders: [
      {
        id: 'tut_ord_1',
        recipeId: 'classic',
        name: '教學示範碗',
        customerId: 'chiikawa',
        target: { noodles: 1, broth: 1, chashu: 2, sprouts: 1, garlic: 1, greens: 1 },
        completed: false,
      },
    ],
    currentIndex: 0,
    potState: 'empty',
    bowl: emptyBowl(),
    history: [],
  }
}

function formatTopping(label: string, level: ToppingLevel): string {
  if (level === 'none') return `${label}不要`
  if (level === 'extra') return `${label}加量`
  return `${label}普通`
}

function makeTxId(): string {
  return `ramen_tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export default function RamenScreen({ onBack }: Props) {
  const g = useGame()
  const { save, profileId } = g

  const unlockedChars = useMemo(
    () => (save.unlockedCharacters?.length ? save.unlockedCharacters : STARTER_CHARACTERS),
    [save.unlockedCharacters],
  )

  const [store, setStore] = useState<RamenStore>(() => readRamenStore(profileId))
  const [view, setView] = useState<ViewMode>('entrance')

  // Kitchen state
  const [workMode, setWorkMode] = useState<'formal' | 'practice' | 'tutorial'>('formal')
  const [kitchenRound, setKitchenRound] = useState<RamenWorkRound | null>(null)

  // Entrance modals & interactive greeting
  const [showCodex, setShowCodex] = useState(false)
  const [showLastSlip, setShowLastSlip] = useState(false)
  const [showDiningGuide, setShowDiningGuide] = useState(false)
  const [greetingIdx, setGreetingIdx] = useState(0)

  // Dining state
  const [diningStep, setDiningStep] = useState<DiningStep>('order')
  const [selectedDiners, setSelectedDiners] = useState<CharacterId[]>(() => {
    const first = unlockedChars.includes(save.activeCharacter ?? 'chiikawa')
      ? (save.activeCharacter ?? 'chiikawa')
      : unlockedChars[0] ?? 'chiikawa'
    return [first]
  })
  const [sizeId, setSizeId] = useState<RamenSizeId>('regular')
  const [garlic, setGarlic] = useState<ToppingLevel>('normal')
  const [veggies, setVeggies] = useState<ToppingLevel>('normal')
  const [chashu, setChashu] = useState<ToppingLevel>('normal')
  const [pendingTxId, setPendingTxId] = useState<string | null>(null)
  const [activeReceipt, setActiveReceipt] = useState<DiningReceipt | null>(() => readRamenStore(profileId).lastDiningReceipt)
  const [quoteSeed, setQuoteSeed] = useState(0)
  const [showBubbles, setShowBubbles] = useState(true)
  const payingRef = useRef(false)

  // Auto-advance brief serving dish presentation -> front-facing dining scene (no extra charge)
  useEffect(() => {
    if (view !== 'dining' || diningStep !== 'serving') return
    const timer = window.setTimeout(() => {
      setDiningStep('eating')
      setShowBubbles(true)
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [view, diningStep])

  // Gently fade out dining speech bubbles after a few seconds (tap character area to bring back)
  useEffect(() => {
    if (view !== 'dining' || diningStep !== 'eating' || !showBubbles) return
    const timer = window.setTimeout(() => setShowBubbles(false), 5500)
    return () => window.clearTimeout(timer)
  }, [view, diningStep, showBubbles, quoteSeed])

  const refreshStore = () => setStore(readRamenStore(profileId))

  const quota = getRamenQuota(store)
  const remainingShifts = quota.remaining
  const tastedCount = Object.keys(store.tastedSizes).length
  const unitPrice = calcDiningUnitPrice(sizeId, garlic, veggies, chashu)
  const totalPrice = unitPrice * selectedDiners.length
  const canAfford = save.coins >= totalPrice
  const selectedMenu = RAMEN_MENU.find((m) => m.id === sizeId) ?? RAMEN_MENU[1]

  const enterKitchen = (mode: 'formal' | 'practice' | 'tutorial', skipAutoTutorial = false) => {
    sfx.click()
    if (mode === 'tutorial') {
      setTutorialStatus(profileId, 'ramen_cooking', 'in_progress')
      setWorkMode('tutorial')
      setKitchenRound(createRamenTutorialRound())
      setView('kitchen')
      return
    }
    const latest = readRamenStore(profileId)
    setStore(latest)
    // First-time entry to cooking: launch isolated 8-step interactive tutorial ONLY if no active formal shift!
    if (!skipAutoTutorial && !latest.activeRound && shouldAutoStartTutorial(profileId, 'ramen_cooking')) {
      setTutorialStatus(profileId, 'ramen_cooking', 'in_progress')
      setWorkMode('tutorial')
      setKitchenRound(createRamenTutorialRound())
      setView('kitchen')
      return
    }
    if (mode === 'formal') {
      const res = startOrResumeFormalRound(profileId)
      setStore(res.store)
      if (res.ok && res.round) {
        setWorkMode('formal')
        setKitchenRound(res.round)
        setView('kitchen')
        if (g.serverEconomyActive) {
          void startServerWorkSession('ramen', res.round.id, { startDate: res.round.startDate })
        }
        return
      }
      setWorkMode('practice')
      setKitchenRound(createWorkRound())
      setView('kitchen')
      return
    }
    setWorkMode('practice')
    setKitchenRound(createWorkRound())
    setView('kitchen')
  }

  const openDining = () => {
    sfx.click()
    setDiningStep('order')
    setView('dining')
    if (shouldAutoStartTutorial(profileId, 'ramen_dining')) {
      setTutorialStatus(profileId, 'ramen_dining', 'in_progress')
      setShowDiningGuide(true)
    }
  }

  const toggleDiner = (id: CharacterId) => {
    sfx.click()
    setSelectedDiners((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev
        return prev.filter((c) => c !== id)
      }
      if (prev.length >= 2) {
        return [prev[1], id]
      }
      return [...prev, id]
    })
  }

  const openCheckout = () => {
    sfx.click()
    setPendingTxId(makeTxId())
  }

  const confirmPayment = () => {
    if (!pendingTxId || payingRef.current) return
    if (!canAfford || selectedDiners.length === 0) {
      sfx.hurt()
      return
    }
    const latest = readRamenStore(profileId)
    if (latest.paidTxIds.includes(pendingTxId)) {
      setPendingTxId(null)
      return
    }
    payingRef.current = true
    const spent = g.spendCoins(totalPrice)
    if (!spent) {
      payingRef.current = false
      sfx.hurt()
      return
    }
    const receipt: DiningReceipt = {
      txId: pendingTxId,
      date: new Date().toISOString().slice(0, 10),
      diners: [...selectedDiners],
      sizeId,
      garlic,
      veggies,
      chashu,
      unitPrice,
      totalPrice,
    }
    const res = recordDiningPayment(profileId, receipt)
    setStore(res.store)
    setActiveReceipt(receipt)
    setQuoteSeed((n) => n + 1)
    setPendingTxId(null)
    setDiningStep('serving')
    sfx.coin()
    if (g.serverEconomyActive) {
      const extraToppings = (garlic === 'extra' ? 1 : 0) + (veggies === 'extra' ? 1 : 0) + (chashu === 'extra' ? 1 : 0)
      void spendServerEconomy({
        txId: receipt.txId,
        txType: 'ramen_dining',
        itemId: sizeId,
        meta: { diners_count: receipt.diners.length, extra_toppings: extraToppings },
      }).then((sr) => {
        if (sr.handledByServer && sr.ok && typeof sr.balance === 'number') {
          g.applyAuthoritativeBalance(sr.balance)
        }
      })
    }
    payingRef.current = false
  }

  // Kitchen view
  if (view === 'kitchen' && kitchenRound) {
    return (
      <RamenKitchenView
        key={`${workMode}_${kitchenRound.id}`}
        workMode={workMode}
        initialRound={kitchenRound}
        onSwitchMode={(nextMode) => enterKitchen(nextMode, true)}
        onBackInterior={() => {
          refreshStore()
          setView('entrance')
        }}
        onBackVillage={() => {
          refreshStore()
          onBack()
        }}
      />
    )
  }

  // Dining view
  if (view === 'dining') {
    const receiptMenu = activeReceipt
      ? RAMEN_MENU.find((m) => m.id === activeReceipt.sizeId) ?? RAMEN_MENU[1]
      : RAMEN_MENU[1]

    // Step A: Front-facing close-up dining result (ramen_dining_close.png)
    if ((diningStep === 'eating' || diningStep === 'serving') && activeReceipt) {
      // Align single diner to left chair center (26%); two diners to left (26%) & right (74%) chair centers
      const seatCenters = activeReceipt.diners.length === 2 ? [26, 74] : [26]

      return (
        <div className="relative flex h-full w-full flex-col overflow-hidden select-none bg-[#2D1C14]">
          {/* Shared-coordinate close-up dining scene */}
          <div className="absolute inset-0">
            <RamenSceneStage
              src="/assets/scenes/ramen_dining_close.png"
              alt="拉麵店「郎」正面客席"
              align="center"
              maxWidthCss="min(100%, calc(100dvh * 0.66))"
            >
              {/* Layer 2: Characters seated in front of red chair backs, aligned precisely to y=71% tabletop */}
              {diningStep === 'eating' &&
                activeReceipt.diners.map((cid, idx) => {
                  const char = getCharacter(cid)
                  const cal = DINING_SPRITE_CALIB[cid]
                  const heightPct = cal.widthPct * SCENE_ASPECT_W_OVER_H
                  const topPct = DINING_TABLE_BACK_Y - (cal.tableTopY / 100) * heightPct
                  const centerX = seatCenters[idx] ?? 50
                  const quotes = DINING_QUOTES[cid]
                  const quote = quotes[(quoteSeed + idx) % quotes.length]

                  return (
                    <div
                      key={cid}
                      onClick={() => setShowBubbles(true)}
                      style={{
                        left: `${centerX}%`,
                        top: `${topPct}%`,
                        width: `${cal.widthPct}%`,
                        height: `${heightPct}%`,
                        transform: 'translateX(-50%)',
                      }}
                      className="absolute z-10"
                    >
                      {/* Compact speech bubble close to head, gently fades out; tap character to re-trigger */}
                      <div
                        className={`pointer-events-none absolute -top-[27%] left-1/2 z-20 w-[104%] max-w-[156px] -translate-x-1/2 rounded-2xl border-2 border-[#6B4E3D] bg-[#FFFDF6] px-2 py-1 text-center shadow-md transition-opacity duration-500 ${
                          showBubbles ? 'opacity-100' : 'opacity-0'
                        }`}
                      >
                        <div className="text-[9px] font-black text-[#9A5B25]">{char.name}</div>
                        <div className="text-[10px] font-bold leading-snug text-[#4A3728]">{quote}</div>
                      </div>

                      {/* Subtle gentle steam above bowl */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-1/2 top-[48%] z-20 flex -translate-x-1/2 gap-1.5 opacity-60"
                      >
                        <span className="h-3 w-1 rounded-full bg-white/85 blur-[1px] motion-safe:animate-pulse" />
                        <span className="h-4 w-1 -translate-y-1 rounded-full bg-white/80 blur-[1px] motion-safe:animate-pulse" />
                        <span className="h-3 w-1 rounded-full bg-white/85 blur-[1px] motion-safe:animate-pulse" />
                      </div>

                      {/* Character + bowl + condiment sprite (soft warm tone harmonization & subtle bottom-edge blend) */}
                      <img
                        src={RAMEN_DINING_CHAR_IMG[cid]}
                        alt={`${char.name}享用拉麵`}
                        draggable={false}
                        style={{
                          transformOrigin: 'center 85%',
                          filter: 'saturate(1.06) drop-shadow(0 2px 4px rgba(74,35,20,0.22))',
                          WebkitMaskImage:
                            'linear-gradient(to bottom, #000 0%, #000 92%, rgba(0,0,0,0.82) 96%, transparent 100%)',
                          maskImage:
                            'linear-gradient(to bottom, #000 0%, #000 92%, rgba(0,0,0,0.82) 96%, transparent 100%)',
                        }}
                        className="pointer-events-none h-full w-full object-contain ramen-breathe"
                      />
                    </div>
                  )
                })}
            </RamenSceneStage>
          </div>

          {/* Top HUD */}
          <div className="safe-t relative z-20 flex shrink-0 items-center justify-between gap-2 px-3 pb-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sfx.click()
                  refreshStore()
                  setView('entrance')
                }}
                className="flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] px-3 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5"
              >
                <ArrowLeft size={14} /> 店內
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click()
                  onBack()
                }}
                className="flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF8E9] px-3 text-xs font-black text-[#5C3A21] shadow-md active:translate-y-0.5"
              >
                返回村莊
              </button>
            </div>

            <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9]/95 px-3.5 py-1.5 text-xs font-black text-[#5C3A21] shadow-md">
              🍜 聚餐時光
            </div>

            <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-3 py-1.5 text-xs font-black text-[#6B4E3D] shadow-md">
              👝 {save.coins.toLocaleString()}
            </div>
          </div>

          {/* Brief Serving Dish Reveal Overlay (shows actual small/regular/large bowl before eating scene) */}
          {diningStep === 'serving' && (
            <div
              onClick={() => {
                setDiningStep('eating')
                setShowBubbles(true)
              }}
              className="fade-in absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-5 backdrop-blur-[2px]"
            >
              <div className="voucher-slide-in w-full max-w-[300px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-5 text-center shadow-2xl">
                <div className="inline-flex items-center gap-1 rounded-full bg-[#FFE8B6] px-3 py-0.5 text-[11px] font-black text-[#8B4C12]">
                  🍜 熱騰騰上菜囉！
                </div>
                <img
                  src={receiptMenu.img}
                  alt={receiptMenu.name}
                  className="mx-auto my-3 h-28 w-28 object-contain drop-shadow-md"
                />
                <div className="text-base font-black text-[#4A3728]">
                  {receiptMenu.name} × {activeReceipt.diners.length} 碗
                </div>
                <div className="mt-1 text-xs font-bold text-[#7C5A40]">
                  {formatTopping('大蒜', activeReceipt.garlic)} ・ {formatTopping('蔬菜', activeReceipt.veggies)} ・ {formatTopping('叉燒', activeReceipt.chashu)}
                </div>
                <div className="mt-2 text-[11px] font-bold text-[#9A8574]">點擊任意處入座享用</div>
              </div>
            </div>
          )}

          {/* Spacer */}
          <div className="pointer-events-none flex-1" />

          {/* Bottom paid receipt info & controls */}
          <div className="safe-b relative z-20 shrink-0 px-3 pb-2">
            <div className="rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-3 shadow-xl">
              <div className="flex items-start gap-2.5">
                <img
                  src={receiptMenu.img}
                  alt={receiptMenu.name}
                  className="h-11 w-11 shrink-0 rounded-xl border border-[#E6D5C3] bg-[#FFF8EC] p-1 object-contain"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-black text-[#4A3728]">
                      {receiptMenu.name} × {activeReceipt.diners.length} 碗
                    </span>
                    <span className="shrink-0 rounded-full bg-[#E8F6E8] px-2 py-0.5 text-[10px] font-black text-[#2F6B3B]">
                      已付款 {activeReceipt.totalPrice} 報酬
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] font-bold text-[#7C5A40]">
                    客製：{formatTopping('大蒜', activeReceipt.garlic)} ・ {formatTopping('蔬菜', activeReceipt.veggies)} ・ {formatTopping('叉燒', activeReceipt.chashu)}
                  </div>
                  <div className="mt-0.5 text-[10px] font-bold text-[#9A8574]">
                    餐點圖鑑已收錄 {tastedCount}/3 款（重看紀錄不重複扣款）
                  </div>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    setDiningStep('order')
                  }}
                  className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] px-2 text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
                >
                  再點一輪
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    refreshStore()
                    setView('entrance')
                  }}
                  className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFFDF6] px-2 text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
                >
                  返回店內
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    onBack()
                  }}
                  className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#F8D7E2] px-2 text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
                >
                  回生活村
                </button>
              </div>
            </div>
          </div>
        </div>
      )
    }

    // Step B: Order builder (uses ramen_dining.png backdrop)
    return (
      <div className="relative flex h-full w-full flex-col overflow-hidden select-none bg-[#2D1C14]">
        <img
          src="/assets/scenes/ramen_dining.png"
          alt="拉麵店「郎」點餐區"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-[#1F140E]/45 backdrop-blur-[1px]" />

        {/* Top HUD */}
        <div className="safe-t relative z-20 flex shrink-0 items-center justify-between gap-2 px-3 pb-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sfx.click()
                refreshStore()
                setView('entrance')
              }}
              className="flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] px-3 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5"
            >
              <ArrowLeft size={14} /> 店內
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click()
                onBack()
              }}
              className="flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF8E9] px-3 text-xs font-black text-[#5C3A21] shadow-md active:translate-y-0.5"
            >
              返回村莊
            </button>
          </div>

          <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9]/95 px-3.5 py-1.5 text-xs font-black text-[#5C3A21] shadow-md">
            🍜 來吃拉麵
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="聚餐玩法說明"
              onClick={() => {
                sfx.click()
                setShowDiningGuide(true)
              }}
              className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5"
            >
              <HelpCircle size={17} />
            </button>
            <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-3 py-1.5 text-xs font-black text-[#6B4E3D] shadow-md">
              👝 {save.coins.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          <div className="scroll-y min-h-0 flex-1 space-y-3 px-3 pb-3">
            {/* 1. Choose 1-2 unlocked companions */}
            <div className="rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-3 shadow-lg">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-black text-[#4A3728]">1. 選擇同行夥伴（1～2 位，每位一碗）</span>
                <span className="rounded-full bg-[#FFE8B6] px-2 py-0.5 text-[10px] font-black text-[#7A4B16]">
                  已選 {selectedDiners.length}/2
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {CHARACTERS.map((c) => {
                  const owned = unlockedChars.includes(c.id)
                  const picked = selectedDiners.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={!owned}
                      onClick={() => toggleDiner(c.id)}
                      className={`relative flex min-h-[72px] flex-col items-center justify-center rounded-2xl border-2 p-1.5 transition ${
                        !owned
                          ? 'border-[#E2D5C8] bg-[#F5EFE6]/70 opacity-55'
                          : picked
                            ? 'border-[#D96B27] bg-[#FFF1D6] shadow-sm'
                            : 'border-[#DFC7AE] bg-white active:scale-95'
                      }`}
                    >
                      {picked && (
                        <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#D96B27] text-white">
                          <Check size={10} strokeWidth={3} />
                        </span>
                      )}
                      <img src={DAILY_CHAR_IMG[c.id]} alt={c.name} className="h-10 w-10 object-contain" />
                      <span className="mt-0.5 truncate text-[10px] font-black text-[#4A3728]">{c.name}</span>
                      {!owned && <span className="text-[9px] font-bold text-[#9A8574]">未招募</span>}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 2. Choose ramen size */}
            <div className="rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-3 shadow-lg">
              <div className="mb-2 text-xs font-black text-[#4A3728]">2. 選擇拉麵份量</div>
              <div className="grid grid-cols-3 gap-2">
                {RAMEN_MENU.map((m) => {
                  const active = sizeId === m.id
                  const tasted = !!store.tastedSizes[m.id]
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        sfx.click()
                        setSizeId(m.id)
                      }}
                      className={`relative flex flex-col items-center rounded-2xl border-2 p-2 text-center transition ${
                        active ? 'border-[#D96B27] bg-[#FFF1D6] shadow-sm' : 'border-[#DFC7AE] bg-white active:scale-95'
                      }`}
                    >
                      {tasted && (
                        <span className="absolute right-1 top-1 rounded-full bg-[#E8F6E8] px-1.5 py-0.5 text-[9px] font-black text-[#2F6B3B]">
                          已品嘗
                        </span>
                      )}
                      <img src={m.img} alt={m.name} className="h-14 w-14 object-contain" />
                      <div className="mt-1 text-[11px] font-black text-[#4A3728]">{m.name}</div>
                      <div className="text-[11px] font-black text-[#B85A16]">👝 {m.price}</div>
                    </button>
                  )
                })}
              </div>
              <div className="mt-2 rounded-xl bg-[#FFF6E5] px-2.5 py-1.5 text-[11px] font-bold text-[#7C5A40]">
                {selectedMenu.desc}
              </div>
            </div>

            {/* 3. Custom toppings */}
            <div className="rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-3 shadow-lg">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-black text-[#4A3728]">3. 客製口味（每項加量 +5 / 碗）</span>
              </div>
              <div className="space-y-2">
                {(
                  [
                    { key: 'garlic', label: '蒜末', value: garlic, set: setGarlic },
                    { key: 'veggies', label: '蔬菜', value: veggies, set: setVeggies },
                    { key: 'chashu', label: '叉燒', value: chashu, set: setChashu },
                  ] as const
                ).map((row) => (
                  <div key={row.key} className="flex items-center justify-between gap-2">
                    <span className="w-10 shrink-0 text-xs font-black text-[#5C4D44]">{row.label}</span>
                    <div className="grid flex-1 grid-cols-3 gap-1.5">
                      {TOPPING_OPTIONS.map((lv) => {
                        const on = row.value === lv
                        return (
                          <button
                            key={lv}
                            type="button"
                            onClick={() => {
                              sfx.click()
                              row.set(lv)
                            }}
                            className={`min-h-[44px] rounded-xl border-2 px-1 text-[11px] font-black transition ${
                              on
                                ? 'border-[#6B4E3D] bg-[#FFE082] text-[#4A3728]'
                                : 'border-[#E6D5C3] bg-white text-[#7C6758]'
                            }`}
                          >
                            {TOPPING_LABELS[lv]}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom checkout bar */}
          <div className="safe-b relative z-20 shrink-0 border-t-2 border-[#6B4E3D] bg-[#FFFDF6] px-3 pt-2.5 pb-2 shadow-2xl">
            <div className="mb-2 flex items-center justify-between text-xs font-black text-[#4A3728]">
              <span>
                {selectedDiners.length} 位 × {unitPrice} 報酬
              </span>
              <span className={canAfford ? 'text-[#B85A16]' : 'text-[#C62828]'}>
                合計 👝 {totalPrice}（餘額 {save.coins.toLocaleString()}）
              </span>
            </div>
            <div className="flex gap-2">
              {activeReceipt && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    setShowBubbles(true)
                    setDiningStep('eating')
                  }}
                  className="min-h-[46px] shrink-0 rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFF8E9] px-3 text-xs font-black text-[#5C4D44] active:translate-y-0.5 active:border-b-2"
                >
                  上次聚餐
                </button>
              )}
              <button
                type="button"
                disabled={!canAfford}
                onClick={openCheckout}
                className={`min-h-[46px] flex-1 rounded-2xl border-2 border-b-4 border-[#6B4E3D] px-4 text-sm font-black transition ${
                  canAfford
                    ? 'bg-[#F8BBD0] text-[#4A3728] active:translate-y-0.5 active:border-b-2'
                    : 'cursor-not-allowed bg-[#E5DDD5] text-[#8C7A6B]'
                }`}
              >
                {canAfford ? `確認點餐・共 ${totalPrice} 報酬` : '報酬餘額不足'}
              </button>
            </div>
          </div>
        </div>

        {/* Itemized Payment Confirmation Modal */}
        {pendingTxId && (
          <div
            className="fade-in fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[1px]"
            onClick={() => setPendingTxId(null)}
          >
            <div
              className="voucher-slide-in w-full max-w-[330px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-base font-black text-[#4A3728]">
                  <Receipt size={18} className="text-[#C86428]" /> 確認點餐明細
                </div>
                <button
                  type="button"
                  onClick={() => setPendingTxId(null)}
                  aria-label="關閉"
                  className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#DFC7AE] bg-white text-[#5C4D44]"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Actual dish preview before payment */}
              <div className="mt-2 flex items-center gap-3 rounded-2xl border border-[#E6D5C3] bg-[#FFF8EC] p-2.5">
                <img src={selectedMenu.img} alt={selectedMenu.name} className="h-14 w-14 shrink-0 object-contain" />
                <div className="min-w-0 flex-1 text-xs font-bold text-[#4A3728]">
                  <div className="font-black">
                    {selectedMenu.name} × {selectedDiners.length} 碗
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7C5A40]">
                    {formatTopping('大蒜', garlic)}・{formatTopping('蔬菜', veggies)}・{formatTopping('叉燒', chashu)}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 space-y-1.5 rounded-2xl border-2 border-dashed border-[#D8BFA5] bg-[#FFF8EC] p-3 text-xs font-bold text-[#4A3728]">
                <div className="flex justify-between">
                  <span className="text-[#7C6758]">用餐夥伴</span>
                  <span>{selectedDiners.map((id) => getCharacter(id).name).join('、')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7C6758]">小計</span>
                  <span>
                    {unitPrice} × {selectedDiners.length} 碗 ＝ {totalPrice} 報酬
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7C6758]">目前餘額</span>
                  <span>👝 {save.coins.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm font-black">
                  <span className="text-[#4A3728]">付款後餘額</span>
                  <span className={canAfford ? 'text-[#2F6B3B]' : 'text-[#C62828]'}>
                    👝 {(save.coins - totalPrice).toLocaleString()}
                  </span>
                </div>
              </div>

              {!canAfford && (
                <div className="mt-2 rounded-xl bg-[#FDECEC] px-3 py-1.5 text-center text-xs font-black text-[#C62828]">
                  報酬餘額不足，無法完成交易喔！
                </div>
              )}

              <div className="mt-3.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPendingTxId(null)}
                  className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-white text-xs font-black text-[#5C4D44] active:translate-y-0.5 active:border-b-2"
                >
                  再想想
                </button>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={confirmPayment}
                  className={`min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] text-xs font-black ${
                    canAfford
                      ? 'bg-[#FFE082] text-[#4A3728] active:translate-y-0.5 active:border-b-2'
                      : 'cursor-not-allowed bg-[#E5DDD5] text-[#8C7A6B]'
                  }`}
                >
                  付款並入座 🍜
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Dining Guide Modal (never auto-buys or deducts coins) */}
        {showDiningGuide && (
          <TutorialModalGuide
            title="拉麵店「郎」・聚餐導覽"
            steps={DINING_GUIDE_STEPS}
            onComplete={() => {
              setTutorialStatus(profileId, 'ramen_dining', 'completed')
              setShowDiningGuide(false)
            }}
            onSkip={() => {
              setTutorialStatus(profileId, 'ramen_dining', 'skipped')
              setShowDiningGuide(false)
            }}
          />
        )}
      </div>
    )
  }

  // Entrance view (ramen_interior.png) — NPCs cleanly behind the red counter, occluded by foreground counter slice
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden select-none bg-[#2D1C14]">
      {/* Shared-coordinate interior stage */}
      <div className="absolute inset-0">
        <RamenSceneStage
          src="/assets/scenes/ramen_interior.png"
          alt="拉麵店「郎」店內"
          align="top"
          maxWidthCss="100%"
        >
          {/* Hand-drawn style 「郎」 emblem on center flap of yellow noren */}
          <div
            aria-hidden="true"
            style={{ left: '50%', top: '13.4%', transform: 'translateX(-50%)' }}
            className="pointer-events-none absolute z-10 flex h-[6%] w-[10.5%] items-center justify-center rounded-full border-2 border-[#5A351E]/85 bg-[#FFF6D6]/75 shadow-sm"
          >
            <span className="font-black text-[#5A351E] text-sm sm:text-base leading-none">郎</span>
          </div>

          {/* Layer 2: NPCs standing BEHIND the red counter (~12-15% larger, clickable to trigger warm greetings) */}
          <button
            type="button"
            aria-label="向拉麵盔甲先生打招呼"
            onClick={() => {
              sfx.click()
              setGreetingIdx((n) => (n + 1) % ENTRANCE_GREETINGS.length)
            }}
            style={{ left: '25.5%', top: '18.5%', width: '26.5%' }}
            className="absolute z-10 cursor-pointer bg-transparent p-0 focus:outline-none"
          >
            <img
              src="/assets/characters/ramen/armor_ramen.png"
              alt="拉麵盔甲先生"
              draggable={false}
              className="pointer-events-none h-auto w-full object-contain"
            />
          </button>
          <button
            type="button"
            aria-label="向獅薩打招呼"
            onClick={() => {
              sfx.click()
              setGreetingIdx((n) => (n + 1) % ENTRANCE_GREETINGS.length)
            }}
            style={{ left: '50.5%', top: '20.5%', width: '23.5%' }}
            className="absolute z-10 cursor-pointer bg-transparent p-0 focus:outline-none"
          >
            <img
              src={SHISA_POSE_IMG.welcome}
              alt="獅薩"
              draggable={false}
              className="pointer-events-none h-auto w-full object-contain"
            />
          </button>

          {/* Layer 3: Foreground red counter occlusion slice (masks lower half of NPCs behind counter seamlessly) */}
          <img
            src="/assets/scenes/ramen_interior.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            style={{ clipPath: 'inset(31.8% 0 0 0)' }}
            className="pointer-events-none absolute inset-0 z-20 h-full w-full object-fill"
          />

          {/* Welcome dialogue bubble moved closer to NPCs (never covers their faces) */}
          <div
            style={{ left: '50%', top: '44.5%', transform: 'translateX(-50%)' }}
            className="pointer-events-none absolute z-30 w-[84%] max-w-[305px] rounded-2xl border-2 border-[#6B4E3D] bg-[#FFFDF6] px-3 py-2 text-center shadow-md"
          >
            <div className="text-[11px] font-black text-[#9A5B25]">獅薩 ＆ 拉麵盔甲先生（點擊可打招呼）</div>
            <div className="mt-0.5 text-xs font-bold leading-snug text-[#4A3728]">
              {ENTRANCE_GREETINGS[greetingIdx]}
            </div>
          </div>
        </RamenSceneStage>
      </div>

      {/* Top HUD (Safe Area protected) */}
      <div className="safe-t relative z-30 flex shrink-0 items-center justify-between gap-2 px-3">
        <button
          type="button"
          onClick={() => {
            sfx.click()
            onBack()
          }}
          className="flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] px-3.5 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5"
        >
          <ArrowLeft size={15} /> 返回村莊
        </button>

        <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9]/95 px-3.5 py-1.5 text-xs font-black text-[#5C3A21] shadow-md">
          拉麵店「郎」
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="料理互動教學"
            onClick={() => enterKitchen('tutorial', true)}
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5"
          >
            <HelpCircle size={17} />
          </button>
          <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-3 py-1.5 text-xs font-black text-[#6B4E3D] shadow-md">
            👝 {save.coins.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Natural aisle breathing room */}
      <div className="pointer-events-none flex-1" />

      {/* Bottom Action Panel (Safe Area protected) */}
      <div className="safe-b relative z-30 shrink-0 px-3 pb-2">
        <div className="rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-3 shadow-2xl">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={openDining}
              className="flex min-h-[76px] flex-col items-center justify-center rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE8B6] px-2 py-2.5 text-center shadow-sm active:translate-y-0.5 active:border-b-2"
            >
              <UtensilsCrossed size={20} className="mb-1 text-[#A84E10]" />
              <span className="text-sm font-black text-[#4A3728]">來吃拉麵</span>
              <span className="mt-0.5 text-[10px] font-bold text-[#7C5A40]">邀夥伴聚餐・圖鑑 {tastedCount}/3</span>
            </button>

            <button
              type="button"
              onClick={() => enterKitchen(remainingShifts > 0 || quota.hasActive ? 'formal' : 'practice')}
              className="flex min-h-[76px] flex-col items-center justify-center rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#F8D7E2] px-2 py-2.5 text-center shadow-sm active:translate-y-0.5 active:border-b-2"
            >
              <Sparkles size={20} className="mb-1 text-[#9E355B]" />
              <span className="text-sm font-black text-[#4A3728]">
                {quota.hasActive ? '繼續幫忙打工' : remainingShifts > 0 ? '來幫忙打工' : '今日完工・去練習'}
              </span>
              <span className="mt-0.5 text-[10px] font-bold text-[#7A3E53]">
                {quota.hasActive
                  ? `進行中・剩餘 ${remainingShifts}/${MAX_DAILY_RAMEN_SHIFTS} 次`
                  : `今日剩餘正式工作：${remainingShifts}/${MAX_DAILY_RAMEN_SHIFTS} 次`}
              </span>
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => enterKitchen('practice')}
              className="min-h-[44px] flex-1 rounded-2xl border-2 border-[#DFC7AE] bg-white px-2.5 text-[11px] font-black text-[#5C4D44] active:scale-95"
            >
              自由練習（不計次數）
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click()
                setShowCodex(true)
              }}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border-2 border-[#DFC7AE] bg-[#FFF8EC] px-3 text-[11px] font-black text-[#6B4E3D] active:scale-95"
            >
              <BookOpen size={14} /> 餐點圖鑑
            </button>

            {store.lastSettledRound && (
              <button
                type="button"
                onClick={() => {
                  sfx.click()
                  setShowLastSlip(true)
                }}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-2xl border-2 border-[#DFC7AE] bg-[#FFF8EC] px-2.5 text-[11px] font-black text-[#6B4E3D] active:scale-95"
              >
                <Receipt size={14} /> 上次工資
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Menu Codex Modal */}
      {showCodex && (
        <div
          className="fade-in fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[1px]"
          onClick={() => setShowCodex(false)}
        >
          <div
            className="voucher-slide-in flex max-h-[85dvh] w-full max-w-[340px] flex-col rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between">
              <span className="text-base font-black text-[#4A3728]">📖 拉麵店「郎」餐點圖鑑</span>
              <button
                type="button"
                onClick={() => setShowCodex(false)}
                aria-label="關閉"
                className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#DFC7AE] bg-white text-[#5C4D44]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="scroll-y mt-2 min-h-0 flex-1 space-y-2.5 pr-0.5">
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#E6D5C3] bg-[#FFF8EC] p-2.5">
                <img src="/assets/ramen/ramen_chashu.png" alt="厚切叉燒" className="h-12 w-12 shrink-0 object-contain" />
                <div className="text-[11px] font-bold leading-snug text-[#6B4E3D]">
                  品嘗不同份量的郎拉麵即可收錄圖鑑！純粹記錄美味回憶，不會衰退也不影響戰鬥數值。
                </div>
              </div>

              {RAMEN_MENU.map((m) => {
                const rec = store.tastedSizes[m.id]
                return (
                  <div
                    key={m.id}
                    className={`flex items-center gap-3 rounded-2xl border-2 p-2.5 ${
                      rec ? 'border-[#C7DFC9] bg-[#F5FBF5]' : 'border-[#E6D5C3] bg-white/80'
                    }`}
                  >
                    <img
                      src={m.img}
                      alt={m.name}
                      className={`h-12 w-12 shrink-0 object-contain ${rec ? '' : 'opacity-45'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-black text-[#4A3728]">{m.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                            rec ? 'bg-[#DFF2E1] text-[#2F6B3B]' : 'bg-[#EFE6DC] text-[#8C7A6B]'
                          }`}
                        >
                          {rec ? `已品嘗 ${rec.count} 次` : '尚未品嘗'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] font-bold text-[#7C6758]">
                        {rec ? `首次品嘗：${rec.firstDate}` : `售價 ${m.price} 報酬・${m.desc}`}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Last Formal Shift Wage Slip Modal */}
      {showLastSlip && store.lastSettledRound && (
        <div
          className="fade-in fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[1px]"
          onClick={() => setShowLastSlip(false)}
        >
          <div
            className="voucher-slide-in w-full max-w-[310px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs font-black text-[#9A5B25]">拉麵店「郎」・上次正式工資單</div>
            <div className="mt-2 space-y-1.5 rounded-2xl border-2 border-dashed border-[#D8BFA5] bg-[#FFF8EC] p-3 text-xs font-bold text-[#4A3728]">
              <div className="flex justify-between">
                <span>完成碗數</span>
                <span>{store.lastSettledRound.completedBowls} 碗</span>
              </div>
              <div className="flex justify-between">
                <span>基礎工資</span>
                <span>+{store.lastSettledRound.baseWage} 報酬</span>
              </div>
              <div className="flex justify-between">
                <span>滿班獎金</span>
                <span>+{store.lastSettledRound.bonusWage} 報酬</span>
              </div>
              <div className="my-1 border-t border-dashed border-[#D8BFA5]" />
              <div className="flex justify-between text-sm font-black text-[#B85A16]">
                <span>已領取合計</span>
                <span>+{store.lastSettledRound.totalWage} 報酬</span>
              </div>
            </div>
            <div className="mt-2 text-[10px] font-bold text-[#8C7A6B]">
              累計正式完成班次：{store.totalFormalShifts} 次（已入帳不重複發放）
            </div>
            <button
              type="button"
              onClick={() => setShowLastSlip(false)}
              className="mt-3 min-h-[44px] w-full rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
