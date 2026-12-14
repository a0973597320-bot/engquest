import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, HelpCircle, RotateCcw, Send, Undo2 } from 'lucide-react'
import { useGame } from '../store/GameContext'
import { getCharacter } from '../data/characters'
import { DAILY_CHAR_IMG } from '../utils/companionAssets'
import { sfx } from '../utils/sfx'
import RamenBowlLayer from './RamenBowlLayer'
import RamenSceneStage from './RamenSceneStage'
import { InteractiveTutorialBar, type GuideStep } from './TutorialOverlay'
import {
  BOWLS_PER_SHIFT,
  INGREDIENT_META,
  MAX_DAILY_RAMEN_SHIFTS,
  SHISA_POSE_IMG,
  WAGE_PER_BOWL,
  checkBowlDiff,
  emptyBowl,
  getRamenQuota,
  readRamenStore,
  settleRamenRound,
  writeRamenStore,
  type IngredientKey,
  type RamenRoundSettlement,
  type RamenStore,
  type RamenWorkRound,
} from '../utils/ramenStore'
import { setTutorialStatus } from '../utils/tutorialStore'
import { settleServerWorkSession } from '../lib/economyClient'

type DragToolId = 'raw_noodles' | 'strainer' | 'ladle' | 'chashu' | 'sprouts' | 'garlic' | 'greens' | 'serve_bowl'
type DropZoneId = 'pot' | 'bowl' | 'serve' | null

interface DragState {
  tool: DragToolId
  ghostImg: string
  label: string
  x: number
  y: number
  over: DropZoneId
}

/** Exact measured 5-slot bounds inside ramen_kitchen_pov.png (941x1672) */
const INGREDIENT_SLOTS: Array<{
  id: 'raw_noodles' | 'chashu' | 'sprouts' | 'garlic' | 'greens'
  label: string
  img: string
  ghostImg: string
  leftPct: number
  widthPct: number
  target: 'pot' | 'bowl'
}> = [
  { id: 'raw_noodles', label: '生麵', img: '/assets/ramen/ramen_noodles.png', ghostImg: '/assets/ramen/ramen_noodles.png', leftPct: 2.5, widthPct: 18.6, target: 'pot' },
  { id: 'chashu', label: '叉燒', img: '/assets/ramen/ramen_chashu_slice.png', ghostImg: '/assets/ramen/ramen_chashu_slice.png', leftPct: 21.8, widthPct: 18.4, target: 'bowl' },
  { id: 'sprouts', label: '豆芽', img: '/assets/ramen/ramen_sprouts.png', ghostImg: '/assets/ramen/ramen_sprouts.png', leftPct: 40.8, widthPct: 18.5, target: 'bowl' },
  { id: 'garlic', label: '蒜末', img: '/assets/ramen/ramen_garlic.png', ghostImg: '/assets/ramen/ramen_garlic.png', leftPct: 60.0, widthPct: 18.5, target: 'bowl' },
  { id: 'greens', label: '青菜', img: '/assets/ramen/ramen_greens.png', ghostImg: '/assets/ramen/ramen_greens.png', leftPct: 79.3, widthPct: 18.5, target: 'bowl' },
]

interface Props {
  workMode: 'formal' | 'practice' | 'tutorial'
  initialRound: RamenWorkRound
  onSwitchMode: (mode: 'formal' | 'practice' | 'tutorial') => void
  onBackInterior: () => void
  onBackVillage: () => void
}

const RAMEN_TUTORIAL_STEPS: GuideStep[] = [
  {
    title: '認識點餐單',
    text: '歡迎來幫忙！上方奶油色卡片就是客人的訂單，每項配料達到目標就會變綠色喔！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.welcome,
    gesture: 'none',
  },
  {
    title: '把生麵放進煮麵鍋',
    text: '第一步！請從最左邊金屬槽，把「生麵」按住拖曳到左上方的滾水鍋裡煮麵！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.cooking,
    gesture: 'drag',
    hintBadge: '✊ 拖曳「生麵」到左上滾水鍋',
  },
  {
    title: '用濾麵杓撈麵入碗',
    text: '麵煮好囉！請把左側的「濾麵杓」拖曳到中央的拉麵碗裡撈麵！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.cooking,
    gesture: 'drag',
    hintBadge: '✊ 拖曳「濾麵杓」到中央拉麵碗',
  },
  {
    title: '用湯杓加入濃郁湯底',
    text: '太棒了！接著請把右側的「湯杓（湯底）」拖曳到中央拉麵碗裡！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.plating,
    gesture: 'drag',
    hintBadge: '✊ 拖曳右側「湯底」到中央拉麵碗',
  },
  {
    title: '逐份加入配料',
    text: '請依訂單把下方的叉燒（2片）、豆芽（1份）、蒜末（1份）、青菜（1份）拖進碗裡！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.plating,
    gesture: 'drag',
    hintBadge: '✊ 逐份拖曳配料至中央碗（叉燒每次1片）',
  },
  {
    title: '撤銷與重做小幫手',
    text: '做得超好！順帶一提，以後如果不小心放錯或放太多，隨時可按底部「撤銷」或「重做」調整，不會扣報酬喔！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.welcome,
    gesture: 'none',
  },
  {
    title: '拖曳整碗到出餐托盤',
    text: '最後一步！按住中央這碗熱騰騰的拉麵，拖到右上方木製「出餐托盤」就能出餐（也可以按底部「完成・出餐」按鈕）！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.serving,
    gesture: 'drag',
    hintBadge: '✊ 拖曳拉麵碗到右上木托盤（或點出餐）',
  },
  {
    title: '恭喜完成第一碗拉麵！',
    text: '太厲害了！正式打工每輪 3 碗（每日最多 2 次，最高 70 報酬/輪），額度用完也能無限「自由練習」喔！',
    speaker: '獅薩',
    avatarImg: SHISA_POSE_IMG.serving,
    gesture: 'none',
  },
]

