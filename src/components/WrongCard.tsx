import type { Question } from '../types'
import { SpeakBtns } from './Speak'
import { fullSentence } from '../engine/questions'

export function stemText(q: Question): string {
  if (q.skill === 'vocab') {
    if (q.vtype === 'en2zh') return `「${q.speak}」是什麼意思？`
    if (q.vtype === 'zh2en') return `${q.prompt} 的英文是？`
    return `🎧 聽音選字（${q.speak}）`
  }
  if (q.skill === 'listening') return `🎧 ${q.prompt}`
  if (q.kind === 'order') return `排列句子：${q.prompt}`
  return q.prompt
}

export default function WrongCard({ q, picked }: { q: Question; picked?: string }) {
  const full = fullSentence(q)
  return (
    <div className="space-y-2 rounded-xl border border-rose-400/30 bg-rose-950/30 p-3 text-sm">
      <p className="font-semibold text-slate-100">{stemText(q)}</p>
      {q.audio && (
        <p className="rounded bg-black/20 p-2 text-slate-300">
          {q.audio.map((l) => `${q.audio!.length > 1 ? l.spk + ': ' : ''}${l.text}`).join('  ')}
          {q.transcriptZh && <span className="mt-1 block text-slate-500">{q.transcriptZh}</span>}
        </p>
      )}
      {picked !== undefined && (
        <p>
          你誤選的答案：<span className="font-bold text-rose-400">{picked || '（未作答）'}</span>
        </p>
      )}
      <p>
        正確答案：<span className="font-bold text-emerald-400">{q.answer}</span>
      </p>
      <p className="rounded-lg bg-white/5 p-2 text-slate-200">💡 {q.explain}</p>
      <SpeakBtns text={q.speak || full} lines={q.audio} compact />
    </div>
  )
}
