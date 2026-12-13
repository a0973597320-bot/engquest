import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Eye } from 'lucide-react'
import type { Question } from '../types'
import { shuffle } from '../engine/questions'
import { SpeakBtns, SpeakIcon } from './Speak'
import { speak, speakDialog } from '../utils/speech'
import { sfx } from '../utils/sfx'

const SKILL_TAG: Record<string, string> = { vocab: '📖 單字', grammar: '⚙️ 文法', listening: '🎧 聽力', reading: '📄 閱讀' }
const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F']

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
    <div className="space-y-2.5">
      {/* Compact skill tag row */}
      <div className="flex items-center justify-between text-[11px]">
        <span className="chip">{SKILL_TAG[q.skill]}</span>
        {q.mode === 'toeic' && q.audio && <span className="font-bold text-ink2">{q.audio.length > 1 ? 'Part 3/4' : 'Part 2'}</span>}
      </div>

      {q.passage && (
        <div className="rounded-xl border border-white/15 bg-panel2/80">
          <button className="flex w-full items-center justify-between px-3 py-2 text-sm font-black text-ink" onClick={() => setOpen(!open)}>
            <span>📜 {q.passageTitle || '閱讀文章'}</span>
            {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {open && (
            <div className="space-y-2 px-3 pb-3 text-[15px] leading-relaxed text-ink">
              <p className="whitespace-pre-line">{q.passage}</p>
              {answered && q.passageZh && <p className="whitespace-pre-line border-t border-white/10 pt-2 text-xs font-bold text-ink2">{q.passageZh}</p>}
            </div>
          )}
        </div>
      )}

      {q.audio && (
        <div className="rounded-xl border border-white/15 bg-panel2/80 p-3 text-sm text-ink">
          {hideText ? (
            <button className="flex items-center gap-1 font-bold text-ink2 underline" onClick={() => setPeek(true)}>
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
              {answered && q.transcriptZh && <p className="border-t border-white/10 pt-1 text-xs font-bold text-ink2">{q.transcriptZh}</p>}
            </div>
          )}
        </div>
      )}

      {/* Slimmed-down prompt: no heavy outer card box, crisp large cocoa text */}
      <div className="px-1 py-1">
        {q.speakHidden && q.skill === 'vocab' && !answered ? (
          <p className="text-center text-2xl font-black text-ink">🎧 聽音選字</p>
        ) : q.speakHidden && q.skill === 'listening' && !answered ? (
          <p className="text-center text-[18px] font-black leading-snug text-ink">{q.prompt}</p>
        ) : q.skill === 'vocab' ? (
          <p className={`text-center font-black tracking-tight text-ink ${q.vtype === 'en2zh' ? 'text-[32px] leading-tight' : 'text-2xl leading-snug'}`}>
            {q.vtype === 'listen' ? q.speak : q.prompt}
          </p>
        ) : (
          <p className={`${q.kind === 'order' ? 'text-lg' : 'text-[18px]'} whitespace-pre-line font-black leading-snug text-ink`}>
            {q.kind === 'order' ? `請排出：${q.prompt}` : q.prompt}
          </p>
        )}

        {showSpeakBtns && (
          <div className="mt-2 flex justify-center">
            <SpeakBtns text={q.speak} lines={q.audio} />
          </div>
        )}

        {hint && !answered && (
          <p className="mt-2 rounded-xl border border-amber-300/60 bg-amber-400/15 px-3 py-1.5 text-xs font-bold text-ink">
            📜 小八筆記：{hint}
          </p>
        )}
      </div>

      {/* Choice options with crisp A/B/C/D rounded badges */}
      {q.kind === 'choice' && (
        <div className="grid gap-2">
          {q.options!.map((o, idx) => {
            const gone = eliminated.has(o)
            const isAns = o === q.answer
            const isPickedWrong = answered && !isAns && o === picked
            let cls = 'opt-card'
            let badgeCls = 'border border-white/15 bg-amber-400/15 text-ink2'
            if (answered) {
              if (isAns) {
                cls = 'opt-card opt-card-correct answer-correct'
                badgeCls = 'bg-[#6BAA6E] text-white'
              } else if (isPickedWrong) {
                cls = 'opt-card opt-card-wrong answer-wrong'
                badgeCls = 'bg-[#D97A96] text-white'
              } else {
                cls = 'opt-card opacity-45'
              }
            }
            if (gone && !answered) cls = 'opt-card opacity-25 line-through'
            return (
              <button
                key={o}
                disabled={answered || gone}
                onClick={() => {
                  sfx.click()
                  onAnswer(o)
                }}
                className={`flex items-center gap-3 px-3.5 py-3 text-left text-[15px] font-bold ${cls}`}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${badgeCls}`}>
                  {OPTION_LABELS[idx] ?? idx + 1}
                </span>
                <span className="flex-1 leading-snug">{o}</span>
              </button>
            )
          })}
        </div>
      )}

      {q.kind === 'order' && (
        <div className="space-y-2.5">
          <div className="flex min-h-[54px] flex-wrap gap-2 rounded-xl border-2 border-dashed border-sky-400/40 bg-black/20 p-2">
            {chosen.length === 0 && <span className="m-auto text-sm text-ink2">點下方詞卡拼出句子</span>}
            {chosen.map((ci) => (
              <button
                key={ci}
                disabled={answered}
                onClick={() => {
                  sfx.click()
                  setChosen(chosen.filter((x) => x !== ci))
                }}
                className="rounded-lg bg-sky-500/30 px-3 py-1.5 font-bold text-ink active:scale-95"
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
                onClick={() => {
                  sfx.click()
                  setChosen([...chosen, ci])
                }}
                className={`rounded-lg border-2 px-3 py-1.5 font-bold active:scale-95 ${chosen.includes(ci) ? 'border-white/5 bg-white/5 text-transparent' : 'border-white/20 bg-panel2 text-ink'}`}
              >
                {c.w}
              </button>
            ))}
          </div>
          {!answered && (
            <button
              disabled={chosen.length === 0}
              onClick={() => onAnswer(chosen.map((ci) => cards[ci].w).join(' ') + endPunct(q.answer))}
              className="btn-3d btn-sky w-full py-3 text-base"
            >
              ✨ 送出討伐！
            </button>
          )}
        </div>
      )}
    </div>
  )
}
