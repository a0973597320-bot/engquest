import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { Mode, Skill } from '../types'
import { useGame } from '../store/GameContext'
import { SKILL_LABEL, buildRevengeDeck, modeLabel } from '../engine/questions'
import WrongCard, { stemText } from '../components/WrongCard'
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
    <div className="scroll-y h-full bg-rpg p-3">
      <div className="mb-2 flex items-center gap-3">
        <img src="/assets/characters/rakko.png" alt="海獺師父" className="h-14 w-14 shrink-0 rounded-full border-2 border-amber-300/60 bg-[#FFF9EE] object-contain p-1 shadow" />
        <div>
          <h2 className="text-xl font-black text-rose-300">師父特訓場</h2>
          <p className="text-xs text-slate-400">共 {entries.length} 題・還沒練熟 {todo.length} 題。特訓討伐雙倍報酬，連對 3 次自動掌握。</p>
        </div>
      </div>
      <div className="mb-3 grid gap-2">
        <button disabled={!entries.length} onClick={() => { sfx.click(); setPicker(true) }} className="rounded-2xl bg-gradient-to-r from-rose-600 to-orange-500 py-4 text-lg font-black shadow-lg disabled:opacity-40">
          ⚔️ 開始特訓討伐（雙倍報酬）
        </button>
        <button disabled={!entries.length} onClick={() => { sfx.click(); startHot() }} className="rounded-2xl bg-gradient-to-r from-fuchsia-600 to-purple-600 py-3 font-black disabled:opacity-40">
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
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-panel2/60 px-4 py-8 text-center">
            <img src="/assets/characters/rakko.png" alt="海獺師父" className="h-24 w-24 rounded-full border-2 border-amber-300/60 bg-[#FFF9EE] object-contain p-1.5 shadow" />
            <p className="text-sm font-bold text-amber-200">
              {entries.length ? '沒有符合條件的題目' : '海獺師父：「目前沒有破綻，繼續保持！」'}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
