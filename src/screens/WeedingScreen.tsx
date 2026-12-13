import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Info, Lock, Sparkles, Users, X } from 'lucide-react'
import type { CharacterId } from '../types'
import { useGame } from '../store/GameContext'
import { CHARACTERS, STARTER_CHARACTERS, getCharacter } from '../data/characters'
import { sfx } from '../utils/sfx'
import {
  DAILY_CHAR_IMG,
  MAX_DAILY_ROUNDS,
  TOTAL_TUFTS,
  WEEDING_CHAR_IMG,
  createFormalJob,
  generateTufts,
  getCollectibleDef,
  readWeedingStore,
  settleFormalJob,
  writeWeedingStore,
  type CollectibleId,
  type GrassOpType,
  type SettlementResult,
  type WeedingJob,
  type WeedingStore,
  type WeedingTuft,
} from '../utils/weedingStore'

interface Props {
  onBack: () => void
  onGoMap: () => void
  onGoRoom?: () => void
}

interface FloatingFx {
  id: number
  x: number
  y: number
  coins?: number
  collectibleImg?: string
  cloverOnly?: boolean
  label?: string
  isNew?: boolean
}

const COMPANION_QUOTES: Record<CharacterId, { general: string[]; rare: string[]; snack: string; done: string }> = {
  chiikawa: {
    general: ['わァ……！', 'フンッ……！', '……！（用力點頭）'],
    rare: ['わァ……！（眼睛亮起來了！）'],
    snack: '……！（好像想到甜甜的布丁了 🍮）',
    done: 'わァ……！（開心地舉起雙手！）',
  },
  hachiware: {
    general: ['今天也一起努力吧！', '欸！這株草好像很難拔耶！', '再一點點就完成了呢！'],
    rare: ['哇！找到漂亮的東西了！'],
    snack: '工作結束後，我們去吃點好吃的吧！🍜',
    done: '太好了！全部除得亮晶晶的！',
  },
  usagi: {
    general: ['ヤハ！', 'ウラ！', 'フゥン！', 'プルルル！'],
    rare: ['ヤハ！プルルル！（興奮地跳起來！）'],
    snack: 'ウラ！ヤハ！（突然想起巨無霸布丁 🍮）',
    done: 'ヤハ！ウラ！（完美收工！）',
  },
  momonga: {
    general: ['快看我！', '快稱讚我很可愛！', '拔完這株記得誇我喔！'],
    rare: ['嘿嘿，這個東西給我吧！'],
    snack: '好餓喔！快點弄點甜的來吃ッ！🍮',
    done: '哼哼，有我陪著當然一下就完成啦！',
  },
  rakko: {
    general: ['做得不錯。', '別著急，慢慢來。', '穩紮穩打，很好。'],
    rare: ['喔，不錯的運氣。'],
    snack: '工作完成後去吃點甜食吧。🍮',
    done: '辛苦了，非常出色的工作。',
  },
  shisa: {
    general: ['今天也要認真工作！', '辛苦了！', '大家一起加油！'],
    rare: ['哇！好幸運的發現！'],
    snack: '待會要不要去拉麵店「郎」補充體力呢！🍜',
    done: '太棒了！全部順利完成囉！',
  },
  kurimanju: {
    general: ['哈——！', '休息一下也不錯。', '（悠閒地喝了一口茶 🍵）'],
    rare: ['喔喔，挺不錯的小東西呢。'],
    snack: '哈——！配點小點心最棒了 🍵',
    done: '辛苦了，來喘口氣吧。',
  },
  furuhonya: {
    general: ['（害羞地微笑點點頭 ♡）', '（輕輕揮揮手替你加油 ♪）', '（開心地拍拍手 ♡）'],
    rare: ['（驚喜地露出溫暖微笑 ✨）'],
    snack: '（拿出小本子畫了杯熱茶與點心 🍵）',
    done: '（綻放出大大的開心笑容 ♡）',
  },
}

const GRASS_IMG: Record<GrassOpType, string> = {
  normal: '/assets/weeding/grass_normal.png',
  deep: '/assets/weeding/grass_deep.png',
  cluster: '/assets/weeding/grass_cluster.png',
}

const DEEP_HOLD_MS = 680

