import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react'
import type { Mode, Skill } from '../types'
import { useGame } from '../store/GameContext'
import { SKILL_LABEL, buildRevengeDeck, modeLabel } from '../engine/questions'
import WrongCard, { stemText } from '../components/WrongCard'
import { TutorialModalGuide } from '../components/TutorialOverlay'
import { SCENE_GUIDES } from '../data/tutorialGuides'
import { setTutorialStatus, shouldAutoStartTutorial } from '../utils/tutorialStore'
import { sfx } from '../utils/sfx'
import type { BattleConfig } from './BattleScreen'

export default function MistakesScreen({ onStart }: { onStart: (c: BattleConfig) => void }) {
  const g = useGame()
  const entries = Object.values(g.save.mistakes)
  const [status, setStatus] = useState<'all' | 'todo'>('all')
  const [sort, setSort] = useState<'recent' | 'count'>('recent')
  const [mode, setMode] = useState<Mode | 'all'>('all')
  const [skill, setSkill] = useState<Skill | 'all'>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [picker, setPicker] = useState(false)
  const [showGuide, setShowGuide] = useState(() => shouldAutoStartTutorial(g.profileId, 'mistakes'))

  const list = useMemo(() => {
    let l = entries.filter((e) => (status === 'todo' ? !e.mastered : true) && (mode === 'all' || e.q.mode === mode) && (skill === 'all' || e.q.skill === skill))
    l = [...l].sort((a, b) => (sort === 'count' ? b.wrongCount - a.wrongCount : b.lastWrongAt - a.lastWrongAt))
    return l
  }, [entries, status, sort, mode, skill])

  const todo = entries.filter((e) => !e.mastered)
  const start = (count: number | 'all') => {
    const pool = todo.length ? todo : entries
    const deck = buildRevengeDeck(pool, count, false)
    if (!deck.length) return
    setPicker(false)
    onStart({ type: 'revenge', deck, label: '師父特訓討伐' })
  }
  const startHot = () => {
    const pool = (todo.length ? todo : entries).filter((e) => e.wrongCount >= 1)
    const deck = buildRevengeDeck(pool, 10, true)
    if (!deck.length) return
    onStart({ type: 'revenge', deck, label: '高頻弱點集中特訓' })
  }

  const chip = (a: boolean) => `rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap ${a ? 'bg-amber-400 text-black' : 'bg-white/10 text-slate-300'}`

  return (
    <div className="scroll-y safe-t h-full bg-rpg px-3 pb-6">
      <div className="card-paper mb-3 flex items-center gap-3 p-3">
        <span className="avatar-cream flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden p-1">
          <img src="/assets/characters/rakko.png" alt="海獺師父" className="h-full w-full object-contain" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black text-ink">師父特訓場</h2>
            <button
              type="button"
              aria-label="特訓場導覽"
              onClick={() => {
                sfx.click()
                setShowGuide(true)
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#6B4E3D]/60 bg-[#FFFDF6] text-[#5C4D44] active:scale-95"
            >
              <HelpCircle size={16} />
            </button>
          </div>
          <p className="text-xs font-bold text-ink2">共 {entries.length} 題・還沒練熟 {todo.length} 題。特訓討伐雙倍報酬，連對 3 次自動掌握。</p>
        </div>
      </div>

      {showGuide && (
        <TutorialModalGuide
          title={SCENE_GUIDES.mistakes.title}
          steps={SCENE_GUIDES.mistakes.steps}
          onComplete={() => {
            setTutorialStatus(g.profileId, 'mistakes', 'completed')
            setShowGuide(false)
          }}
          onSkip={() => {
            setTutorialStatus(g.profileId, 'mistakes', 'skipped')
            setShowGuide(false)
          }}
        />
      )}
      <div className="mb-3 grid gap-2.5">
        <button disabled={!entries.length} onClick={() => { sfx.click(); setPicker(true) }} className="btn-3d btn-pink py-3.5 text-base shadow">
          ⚔️ 開始特訓討伐（雙倍報酬）
        </button>
        <button disabled={!entries.length} onClick={() => { sfx.click(); startHot() }} className="btn-3d btn-butter py-3 text-sm">
          🎯 集中特訓高頻弱點
        </button>
      </div>

      {picker && (
        <div className="fade-in mb-3 rounded-2xl border border-amber-300/50 bg-panel p-3">
          <p className="mb-2 text-center font-bold">要挑戰幾題？</p>
          <div className="grid grid-cols-3 gap-2">
            {([5, 10, 'all'] as const).map((n) => (
              <button key={n} onClick={() => start(n)} className="rounded-xl bg-amber-400 py-3 font-black text-black">{n === 'all' ? '全部' : `${n} 題`}</button>
            ))}
          </div>
          <button onClick={() => setPicker(false)} className="mt-2 w-full text-sm text-slate-400">取消</button>
        </div>
      )}

      <div className="mb-3 space-y-2">
        <div className="flex flex-wrap gap-1.5">
          <button className={chip(status === 'all')} onClick={() => setStatus('all')}>全部</button>
          <button className={chip(status === 'todo')} onClick={() => setStatus('todo')}>還沒練熟</button>
          <button className={chip(sort === 'count')} onClick={() => setSort(sort === 'count' ? 'recent' : 'count')}>依錯誤次數排序</button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'noob', 'toeic'] as const).map((m) => <button key={m} className={chip(mode === m)} onClick={() => setMode(m)}>{m === 'all' ? '所有模式' : modeLabel(m)}</button>)}
          {(['all', 'vocab', 'grammar', 'listening', 'reading'] as const).map((s) => <button key={s} className={chip(skill === s)} onClick={() => setSkill(s)}>{s === 'all' ? '所有技能' : SKILL_LABEL[s]}</button>)}
        </div>
      </div>

      <div className="space-y-2 pb-4">
        {list.map((e) => (
          <div key={e.q.id} className="rounded-xl border border-white/10 bg-panel2">
            <button className="flex w-full items-center gap-2 p-3 text-left" onClick={() => setOpen(open === e.q.id ? null : e.q.id)}>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap gap-1 text-[10px]">
                  <span className="rounded bg-white/10 px-1.5 py-0.5">{modeLabel(e.q.mode)}</span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5">{SKILL_LABEL[e.q.skill]}</span>
                  <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-rose-200">錯 {e.wrongCount} 次</span>
                  <span className={`rounded px-1.5 py-0.5 ${e.mastered ? 'bg-emerald-500/30 text-emerald-200' : 'bg-amber-500/30 text-amber-200'}`}>{e.mastered ? '✅ 已掌握' : `練習中 ${e.streak}/3`}</span>
                </div>
                <div className="truncate text-sm font-semibold">{stemText(e.q)}</div>
                <div className="text-[10px] text-slate-500">最後答錯：{new Date(e.lastWrongAt).toLocaleString()}</div>
              </div>
              {open === e.q.id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            {open === e.q.id && (
              <div className="space-y-2 px-3 pb-3">
                <WrongCard q={e.q} picked={e.lastPicked} />
                <button onClick={() => g.setMastered(e.q.id, !e.mastered)} className="w-full rounded-lg bg-white/10 py-2 text-sm font-bold">
                  {e.mastered ? '↩️ 取消掌握（重新練習）' : '✅ 手動標記為已掌握'}
                </button>
              </div>
            )}
          </div>
        ))}
        {list.length === 0 && (
          <div className="card-paper flex flex-col items-center gap-2.5 px-4 py-8 text-center">
            <span className="avatar-cream flex h-24 w-24 items-center justify-center overflow-hidden p-1.5">
              <img src="/assets/characters/rakko.png" alt="海獺師父" className="h-full w-full object-contain" />
            </span>
            <p className="text-sm font-black text-ink">
              {entries.length ? '沒有符合條件的題目' : '海獺師父：「目前沒有破綻，繼續保持！」'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
