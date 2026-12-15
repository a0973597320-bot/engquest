import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, FileText, HelpCircle, Info, Sparkles, Users, X } from 'lucide-react'
import type { CharacterId } from '../types'
import { useGame } from '../store/GameContext'
import { STARTER_CHARACTERS, getCharacter } from '../data/characters'
import CompanionSelector from '../components/CompanionSelector'
import { InteractiveTutorialBar, type GuideStep } from '../components/TutorialOverlay'
import {
  getCharacterVisualScale,
  getEffectiveWeedingPartner,
  hasDedicatedWeedingSprite,
  readLifestyleCompanions,
  resolveCharacterSprite,
  writeLifestyleCompanions,
} from '../utils/companionAssets'
import { sfx } from '../utils/sfx'
import {
  MAX_DAILY_ROUNDS,
  TOTAL_TUFTS,
  generateTufts,
  getCollectibleDef,
  getWeedingQuota,
  readWeedingStore,
  settleFormalJob,
  startOrResumeWeedingJob,
  writeWeedingStore,
  type GrassOpType,
  type SettlementResult,
  type WeedingJob,
  type WeedingStore,
  type WeedingTuft,
} from '../utils/weedingStore'
import { setTutorialStatus, shouldAutoStartTutorial } from '../utils/tutorialStore'
import { settleServerWorkSession, startServerWorkSession } from '../lib/economyClient'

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

function createTutorialTufts(): WeedingTuft[] {
  return [
    { id: 'tut_normal', x: 26, y: 57, scale: 1.02, opType: 'normal', rewardKind: 'weed', coins: 4, pulled: false },
    { id: 'tut_deep', x: 52, y: 56, scale: 1.05, opType: 'deep', rewardKind: 'weed', coins: 5, pulled: false },
    {
      id: 'tut_cluster',
      x: 76,
      y: 57,
      scale: 1.05,
      opType: 'cluster',
      rewardKind: 'clover',
      coins: 15,
      surpriseText: '示範發現！幸運四葉草！',
      collectibleId: 'clover',
      pulled: false,
    },
  ]
}

