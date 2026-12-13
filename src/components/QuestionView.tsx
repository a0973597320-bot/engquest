import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Eye } from 'lucide-react'
import type { Question } from '../types'
import { shuffle } from '../engine/questions'
import { SpeakBtns, SpeakIcon } from './Speak'
import { speak, speakDialog } from '../utils/speech'
import { sfx } from '../utils/sfx'

const SKILL_TAG: Record<string, string> = { vocab: '📖 單字', grammar: '⚙️ 文法', listening: '🎧 聽力', reading: '📄 閱讀' }

export function endPunct(answer: string) {
  const m = answer.match(/[.?!]$/)
  return m ? m[0] : ''
}

interface Props {
  q: Question
  picked: string | null
  eliminated: Set<string>
  hint: string | null
  autoSpeak: boolean
  onAnswer: (picked: string) => void
}

export default function QuestionView({ q, picked, eliminated, hint, autoSpeak, onAnswer }: Props) {
  const answered = picked !== null
  const [peek, setPeek] = useState(false)
  const [open, setOpen] = useState(true)
  const [chosen, setChosen] = useState<number[]>([])
  const cards = useMemo(() => (q.kind === 'order' ? shuffle((q.orderWords || []).map((w, i) => ({ w, i }))) : []), [q.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPeek(false)
    setOpen(true)
    setChosen([])
    if (autoSpeak && (q.speakHidden || q.vtype === 'en2zh')) {
      const t = window.setTimeout(() => {
        if (q.audio && q.audio.length > 1) speakDialog(q.audio)
        else speak(q.audio?.[0]?.text || q.speak || '')
      }, 250)
      return () => window.clearTimeout(t)
    }
  }, [q.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const hideText = q.speakHidden && !answered && !peek
  const showSpeakBtns = !!(q.speak || q.audio)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-300">{SKILL_TAG[q.skill]}</span>
        {q.mode === 'toeic' && q.audio && <span className="text-amber-300">{q.audio.length > 1 ? 'Part 3/4' : 'Part 2'}</span>}
      </div>

      {q.passage && (
        <div className="rounded-xl border border-white/10 bg-panel2/80">
          <button className="flex w-full items-center justify-between px-3 py-2 text-sm font-semibold text-amber-200" onClick={() => setOpen(!open)}>
            <span>📜 {q.passageTitle || '閱讀文章'}</span>
            {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {open && (
            <div className="space-y-2 px-3 pb-3 text-[15px] leading-relaxed">
              <p className="whitespace-pre-line">{q.passage}</p>
              {answered && q.passageZh && <p className="whitespace-pre-line border-t border-white/10 pt-2 text-sm text-slate-400">{q.passageZh}</p>}
            </div>
          )}
        </div>
      )}

      {q.audio && (
        <div className="rounded-xl border border-white/10 bg-panel2/80 p-3 text-sm">
          {hideText ? (
            <button className="flex items-center gap-1 text-slate-300 underline" onClick={() => setPeek(true)}>
              <Eye size={14} /> 偷看字幕
            </button>
          ) : (
            <div className="space-y-1">
              {q.audio.map((ln, i) => (
                <div key={i} className="flex items-start gap-2">
                  {q.audio!.length > 1 && <b className={ln.spk === 'A' ? 'text-sky-300' : 'text-pink-300'}>{ln.spk}:</b>}
                  <span className="flex-1">{ln.text}</span>
                  <SpeakIcon text={ln.text} />
                </div>
              ))}
              {answered && q.transcriptZh && <p className="border-t border-white/10 pt-1 text-slate-400">{q.transcriptZh}</p>}
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl bg-white/5 p-3">
        {q.speakHidden && q.skill === 'vocab' && !answered ? (
          <p className="text-center text-xl font-bold text-sky-200">🎧 聽音選字</p>
        ) : q.speakHidden && q.skill === 'listening' && !answered ? (
          <p className="text-[17px] font-semibold leading-snug">{q.prompt}</p>
        ) : q.skill === 'vocab' ? (
          <p className={`text-center font-black ${q.vtype === 'en2zh' ? 'text-3xl text-amber-200' : 'text-2xl text-amber-200'}`}>{q.vtype === 'listen' ? q.speak : q.prompt}</p>
        ) : (
          <p className={`${q.kind === 'order' ? 'text-lg' : 'text-[17px]'} font-semibold leading-snug whitespace-pre-line`}>
            {q.kind === 'order' ? `請排出：${q.prompt}` : q.prompt}
          </p>
        )}
        {showSpeakBtns && (
          <div className="mt-2 flex justify-center">
            <SpeakBtns text={q.speak} lines={q.audio} />
          </div>
        )}
        {hint && !answered && <p className="mt-2 rounded-lg bg-amber-400/15 p-2 text-sm text-amber-200">📜 小抄：{hint}</p>}
      </div>

      {q.kind === 'choice' && (
        <div className="grid gap-2">
          {q.options!.map((o) => {
            const gone = eliminated.has(o)
            const isAns = o === q.answer
            let cls = 'border-white/15 bg-panel2 active:bg-panel2/60'
            if (answered) cls = isAns ? 'border-emerald-400 bg-emerald-500/25' : o === picked ? 'border-rose-400 bg-rose-500/25' : 'border-white/5 bg-panel2/40 opacity-60'
            if (gone && !answered) cls = 'border-white/5 bg-panel2/30 opacity-25 line-through'
            return (
              <button
                key={o}
                disabled={answered || gone}
                onClick={() => { sfx.click(); onAnswer(o) }}
                className={`rounded-xl border-2 px-4 py-3 text-left text-[16px] font-medium transition active:scale-[.98] ${cls}`}
              >
                {o}
              </button>
            )
          })}
        </div>
      )}

      {q.kind === 'order' && (
        <div className="space-y-3">
          <div className="flex min-h-[56px] flex-wrap gap-2 rounded-xl border-2 border-dashed border-sky-400/40 bg-black/20 p-2">
            {chosen.length === 0 && <span className="m-auto text-sm text-slate-500">點下方詞卡拼出句子</span>}
            {chosen.map((ci) => (
              <button
                key={ci}
                disabled={answered}
                onClick={() => { sfx.click(); setChosen(chosen.filter((x) => x !== ci)) }}
                className="rounded-lg bg-sky-500/30 px-3 py-2 font-semibold text-sky-100 active:scale-95"
              >
                {cards[ci].w}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {cards.map((c, ci) => (
              <button
                key={ci}
                disabled={answered || chosen.includes(ci)}
                onClick={() => { sfx.click(); setChosen([...chosen, ci]) }}
                className={`rounded-lg border-2 px-3 py-2 font-semibold active:scale-95 ${chosen.includes(ci) ? 'border-white/5 bg-white/5 text-transparent' : 'border-white/20 bg-panel2'}`}
              >
                {c.w}
              </button>
            ))}
          </div>
          {!answered && (
            <button
              disabled={chosen.length === 0}
              onClick={() => onAnswer(chosen.map((ci) => cards[ci].w).join(' ') + endPunct(q.answer))}
              className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 py-3 font-bold disabled:opacity-40"
            >
              ⚔️ 攻擊！
            </button>
          )}
        </div>
      )}
    </div>
  )
}