export default function WeedingScreen({ onBack, onGoMap, onGoRoom }: Props) {
  const g = useGame()
  const { save, content, profileId } = g

  const unlockedChars = useMemo<CharacterId[]>(() => {
    const list = save.unlockedCharacters ?? STARTER_CHARACTERS
    return list.length ? list : STARTER_CHARACTERS
  }, [save.unlockedCharacters])

  // TOEIC certification bonus: +10% per cleared chapter, capped at +50%
  const clearedToeicChapters = useMemo(() => {
    const toeicChapters = content.byMode('toeic').chapters
    return toeicChapters.filter((ch) => (save.stars[ch.id]?.[4] ?? 0) > 0).length
  }, [content, save.stars])
  const bonusPct = Math.min(50, clearedToeicChapters * 10)

  // Persistent store per profileId
  const [store, setStore] = useState<WeedingStore>(() => readWeedingStore(profileId))

  const remaining = Math.max(0, MAX_DAILY_ROUNDS - store.dailyCompleted)

  // Determine initial mode: resume active formal job, or start formal job if quota remains, else leisure walk
  const [mode, setMode] = useState<'formal' | 'leisure'>(() => {
    const init = readWeedingStore(profileId)
    if (init.activeJob) return 'formal'
    return Math.max(0, MAX_DAILY_ROUNDS - init.dailyCompleted) > 0 ? 'formal' : 'leisure'
  })

  // Active formal job (persisted) or leisure tufts (ephemeral)
  const [formalJob, setFormalJob] = useState<WeedingJob | null>(() => {
    const init = readWeedingStore(profileId)
    if (init.activeJob) return init.activeJob
    if (Math.max(0, MAX_DAILY_ROUNDS - init.dailyCompleted) > 0) {
      const job = createFormalJob()
      writeWeedingStore(profileId, { ...init, activeJob: job })
      return job
    }
    return null
  })
  const [leisureTufts, setLeisureTufts] = useState<WeedingTuft[]>(() => generateTufts(false))

  // UI & FX states
  const [showCertInfo, setShowCertInfo] = useState(false)
  const [showCompanionPicker, setShowCompanionPicker] = useState(false)
  const [showTutorial, setShowTutorial] = useState(() => !readWeedingStore(profileId).tutorialSeen)
  const [companionBubble, setCompanionBubble] = useState<string | null>(null)
  const [companionBounce, setCompanionBounce] = useState(false)
  const [armorToast, setArmorToast] = useState<string | null>(null)
  const [breezeActive, setBreezeActive] = useState(false)
  const [discoveryToast, setDiscoveryToast] = useState<{ text: string; isNew?: boolean } | null>(null)
  const [fxList, setFxList] = useState<FloatingFx[]>([])
  const [poppingIds, setPoppingIds] = useState<Set<string>>(new Set())

  // Multi-tap / hold tracking
  const [clusterTaps, setClusterTaps] = useState<Record<string, number>>({})
  const [holdingId, setHoldingId] = useState<string | null>(null)
  const [holdProgress, setHoldProgress] = useState(0)

  // Settlement modal state
  const [settlement, setSettlement] = useState<SettlementResult | null>(null)
  const [leisureDone, setLeisureDone] = useState(false)
  const [receiptCoins, setReceiptCoins] = useState(0)
  const [skipAnim, setSkipAnim] = useState(false)

  // Refs for timers / idempotency / gesture tracking
  const fxCounter = useRef(0)
  const holdRaf = useRef(0)
  const holdStart = useRef(0)
  const swipeStart = useRef<{ id: string; x: number; y: number } | null>(null)
  const bubbleTimer = useRef<number | undefined>(undefined)
  const discoveryTimer = useRef<number | undefined>(undefined)
  const eventTriggeredRef = useRef(false)
  const settlingJobIdRef = useRef<string | null>(null)
  const quoteIdxRef = useRef(0)

  // Companion selection (independent from battle activeCharacter!)
  const companionId: CharacterId =
    store.companionId && unlockedChars.includes(store.companionId)
      ? store.companionId
      : save.activeCharacter && unlockedChars.includes(save.activeCharacter)
        ? save.activeCharacter
        : 'chiikawa'
  const companionChar = getCharacter(companionId)
  const companionQuotes = COMPANION_QUOTES[companionId] ?? COMPANION_QUOTES.chiikawa

  const tufts = mode === 'formal' ? (formalJob?.tufts ?? []) : leisureTufts
  const pulledCount = tufts.filter((t) => t.pulled).length
  const pendingBaseCoins = mode === 'formal' ? tufts.filter((t) => t.pulled).reduce((s, t) => s + t.coins, 0) : 0
  const pendingTotalCoins = mode === 'formal' ? pendingBaseCoins + Math.round(pendingBaseCoins * (bonusPct / 100)) : 0
  const roundCollectiblesCount = mode === 'formal' ? tufts.filter((t) => t.pulled && t.collectibleId).length : 0

  const updateStore = (fn: (prev: WeedingStore) => WeedingStore) => {
    setStore((prev) => {
      const next = fn(prev)
      writeWeedingStore(profileId, next)
      return next
    })
  }

  const sayCompanion = (text: string, ms = 2400) => {
    window.clearTimeout(bubbleTimer.current)
    setCompanionBubble(text)
    setCompanionBounce(true)
    window.setTimeout(() => setCompanionBounce(false), 320)
    bubbleTimer.current = window.setTimeout(() => setCompanionBubble(null), ms)
  }

  // Greet once on entering grassland
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (mode === 'leisure') {
        sayCompanion('今天也辛苦了！在草原上慢慢走走吧 🌿', 2800)
      } else {
        sayCompanion(companionQuotes.general[0], 2400)
      }
    }, 350)
    return () => {
      window.clearTimeout(t)
      cancelAnimationFrame(holdRaf.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Receipt coin roll-up animation
  useEffect(() => {
    if (!settlement) return
    if (skipAnim || settlement.grandTotal <= 0) {
      setReceiptCoins(settlement.grandTotal)
      return
    }
    let raf = 0
    const startAt = performance.now() + 260
    const dur = 420
    const tick = (now: number) => {
      if (now < startAt) {
        raf = requestAnimationFrame(tick)
        return
      }
      const p = Math.min(1, (now - startAt) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      setReceiptCoins(Math.round(settlement.grandTotal * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [settlement, skipAnim])

  const dismissTutorial = () => {
    if (!showTutorial) return
    setShowTutorial(false)
    if (!store.tutorialSeen) {
      updateStore((prev) => ({ ...prev, tutorialSeen: true }))
    }
  }

  const triggerRandomDailyEvent = () => {
    if (eventTriggeredRef.current) return
    eventTriggeredRef.current = true
    const roll = Math.random()
    if (roll < 0.34) {
      // Event A: Armor-san patrol
      setArmorToast('🛡️ 盔甲先生：「今天也很努力呢！慢慢來就好了。」')
      window.setTimeout(() => setArmorToast(null), 3200)
    } else if (roll < 0.67) {
      // Event B: Companion snack thought
      sayCompanion(companionQuotes.snack, 2800)
    } else {
      // Event C: Gentle meadow breeze
      setBreezeActive(true)
      window.setTimeout(() => setBreezeActive(false), 4200)
    }
  }

  /** Completes pulling a single tuft (strictly once per tuft). */
  const completeTuft = (tuft: WeedingTuft) => {
    if (tuft.pulled || settlement || leisureDone) return
    dismissTutorial()

    // Popping visual animation
    setPoppingIds((prev) => new Set(prev).add(tuft.id))
    window.setTimeout(() => {
      setPoppingIds((prev) => {
        const next = new Set(prev)
        next.delete(tuft.id)
        return next
      })
    }, 350)

    // Sound effects
    const isFormal = mode === 'formal'
    const isRare = tuft.rewardKind === 'clover' || tuft.rewardKind === 'surprise'
    if (isRare && isFormal && tuft.collectibleId) {
      sfx.collectibleChime()
    } else if (tuft.opType === 'deep') {
      sfx.weedTug()
    } else {
      sfx.weedPop()
    }

    // Floating reward & collectible discovery FX
    const fxId = ++fxCounter.current
    const def = isFormal && tuft.collectibleId ? getCollectibleDef(tuft.collectibleId) : undefined
    const isFirstDiscovery = !!(def && !store.collectibles[def.id])

    setFxList((prev) => [
      ...prev,
      {
        id: fxId,
        x: tuft.x,
        y: tuft.y,
        coins: isFormal ? tuft.coins : undefined,
        collectibleImg: def?.img,
        cloverOnly: !isFormal && tuft.rewardKind === 'clover',
        label: def ? def.discoveryText : tuft.surpriseText,
        isNew: isFirstDiscovery,
      },
    ])
    window.setTimeout(() => {
      setFxList((prev) => prev.filter((x) => x.id !== fxId))
    }, 1200)

    if (def) {
      window.clearTimeout(discoveryTimer.current)
      setDiscoveryToast({ text: def.discoveryText, isNew: isFirstDiscovery })
      discoveryTimer.current = window.setTimeout(() => setDiscoveryToast(null), 2200)
    }

    // Update tufts state
    const nextCount = pulledCount + 1
    if (isFormal && formalJob) {
      const nextTufts = formalJob.tufts.map((t) => (t.id === tuft.id ? { ...t, pulled: true } : t))
      const nextJob: WeedingJob = { ...formalJob, tufts: nextTufts }
      setFormalJob(nextJob)
      updateStore((prev) => ({ ...prev, activeJob: nextJob }))

      // Companion milestone reactions (never spam every pull!)
      if (nextCount === TOTAL_TUFTS) {
        sayCompanion(companionQuotes.done, 2500)
        // Idempotent settlement guard
        if (settlingJobIdRef.current !== nextJob.id) {
          settlingJobIdRef.current = nextJob.id
          const res = settleFormalJob(profileId, nextJob, bonusPct)
          if (res.newlySettled) {
            g.addCoins(res.grandTotal)
            setStore(res.nextStore)
            sfx.victory()
            setSkipAnim(false)
            window.setTimeout(() => {
              setFormalJob(null)
              setSettlement(res)
              settlingJobIdRef.current = null
            }, 340)
          }
        }
      } else {
        if (isRare) sayCompanion(companionQuotes.rare[0], 2400)
        else if (nextCount === 1 || nextCount === 6 || tuft.opType === 'deep') {
          const q = companionQuotes.general[quoteIdxRef.current % companionQuotes.general.length]
          quoteIdxRef.current += 1
          sayCompanion(q, 2200)
        }
        if (nextCount >= 4 && nextCount <= 8 && !eventTriggeredRef.current && Math.random() < 0.45) {
          triggerRandomDailyEvent()
        }
      }
    } else {
      // Leisure walk mode (no formal coins, no permanent collectibles)
      const nextTufts = leisureTufts.map((t) => (t.id === tuft.id ? { ...t, pulled: true } : t))
      setLeisureTufts(nextTufts)
      if (nextCount === TOTAL_TUFTS) {
        sayCompanion(companionQuotes.done, 2500)
        sfx.heal()
        window.setTimeout(() => setLeisureDone(true), 320)
      } else {
        if (nextCount === 1 || nextCount === 6 || tuft.opType === 'deep') {
          const q = companionQuotes.general[quoteIdxRef.current % companionQuotes.general.length]
          quoteIdxRef.current += 1
          sayCompanion(q, 2200)
        }
        if (nextCount >= 4 && nextCount <= 8 && !eventTriggeredRef.current && Math.random() < 0.45) {
          triggerRandomDailyEvent()
        }
      }
    }
  }

  // ---- Pointer & Keyboard handlers for the 3 grass types ----
  const cancelHold = () => {
    cancelAnimationFrame(holdRaf.current)
    setHoldingId(null)
    setHoldProgress(0)
  }

  const startDeepHold = (tuft: WeedingTuft) => {
    if (tuft.pulled || settlement || leisureDone) return
    cancelHold()
    setHoldingId(tuft.id)
    holdStart.current = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - holdStart.current) / DEEP_HOLD_MS)
      setHoldProgress(p)
      if (p >= 1) {
        cancelHold()
        completeTuft(tuft)
      } else {
        holdRaf.current = requestAnimationFrame(step)
      }
    }
    holdRaf.current = requestAnimationFrame(step)
  }

  const handleClusterTap = (tuft: WeedingTuft) => {
    if (tuft.pulled || settlement || leisureDone) return
    const cur = (clusterTaps[tuft.id] ?? 0) + 1
    if (cur >= 3) {
      setClusterTaps((m) => {
        const copy = { ...m }
        delete copy[tuft.id]
        return copy
      })
      completeTuft(tuft)
    } else {
      sfx.click()
      setClusterTaps((m) => ({ ...m, [tuft.id]: cur }))
    }
  }

  const onTuftPointerDown = (e: React.PointerEvent, tuft: WeedingTuft) => {
    if (tuft.pulled || settlement || leisureDone) return
    e.preventDefault()
    if (tuft.opType === 'normal') {
      completeTuft(tuft)
    } else if (tuft.opType === 'deep') {
      startDeepHold(tuft)
    } else if (tuft.opType === 'cluster') {
      swipeStart.current = { id: tuft.id, x: e.clientX, y: e.clientY }
    }
  }

  const onTuftPointerMove = (e: React.PointerEvent, tuft: WeedingTuft) => {
    if (tuft.opType !== 'cluster' || !swipeStart.current || swipeStart.current.id !== tuft.id) return
    const dx = e.clientX - swipeStart.current.x
    const dy = e.clientY - swipeStart.current.y
    if (Math.hypot(dx, dy) >= 26) {
      swipeStart.current = null
      setClusterTaps((m) => {
        const copy = { ...m }
        delete copy[tuft.id]
        return copy
      })
      completeTuft(tuft)
    }
  }

  const onTuftPointerUp = (tuft: WeedingTuft) => {
    if (tuft.opType === 'deep') {
      cancelHold()
    } else if (tuft.opType === 'cluster' && swipeStart.current?.id === tuft.id) {
      swipeStart.current = null
      handleClusterTap(tuft)
    }
  }

  // Accessible keyboard support (Enter / Space works on all 3 grass types)
  const onTuftKeyDown = (e: React.KeyboardEvent, tuft: WeedingTuft) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (tuft.opType === 'cluster') handleClusterTap(tuft)
    else completeTuft(tuft)
  }

  // ---- Mode switching & starting new rounds ----
  const startNewFormalJob = () => {
    const fresh = readWeedingStore(profileId)
    if (MAX_DAILY_ROUNDS - fresh.dailyCompleted <= 0) return
    sfx.click()
    const job = createFormalJob()
    const nextStore: WeedingStore = { ...fresh, activeJob: job }
    writeWeedingStore(profileId, nextStore)
    setStore(nextStore)
    setFormalJob(job)
    setMode('formal')
    setSettlement(null)
    setLeisureDone(false)
    setClusterTaps({})
    eventTriggeredRef.current = false
  }

  const enterLeisureWalk = () => {
    sfx.click()
    setMode('leisure')
    setLeisureTufts(generateTufts(false))
    setSettlement(null)
    setLeisureDone(false)
    setClusterTaps({})
    eventTriggeredRef.current = false
    sayCompanion('今天也辛苦了！在草原上慢慢走走吧 🌿', 2600)
  }

  const returnToFormalMode = () => {
    const fresh = readWeedingStore(profileId)
    if (!fresh.activeJob && MAX_DAILY_ROUNDS - fresh.dailyCompleted <= 0) return
    sfx.click()
    if (fresh.activeJob) {
      setFormalJob(fresh.activeJob)
    } else {
      const job = createFormalJob()
      writeWeedingStore(profileId, { ...fresh, activeJob: job })
      setStore({ ...fresh, activeJob: job })
      setFormalJob(job)
    }
    setMode('formal')
    setLeisureDone(false)
    setClusterTaps({})
  }

  const selectCompanion = (id: CharacterId) => {
    if (!unlockedChars.includes(id)) return
    sfx.click()
    updateStore((prev) => ({ ...prev, companionId: id }))
    setShowCompanionPicker(false)
    const q = (COMPANION_QUOTES[id] ?? COMPANION_QUOTES.chiikawa).general[0]
    sayCompanion(q, 2200)
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#DDF2D2] select-none">
      {/* Unified 9:16 Grassland Coordinate Container (background, companion, tufts, basket share exact % space) */}
      <div className="relative h-full w-full overflow-hidden">
        <img
          src="/assets/scenes/weeding_field.png"
          alt="除草草原"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Ambient Breeze Petals (Event C) */}
        {breezeActive && (
          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
            {[16, 30, 44, 58, 70].map((topPct, i) => (
              <span
                key={i}
                className="petal-drift absolute text-sm"
                style={{ top: `${topPct}%`, animationDelay: `${i * 0.45}s` }}
              >
                {i % 2 === 0 ? '🌸' : '🍃'}
              </span>
            ))}
          </div>
        )}

        {/* ==================== TOP COMPACT TOOLBAR + SKY INFO ==================== */}
        <div className="relative z-30 space-y-1.5 px-3 pt-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => {
                sfx.click()
                onBack()
              }}
              className="inline-flex items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF8E9] px-3 py-1 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5 active:border-b-2"
            >
              <ArrowLeft size={14} /> 生活村
            </button>

            <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9] px-3 py-1 text-xs font-black text-[#4A3728] shadow-md">
              {mode === 'formal' ? '除草草原・今日打工' : '🌿 悠閒草原散步'}
            </div>

            <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-1 text-xs font-black text-[#6B4E3D] shadow-md">
              👝 {save.coins.toLocaleString()}
            </div>
          </div>

          {/* Compact Sky Work Info Strip */}
          {mode === 'formal' ? (
            <div className="rounded-2xl border-2 border-[#6B4E3D]/45 bg-[#FFFDF6]/90 px-3 py-1.5 shadow-sm backdrop-blur-[2px]">
              <div className="flex items-center justify-between gap-1 text-[11px] font-black text-[#4A3728]">
                <span>今日打工：{remaining}/{MAX_DAILY_ROUNDS}</span>
                <span>進度：{pulledCount}/{TOTAL_TUFTS}</span>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    setShowCertInfo((v) => !v)
                  }}
                  className="inline-flex items-center gap-0.5 rounded-full bg-[#E4F4E5] px-2 py-0.5 text-[10px] font-black text-[#2F6834]"
                >
                  加成 +{bonusPct}% <Info size={10} />
                </button>
              </div>
              {/* Hand-drawn grass progress bar */}
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#78A66E]/60 bg-[#EAF5E4]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#81C784] to-[#4CAF50] transition-all duration-300"
                    style={{ width: `${(pulledCount / TOTAL_TUFTS) * 100}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    setShowCompanionPicker(true)
                  }}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#6B4E3D]/50 bg-[#FFF8E9] px-2 py-0.5 text-[10px] font-black text-[#5C4D44]"
                >
                  <Users size={10} /> 換夥伴
                </button>
              </div>
              {showCertInfo && (
                <p className="mt-1.5 rounded-xl bg-[#F2FAF0] px-2.5 py-1 text-[10px] font-bold text-[#2F6834]">
                  每通關 1 章「除草檢定篇」提升 +10% 除草報酬（最高 +50%），目前已通關 {clearedToeicChapters} 章。
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#5D9460]/60 bg-[#F3FBF2]/92 px-3 py-1.5 text-[11px] font-black text-[#2F6834] shadow-sm">
              <span>🌿 悠閒散步（無工資・不限次・{pulledCount}/{TOTAL_TUFTS}）</span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    setShowCompanionPicker(true)
                  }}
                  className="rounded-full border border-[#5D9460]/50 bg-white px-2 py-0.5 text-[10px]"
                >
                  換夥伴
                </button>
                {remaining > 0 && (
                  <button
                    type="button"
                    onClick={returnToFormalMode}
                    className="rounded-full bg-[#FFE082] px-2 py-0.5 text-[10px] text-[#5C4520]"
                  >
                    去打工
                  </button>
                )}
              </div>
            </div>
          )}

          {/* One-time brief onboarding hint */}
          {showTutorial && (
            <button
              type="button"
              onClick={dismissTutorial}
              className="fade-in flex w-full items-center justify-between rounded-full border border-[#D8A93A] bg-[#FFF8DC]/95 px-3 py-1 text-[11px] font-black text-[#6B4E3D] shadow-sm"
            >
              <span>🌱 普通草輕點、高草長按、大片草連點三下（或滑過）</span>
              <span className="ml-1 text-[10px] opacity-70">✕</span>
            </button>
          )}

          {/* Non-blocking Armor-san patrol or Collectible discovery toast */}
          {armorToast && (
            <div className="fade-in rounded-full border-2 border-[#6B4E3D]/60 bg-[#FFFDF6]/95 px-3.5 py-1 text-center text-[11px] font-black text-[#4A3728] shadow-md">
              {armorToast}
            </div>
          )}
          {discoveryToast && (
            <div className="fade-in flex items-center justify-center gap-1.5 rounded-full border-2 border-[#E6B84C] bg-[#FFF8DB]/96 px-3.5 py-1 text-[11px] font-black text-[#8F5312] shadow-md">
              <Sparkles size={12} className="text-[#D89A1A]" />
              <span>{discoveryToast.text}</span>
              {discoveryToast.isNew && (
                <span className="rounded-full bg-[#DF6589] px-1.5 py-0.5 text-[9px] font-black text-white">新收藏！</span>
              )}
            </div>
          )}
        </div>

        {/* ==================== COMPANION STANDING ON MEADOW CLEARING ==================== */}
        <button
          type="button"
          onClick={() => {
            sfx.click()
            const q = companionQuotes.general[quoteIdxRef.current % companionQuotes.general.length]
            quoteIdxRef.current += 1
            sayCompanion(q, 2400)
          }}
          aria-label={`與${companionChar.name}互動`}
          className="absolute left-[82%] top-[34%] z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center focus:outline-none"
        >
          {companionBubble && (
            <div className="speech-bubble fade-in pointer-events-none absolute -top-11 right-0 z-30 w-max max-w-[168px] px-2.5 py-1 text-center text-[11px] font-black leading-snug shadow-md">
              {companionBubble}
            </div>
          )}
          <img
            src={WEEDING_CHAR_IMG[companionId]}
            alt={companionChar.name}
            draggable={false}
            className={`sticker-outline h-24 w-24 object-contain ${companionBounce ? 'hero-cheer' : ''}`}
          />
          <div className="ground-shadow -mt-3 h-3 w-16" />
        </button>

        {/* ==================== 12 NATURALLY SCATTERED INTERACTIVE GRASS TUFTS ==================== */}
        <div className="absolute inset-0 z-10">
          {tufts.map((tuft) => {
            const isPopping = poppingIds.has(tuft.id)
            const isHolding = holdingId === tuft.id
            const taps = clusterTaps[tuft.id] ?? 0
            const clusterScale = tuft.opType === 'cluster' ? 1 - taps * 0.1 : 1
            const sizePx = tuft.opType === 'cluster' ? 76 : tuft.opType === 'deep' ? 70 : 62

            return (
              <div
                key={tuft.id}
                style={{ left: `${tuft.x}%`, top: `${tuft.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                {tuft.pulled && !isPopping ? (
                  /* Pulled soil mark */
                  <img
                    src="/assets/weeding/grass_pulled_soil.png"
                    alt=""
                    draggable={false}
                    className="pointer-events-none h-8 w-14 object-contain opacity-90"
                    style={{ transform: `scale(${tuft.scale})` }}
                  />
                ) : (
                  <button
                    type="button"
                    onPointerDown={(e) => onTuftPointerDown(e, tuft)}
                    onPointerMove={(e) => onTuftPointerMove(e, tuft)}
                    onPointerUp={() => onTuftPointerUp(tuft)}
                    onPointerCancel={cancelHold}
                    onPointerLeave={() => {
                      if (tuft.opType === 'deep' && holdingId === tuft.id) cancelHold()
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    onKeyDown={(e) => onTuftKeyDown(e, tuft)}
                    aria-label={
                      tuft.opType === 'deep'
                        ? '深根高草，長按拔除'
                        : tuft.opType === 'cluster'
                          ? '茂密大片草，連點三下或滑動拔除'
                          : '普通雜草，輕點拔除'
                    }
                    style={{
                      touchAction: 'none',
                      WebkitTouchCallout: 'none',
                      minWidth: 48,
                      minHeight: 48,
                      transform: `scale(${tuft.scale * clusterScale})`,
                    }}
                    className="relative flex items-center justify-center transition-transform duration-150 focus:outline-none"
                  >
                    {/* Deep grass circular hold progress ring */}
                    {isHolding && (
                      <svg
                        className="pointer-events-none absolute -inset-2 z-20 h-[calc(100%+16px)] w-[calc(100%+16px)] -rotate-90"
                        viewBox="0 0 44 44"
                      >
                        <circle cx="22" cy="22" r="18" stroke="#FFFDF6" strokeWidth="4" fill="none" opacity="0.7" />
                        <circle
                          cx="22"
                          cy="22"
                          r="18"
                          stroke="#66BB6A"
                          strokeWidth="4"
                          strokeLinecap="round"
                          fill="none"
                          strokeDasharray={113.1}
                          strokeDashoffset={113.1 * (1 - holdProgress)}
                        />
                      </svg>
                    )}

                    {/* Cluster tap pips (only after 1st tap) */}
                    {tuft.opType === 'cluster' && taps > 0 && !isPopping && (
                      <span className="pointer-events-none absolute -top-3 z-20 rounded-full border border-[#5D9460] bg-[#FFFDF6] px-1.5 py-0.5 text-[9px] font-black text-[#2F6834] shadow-sm">
                        {taps}/3
                      </span>
                    )}

                    <img
                      src={GRASS_IMG[tuft.opType]}
                      alt=""
                      draggable={false}
                      style={{
                        width: sizePx,
                        height: sizePx,
                        filter: 'drop-shadow(0 3px 3px rgba(56, 42, 24, 0.28))',
                      }}
                      className={`pointer-events-none object-contain ${
                        isPopping
                          ? 'grass-pop-out'
                          : isHolding
                            ? 'grass-tug'
                            : breezeActive
                              ? 'grass-sway-breeze'
                              : 'grass-sway'
                      }`}
                    />
                  </button>
                )}
              </div>
            )
          })}

          {/* Floating reward numbers & collectible flying animations */}
          {fxList.map((fx) => (
            <div
              key={fx.id}
              style={{ left: `${fx.x}%`, top: `${fx.y}%` }}
              className="pointer-events-none absolute z-30"
            >
              {fx.collectibleImg ? (
                <div className="collectible-fly flex flex-col items-center">
                  <img src={fx.collectibleImg} alt="" className="h-12 w-12 object-contain drop-shadow-md" />
                  {fx.coins !== undefined && (
                    <span className="rounded-full border border-[#6B4E3D] bg-[#FFF4CC] px-2 py-0.5 text-xs font-black text-[#8F5312] shadow">
                      +{fx.coins}
                    </span>
                  )}
                </div>
              ) : fx.cloverOnly ? (
                <div className="collectible-fly flex flex-col items-center">
                  <img src="/assets/weeding/clover_plain.png" alt="" className="h-10 w-10 object-contain drop-shadow" />
                </div>
              ) : fx.coins !== undefined ? (
                <span
                  className="float-up block text-base font-black text-[#FFFDF6]"
                  style={{ textShadow: '0 1.5px 0 #5C4D44, 0 0 6px rgba(92,77,68,0.5)' }}
                >
                  +{fx.coins}
                </span>
              ) : null}
            </div>
          ))}
        </div>

        {/* ==================== BOTTOM WOODEN BASKET & STATUS ==================== */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-2 px-4 pb-3 safe-b">
          <div className="relative flex items-end gap-2.5">
            <img
              src="/assets/weeding/weeding_basket.png"
              alt="除草收集籃"
              draggable={false}
              className="h-20 w-20 object-contain drop-shadow-md"
            />
            {mode === 'formal' ? (
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9]/95 px-2.5 py-0.5 text-[11px] font-black text-[#4A3728] shadow-sm">
                  已收 {pulledCount}/{TOTAL_TUFTS}
                </span>
                <span className="rounded-full border-2 border-[#D8A93A] bg-[#FFF4CC]/95 px-2.5 py-0.5 text-[11px] font-black text-[#8F5312] shadow-sm">
                  預計 +{pendingTotalCoins}
                </span>
                {roundCollectiblesCount > 0 && (
                  <span className="rounded-full border-2 border-[#D9849F] bg-[#FFF0F5]/95 px-2.5 py-0.5 text-[11px] font-black text-[#A83858] shadow-sm">
                    收藏 ×{roundCollectiblesCount}
                  </span>
                )}
              </div>
            ) : (
              <div className="mb-2 rounded-full border-2 border-[#5D9460] bg-[#FFFDF6]/95 px-3 py-1 text-[11px] font-black text-[#2F6834] shadow-sm">
                不用趕時間，慢慢享受草原吧。
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================== COMPANION PICKER DRAWER ==================== */}
      {showCompanionPicker && (
        <div
          className="fade-in absolute inset-0 z-40 flex items-end bg-black/45 backdrop-blur-[1px]"
          onClick={() => setShowCompanionPicker(false)}
        >
          <div
            className="drawer-up flex max-h-[70%] w-full flex-col rounded-t-3xl border-t-2 border-[#6B4E3D] bg-[#FFFDF6] text-[#4A3728] shadow-2xl safe-b"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E8D5C4] px-4 py-3">
              <div>
                <h3 className="text-sm font-black text-[#4A3728]">🐾 選擇除草陪伴夥伴</h3>
                <p className="text-[10px] font-bold text-[#8C7A6B]">只切換草原陪伴角色，不影響戰鬥出戰陣容</p>
              </div>
              <button
                onClick={() => setShowCompanionPicker(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D8BFA8] bg-[#FFF5E8]"
              >
                <X size={15} />
              </button>
            </div>
            <div className="scroll-y grid grid-cols-2 gap-2.5 p-4">
              {CHARACTERS.map((c) => {
                const unlocked = unlockedChars.includes(c.id)
                const active = companionId === c.id
                return (
                  <button
                    key={c.id}
                    disabled={!unlocked}
                    onClick={() => selectCompanion(c.id)}
                    className={`flex items-center gap-2.5 rounded-2xl border-2 p-2 text-left transition ${
                      active
                        ? 'border-[#5D9460] bg-[#EDF9EC] ring-2 ring-[#A5D6A7]'
                        : unlocked
                          ? 'border-[#E8D5C4] bg-white active:scale-95'
                          : 'border-dashed border-[#DFC7AE] bg-[#F7F1E8] opacity-70'
                    }`}
                  >
                    <div className="relative h-12 w-12 shrink-0">
                      <img
                        src={DAILY_CHAR_IMG[c.id]}
                        alt={c.name}
                        className={`h-full w-full object-contain ${unlocked ? '' : 'opacity-55'}`}
                      />
                      {!unlocked && (
                        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[#5C4D44] p-0.5 text-white">
                          <Lock size={9} />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-black text-[#4A3728]">{c.name}</div>
                      <div className="text-[10px] font-bold text-[#8C7A6B]">
                        {!unlocked ? `需 ${c.price.toLocaleString()} 招募` : active ? '陪伴中 ✓' : '點擊陪伴'}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== FORMAL WORK RECEIPT SETTLEMENT MODAL ==================== */}
      {settlement && (
        <div
          className="fade-in absolute inset-0 z-40 flex items-center justify-center bg-[#FFFDF6]/35 p-4 backdrop-blur-[3px]"
          onClick={() => setSkipAnim(true)}
        >
          <div
            className="voucher-slide-in relative flex max-h-[92%] w-full max-w-[348px] flex-col overflow-hidden"
            onClick={(e) => {
              e.stopPropagation()
              setSkipAnim(true)
            }}
          >
            {/* Official Hand-drawn Receipt Paper Container */}
            <div
              className="scroll-y relative rounded-3xl px-7 pb-6 pt-8 text-[#4A3728]"
              style={{
                backgroundImage: 'url(/assets/weeding/work_receipt.png)',
                backgroundSize: '100% 100%',
                backgroundRepeat: 'no-repeat',
                filter: 'drop-shadow(0 10px 24px rgba(74,55,40,0.22))',
              }}
            >
              {/* Official Work Complete Stamp */}
              <img
                src="/assets/weeding/work_complete_stamp.png"
                alt="工作完成"
                className={`${skipAnim ? '' : 'stamp-slam'} pointer-events-none absolute right-5 top-5 h-20 w-20 object-contain`}
                style={skipAnim ? { transform: 'rotate(-10deg)' } : { animationDelay: '0.62s' }}
              />

              <div className="pr-14">
                <div className="text-[10px] font-black tracking-[0.2em] text-[#9A7E6B]">除草草原・今日工資</div>
                <h3 className="mt-0.5 text-xl font-black text-[#4A3728]">工作完成！</h3>
              </div>

              <div className="my-2.5 border-t border-dashed border-[#CBB092]" />

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between font-bold text-[#7A6352]">
                  <span>普通雜草</span>
                  <span className="font-black text-[#4A3728]">× {settlement.weedCount} 叢</span>
                </div>
                <div className="flex justify-between font-bold text-[#7A6352]">
                  <span>稀有四葉草</span>
                  <span className="font-black text-[#B4690E]">× {settlement.cloverCount} 株</span>
                </div>
                <div className="flex justify-between font-bold text-[#7A6352]">
                  <span>意外小驚喜</span>
                  <span className="font-black text-[#B84A63]">× {settlement.surpriseCount} 次</span>
                </div>
              </div>

              <div className="my-2.5 border-t border-dashed border-[#CBB092]" />

              <div className="space-y-1 text-xs">
                <div className="flex justify-between font-bold text-[#7A6352]">
                  <span>基本工資</span>
                  <span className="font-black text-[#4A3728]">+{settlement.baseTotal}</span>
                </div>
                <div className="flex justify-between font-bold text-[#2F6834]">
                  <span>除草檢定加成（+{bonusPct}%）</span>
                  <span className="font-black">+{settlement.bonusCoins}</span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-black text-[#4A3728]">實領報酬</span>
                  <span className="text-2xl font-black tabular-nums text-[#B45E14]">👝 +{receiptCoins}</span>
                </div>
              </div>

              {/* Newly Discovered Collectibles in this round */}
              {settlement.foundCollectibles.length > 0 && (
                <div className="mt-3 rounded-2xl border border-[#DFC7AE] bg-[#FFFDF7]/85 p-2.5">
                  <div className="mb-1.5 text-[11px] font-black text-[#6B4E3D]">本次新增收藏品</div>
                  <div className="flex flex-wrap gap-2">
                    {settlement.foundCollectibles.map((fc, idx) => {
                      const def = getCollectibleDef(fc.id)
                      return (
                        <div key={`${fc.id}-${idx}`} className="flex items-center gap-1.5 rounded-xl border border-[#E8D5C4] bg-white px-2 py-1">
                          <img src={def.img} alt={def.name} className="h-6 w-6 object-contain" />
                          <span className="text-[10px] font-black text-[#4A3728]">{def.name}</span>
                          {fc.isNew && <span className="rounded-full bg-[#DF6589] px-1 text-[8px] font-black text-white">NEW</span>}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Context-aware Action Buttons */}
              <div className="mt-4 space-y-2">
                {MAX_DAILY_ROUNDS - store.dailyCompleted > 0 ? (
                  <button
                    onClick={startNewFormalJob}
                    className="btn-3d btn-grass w-full !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-sm"
                  >
                    再接一份工作（今日剩餘 {MAX_DAILY_ROUNDS - store.dailyCompleted} 次）
                  </button>
                ) : (
                  <button
                    onClick={enterLeisureWalk}
                    className="btn-3d btn-grass w-full !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-sm"
                  >
                    🌿 悠閒散步（不限次數）
                  </button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {onGoRoom ? (
                    <button
                      onClick={() => {
                        sfx.click()
                        onGoRoom()
                      }}
                      className="btn-3d btn-pink !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-xs"
                    >
                      回我的小屋
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        sfx.click()
                        onGoMap()
                      }}
                      className="btn-3d btn-pink !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-xs"
                    >
                      前往委託板
                    </button>
                  )}
                  <button
                    onClick={() => {
                      sfx.click()
                      onBack()
                    }}
                    className="btn-3d btn-butter !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-xs"
                  >
                    返回生活村
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== LEISURE WALK COMPLETE MODAL (No wage claim!) ==================== */}
      {leisureDone && (
        <div className="fade-in absolute inset-0 z-40 flex items-center justify-center bg-[#FFFDF6]/35 p-5 backdrop-blur-[3px]">
          <div className="voucher-slide-in reward-voucher w-full max-w-[310px] p-2">
            <div className="rounded-[1.1rem] border-[1.5px] border-dashed border-[#D6BA9E] px-5 py-5 text-center">
              <img
                src="/assets/weeding/clover_plain.png"
                alt="四葉草"
                className="mx-auto mb-2 h-14 w-14 object-contain"
              />
              <h3 className="text-lg font-black text-[#4A3728]">草原散步好舒心！</h3>
              <p className="mt-1.5 text-xs font-bold leading-relaxed text-[#7A6352]">
                今天也辛苦了！要不要在草原上再走一圈呢？（悠閒散步模式不發放正式工資）
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  onClick={enterLeisureWalk}
                  className="btn-3d btn-grass !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-xs"
                >
                  再走一圈
                </button>
                <button
                  onClick={() => {
                    sfx.click()
                    onBack()
                  }}
                  className="btn-3d btn-butter !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-xs"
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