function hitRect(rect: DOMRect | undefined, x: number, y: number, pad = 10): boolean {
  if (!rect) return false
  return x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad
}

function hitEllipse(rect: DOMRect | undefined, x: number, y: number, pad = 10): boolean {
  if (!rect || rect.width <= 0 || rect.height <= 0) return false
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const rx = rect.width / 2 + pad
  const ry = rect.height / 2 + pad
  const dx = (x - cx) / rx
  const dy = (y - cy) / ry
  return dx * dx + dy * dy <= 1
}

export default function RamenKitchenView({
  workMode,
  initialRound,
  onSwitchMode,
  onBackInterior,
  onBackVillage,
}: Props) {
  const g = useGame()
  const { save, profileId } = g

  const [store, setStore] = useState<RamenStore>(() => readRamenStore(profileId))
  const [round, setRound] = useState<RamenWorkRound>(initialRound)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [selectedTool, setSelectedTool] = useState<Exclude<DragToolId, 'serve_bowl'> | null>(null)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [shisaPose, setShisaPose] = useState<keyof typeof SHISA_POSE_IMG>('welcome')
  const [settlement, setSettlement] = useState<RamenRoundSettlement | null>(null)
  const [practiceDone, setPracticeDone] = useState(false)
  const [tutorialDone, setTutorialDone] = useState(false)
  const [tutStep, setTutStep] = useState(0)
  const [bowlPulse, setBowlPulse] = useState(false)

  const potRef = useRef<HTMLDivElement | null>(null)
  const bowlRef = useRef<HTMLDivElement | null>(null)
  const serveRef = useRef<HTMLDivElement | null>(null)
  const boilTimer = useRef<number | undefined>(undefined)
  const settledGuard = useRef<string | null>(null)

  const currentOrder = round.orders[round.currentIndex] ?? round.orders[0]
  const customer = getCharacter(currentOrder.customerId)
  const quota = getRamenQuota(store)
  const remainingShifts = quota.remaining
  const isBowlReady = checkBowlDiff(round.bowl, currentOrder.target).length === 0
  const isTutorial = workMode === 'tutorial'
  const hasAnythingInBowl =
    round.bowl.noodles > 0 ||
    round.bowl.broth > 0 ||
    round.bowl.chashu > 0 ||
    round.bowl.sprouts > 0 ||
    round.bowl.garlic > 0 ||
    round.bowl.greens > 0

  const persistRound = (nextRound: RamenWorkRound) => {
    setRound(nextRound)
    if (workMode === 'formal') {
      const latest = readRamenStore(profileId)
      const updated = { ...latest, activeRound: nextRound }
      writeRamenStore(profileId, updated)
      setStore(updated)
    }
  }

  useEffect(() => {
    if (round.potState === 'boiling') {
      window.clearTimeout(boilTimer.current)
      boilTimer.current = window.setTimeout(() => {
        setRound((prev) => {
          if (prev.potState !== 'boiling') return prev
          const next: RamenWorkRound = { ...prev, potState: 'cooked' }
          if (workMode === 'formal') {
            const latest = readRamenStore(profileId)
            writeRamenStore(profileId, { ...latest, activeRound: next })
          }
          return next
        })
        sfx.heal()
        setFeedback({ ok: true, text: '麵煮好了！拖「濾麵杓」進碗裡撈麵吧！' })
      }, 1150)
    }
    return () => window.clearTimeout(boilTimer.current)
  }, [round.potState, profileId, workMode])

  useEffect(() => {
    const clearDrag = () => setDrag(null)
    window.addEventListener('blur', clearDrag)
    return () => window.removeEventListener('blur', clearDrag)
  }, [])

  // Auto-advance interactive tutorial steps ONLY when real player action completes
  useEffect(() => {
    if (!isTutorial || tutorialDone) return
    if (tutStep === 1 && round.potState !== 'empty') {
      setTutStep(2)
    } else if (tutStep === 2 && round.bowl.noodles >= 1) {
      setTutStep(3)
    } else if (tutStep === 3 && round.bowl.broth >= 1) {
      setTutStep(4)
    } else if (tutStep === 4 && isBowlReady) {
      setTutStep(5)
    }
  }, [isTutorial, tutorialDone, tutStep, round.potState, round.bowl.noodles, round.bowl.broth, isBowlReady])

  const finishOrSkipTutorial = (status: 'completed' | 'skipped') => {
    setTutorialStatus(profileId, 'ramen_cooking', status)
    if (status === 'completed') {
      setTutorialDone(true)
    } else {
      onBackInterior()
    }
  }

  const triggerBowlPulse = () => {
    setBowlPulse(true)
    window.setTimeout(() => setBowlPulse(false), 180)
  }

  const applyToolToZone = (tool: DragToolId, zone: DropZoneId) => {
    if (settlement || practiceDone || tutorialDone || !zone) return

    if (tool === 'serve_bowl') {
      if (zone === 'serve') handleServe()
      return
    }

    if (tool === 'raw_noodles') {
      if (zone !== 'pot') {
        setFeedback({ ok: false, text: '生麵要先拖到左邊滾水鍋裡煮喔！' })
        return
      }
      if (round.potState !== 'empty') {
        setFeedback({
          ok: false,
          text: round.potState === 'boiling' ? '麵正在煮喔，稍微等一下！' : '麵已經煮好了，請用濾麵杓撈進碗裡！',
        })
        return
      }
      sfx.weedPop()
      setShisaPose('cooking')
      setFeedback({ ok: true, text: '咕嚕咕嚕煮麵中…' })
      persistRound({ ...round, potState: 'boiling' })
      return
    }

    if (tool === 'strainer') {
      if (zone !== 'bowl') {
        setFeedback({ ok: false, text: '請把濾麵杓拖到中央拉麵碗撈麵！' })
        return
      }
      if (round.potState === 'empty') {
        setFeedback({ ok: false, text: '鍋裡還沒放生麵喔！先從最左格拖生麵進鍋！' })
        return
      }
      if (round.potState === 'boiling') {
        setFeedback({ ok: false, text: '麵還在煮喔，再等一下下！' })
        return
      }
      if (round.bowl.noodles >= 1) {
        setFeedback({ ok: false, text: '碗裡已經放好拉麵囉！' })
        return
      }
      sfx.weedTug()
      setShisaPose('plating')
      triggerBowlPulse()
      setFeedback({ ok: true, text: '撈麵完成！接著加湯底與配料吧！' })
      persistRound({
        ...round,
        potState: 'empty',
        history: [...round.history, { ...round.bowl }],
        bowl: { ...round.bowl, noodles: round.bowl.noodles + 1 },
      })
      return
    }

    if (zone !== 'bowl') {
      setFeedback({ ok: false, text: '請把食材拖放到中央拉麵碗裡喔！' })
      return
    }

    const keyMap: Record<'ladle' | 'chashu' | 'sprouts' | 'garlic' | 'greens', IngredientKey> = {
      ladle: 'broth',
      chashu: 'chashu',
      sprouts: 'sprouts',
      garlic: 'garlic',
      greens: 'greens',
    }
    const k = keyMap[tool]
    const maxCap = k === 'broth' ? 2 : 4
    if (round.bowl[k] >= maxCap) {
      setFeedback({ ok: false, text: `${INGREDIENT_META[k].label}已經放很多囉！` })
      return
    }
    sfx.click()
    setShisaPose('plating')
    triggerBowlPulse()
    setFeedback(null)
    persistRound({
      ...round,
      history: [...round.history, { ...round.bowl }],
      bowl: { ...round.bowl, [k]: round.bowl[k] + 1 },
    })
  }

  const handleUndo = () => {
    if (round.history.length === 0 || settlement || practiceDone) return
    sfx.click()
    const prevBowl = round.history[round.history.length - 1]
    setFeedback(null)
    persistRound({
      ...round,
      bowl: prevBowl,
      history: round.history.slice(0, -1),
    })
  }

  const handleResetBowl = () => {
    if (settlement || practiceDone) return
    sfx.click()
    setFeedback({ ok: true, text: '已清空本碗，可以重新組裝（不扣報酬喔！）' })
    persistRound({
      ...round,
      potState: 'empty',
      bowl: emptyBowl(),
      history: [],
    })
  }

  const handleServe = () => {
    if (settlement || practiceDone) return
    const diffs = checkBowlDiff(round.bowl, currentOrder.target)
    if (diffs.length > 0) {
      sfx.hurt()
      setShisaPose('welcome')
      setFeedback({ ok: false, text: `還差一點：${diffs.slice(0, 2).join('、')}（可撤銷或重做）` })
      return
    }

    sfx.collectibleChime()
    setShisaPose('serving')
    const nextOrders = round.orders.map((o, i) => (i === round.currentIndex ? { ...o, completed: true } : o))
    const allDone = nextOrders.every((o) => o.completed)

    if (allDone) {
      const doneRound: RamenWorkRound = { ...round, orders: nextOrders }
      if (workMode === 'formal') {
        if (settledGuard.current !== doneRound.id) {
          settledGuard.current = doneRound.id
          const { result, store: nextStore } = settleRamenRound(profileId, doneRound)
          setStore(nextStore)
          if (result.newlySettled && result.totalWage > 0) {
            if (g.serverEconomyActive) {
              void settleServerWorkSession(profileId, {
                workType: 'ramen',
                roundId: doneRound.id,
                txId: `ramen_settle_${doneRound.id}`,
                expectedWage: result.totalWage,
                completedBowls: result.completedBowls,
              }).then((sr) => {
                if (sr.handledByServer && sr.ok && typeof sr.balance === 'number') {
                  g.applyAuthoritativeBalance(sr.balance)
                } else if (!sr.handledByServer) {
                  g.addCoins(result.totalWage)
                }
              })
            } else {
              g.addCoins(result.totalWage)
            }
          }
          sfx.victory()
          window.setTimeout(() => {
            setSettlement(result)
            settledGuard.current = null
          }, 380)
        }
      } else if (workMode === 'tutorial') {
        setTutorialStatus(profileId, 'ramen_cooking', 'completed')
        sfx.victory()
        setTutStep(7)
        window.setTimeout(() => setTutorialDone(true), 320)
      } else {
        sfx.victory()
        window.setTimeout(() => setPracticeDone(true), 380)
      }
      return
    }

    setFeedback({ ok: true, text: `🍜 出餐成功！${customer.name}超開心！準備下一碗吧！` })
    persistRound({
      ...round,
      orders: nextOrders,
      currentIndex: round.currentIndex + 1,
      potState: 'empty',
      bowl: emptyBowl(),
      history: [],
    })
    window.setTimeout(() => setShisaPose('welcome'), 900)
  }

  // ---- Pointer Events Drag Engine (strict hit-testing on pot ellipse, bowl ellipse, wooden tray rect) ----
  const detectDropZone = (x: number, y: number): DropZoneId => {
    if (hitRect(serveRef.current?.getBoundingClientRect(), x, y, 10)) return 'serve'
    if (hitEllipse(bowlRef.current?.getBoundingClientRect(), x, y, 10)) return 'bowl'
    if (hitEllipse(potRef.current?.getBoundingClientRect(), x, y, 10)) return 'pot'
    return null
  }

  const startDrag = (e: React.PointerEvent, tool: DragToolId, ghostImg: string, label: string) => {
    if (settlement || practiceDone) return
    e.preventDefault()
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    const over = detectDropZone(e.clientX, e.clientY)
    setDrag({ tool, ghostImg, label, x: e.clientX, y: e.clientY, over })
  }

  const moveDrag = (e: React.PointerEvent) => {
    if (!drag) return
    e.preventDefault()
    const over = detectDropZone(e.clientX, e.clientY)
    setDrag((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY, over } : null))
  }

  const endDrag = (e: React.PointerEvent) => {
    if (!drag) return
    e.preventDefault()
    try {
      ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    const over = detectDropZone(e.clientX, e.clientY)
    const finished = drag
    setDrag(null)
    if (over) {
      applyToolToZone(finished.tool, over)
      setSelectedTool(null)
    } else if (finished.tool !== 'serve_bowl') {
      // Tap-to-select fallback when user taps without dragging onto a target
      setSelectedTool((prev) => (prev === finished.tool ? null : (finished.tool as Exclude<DragToolId, 'serve_bowl'>)))
    }
  }

  const cancelDrag = () => setDrag(null)

  const orderKeys: IngredientKey[] = ['noodles', 'broth', 'chashu', 'sprouts', 'garlic', 'greens']
  const draggingServeBowl = drag?.tool === 'serve_bowl'

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden select-none bg-[#2D1C14]">
      {/* Top Safe-Area HUD + Compact Opaque Cream Order Card (overlaid on upper kitchen wall/noren) */}
      <div className="safe-t pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-1.5 px-2.5">
        {/* Top bar */}
        <div className="pointer-events-auto flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => {
              sfx.click()
              onBackInterior()
            }}
            className="flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] px-3 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5"
          >
            <ArrowLeft size={14} /> 店內
          </button>

          <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9] px-3 py-1 text-[11px] font-black text-[#5C3A21] shadow-md">
            {workMode === 'tutorial'
              ? '🍜 獅薩料理互動教學'
              : workMode === 'formal'
                ? `剩餘正式 ${remainingShifts}/${MAX_DAILY_RAMEN_SHIFTS}・第 ${round.currentIndex + 1}/${BOWLS_PER_SHIFT} 碗`
                : `自由練習（無工資）・第 ${round.currentIndex + 1}/${BOWLS_PER_SHIFT} 碗`}
          </div>

          <div className="flex items-center gap-1.5">
            {!isTutorial && (
              <button
                type="button"
                aria-label="重新觀看料理教學"
                onClick={() => {
                  sfx.click()
                  onSwitchMode('tutorial')
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5"
              >
                <HelpCircle size={17} />
              </button>
            )}
            <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-1 text-[11px] font-black text-[#6B4E3D] shadow-md">
              👝 {save.coins.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Opaque Cream Order Slip + Small Shisa Guide */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border-2 border-[#6B4E3D] bg-[#FFFDF6] px-2.5 py-2 shadow-lg">
          {/* Compact Shisa guide (decorative NPC only, never a serve drop target) */}
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E6D5C3] bg-[#FFF6E5] p-0.5">
            <img
              src={SHISA_POSE_IMG[shisaPose]}
              alt="獅薩指導"
              draggable={false}
              className="pointer-events-none h-full w-full object-contain"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <img
                  src={DAILY_CHAR_IMG[currentOrder.customerId]}
                  alt={customer.name}
                  className="h-5 w-5 shrink-0 object-contain"
                />
                <span className="truncate text-xs font-black text-[#4A3728]">
                  {customer.name}：{currentOrder.name}
                </span>
              </div>
              <img
                src="/assets/ramen/ramen_ticket.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none h-5 w-5 shrink-0 object-contain opacity-90"
              />
            </div>

            {/* 6 live ingredient requirement chips */}
            <div className="mt-1 flex flex-wrap gap-1">
              {orderKeys.map((k) => {
                const cur = round.bowl[k]
                const need = currentOrder.target[k]
                const exact = cur === need
                const over = cur > need
                const pillCls = over
                  ? 'border-[#E08A73] bg-[#FDECE7] text-[#B33A1A]'
                  : exact
                    ? 'border-[#86C28F] bg-[#E8F6E8] text-[#266331]'
                    : 'border-[#E2D0BC] bg-[#FFF8EC] text-[#5C4D44]'
                return (
                  <span
                    key={k}
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-black leading-none ${pillCls}`}
                  >
                    {INGREDIENT_META[k].label} {cur}/{need}
                  </span>
                )
              })}
            </div>
          </div>
        </div>

        {/* Floating Feedback Toast (does not shift workstation layout) */}
        {feedback && (
          <div
            className={`mx-auto max-w-[92%] rounded-full border-2 px-3 py-1 text-center text-[11px] font-black shadow-md ${
              feedback.ok
                ? 'border-[#6B4E3D] bg-[#FFFDF6] text-[#2F6B3B]'
                : 'border-[#C65336] bg-[#FFF2EE] text-[#A83217]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Main POV Red Counter Workstation (takes all height above bottom 3-button bar) */}
      <div className="relative min-h-0 flex-1">
        <RamenSceneStage
          src="/assets/scenes/ramen_kitchen_pov.png"
          alt="拉麵店「郎」第一人稱料理工作檯"
          align="bottom"
          maxWidthCss="min(100%, calc((100dvh - 58px) * 0.78))"
        >
          {/* 1. BOILING POT MOUTH (front-left painted pot: x=6..38%, y=35..48%) */}
          <div
            ref={potRef}
            onClick={() => {
              if (selectedTool) {
                applyToolToZone(selectedTool, 'pot')
                setSelectedTool(null)
              }
            }}
            style={{ left: '6.5%', top: '35.5%', width: '32%', height: '12.5%' }}
            className={`absolute z-10 flex items-center justify-center rounded-[50%] transition ${
              drag?.over === 'pot'
                ? 'bg-[#FFE082]/45 ring-4 ring-[#FFE082] shadow-[0_0_16px_rgba(255,224,130,0.95)]'
                : selectedTool === 'raw_noodles'
                  ? 'ring-3 ring-[#FFE082]/90'
                  : ''
            }`}
          >
            {/* Show noodles & boiling bubbles/steam inside the existing painted pot (NEVER draw a second pot!) */}
            {round.potState !== 'empty' && (
              <div className="pointer-events-none relative flex h-full w-full items-center justify-center overflow-hidden rounded-[50%]">
                <img
                  src="/assets/ramen/ramen_noodles.png"
                  alt="煮麵中"
                  draggable={false}
                  className={`h-[78%] w-[78%] object-contain ${
                    round.potState === 'boiling' ? 'opacity-90 motion-safe:animate-pulse' : 'opacity-100'
                  }`}
                />
                {/* Steam wisps */}
                <div className="absolute inset-x-0 top-0 flex justify-center gap-1.5 opacity-80">
                  <span className="h-3.5 w-1 rounded-full bg-white/90 blur-[1px] motion-safe:animate-bounce" />
                  <span className="h-4 w-1 rounded-full bg-white/85 blur-[1px] motion-safe:animate-pulse" />
                  <span className="h-3.5 w-1 rounded-full bg-white/90 blur-[1px] motion-safe:animate-bounce" />
                </div>
              </div>
            )}

            {/* Pot status badge at lower rim */}
            {round.potState !== 'empty' && (
              <span
                className={`pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#6B4E3D] px-2 py-0.5 text-[10px] font-black shadow ${
                  round.potState === 'cooked' ? 'bg-[#DDF5DF] text-[#245E2D]' : 'bg-[#FFF3CC] text-[#7A4B16]'
                }`}
              >
                {round.potState === 'boiling' ? '滾水煮麵中…' : '煮好了！用濾麵杓'}
              </span>
            )}
          </div>

          {/* 2. WOODEN SERVING TRAY (top-right painted tray: x=61..97.5%, y=37.5..52%) */}
          <div
            ref={serveRef}
            onClick={() => {
              if (isBowlReady) handleServe()
            }}
            style={{ left: '60.5%', top: '37.5%', width: '37%', height: '14.5%' }}
            className={`absolute z-10 flex flex-col items-center justify-center rounded-2xl transition ${
              drag?.over === 'serve'
                ? 'bg-[#FFE082]/45 ring-4 ring-[#FFE082] shadow-[0_0_18px_rgba(255,224,130,0.95)]'
                : isBowlReady
                  ? 'ring-2 ring-[#FFE082]/90 bg-[#FFE082]/15'
                  : ''
            }`}
          >
            <span
              className={`pointer-events-none rounded-full border border-[#6B4E3D] px-2 py-0.5 text-[10px] font-black shadow-sm ${
                drag?.over === 'serve' || isBowlReady
                  ? 'bg-[#FFE082] text-[#4A3728]'
                  : 'bg-[#FFFDF6]/85 text-[#6B4E3D]'
              }`}
            >
              {drag?.over === 'serve' ? '放開出餐！' : isBowlReady ? '拖碗放這裡出餐' : '出餐托盤'}
            </span>
          </div>

          {/* 3. CENTER PAINTED RAMEN BOWL (opening: x=26.5..74%, y=51.8..67.5%) */}
          <div
            ref={bowlRef}
            onClick={() => {
              if (selectedTool) {
                applyToolToZone(selectedTool, 'bowl')
                setSelectedTool(null)
              }
            }}
            onPointerDown={(e) => {
              if (!hasAnythingInBowl || selectedTool) return
              startDrag(e, 'serve_bowl', '/assets/ramen/ramen_bowl_regular.png', '出餐拉麵')
            }}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={cancelDrag}
            onLostPointerCapture={cancelDrag}
            style={{
              left: '26.5%',
              top: '51.8%',
              width: '47.5%',
              height: '15.7%',
              touchAction: hasAnythingInBowl ? 'none' : 'auto',
            }}
            className={`absolute z-20 rounded-[50%] transition-transform duration-150 ${
              bowlPulse ? 'scale-[1.03]' : ''
            } ${
              drag?.over === 'bowl'
                ? 'ring-4 ring-[#FFE082] shadow-[0_0_16px_rgba(255,224,130,0.95)]'
                : selectedTool && selectedTool !== 'raw_noodles'
                  ? 'ring-3 ring-[#FFE082]/90'
                  : ''
            } ${hasAnythingInBowl ? 'cursor-grab active:cursor-grabbing' : ''}`}
          >
            {/* Render broth, noodles & custom toppings directly inside painted bowl (hidden while dragging serve bowl so no duplicate!) */}
            {!draggingServeBowl && <RamenBowlLayer bowl={round.bowl} hideBaseBowl fillContainer />}
          </div>

          {/* 4. TWO DRAGGABLE TOOLS ON OPEN RED COUNTER (non-overlapping, >=44px touch targets) */}
          {/* 4a. Noodle Strainer (濾麵杓) below left pot */}
          <button
            type="button"
            aria-label="拖曳濾麵杓撈麵"
            onPointerDown={(e) => startDrag(e, 'strainer', '/assets/ramen/noodle_strainer.png', '濾麵杓')}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={cancelDrag}
            onLostPointerCapture={cancelDrag}
            style={{ left: '2.5%', top: '55.5%', width: '21%', height: '14%', touchAction: 'none' }}
            className={`absolute z-20 flex min-h-[44px] min-w-[44px] flex-col items-center justify-center rounded-2xl transition ${
              selectedTool === 'strainer'
                ? 'bg-[#FFE082]/45 ring-2 ring-[#FFE082]'
                : round.potState === 'cooked'
                  ? 'bg-[#FFE082]/25 ring-2 ring-[#FFE082] motion-safe:animate-pulse'
                  : ''
            }`}
          >
            <img
              src="/assets/ramen/noodle_strainer.png"
              alt="濾麵杓"
              draggable={false}
              className="pointer-events-none h-[72%] w-[82%] object-contain drop-shadow-[0_3px_4px_rgba(60,20,10,0.4)]"
            />
            <span className="pointer-events-none -mt-0.5 rounded-full border border-[#6B4E3D] bg-[#FFFDF6]/95 px-1.5 py-0.5 text-[10px] font-black leading-none text-[#4A3728] shadow-sm">
              濾麵杓
            </span>
          </button>

          {/* 4b. Soup Ladle (湯杓) below right wooden tray */}
          <button
            type="button"
            aria-label="拖曳湯杓加湯底"
            onPointerDown={(e) => startDrag(e, 'ladle', '/assets/ramen/soup_ladle.png', '湯底')}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={cancelDrag}
            onLostPointerCapture={cancelDrag}
            style={{ left: '76.5%', top: '55.5%', width: '21%', height: '14%', touchAction: 'none' }}
            className={`absolute z-20 flex min-h-[44px] min-w-[44px] flex-col items-center justify-center rounded-2xl transition ${
              selectedTool === 'ladle'
                ? 'bg-[#FFE082]/45 ring-2 ring-[#FFE082]'
                : round.bowl.noodles > 0 && round.bowl.broth < currentOrder.target.broth
                  ? 'bg-[#FFE082]/25 ring-2 ring-[#FFE082]'
                  : ''
            }`}
          >
            <img
              src="/assets/ramen/soup_ladle.png"
              alt="湯杓"
              draggable={false}
              className="pointer-events-none h-[72%] w-[82%] object-contain drop-shadow-[0_3px_4px_rgba(60,20,10,0.4)]"
            />
            <span className="pointer-events-none -mt-0.5 rounded-full border border-[#6B4E3D] bg-[#FFFDF6]/95 px-1.5 py-0.5 text-[10px] font-black leading-none text-[#4A3728] shadow-sm">
              湯底
            </span>
          </button>

          {/* 5. FIVE EMBEDDED INGREDIENT SLOTS (aligned directly inside the 5 metal trays of ramen_kitchen_pov.png) */}
          {INGREDIENT_SLOTS.map((slot) => {
            const isSelected = selectedTool === slot.id
            return (
              <button
                key={slot.id}
                type="button"
                aria-label={`拖曳${slot.label}`}
                onPointerDown={(e) => startDrag(e, slot.id, slot.ghostImg, slot.label)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={cancelDrag}
                onLostPointerCapture={cancelDrag}
                style={{
                  left: `${slot.leftPct}%`,
                  top: '75.5%',
                  width: `${slot.widthPct}%`,
                  height: '15.2%',
                  touchAction: 'none',
                }}
                className={`absolute z-20 flex min-h-[44px] min-w-[44px] flex-col items-center justify-center overflow-hidden rounded-xl transition ${
                  isSelected ? 'ring-3 ring-[#FFE082] bg-[#FFE082]/25' : ''
                }`}
              >
                {/* Abundant embedded stock visuals clipped neatly inside metal container (drag still lifts 1 serving / 1 slice!) */}
                <div className="pointer-events-none relative flex h-[76%] w-[90%] items-center justify-center overflow-hidden">
                  {slot.id === 'chashu' ? (
                    <>
                      <img src={slot.img} alt="" draggable={false} className="absolute left-[6%] top-[14%] h-[68%] w-[68%] -rotate-12 object-contain drop-shadow-sm" />
                      <img src={slot.img} alt="" draggable={false} className="absolute left-[22%] top-[24%] h-[68%] w-[68%] rotate-3 object-contain drop-shadow-sm" />
                      <img src={slot.img} alt="" draggable={false} className="absolute left-[32%] top-[34%] h-[68%] w-[68%] rotate-12 object-contain drop-shadow-sm" />
                    </>
                  ) : slot.id === 'raw_noodles' ? (
                    <>
                      <img src={slot.img} alt="" draggable={false} className="absolute left-[4%] top-[14%] h-[76%] w-[76%] -rotate-6 object-contain drop-shadow-sm" />
                      <img src={slot.img} alt="" draggable={false} className="absolute left-[24%] top-[26%] h-[76%] w-[76%] rotate-6 object-contain drop-shadow-sm" />
                    </>
                  ) : (
                    <>
                      <img src={slot.img} alt="" draggable={false} className="absolute left-[8%] top-[12%] h-[78%] w-[78%] -rotate-6 object-contain drop-shadow-sm" />
                      <img src={slot.img} alt={slot.label} draggable={false} className="absolute left-[18%] top-[22%] h-[80%] w-[80%] rotate-6 object-contain drop-shadow-sm" />
                    </>
                  )}
                </div>

                {/* Compact label pill at bottom of metal slot */}
                <span className="pointer-events-none rounded-full border border-[#6B4E3D] bg-[#FFFDF6]/95 px-1.5 py-[1px] text-[10px] font-black leading-tight text-[#4A3728] shadow-sm">
                  {slot.label}
                </span>
              </button>
            )
          })}
        </RamenSceneStage>
      </div>

      {/* Bottom Compact Action Controls Bar (Undo / Reset / Accessible Serve) */}
      <div className="safe-b relative z-30 shrink-0 border-t-2 border-[#6B4E3D] bg-[#FFFDF6] px-2.5 pt-2 pb-1.5 shadow-2xl">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={round.history.length === 0}
            onClick={handleUndo}
            className={`flex min-h-[44px] items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-[#6B4E3D] text-xs font-black transition ${
              round.history.length > 0
                ? 'bg-white text-[#4A3728] active:translate-y-0.5 active:border-b-2'
                : 'cursor-not-allowed border-[#D8C9BA] bg-[#F4EFEA] text-[#A99A8D]'
            }`}
          >
            <Undo2 size={14} /> 撤銷
          </button>

          <button
            type="button"
            onClick={handleResetBowl}
            className="flex min-h-[44px] items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFF4E0] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
          >
            <RotateCcw size={14} /> 重做
          </button>

          <button
            type="button"
            onClick={handleServe}
            className={`flex min-h-[44px] items-center justify-center gap-1 rounded-2xl border-2 border-b-4 border-[#6B4E3D] text-xs font-black transition active:translate-y-0.5 active:border-b-2 ${
              isBowlReady ? 'bg-[#BFE8C2] text-[#1F5627]' : 'bg-[#FFE082] text-[#4A3728]'
            }`}
          >
            <Send size={14} /> 完成・出餐
          </button>
        </div>
      </div>

      {/* Floating Drag Ghost Layer (pointer-events-none, follows pointer cleanly) */}
      {drag && (
        <div
          style={{
            left: drag.x,
            top: drag.y,
            transform: 'translate(-50%, -62%)',
          }}
          className="pointer-events-none fixed z-[100] flex flex-col items-center"
        >
          {drag.tool === 'serve_bowl' ? (
            <div className="drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]">
              <RamenBowlLayer bowl={round.bowl} size={132} />
            </div>
          ) : (
            <img
              src={drag.ghostImg}
              alt=""
              className="h-16 w-16 object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.4)]"
            />
          )}
          <span className="mt-0.5 rounded-full border border-[#6B4E3D] bg-[#FFFDF6] px-2 py-0.5 text-[10px] font-black text-[#4A3728] shadow">
            {drag.label}
          </span>
        </div>
      )}

      {/* Formal Shift Wage Settlement Modal (idempotent, never double-credits) */}
      {settlement && (
        <div className="fade-in fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[1px]">
          <div className="voucher-slide-in w-full max-w-[325px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 text-center shadow-2xl">
            <img
              src={SHISA_POSE_IMG.serving}
              alt="獅薩"
              className="mx-auto h-20 w-20 object-contain"
            />
            <div className="mt-1 text-base font-black text-[#4A3728]">拉麵店「郎」・工資結算單</div>
            <div className="text-xs font-bold text-[#7C5A40]">辛苦了！今天的 3 碗拉麵全部美味上桌！</div>

            <div className="mt-3 space-y-1.5 rounded-2xl border-2 border-dashed border-[#D8BFA5] bg-[#FFF8EC] p-3 text-xs font-bold text-[#4A3728]">
              <div className="flex justify-between">
                <span>完成碗數</span>
                <span>
                  {settlement.completedBowls} 碗 × {WAGE_PER_BOWL}
                </span>
              </div>
              <div className="flex justify-between">
                <span>基礎工資</span>
                <span>+{settlement.baseWage} 報酬</span>
              </div>
              <div className="flex justify-between">
                <span>滿班獎金</span>
                <span>+{settlement.bonusWage} 報酬</span>
              </div>
              <div className="my-1 border-t border-dashed border-[#D8BFA5]" />
              <div className="flex justify-between text-sm font-black text-[#B85A16]">
                <span>本次實領工資</span>
                <span>+{settlement.totalWage} 報酬</span>
              </div>
            </div>

            <div className="mt-2 text-[11px] font-bold text-[#8C7A6B]">
              {settlement.newlySettled ? '已存入共用報酬錢包！' : '此班次已結算入帳（不重複發放）'}
              ・今日剩餘正式工作：{remainingShifts}/{MAX_DAILY_RAMEN_SHIFTS} 次
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-2">
              {remainingShifts > 0 ? (
                <button
                  type="button"
                  onClick={() => onSwitchMode('formal')}
                  className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
                >
                  再做一輪正式
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSwitchMode('practice')}
                  className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
                >
                  進入自由練習
                </button>
              )}
              <button
                type="button"
                onClick={onBackVillage}
                className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#F8D7E2] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
              >
                回生活村
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8-Step Interactive Cooking Tutorial Coach Bar (non-blocking during action steps!) */}
      {isTutorial && !tutorialDone && (
        <InteractiveTutorialBar
          stepIndex={tutStep}
          totalSteps={RAMEN_TUTORIAL_STEPS.length}
          step={RAMEN_TUTORIAL_STEPS[tutStep]}
          mode={tutStep === 0 || tutStep === 5 || tutStep === 7 ? 'info' : 'action'}
          position={tutStep === 1 || tutStep === 4 ? 'top' : 'bottom'}
          nextLabel={tutStep === 0 ? '開始動手做' : tutStep === 7 ? '完成教學' : '下一步'}
          onNext={() => {
            if (tutStep >= RAMEN_TUTORIAL_STEPS.length - 1) finishOrSkipTutorial('completed')
            else setTutStep((s) => s + 1)
          }}
          onSkip={() => finishOrSkipTutorial('skipped')}
        />
      )}

      {/* Tutorial Completion Modal (0 wage, 0 quota) */}
      {tutorialDone && (
        <div className="fade-in fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[1px]">
          <div className="voucher-slide-in w-full max-w-[320px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 text-center shadow-2xl">
            <img src={SHISA_POSE_IMG.serving} alt="獅薩" className="mx-auto h-20 w-20 object-contain" />
            <div className="mt-1 text-base font-black text-[#4A3728]">恭喜完成第一碗拉麵！🍜</div>
            <div className="mt-1 text-xs font-bold leading-relaxed text-[#7C5A40]">
              正式打工每輪 3 碗（每日最多 2 次，滿班最高 70 報酬），額度用完也能隨時自由練習！
            </div>
            <div className="mt-2 rounded-xl border border-[#DFC7AE] bg-[#FFF8EC] px-3 py-1.5 text-[11px] font-black text-[#6B4E3D]">
              今日剩餘正式工作：{remainingShifts}/{MAX_DAILY_RAMEN_SHIFTS} 次
            </div>
            <div className="mt-3 space-y-2">
              {(remainingShifts > 0 || quota.hasActive) && (
                <button
                  type="button"
                  onClick={() => onSwitchMode('formal')}
                  className="min-h-[44px] w-full rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
                >
                  {quota.hasActive ? '繼續正式打工' : `開始正式工作（剩餘 ${remainingShifts}/${MAX_DAILY_RAMEN_SHIFTS} 次）`}
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchMode('practice')}
                  className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#F8D7E2] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
                >
                  自由練習
                </button>
                <button
                  type="button"
                  onClick={onBackInterior}
                  className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-white text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
                >
                  返回店內
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Free Practice Completion Modal (0 wage, 0 quota) */}
      {practiceDone && (
        <div className="fade-in fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-5 backdrop-blur-[1px]">
          <div className="voucher-slide-in w-full max-w-[310px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 text-center shadow-2xl">
            <img
              src={SHISA_POSE_IMG.serving}
              alt="獅薩"
              className="mx-auto h-20 w-20 object-contain"
            />
            <div className="mt-1 text-base font-black text-[#4A3728]">自由練習完成！</div>
            <div className="mt-1 text-xs font-bold text-[#7C5A40]">
              3 碗練習訂單全部出餐成功！（自由練習不消耗正式次數，也不發放工資）
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSwitchMode('practice')}
                className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
              >
                再練一輪
              </button>
              <button
                type="button"
                onClick={onBackInterior}
                className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-white text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
              >
                返回店內
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
