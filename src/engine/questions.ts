import type { Chapter, MistakeEntry, Mode, Question, VocabWord } from '../types'

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export type VType = 'zh2en' | 'en2zh' | 'listen'
export const VTYPES: VType[] = ['en2zh', 'zh2en', 'listen']

/** Dynamic distractor engine: 3 same-POS wrong options + shuffle. Target word is always given by the stage. */
export function buildVocabQuestion(w: VocabWord, pool: VocabWord[], type: VType): Question {
  const others = pool.filter((p) => p.id !== w.id && p.mode === w.mode)
  const samePos = shuffle(others.filter((p) => p.pos === w.pos))
  const rest = shuffle(others.filter((p) => p.pos !== w.pos))
  const text = (p: VocabWord) => (type === 'en2zh' ? p.zh : p.word)
  const correct = text(w)
  const picked: string[] = []
  for (const p of [...samePos, ...rest]) {
    const t = text(p)
    if (t !== correct && !picked.includes(t)) picked.push(t)
    if (picked.length >= 3) break
  }
  const options = shuffle([correct, ...picked])
  const base = { mode: w.mode, skill: 'vocab' as const, kind: 'choice' as const, answer: correct, options, wordId: w.id, vtype: type }
  const explain = `「${w.word}」(${w.pos}) 就是「${w.zh}」。例句：${w.example}（${w.exampleZh}）`
  if (type === 'en2zh')
    return { ...base, id: `v:${w.id}:${type}`, prompt: w.word, explain, speak: w.word, hint: `例句：${w.example}，意思是「${w.exampleZh}」` }
  if (type === 'zh2en')
    return { ...base, id: `v:${w.id}:${type}`, prompt: `「${w.zh}」(${w.pos})`, explain, speak: w.word, hint: `第一個字母是「${w.word[0]}」，共 ${w.word.length} 個字母。` }
  return {
    ...base, id: `v:${w.id}:${type}`, prompt: '🎧 聽音選字', explain, speak: w.word, speakHidden: true,
    hint: `中文意思是「${w.zh}」，第一個字母是「${w.word[0]}」。`,
  }
}

export function fullSentence(q: Question): string {
  if (q.skill === 'vocab') return q.speak || ''
  if (q.kind === 'order') return q.answer
  if (q.skill === 'grammar') return q.prompt.replace(/_{2,}/g, q.answer)
  return ''
}

export function weaknessOf(q: Question, mistakes: Record<string, MistakeEntry>): number {
  const e = mistakes[q.id]
  let s = e && !e.mastered ? e.wrongCount * 2 + 3 : e ? 1 : 0
  if (q.wordId) {
    for (const t of ['zh2en', 'en2zh', 'listen']) {
      const m = mistakes[`v:${q.wordId}:${t}`]
      if (m) s = Math.max(s, m.mastered ? 1 : m.wrongCount * 2 + 3)
    }
  }
  return s
}

/** Boss deck: pool = chapter's learned words + chapter hand-made questions; weakest first. */
export function buildBossDeck(
  ch: Chapter, vocabById: Map<string, VocabWord>, modePool: VocabWord[], unlocked: Record<string, true>,
  mistakes: Record<string, MistakeEntry>, size: number,
): { deck: Question[]; refill: () => Question[] } {
  let words = ch.wordIds.map((id) => vocabById.get(id)).filter((w): w is VocabWord => !!w)
  const learned = words.filter((w) => unlocked[w.id])
  if (learned.length >= 5) words = learned
  const make = (): Question[] => {
    const vq = words.map((w) => buildVocabQuestion(w, modePool, VTYPES[Math.floor(Math.random() * 3)]))
    return [...vq, ...ch.questions]
  }
  const pool = make()
  const scored = shuffle(pool).map((q) => ({ q, s: weaknessOf(q, mistakes) + Math.random() * 0.5 }))
  scored.sort((a, b) => b.s - a.s)
  // keep some balance: guarantee skill variety by interleaving
  const deck = scored.slice(0, size).map((x) => x.q)
  return { deck: shuffle(deck), refill: () => shuffle(make()) }
}

export function reshuffleOptions(q: Question): Question {
  return q.kind === 'choice' && q.options ? { ...q, options: shuffle(q.options) } : q
}

export function buildRevengeDeck(entries: MistakeEntry[], count: number | 'all', hotOnly: boolean): Question[] {
  let list = entries.filter((e) => hotOnly || true)
  if (hotOnly) list = [...list].sort((a, b) => b.wrongCount - a.wrongCount).slice(0, Math.max(5, Math.min(10, list.length)))
  else list = shuffle(list)
  if (count !== 'all' && !hotOnly) list = list.slice(0, count)
  return list.map((e) => reshuffleOptions(e.q))
}

export function isCorrect(q: Question, picked: string): boolean {
  return picked.trim() === q.answer.trim()
}

export function modeLabel(m: Mode) {
  return m === 'noob' ? '🌿 日常討伐篇' : '📋 除草檢定＆特級委託'
}
export const SKILL_LABEL: Record<string, string> = { vocab: '單字', grammar: '文法', listening: '聽力', reading: '閱讀' }
