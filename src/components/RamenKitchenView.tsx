import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, RotateCcw, Send, Undo2 } from 'lucide-react'
import { useGame } from '../store/GameContext'
import { getCharacter } from '../data/characters'
import { DAILY_CHAR_IMG } from '../utils/companionAssets'
import { sfx } from '../utils/sfx'
import RamenBowlLayer from './RamenBowlLayer'
import {
  BOWLS_PER_SHIFT,
  INGREDIENT_META,
  MAX_DAILY_RAMEN_SHIFTS,
  SHISA_POSE_IMG,
  WAGE_PER_BOWL,
  checkBowlDiff,
  createWorkRound,
  emptyBowl,
  readRamenStore,
  settleRamenRound,
  startOrResumeFormalRound,
  writeRamenStore,
  type BowlCounts,
  type IngredientKey,
  type RamenRoundSettlement,
  type RamenStore,
  type RamenWorkRound,
} from '../utils/ramenStore'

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

const TRAY_TOOLS: Array<{
  id: Exclude<DragToolId, 'serve_bowl'>
  label: string
  trayImg: string
  ghostImg: string
  target: 'pot' | 'bowl'
}> = [
  { id: 'raw_noodles', label: '生麵', trayImg: '/assets/ramen/tray_noodles.png', ghostImg: '/assets/ramen/ramen_noodles.png', target: 'pot' },
  { id: 'strainer', label: '濾麵杓', trayImg: '/assets/ramen/noodle_strainer.png', ghostImg: '/assets/ramen/noodle_strainer.png', target: 'bowl' },
  { id: 'ladle', label: '湯底', trayImg: '/assets/ramen/soup_ladle.png', ghostImg: '/assets/ramen/soup_ladle.png', target: 'bowl' },
  { id: 'chashu', label: '叉燒', trayImg: '/assets/ramen/tray_chashu.png', ghostImg: '/assets/ramen/ramen_chashu_slice.png', target: 'bowl' },
  { id: 'sprouts', label: '豆芽菜', trayImg: '/assets/ramen/tray_sprouts.png', ghostImg: '/assets/ramen/ramen_sprouts.png', target: 'bowl' },
  { id: 'garlic', label: '蒜末', trayImg: '/assets/ramen/tray_garlic.png', ghostImg: '/assets/ramen/ramen_garlic.png', target: 'bowl' },
  { id: 'greens', label: '青菜', trayImg: '/assets/ramen/tray_greens.png', ghostImg: '/assets/ramen/ramen_greens.png', target: 'bowl' },
]

interface Props {
  workMode: 'formal' | 'practice'
  initialRound: RamenWorkRound
  onSwitchMode: (mode: 'formal' | 'practice') => void
  onBackInterior: () => void
  onBackVillage: () => void
}