const WEEDING_TUTORIAL_STEPS: GuideStep[] = [
  {
    title: '普通雜草',
    text: '歡迎來到除草草原！先試著「輕點」發亮的普通雜草把它拔起來吧！',
    speaker: '小八貓',
    avatarImg: '/assets/characters/daily/hachiware_daily.png',
    gesture: 'tap',
    hintBadge: '👆 點擊發亮的普通雜草',
  },
  {
    title: '深根高草',
    text: '做得好！接下來是根很深的雜草，請「按住不放約 0.7 秒」直到拔起來！',
    speaker: '小八貓',
    avatarImg: '/assets/characters/daily/hachiware_daily.png',
    gesture: 'hold',
    hintBadge: '👇 長按深根高草約 0.7 秒',
  },
  {
    title: '成簇大片草',
    text: '最後是大片草叢！請「快速滑過」或「連續點 3 下」把整叢草清乾淨！',
    speaker: '小八貓',
    avatarImg: '/assets/characters/daily/hachiware_daily.png',
    gesture: 'swipe',
    hintBadge: '👉 滑過或連點 3 下大片草',
  },
  {
    title: '幸運四葉草與收集籃',
    text: '拔草時有機會發現幸運四葉草、驚喜小物與小屋收藏品，全部會收進左下角的木頭收集籃喔！',
    speaker: '小八貓',
    avatarImg: '/assets/characters/daily/hachiware_daily.png',
    gesture: 'none',
  },
  {
    title: '正式工資與悠閒散步',
    text: '正式除草每日最多 2 次（每輪 12 株），可享除草檢定加成；額度用完後也能隨時「悠閒散步」不限次數（無正式工資）。',
    speaker: '小八貓',
    avatarImg: '/assets/characters/daily/hachiware_daily.png',
    gesture: 'none',
  },
]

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

  // Initial startup: never overwrite an active formal job for tutorial; reserve quota on formal start!
  const initialBoot = useMemo(() => {
    const cur = readWeedingStore(profileId)
    if (cur.activeJob) {
      return { mode: 'formal' as const, store: cur, job: cur.activeJob, tutStep: 0 }
    }
    if (shouldAutoStartTutorial(profileId, 'weeding')) {
      setTutorialStatus(profileId, 'weeding', 'in_progress')
      return { mode: 'tutorial' as const, store: cur, job: null, tutStep: 0 }
    }
    const res = startOrResumeWeedingJob(profileId)
    if (res.ok && res.job) {
      return { mode: 'formal' as const, store: res.store, job: res.job, tutStep: 0 }
    }
    return { mode: 'leisure' as const, store: res.store, job: null, tutStep: 0 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId])

  const [store, setStore] = useState<WeedingStore>(initialBoot.store)
  const [mode, setMode] = useState<'formal' | 'leisure' | 'tutorial'>(initialBoot.mode)
  const [formalJob, setFormalJob] = useState<WeedingJob | null>(initialBoot.job)
  const [leisureTufts, setLeisureTufts] = useState<WeedingTuft[]>(() => generateTufts(false))
  const [tutorialTufts, setTutorialTufts] = useState<WeedingTuft[]>(() => createTutorialTufts())
  const [tutStep, setTutStep] = useState(initialBoot.tutStep)
  const [tutDoneModal, setTutDoneModal] = useState(false)

  const quota = getWeedingQuota(store)
  const remaining = quota.remaining

  // UI & FX states
  const [showCertInfo, setShowCertInfo] = useState(false)
  const [showCompanionPicker, setShowCompanionPicker] = useState(false)
  const [companionBubble, setCompanionBubble] = useState<string | null>(null)
  const [companionReaction, setCompanionReaction] = useState<'idle' | 'tug' | 'cheer'>('idle')
  const [leisurePulling, setLeisurePulling] = useState(false)
  const [armorToast, setArmorToast] = useState<string | null>(null)
  const [breezeActive, setBreezeActive] = useState(false)
  const [discoveryToast, setDiscoveryToast] = useState<{ text: string; isNew?: boolean } | null>(null)
  const [fxList, setFxList] = useState<FloatingFx[]>([])
  const [poppingIds, setPoppingIds] = useState<Set<string>>(new Set())
  const [fadedSoilIds, setFadedSoilIds] = useState<Set<string>>(new Set())
  const [lifestyleTick, setLifestyleTick] = useState(0)

  // Multi-tap / hold tracking
  const [clusterTaps, setClusterTaps] = useState<Record<string, number>>({})
  const [holdingId, setHoldingId] = useState<string | null>(null)
  const [holdProgress, setHoldProgress] = useState(0)

  // Settlement modal state (lastSettlement kept if user closes receipt so they can re-view without re-crediting)
  const [settlement, setSettlement] = useState<SettlementResult | null>(null)
  const [lastSettlement, setLastSettlement] = useState<SettlementResult | null>(null)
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
  const leisurePullTimer = useRef<number | undefined>(undefined)
  const eventTriggeredRef = useRef(false)
  const settlingJobIdRef = useRef<string | null>(null)
  const quoteIdxRef = useRef(0)

  // Companion selection (independent from battle activeCharacter; supports following daily companion!)
  const { id: companionId, followingDaily: weedingFollowingDaily } = useMemo(
    () =>
      getEffectiveWeedingPartner(
        profileId,
        save.activeCharacter ?? 'chiikawa',
        unlockedChars,
        store.companionId,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profileId, save.activeCharacter, unlockedChars, store.companionId, lifestyleTick],
  )
  const companionChar = getCharacter(companionId)
  const companionQuotes = COMPANION_QUOTES[companionId] ?? COMPANION_QUOTES.chiikawa
  // Formal weeding ALWAYS uses weeding/ sprites (with safe daily/ fallback for rakko & furuhonya).
  // Leisure walk uses daily/ normally, and switches to weeding/ briefly while actively pulling grass!
  const companionScene = mode === 'formal' || leisurePulling ? 'weeding' : 'daily'
  const companionSpriteUrl = resolveCharacterSprite(companionId, companionScene)
  const companionScale = getCharacterVisualScale(companionId, companionScene)

  const tufts = mode === 'formal' ? (formalJob?.tufts ?? []) : mode === 'tutorial' ? tutorialTufts : leisureTufts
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

  const sayCompanion = (text: string, ms = 2400, reaction: 'tug' | 'cheer' = 'cheer') => {
    window.clearTimeout(bubbleTimer.current)
    setCompanionBubble(text)
    setCompanionReaction(reaction)
    window.setTimeout(() => setCompanionReaction('idle'), 340)
    bubbleTimer.current = window.setTimeout(() => setCompanionBubble(null), ms)
  }

  const triggerPullReaction = (kind: 'tug' | 'cheer' = 'tug') => {
    setCompanionReaction(kind)
    window.setTimeout(() => setCompanionReaction('idle'), 320)
    if (mode === 'leisure') {
      setLeisurePulling(true)
      window.clearTimeout(leisurePullTimer.current)
      leisurePullTimer.current = window.setTimeout(() => setLeisurePulling(false), 1800)
    }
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

  const openInteractiveTutorial = () => {
    sfx.click()
    setTutorialTufts(createTutorialTufts())
    setTutStep(0)
    setTutDoneModal(false)
    setClusterTaps({})
    setFadedSoilIds(new Set())
    setTutorialStatus(profileId, 'weeding', 'in_progress')
    setMode('tutorial')
  }

  const finishOrSkipTutorial = (status: 'completed' | 'skipped') => {
    setTutorialStatus(profileId, 'weeding', status)
    updateStore((prev) => ({ ...prev, tutorialSeen: true }))
    if (status === 'completed') {
      setTutDoneModal(true)
      return
    }
    setTutDoneModal(false)
    const cur = readWeedingStore(profileId)
    setStore(cur)
    if (cur.activeJob) {
      setFormalJob(cur.activeJob)
      setMode('formal')
    } else {
      setMode('leisure')
      setLeisureTufts(generateTufts(false))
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

    // Isolated tutorial mode: zero quota consumed, zero real coins/collectibles credited!
    if (mode === 'tutorial') {
      const expectedId = tutStep === 0 ? 'tut_normal' : tutStep === 1 ? 'tut_deep' : tutStep === 2 ? 'tut_cluster' : null
      if (tuft.id !== expectedId) return
      sfx.weedPop()
      if (tuft.opType === 'cluster') sfx.collectibleChime()
      setTutorialTufts((prev) => prev.map((t) => (t.id === tuft.id ? { ...t, pulled: true } : t)))
      const fxId = ++fxCounter.current
      setFxList((prev) => [
        ...prev,
        {
          id: fxId,
          x: tuft.x,
          y: tuft.y,
          collectibleImg: tuft.collectibleId ? getCollectibleDef(tuft.collectibleId).img : undefined,
          label: tuft.surpriseText ?? '示範成功！',
        },
      ])
      window.setTimeout(() => setFxList((prev) => prev.filter((x) => x.id !== fxId)), 1100)
      setTutStep((s) => Math.min(WEEDING_TUTORIAL_STEPS.length - 1, s + 1))
      return
    }

    // Popping visual animation + gentle soil fade after 3.2s (purely visual)
    setPoppingIds((prev) => new Set(prev).add(tuft.id))
    window.setTimeout(() => {
      setPoppingIds((prev) => {
        const next = new Set(prev)
        next.delete(tuft.id)
        return next
      })
    }, 350)
    window.setTimeout(() => {
      setFadedSoilIds((prev) => new Set(prev).add(tuft.id))
    }, 3200)
    triggerPullReaction(tuft.opType === 'deep' ? 'tug' : Math.random() < 0.5 ? 'tug' : 'cheer')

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
            if (g.serverEconomyActive) {
              void settleServerWorkSession(profileId, {
                workType: 'weeding',
                roundId: nextJob.id,
                txId: `weeding_settle_${nextJob.id}`,
                expectedWage: res.grandTotal,
                baseWage: res.baseTotal,
                bonusPct,
              }).then((sr) => {
                if (sr.handledByServer && sr.ok && typeof sr.balance === 'number') {
                  g.applyAuthoritativeBalance(sr.balance)
                } else if (!sr.handledByServer) {
                  g.addCoins(res.grandTotal)
                }
              })
            } else {
              g.addCoins(res.grandTotal)
            }
            setStore(res.nextStore)
            sfx.victory()
            setSkipAnim(false)
            window.setTimeout(() => {
              setFormalJob(null)
              setSettlement(res)
              setLastSettlement(res)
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

  // ---- Mode switching & starting new rounds (strict reserve-on-start quota check) ----
  const startNewFormalJob = () => {
    const res = startOrResumeWeedingJob(profileId)
    setStore(res.store)
    if (!res.ok || !res.job) {
      sfx.hurt()
      setTutDoneModal(false)
      setSettlement(null)
      setMode('leisure')
      setLeisureTufts(generateTufts(false))
      return
    }
    sfx.click()
    setTutDoneModal(false)
    setFormalJob(res.job)
    setMode('formal')
    if (g.serverEconomyActive) {
      void startServerWorkSession('weeding', res.job.id, { startDate: res.job.startDate })
    }
    setSettlement(null)
    setLastSettlement(null)
    setLeisureDone(false)
    setClusterTaps({})
    setFadedSoilIds(new Set())
    eventTriggeredRef.current = false
  }

  const enterLeisureWalk = () => {
    sfx.click()
    setTutDoneModal(false)
    setMode('leisure')
    setLeisureTufts(generateTufts(false))
    setSettlement(null)
    setLastSettlement(null)
    setLeisureDone(false)
    setClusterTaps({})
    setFadedSoilIds(new Set())
    eventTriggeredRef.current = false
    sayCompanion('今天也辛苦了！在草原上慢慢走走吧 🌿', 2600)
  }

  const returnToFormalMode = () => {
    startNewFormalJob()
  }

  const handleSelectWeedingCompanion = (id: CharacterId | null) => {
    const prev = readLifestyleCompanions(profileId)
    writeLifestyleCompanions(profileId, { ...prev, weedingPartnerId: id })
    updateStore((s) => ({ ...s, companionId: id }))
    setLifestyleTick((t) => t + 1)
    const resolvedId = id ?? getEffectiveWeedingPartner(profileId, save.activeCharacter ?? 'chiikawa', unlockedChars, null).id
    const q = (COMPANION_QUOTES[resolvedId] ?? COMPANION_QUOTES.chiikawa).general[0]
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
        <div className="safe-t relative z-30 space-y-1.5 px-3">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => {
                sfx.click()
                onBack()
              }}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF8E9] px-3.5 py-1 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5 active:border-b-2"
            >
              <ArrowLeft size={15} /> 返回村莊
            </button>

            <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9] px-3 py-1 text-xs font-black text-[#4A3728] shadow-md">
              {mode === 'tutorial'
                ? '🌱 除草互動教學'
                : mode === 'formal'
                  ? '除草草原・今日打工'
                  : '🌿 悠閒草原散步'}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="玩法說明與互動教學"
                onClick={openInteractiveTutorial}
                className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5"
              >
                <HelpCircle size={17} />
              </button>
              <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-1 text-xs font-black text-[#6B4E3D] shadow-md">
                👝 {save.coins.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Compact Sky Work Info Strip */}
          {mode === 'tutorial' ? (
            <div className="rounded-2xl border-2 border-[#D8A93A] bg-[#FFFDF6] px-3 py-1.5 text-center text-[11px] font-black text-[#6B4E3D] shadow-sm">
              🌱 互動練習教學中（不消耗正式打工次數，也不發放正式工資）
            </div>
          ) : mode === 'formal' ? (
            <div className="rounded-2xl border-2 border-[#6B4E3D]/45 bg-[#FFFDF6]/95 px-3 py-1.5 shadow-sm">
              <div className="flex items-center justify-between gap-1 text-[11px] font-black text-[#4A3728]">
                <span>今日剩餘正式工作：{remaining}/{MAX_DAILY_ROUNDS} 次</span>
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
                  className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border border-[#6B4E3D]/50 bg-[#FFF8E9] px-2.5 py-1 text-[10px] font-black text-[#5C4D44]"
                >
                  <Users size={11} /> 換夥伴
                </button>
              </div>
              {showCertInfo && (
                <p className="mt-1.5 rounded-xl bg-[#F2FAF0] px-2.5 py-1 text-[10px] font-bold text-[#2F6834]">
                  每通關 1 章「除草檢定篇」提升 +10% 除草報酬（最高 +50%），目前已通關 {clearedToeicChapters} 章。
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[#5D9460]/60 bg-[#F3FBF2]/95 px-3 py-1.5 text-[11px] font-black text-[#2F6834] shadow-sm">
              <span className="truncate">
                🌿 悠閒散步（無工資・剩餘正式 {remaining}/{MAX_DAILY_ROUNDS}）
              </span>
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
                {(remaining > 0 || quota.hasActive) && (
                  <button
                    type="button"
                    onClick={returnToFormalMode}
                    className="rounded-full bg-[#FFE082] px-2 py-0.5 text-[10px] text-[#5C4520]"
                  >
                    {quota.hasActive ? '繼續打工' : '去打工'}
                  </button>
                )}
              </div>
            </div>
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

        {/* ==================== COMPANION GROUNDED ON MEADOW CLEARING ==================== */}
        <button
          type="button"
          onClick={() => {
            sfx.click()
            const q = companionQuotes.general[quoteIdxRef.current % companionQuotes.general.length]
            quoteIdxRef.current += 1
            sayCompanion(q, 2400)
          }}
          aria-label={`與${companionChar.name}互動`}
          className="absolute left-[80%] top-[36%] z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B4E3D]"
        >
          {/* Speech bubble anchored snugly right above the companion's head */}
          {companionBubble && (
            <div className="speech-bubble fade-in pointer-events-none absolute bottom-[calc(100%-6px)] right-1 z-30 w-max max-w-[168px] px-2.5 py-1 text-center text-[11px] font-black leading-snug shadow-md">
              {companionBubble}
            </div>
          )}
          <div
            className={`relative h-[118px] w-[118px] overflow-visible ${
              companionReaction === 'cheer'
                ? 'hero-cheer'
                : companionReaction === 'tug'
                  ? 'companion-tug'
                  : 'ground-breathe'
            }`}
            style={{ transform: `scale(${companionScale})` }}
          >
            <img
              key={`${companionId}-${companionScene}`}
              src={companionSpriteUrl}
              alt={companionChar.name}
              draggable={false}
              className="sticker-outline relative z-10 h-full w-full object-contain"
            />
            {/* Snug subtle shadow directly at character base (extra light when weeding sprite already has ground grass) */}
            <div
              className={`ground-shadow absolute bottom-[2px] left-1/2 -translate-x-1/2 h-2 w-14 ${
                companionScene === 'weeding' && hasDedicatedWeedingSprite(companionId)
                  ? 'opacity-20'
                  : 'opacity-35'
              }`}
            />
          </div>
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
                  /* Pulled soil mark — shrunk ~30% and gently fades into grass after a few seconds */
                  <img
                    src="/assets/weeding/grass_pulled_soil.png"
                    alt=""
                    draggable={false}
                    className={`pointer-events-none h-5 w-10 object-contain transition-opacity duration-1000 ${
                      fadedSoilIds.has(tuft.id) ? 'opacity-25' : 'opacity-75'
                    }`}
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
                    className={`relative flex items-center justify-center rounded-full transition-transform duration-150 focus:outline-none ${
                      mode === 'tutorial' &&
                      ((tutStep === 0 && tuft.id === 'tut_normal') ||
                        (tutStep === 1 && tuft.id === 'tut_deep') ||
                        (tutStep === 2 && tuft.id === 'tut_cluster'))
                        ? 'ring-4 ring-[#FFE082] bg-[#FFE082]/30 shadow-[0_0_20px_rgba(255,224,130,0.95)] motion-safe:animate-pulse'
                        : mode === 'tutorial'
                          ? 'opacity-45'
                          : ''
                    }`}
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
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-2 px-3.5 pb-4 safe-b">
          <div className="relative flex items-end gap-2">
            <img
              src="/assets/weeding/weeding_basket.png"
              alt="除草收集籃"
              draggable={false}
              className="h-[74px] w-[74px] shrink-0 object-contain drop-shadow-md"
            />
            {mode === 'formal' ? (
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                {lastSettlement && !settlement ? (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click()
                      setSkipAnim(true)
                      setSettlement(lastSettlement)
                    }}
                    className="pointer-events-auto inline-flex items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF4CC] px-3 py-1 text-xs font-black text-[#6B4E3D] shadow-md active:translate-y-0.5"
                  >
                    <FileText size={13} /> 查看工資單
                  </button>
                ) : (
                  <>
                    <span className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9] px-2.5 py-0.5 text-[11px] font-black text-[#4A3728] shadow-sm">
                      已收 {pulledCount}/{TOTAL_TUFTS}
                    </span>
                    <span className="rounded-full border-2 border-[#D8A93A] bg-[#FFF4CC] px-2.5 py-0.5 text-[11px] font-black text-[#8F5312] shadow-sm">
                      預計 +{pendingTotalCoins}
                    </span>
                    {roundCollectiblesCount > 0 && (
                      <span className="rounded-full border-2 border-[#D9849F] bg-[#FFF0F5] px-2.5 py-0.5 text-[11px] font-black text-[#A83858] shadow-sm">
                        收藏 ×{roundCollectiblesCount}
                      </span>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="mb-1.5 rounded-full border-2 border-[#5D9460] bg-[#FFFDF6] px-3 py-1 text-[11px] font-black text-[#2F6834] shadow-sm">
                不用趕時間，慢慢享受草原吧。
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================== SHARED COMPANION SELECTOR DRAWER ==================== */}
      {showCompanionPicker && (
        <CompanionSelector
          mode="weeding"
          weedingCurrentId={companionId}
          weedingFollowingDaily={weedingFollowingDaily}
          onSelectWeeding={handleSelectWeedingCompanion}
          onClose={() => setShowCompanionPicker(false)}
        />
      )}

      {/* ==================== FORMAL WORK RECEIPT SETTLEMENT MODAL (3-Zone Clean Layout) ==================== */}
      {settlement && (
        <div
          className="fade-in safe-t safe-b absolute inset-0 z-40 flex flex-col justify-center bg-[#FFFDF6]/28 px-4 backdrop-blur-[2px]"
          onClick={() => setSkipAnim(true)}
        >
          <div
            className="voucher-slide-in mx-auto flex max-h-[92%] w-full max-w-[356px] flex-col gap-3"
            onClick={(e) => {
              e.stopPropagation()
              setSkipAnim(true)
            }}
          >
            {/* Zone 1: Centered Completion Header above the receipt */}
            <div className="relative flex shrink-0 items-center justify-center">
              <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9] px-5 py-1.5 text-base font-black text-[#4A3728] shadow-md">
                <Sparkles size={15} className="text-[#D89A1A]" />
                <span>今日工作完成！</span>
                <Sparkles size={15} className="text-[#D89A1A]" />
              </div>
              <button
                type="button"
                aria-label="暫時關閉工資單"
                onClick={() => {
                  sfx.click()
                  setSettlement(null)
                }}
                className="absolute right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-sm"
              >
                <X size={15} />
              </button>
            </div>

            {/* Zone 2: Clean Cream Hand-Drawn Receipt Paper (auto-height, scrollable on small phones, zero overlap!) */}
            <div className="reward-voucher scroll-y min-h-0 flex-1 p-2">
              <div className="relative rounded-[1.1rem] border-[1.5px] border-dashed border-[#D6BA9E] px-4 pb-4 pt-3.5 text-[#4A3728]">
                {/* Scaled-down Official Completion Stamp tucked cleanly at top-right */}
                <img
                  src="/assets/weeding/work_complete_stamp.png"
                  alt="工作完成"
                  className={`${skipAnim ? '' : 'stamp-slam'} pointer-events-none absolute right-2.5 top-2.5 h-16 w-16 object-contain`}
                  style={skipAnim ? { transform: 'rotate(-10deg)' } : { animationDelay: '0.55s' }}
                />

                {/* Paper Title (padded right so stamp never overlaps!) */}
                <div className="pr-16">
                  <div className="text-[10px] font-black tracking-[0.2em] text-[#9A7E6B]">除草草原・今日工資</div>
                  <h3 className="mt-0.5 text-lg font-black text-[#4A3728]">除草工資單</h3>
                </div>

                <div className="my-2.5 border-t border-dashed border-[#D6BA9E]" />

                {/* Aligned Wage Breakdown */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between font-bold text-[#7A6352]">
                    <span>普通雜草</span>
                    <span className="font-black text-[#4A3728]">× {settlement.weedCount} 叢</span>
                  </div>
                  <div className="flex items-center justify-between font-bold text-[#7A6352]">
                    <span>稀有四葉草</span>
                    <span className="font-black text-[#B4690E]">× {settlement.cloverCount} 株</span>
                  </div>
                  <div className="flex items-center justify-between font-bold text-[#7A6352]">
                    <span>意外小驚喜</span>
                    <span className="font-black text-[#B84A63]">× {settlement.surpriseCount} 次</span>
                  </div>
                </div>

                <div className="my-2.5 border-t border-dashed border-[#D6BA9E]" />

                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between font-bold text-[#7A6352]">
                    <span>基本工資</span>
                    <span className="font-black text-[#4A3728]">+{settlement.baseTotal}</span>
                  </div>
                  <div className="flex items-center justify-between font-bold text-[#2F6834]">
                    <span>除草檢定加成（+{bonusPct}%）</span>
                    <span className="font-black">+{settlement.bonusCoins}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between rounded-xl border border-[#E8C882] bg-[#FFF4CC]/75 px-3 py-2">
                    <span className="text-sm font-black text-[#6B4E3D]">實領報酬</span>
                    <span className="text-2xl font-black tabular-nums text-[#B45E14]">👝 +{receiptCoins}</span>
                  </div>
                </div>

                <div className="my-2.5 border-t border-dashed border-[#D6BA9E]" />

                {/* Merged Collectibles Section: 草原的小小發現 */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-black text-[#4A3728]">🌿 草原的小小發現</span>
                    {settlement.foundCollectibles.length > 0 && (
                      <span className="text-[10px] font-bold text-[#9A7E6B]">已收錄至小屋收藏圖鑑</span>
                    )}
                  </div>

                  {settlement.foundCollectibles.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      {settlement.foundCollectibles.map((fc) => {
                        const def = getCollectibleDef(fc.id)
                        return (
                          <div
                            key={fc.id}
                            className="relative flex items-center gap-2 rounded-xl border border-[#E8D5C4] bg-white px-2.5 py-1.5"
                          >
                            {fc.isNew && (
                              <span className="absolute -right-1 -top-1.5 rounded-full bg-[#DF6589] px-1.5 py-0.5 text-[8px] font-black leading-none text-white shadow-sm">
                                NEW
                              </span>
                            )}
                            <img src={def.img} alt={def.name} className="h-8 w-8 shrink-0 object-contain" />
                            <div className="min-w-0 flex-1 leading-tight">
                              <div className="truncate text-[11px] font-black text-[#4A3728]">{def.name}</div>
                              <div className="text-[10px] font-black text-[#B45E14]">×{fc.count}</div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-[#FFF8EC] px-3 py-2 text-center text-[11px] font-bold text-[#8C7A6B]">
                      這次把草原整理得亮晶晶，下次說不定會遇見幸運小物喔！
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Zone 3: Dedicated Action Buttons OUTSIDE the paper card (never overflows!) */}
            <div className="shrink-0 space-y-2">
              <div className="rounded-xl border border-[#DFC7AE] bg-[#FFFDF6] px-3 py-1.5 text-center text-[11px] font-black text-[#6B4E3D]">
                今日剩餘正式工作：{remaining}/{MAX_DAILY_ROUNDS} 次
              </div>
              {remaining > 0 ? (
                <button
                  onClick={startNewFormalJob}
                  className="btn-3d btn-grass w-full !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-sm shadow-md"
                >
                  再接一份工作（今日剩餘 {remaining}/{MAX_DAILY_ROUNDS} 次）
                </button>
              ) : (
                <button
                  onClick={enterLeisureWalk}
                  className="btn-3d btn-grass w-full !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-sm shadow-md"
                >
                  🌿 今日完工・去悠閒散步（不限次・無工資）
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                {onGoRoom ? (
                  <button
                    onClick={() => {
                      sfx.click()
                      onGoRoom()
                    }}
                    className="btn-3d btn-pink !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-xs shadow-md"
                  >
                    回我的小屋
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      sfx.click()
                      onGoMap()
                    }}
                    className="btn-3d btn-pink !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-xs shadow-md"
                  >
                    前往委託板
                  </button>
                )}
                <button
                  onClick={() => {
                    sfx.click()
                    onBack()
                  }}
                  className="btn-3d btn-butter !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-xs shadow-md"
                >
                  返回生活村
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5-STEP INTERACTIVE WEEDING TUTORIAL COACH BAR ==================== */}
      {mode === 'tutorial' && !tutDoneModal && (
        <InteractiveTutorialBar
          stepIndex={tutStep}
          totalSteps={WEEDING_TUTORIAL_STEPS.length}
          step={WEEDING_TUTORIAL_STEPS[tutStep]}
          mode={tutStep <= 2 ? 'action' : 'info'}
          position="bottom"
          nextLabel={tutStep === WEEDING_TUTORIAL_STEPS.length - 1 ? '完成教學' : '下一步'}
          onNext={() => {
            if (tutStep >= WEEDING_TUTORIAL_STEPS.length - 1) finishOrSkipTutorial('completed')
            else setTutStep((s) => s + 1)
          }}
          onSkip={() => finishOrSkipTutorial('skipped')}
        />
      )}

      {/* ==================== TUTORIAL COMPLETE ACTION MODAL ==================== */}
      {tutDoneModal && (
        <div className="fade-in fixed inset-0 z-[105] flex items-center justify-center bg-black/50 p-5 backdrop-blur-[1px]">
          <div className="voucher-slide-in w-full max-w-[320px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 text-center shadow-2xl">
            <img
              src="/assets/characters/daily/hachiware_daily.png"
              alt="小八貓"
              className="mx-auto h-16 w-16 object-contain"
            />
            <h3 className="mt-1 text-base font-black text-[#4A3728]">除草教學完成！🌱</h3>
            <p className="mt-1 text-xs font-bold leading-relaxed text-[#7A6352]">
              你已經學會普通草、深根草和大片草的除草技巧囉！（今日剩餘正式工作：{remaining}/{MAX_DAILY_ROUNDS} 次）
            </p>
            <div className="mt-3.5 space-y-2">
              {(remaining > 0 || quota.hasActive) && (
                <button
                  type="button"
                  onClick={startNewFormalJob}
                  className="btn-3d btn-grass min-h-[44px] w-full !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-sm"
                >
                  {quota.hasActive ? '繼續正式打工' : `開始正式打工（剩餘 ${remaining}/${MAX_DAILY_ROUNDS} 次）`}
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={enterLeisureWalk}
                  className="btn-3d btn-butter min-h-[44px] !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-xs"
                >
                  🌿 悠閒散步
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    onBack()
                  }}
                  className="btn-3d btn-pink min-h-[44px] !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-xs"
                >
                  返回生活村
                </button>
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