function hitRect(rect: DOMRect | undefined, x: number, y: number, pad = 12): boolean {
  if (!rect) return false
  return x >= rect.left - pad && x <= rect.right + pad && y >= rect.top - pad && y <= rect.bottom + pad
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

  const potRef = useRef<HTMLDivElement | null>(null)
  const bowlRef = useRef<HTMLDivElement | null>(null)
  const serveRef = useRef<HTMLDivElement | null>(null)
  const boilTimer = useRef<number | undefined>(undefined)
  const settledGuard = useRef<string | null>(null)

  const currentOrder = round.orders[round.currentIndex] ?? round.orders[0]
  const customer = getCharacter(currentOrder.customerId)
  const completedCount = round.orders.filter((o) => o.completed).length
  const remainingShifts = Math.max(0, MAX_DAILY_RAMEN_SHIFTS - store.dailyWorkUsed)

  // Persist formal round progress immediately on every state change (resume on refresh/exit!)
  const persistRound = (nextRound: RamenWorkRound) => {
    setRound(nextRound)
    if (workMode === 'formal') {
      const latest = readRamenStore(profileId)
      const updated = { ...latest, activeRound: nextRound }
      writeRamenStore(profileId, updated)
      setStore(updated)
    }
  }

  // Resume boiling timer if user refreshed mid-boil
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
        setFeedback({ ok: true, text: '麵煮好了！把「濾麵杓」拖到空碗撈麵吧！' })
      }, 1150)
    }
    return () => window.clearTimeout(boilTimer.current)
  }, [round.potState, profileId, workMode])

  // Clean up transient drag state on window blur
  useEffect(() => {
    const onBlur = () => setDrag(null)
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [])

  const applyToolToZone = (tool: DragToolId, zone: DropZoneId) => {
    if (settlement || practiceDone || !zone) return

    if (tool === 'serve_bowl') {
      if (zone === 'serve') handleServe()
      return
    }

    if (tool === 'raw_noodles') {
      if (zone !== 'pot') {
        setFeedback({ ok: false, text: '生麵要先拖到左邊「煮麵鍋」裡煮喔！' })
        return
      }
      if (round.potState !== 'empty') {
        setFeedback({ ok: false, text: round.potState === 'boiling' ? '麵正在煮喔，稍微等一下！' : '鍋裡已有煮好的麵，請用濾麵杓撈進碗裡！' })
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
        setFeedback({ ok: false, text: '請把濾麵杓拖到中間的拉麵碗裡撈麵！' })
        return
      }
      if (round.potState === 'empty') {
        setFeedback({ ok: false, text: '鍋子還是空的，請先把「生麵」拖進煮麵鍋！' })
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
      setFeedback({ ok: true, text: '撈麵成功！接著加入湯底與配料吧！' })
      persistRound({
        ...round,
        potState: 'empty',
        history: [...round.history, { ...round.bowl }],
        bowl: { ...round.bowl, noodles: round.bowl.noodles + 1 },
      })
      return
    }

    // All remaining tools drop into the Bowl
    if (zone !== 'bowl') {
      setFeedback({ ok: false, text: '請把食材拖放到中間的拉麵碗裡喔！' })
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
      setFeedback({ ok: false, text: `還差一點：${diffs.slice(0, 2).join('、')}（可撤銷或重做本碗）` })
      return
    }

    // Exact match! Lock this bowl and advance or settle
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
            g.addCoins(result.totalWage)
          }
          sfx.victory()
          window.setTimeout(() => {
            setSettlement(result)
            settledGuard.current = null
          }, 380)
        }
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

  // ---- Pointer Events Drag Engine (mobile touch + desktop mouse) ----
  const detectDropZone = (x: number, y: number): DropZoneId => {
    if (hitRect(serveRef.current?.getBoundingClientRect(), x, y, 14)) return 'serve'
    if (hitRect(bowlRef.current?.getBoundingClientRect(), x, y, 14)) return 'bowl'
    if (hitRect(potRef.current?.getBoundingClientRect(), x, y, 14)) return 'pot'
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
    setDrag({
      tool,
      ghostImg,
      label,
      x: e.clientX,
      y: e.clientY,
      over: detectDropZone(e.clientX, e.clientY),
    })
  }

  const moveDrag = (e: React.PointerEvent) => {
    if (!drag) return
    e.preventDefault()
    setDrag((cur) => (cur ? { ...cur, x: e.clientX, y: e.clientY, over: detectDropZone(e.clientX, e.clientY) } : null))
  }

  const endDrag = (e: React.PointerEvent) => {
    if (!drag) return
    e.preventDefault()
    try {
      if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
        ;(e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId)
      }
    } catch {
      /* ignore */
    }
    const zone = detectDropZone(e.clientX, e.clientY)
    const activeTool = drag.tool
    setDrag(null)
    if (zone) {
      setSelectedTool(null)
      applyToolToZone(activeTool, zone)
    } else if (activeTool !== 'serve_bowl') {
      // Tap without dragging selects tool for accessible tap-to-place mode
      setSelectedTool((prev) => (prev === activeTool ? null : activeTool))
    }
  }

  const cancelDrag = () => setDrag(null)

  const startAnotherFormal = () => {
    const res = startOrResumeFormalRound(profileId)
    if (!res.ok || !res.round) return
    sfx.click()
    setStore(res.store)
    setRound(res.round)
    setSettlement(null)
    setFeedback(null)
    setShisaPose('welcome')
  }

  const startPracticeAgain = () => {
    sfx.click()
    setRound(createWorkRound())
    setPracticeDone(false)
    setSettlement(null)
    setFeedback(null)
    setShisaPose('welcome')
    if (workMode !== 'practice') onSwitchMode('practice')
  }

  const recipeKeys: IngredientKey[] = ['noodles', 'broth', 'chashu', 'sprouts', 'garlic', 'greens']

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#2C1E16] select-none">
      {/* Full-bleed Kitchen Background */}
      <img
        src="/assets/scenes/ramen_kitchen.png"
        alt="拉麵店廚房"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/45" />

      {/* ==================== TOP BAR + ORDER TICKET (safe-t) ==================== */}
      <div className="safe-t relative z-20 shrink-0 space-y-1.5 px-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click()
              onBackInterior()
            }}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF8E9] px-3 py-1 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5"
          >
            <ArrowLeft size={15} /> 返回店內
          </button>

          <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9] px-3 py-1 text-[11px] font-black text-[#4A3728] shadow-md">
            {workMode === 'formal' ? `正式打工（第 ${round.currentIndex + 1}/${BOWLS_PER_SHIFT} 碗）` : `自由練習（第 ${round.currentIndex + 1}/${BOWLS_PER_SHIFT} 碗・無工資）`}
          </div>

          <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-1 text-xs font-black text-[#6B4E3D] shadow-md">
            👝 {workMode === 'formal' ? `+${completedCount * WAGE_PER_BOWL}` : '0'}
          </div>
        </div>

        {/* Order Ticket Strip */}
        <div className="rounded-2xl border-2 border-[#7A5C48] bg-[#FFFDF6]/96 px-3 py-2 text-[#4A3728] shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#DFC7AE] bg-[#FFF8E9] p-0.5">
                <img src={DAILY_CHAR_IMG[currentOrder.customerId]} alt={customer.name} className="h-full w-full object-contain" />
              </span>
              <div className="leading-tight">
                <div className="text-xs font-black">{customer.name}的訂單：{currentOrder.name}</div>
                <div className="text-[10px] font-bold text-[#8C7A6B]">
                  {workMode === 'formal' ? `今日剩餘正式次數：${remainingShifts}/${MAX_DAILY_RAMEN_SHIFTS}` : '自由練習模式・不消耗正式次數'}
                </div>
              </div>
            </div>
            <img src="/assets/ramen/ramen_ticket.png" alt="" className="h-8 w-8 shrink-0 object-contain opacity-90" />
          </div>

          {/* Live Target vs Current Ingredient Chips */}
          <div className="mt-1.5 flex flex-wrap gap-1">
            {recipeKeys.map((k) => {
              const need = currentOrder.target[k]
              const cur = round.bowl[k]
              const ok = cur === need
              const over = cur > need
              return (
                <span
                  key={k}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-black ${
                    over
                      ? 'border-rose-400 bg-rose-100 text-rose-700'
                      : ok
                        ? 'border-[#5D9460] bg-[#E4F4E5] text-[#255C2A]'
                        : 'border-[#DFC7AE] bg-[#FFF8EC] text-[#6B5344]'
                  }`}
                >
                  {INGREDIENT_META[k].label} {cur}/{need}
                </span>
              )
            })}
          </div>
        </div>

        {/* Feedback / Hint Toast */}
        <div className="min-h-[22px] text-center">
          {feedback ? (
            <span
              className={`fade-in inline-block rounded-full border px-3 py-0.5 text-[11px] font-black shadow-sm ${
                feedback.ok
                  ? 'border-[#5D9460] bg-[#E8F6E9] text-[#255C2A]'
                  : 'border-rose-400 bg-[#FFF0F4] text-rose-700'
              }`}
            >
              {feedback.text}
            </span>
          ) : selectedTool ? (
            <span className="inline-block rounded-full border border-amber-400 bg-[#FFF4CC] px-3 py-0.5 text-[11px] font-black text-[#7A4B11]">
              已選「{TRAY_TOOLS.find((t) => t.id === selectedTool)?.label}」— 點擊鍋子或拉麵碗放入！
            </span>
          ) : (
            <span className="inline-block rounded-full bg-black/45 px-3 py-0.5 text-[10px] font-bold text-[#FFF8E9]">
              拖曳食材到鍋子或碗裡組裝（也可點選食材再點目標）
            </span>
          )}
        </div>
      </div>

      {/* ==================== MIDDLE KITCHEN WORKSPACE (Pot + Bowl + Shisa/Serve) ==================== */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-between gap-1 px-2.5 py-1">
        {/* Left: Boiling Pot Drop Zone */}
        <div
          ref={potRef}
          onClick={() => {
            if (selectedTool) {
              applyToolToZone(selectedTool, 'pot')
              setSelectedTool(null)
            }
          }}
          className={`relative flex h-36 w-[30%] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-1.5 transition ${
            drag?.over === 'pot' || selectedTool === 'raw_noodles'
              ? 'border-[#FFD54F] bg-amber-300/25 scale-105'
              : 'border-white/35 bg-black/25'
          }`}
        >
          {round.potState === 'empty' ? (
            <div className="flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#9E9E9E] bg-[#455A64]/80 shadow-inner">
                <span className="text-[10px] font-black text-sky-100">滾水鍋</span>
              </div>
              <span className="mt-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-black text-[#FFF8E9]">
                拖生麵來煮
              </span>
            </div>
          ) : (
            <div className="relative flex flex-col items-center">
              <img
                src="/assets/ramen/ramen_boil_pot.png"
                alt="煮麵鍋"
                draggable={false}
                className={`h-24 w-24 object-contain ${round.potState === 'boiling' ? 'animate-pulse' : ''}`}
              />
              <span
                className={`mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-black shadow ${
                  round.potState === 'cooked' ? 'bg-[#FFE082] text-[#5C4520]' : 'bg-black/60 text-white'
                }`}
              >
                {round.potState === 'boiling' ? '煮麵中…' : '煮好了！用濾麵杓撈'}
              </span>
            </div>
          )}
        </div>

        {/* Center: Ramen Bowl Drop Zone & Draggable Finished Bowl */}
        <div
          ref={bowlRef}
          onClick={() => {
            if (selectedTool) {
              applyToolToZone(selectedTool, 'bowl')
              setSelectedTool(null)
            }
          }}
          onPointerDown={(e) => {
            if (selectedTool) return
            if (round.bowl.noodles > 0 || round.bowl.broth > 0) {
              startDrag(e, 'serve_bowl', '/assets/ramen/ramen_bowl_regular.png', '端去出餐')
            }
          }}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={cancelDrag}
          onLostPointerCapture={cancelDrag}
          style={{ touchAction: 'none' }}
          className="relative flex flex-1 flex-col items-center justify-center py-1"
        >
          <RamenBowlLayer
            bowl={round.bowl}
            size={146}
            highlight={drag?.over === 'bowl' || (!!selectedTool && selectedTool !== 'raw_noodles')}
          />
          <span className="mt-1 rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] font-bold text-[#FFF8E9]">
            組裝好可拖去右邊出餐
          </span>
        </div>

        {/* Right: Shisa NPC + Serve Counter Drop Zone */}
        <div
          ref={serveRef}
          onClick={handleServe}
          className={`relative flex h-36 w-[30%] flex-col items-center justify-end rounded-2xl border-2 border-dashed pb-1.5 transition ${
            drag?.over === 'serve'
              ? 'border-[#A5D6A7] bg-emerald-400/25 scale-105'
              : 'border-white/30 bg-black/20'
          }`}
        >
          <img
            src={SHISA_POSE_IMG[shisaPose]}
            alt="獅薩"
            draggable={false}
            className="sticker-outline h-24 w-24 object-contain"
          />
          <span className="rounded-full border border-[#6B4E3D] bg-[#FFF8E9] px-2 py-0.5 text-[10px] font-black text-[#4A3728] shadow">
            出餐區 🍜
          </span>
        </div>
      </div>

      {/* ==================== BOTTOM INGREDIENT TRAY + ACTIONS (safe-b) ==================== */}
      <div className="safe-b relative z-20 shrink-0 rounded-t-3xl border-t-2 border-[#6B4E3D] bg-[#FFFDF6]/96 px-3 pt-2.5 shadow-2xl">
        {/* 7 Draggable Ingredient & Tool Tiles (touch-action: none ONLY here!) */}
        <div className="grid grid-cols-4 gap-1.5">
          {TRAY_TOOLS.map((t) => {
            const isSel = selectedTool === t.id
            const glowReady = t.id === 'strainer' && round.potState === 'cooked'
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                onPointerDown={(e) => startDrag(e, t.id, t.ghostImg, t.label)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={cancelDrag}
                onLostPointerCapture={cancelDrag}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    applyToolToZone(t.id, t.target)
                  }
                }}
                style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
                className={`flex min-h-[58px] cursor-grab flex-col items-center justify-center rounded-xl border-2 px-1 py-1 text-center transition active:scale-95 ${
                  isSel
                    ? 'border-[#D9849F] bg-[#FFF0F5] ring-2 ring-[#F8BBD0]'
                    : glowReady
                      ? 'border-[#5D9460] bg-[#E8F6E9] ring-2 ring-[#A5D6A7]'
                      : 'border-[#DFC7AE] bg-[#FFF9EE]'
                }`}
              >
                <div className="relative flex h-8 w-10 items-center justify-center">
                  {t.id === 'ladle' && (
                    <img
                      src="/assets/ramen/ramen_broth.png"
                      alt=""
                      draggable={false}
                      className="pointer-events-none absolute h-6 w-6 rounded-full object-cover opacity-85"
                    />
                  )}
                  <img
                    src={t.trayImg}
                    alt={t.label}
                    draggable={false}
                    className="pointer-events-none relative h-8 w-10 object-contain"
                  />
                </div>
                <span className="mt-0.5 text-[10px] font-black leading-none text-[#4A3728]">{t.label}</span>
              </div>
            )
          })}

          {/* Primary Alternative Serve Button (>= 44px) right in the 8th slot */}
          <button
            type="button"
            onClick={handleServe}
            className="btn-3d btn-grass flex min-h-[58px] flex-col items-center justify-center !rounded-xl !border-2 !border-b-[3px] !border-[#4C7A4F] px-1 py-1 text-[#255C2A]"
          >
            <Send size={17} />
            <span className="mt-0.5 text-[11px] font-black leading-none">出餐！</span>
          </button>
        </div>

        {/* Undo & Reset Row (>= 44px height) */}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={round.history.length === 0}
            onClick={handleUndo}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#DFC7AE] bg-[#FFF8EC] text-xs font-black text-[#5C4D44] disabled:opacity-40 active:scale-95"
          >
            <Undo2 size={14} /> 撤銷上一步
          </button>
          <button
            type="button"
            onClick={handleResetBowl}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#DFC7AE] bg-[#FFF8EC] text-xs font-black text-[#5C4D44] active:scale-95"
          >
            <RotateCcw size={14} /> 重做本碗
          </button>
        </div>
      </div>

      {/* ==================== FLOATING DRAG GHOST (pointer-events-none) ==================== */}
      {drag && (
        <div
          style={{ left: drag.x, top: drag.y }}
          className="pointer-events-none fixed z-[110] -translate-x-1/2 -translate-y-1/2"
        >
          <img src={drag.ghostImg} alt="" className="h-16 w-16 object-contain drop-shadow-xl" />
        </div>
      )}

      {/* ==================== FORMAL SHIFT SETTLEMENT MODAL ==================== */}
      {settlement && (
        <div className="fade-in safe-t safe-b fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <div className="voucher-slide-in flex max-h-[90dvh] w-full max-w-[348px] flex-col gap-3">
            <div className="reward-voucher scroll-y p-2">
              <div className="rounded-[1.1rem] border-[1.5px] border-dashed border-[#D6BA9E] px-4 py-4 text-center text-[#4A3728]">
                <img src={SHISA_POSE_IMG.serving} alt="獅薩歡呼" className="mx-auto h-20 w-20 object-contain" />
                <div className="mt-1 text-[10px] font-black tracking-[0.2em] text-[#9A7E6B]">拉麵店「郎」・打工結算</div>
                <h3 className="mt-0.5 text-xl font-black">三碗出餐完成！</h3>

                <div className="my-2.5 border-t border-dashed border-[#D6BA9E]" />

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between font-bold text-[#7A6352]">
                    <span>完成碗數</span>
                    <span className="font-black text-[#4A3728]">{settlement.completedBowls} / {BOWLS_PER_SHIFT} 碗</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#7A6352]">
                    <span>基本工資（每碗 20）</span>
                    <span className="font-black text-[#4A3728]">+{settlement.baseWage}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#2F6834]">
                    <span>三碗全完成獎勵</span>
                    <span className="font-black">+{settlement.bonusWage}</span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between rounded-xl border border-[#E8C882] bg-[#FFF4CC]/80 px-3 py-2">
                    <span className="text-sm font-black text-[#6B4E3D]">實領報酬</span>
                    <span className="text-2xl font-black text-[#B45E14]">👝 +{settlement.totalWage}</span>
                  </div>
                  <div className="pt-1 text-[11px] font-bold text-[#8C7A6B]">
                    今日剩餘正式打工次數：{Math.max(0, MAX_DAILY_RAMEN_SHIFTS - store.dailyWorkUsed)} / {MAX_DAILY_RAMEN_SHIFTS}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {MAX_DAILY_RAMEN_SHIFTS - store.dailyWorkUsed > 0 ? (
                <button
                  type="button"
                  onClick={startAnotherFormal}
                  className="btn-3d btn-grass min-h-[44px] w-full !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-sm"
                >
                  再接一份打工（剩餘 {MAX_DAILY_RAMEN_SHIFTS - store.dailyWorkUsed} 次）
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startPracticeAgain}
                  className="btn-3d btn-grass min-h-[44px] w-full !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2.5 text-sm"
                >
                  🍜 自由練習（不限次數・無工資）
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    onBackInterior()
                  }}
                  className="btn-3d btn-pink min-h-[44px] !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-xs"
                >
                  返回店內
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    onBackVillage()
                  }}
                  className="btn-3d btn-butter min-h-[44px] !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-xs"
                >
                  返回生活村
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== FREE PRACTICE COMPLETE MODAL ==================== */}
      {practiceDone && (
        <div className="fade-in safe-t safe-b fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-5 backdrop-blur-[2px]">
          <div className="voucher-slide-in reward-voucher w-full max-w-[320px] p-2">
            <div className="rounded-[1.1rem] border-[1.5px] border-dashed border-[#D6BA9E] px-5 py-5 text-center text-[#4A3728]">
              <img src={SHISA_POSE_IMG.serving} alt="獅薩" className="mx-auto h-20 w-20 object-contain" />
              <h3 className="mt-1 text-lg font-black">自由練習完成！</h3>
              <p className="mt-1 text-xs font-bold text-[#7A6352]">
                手感越來越熟練了呢！（自由練習模式不發放正式工資）
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={startPracticeAgain}
                  className="btn-3d btn-grass min-h-[44px] !rounded-2xl !border-2 !border-b-4 !border-[#4C7A4F] py-2 text-xs"
                >
                  再練習一輪
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    onBackInterior()
                  }}
                  className="btn-3d btn-butter min-h-[44px] !rounded-2xl !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-xs"
                >
                  返回店內
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
