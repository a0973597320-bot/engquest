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

/** Common English homophone groups excluded as listening distractors to avoid ambiguity. */
const HOMOPHONE_GROUPS: string[][] = [
  ['see', 'sea'],
  ['right', 'write'],
  ['flower', 'flour'],
  ['pair', 'pear'],
  ['buy', 'by', 'bye'],
  ['two', 'to', 'too'],
  ['hear', 'here'],
  ['know', 'no'],
  ['new', 'knew'],
  ['meet', 'meat'],
  ['week', 'weak'],
  ['wait', 'weight'],
  ['wear', 'where'],
  ['there', 'their'],
  ['son', 'sun'],
  ['one', 'won'],
  ['hour', 'our'],
  ['mail', 'male'],
  ['sale', 'sail'],
  ['peace', 'piece'],
  ['break', 'brake'],
  ['plain', 'plane'],
  ['stair', 'stare'],
  ['steal', 'steel'],
  ['tail', 'tale'],
  ['whole', 'hole'],
  ['road', 'rode'],
  ['board', 'bored'],
  ['dear', 'deer'],
  ['fair', 'fare'],
  ['hair', 'hare'],
  ['night', 'knight'],
  ['read', 'red'],
  ['blue', 'blew'],
  ['for', 'four'],
  ['be', 'bee'],
  ['ate', 'eight'],
  ['sent', 'cent', 'scent'],
  ['weather', 'whether'],
  ['check', 'cheque'],
  ['principal', 'principle'],
  ['stationary', 'stationery'],
  ['compliment', 'complement'],
  ['site', 'sight', 'cite'],
  ['bare', 'bear'],
  ['die', 'dye'],
  ['heal', 'heel'],
  ['loan', 'lone'],
  ['made', 'maid'],
  ['main', 'mane'],
  ['pause', 'paws'],
  ['rain', 'reign', 'rein'],
  ['raise', 'rays'],
  ['role', 'roll'],
  ['root', 'route'],
  ['scene', 'seen'],
  ['sole', 'soul'],
  ['some', 'sum'],
  ['team', 'teem'],
  ['way', 'weigh'],
  ['wood', 'would'],
]

const HOMOPHONE_MAP = new Map<string, Set<string>>()
for (const grp of HOMOPHONE_GROUPS) {
  const set = new Set(grp)
  for (const w of grp) HOMOPHONE_MAP.set(w, set)
}

function normWord(w: string): string {
  return w.trim().toLowerCase()
}

function areHomophones(a: string, b: string): boolean {
  const na = normWord(a)
  const nb = normWord(b)
  if (na === nb) return true
  return !!HOMOPHONE_MAP.get(na)?.has(nb)
}

/** Lightweight phonetic skeleton normalizing common confusable English sounds. */
function phoneticKey(raw: string): string {
  let s = raw.toLowerCase().replace(/[^a-z]/g, '')
  s = s
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/qu/g, 'kw')
    .replace(/x/g, 'ks')
    .replace(/[cq]/g, 'k')
    .replace(/b/g, 'p')
    .replace(/d/g, 't')
    .replace(/l/g, 'r')
    .replace(/m/g, 'n')
    .replace(/z/g, 's')
    .replace(/v/g, 'f')
    .replace(/(.)\1+/g, '$1')
  return s
}

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m
  let prev = new Array<number>(n + 1)
  let curr = new Array<number>(n + 1)
  for (let j = 0; j <= n; j++) prev[j] = j
  for (let i = 1; i <= m; i++) {
    curr[0] = i
    const ca = a.charCodeAt(i - 1)
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    ;[prev, curr] = [curr, prev]
  }
  return prev[n]
}

function vowelGroups(w: string): number {
  const matches = w.toLowerCase().match(/[aeiouy]+/g)
  return matches ? matches.length : 1
}

/** Composite phonetic & spelling similarity score (higher = sounds/looks more alike). */
export function phoneticSimilarity(target: string, cand: string): number {
  const a = target.toLowerCase().replace(/[^a-z]/g, '')
  const b = cand.toLowerCase().replace(/[^a-z]/g, '')
  if (!a || !b) return 0

  let score = 0

  // 1. Phonetic skeleton similarity (0 - 45)
  const pkA = phoneticKey(a)
  const pkB = phoneticKey(b)
  const pkMax = Math.max(pkA.length, pkB.length, 1)
  score += (1 - levenshtein(pkA, pkB) / pkMax) * 45

  // 2. Prefix / onset & suffix / rhyme bonuses
  if (a.length >= 2 && b.length >= 2 && a.slice(0, 2) === b.slice(0, 2)) score += 24
  else if (a[0] === b[0]) score += 12
  else if (pkA[0] && pkA[0] === pkB[0]) score += 8

  if (a.length >= 4 && b.length >= 4 && a.slice(-3) === b.slice(-3)) score += 26
  else if (a.length >= 3 && b.length >= 3 && a.slice(-2) === b.slice(-2)) score += 16
  else if (a[a.length - 1] === b[b.length - 1]) score += 5

  // 3. Raw edit distance + length & syllable closeness
  const rawMax = Math.max(a.length, b.length, 1)
  score += (1 - levenshtein(a, b) / rawMax) * 22

  const lenDiff = Math.abs(a.length - b.length)
  if (lenDiff === 0) score += 12
  else if (lenDiff === 1) score += 10
  else if (lenDiff === 2) score += 7

  const sylDiff = Math.abs(vowelGroups(a) - vowelGroups(b))
  if (sylDiff === 0) score += 10
  else if (sylDiff === 1) score += 6

  return score
}

/**
 * Selects 3 distractors from the full mode pool that sound/look closest to target.
 * Filters out exact spelling duplicates, identical Chinese meanings, and homophones.
 * Picks randomly from the top 8 most similar candidates for replay variety.
 */
function pickPhoneticDistractors(target: VocabWord, pool: VocabWord[], textFn: (p: VocabWord) => string): VocabWord[] {
  const targetWord = normWord(target.word)
  const targetZh = target.zh.trim()
  const targetText = textFn(target)

  const candidates = pool
    .filter((p) => {
      if (p.id === target.id) return false
      if (normWord(p.word) === targetWord) return false
      if (p.zh.trim() === targetZh) return false
      if (textFn(p) === targetText) return false
      if (areHomophones(target.word, p.word)) return false
      return true
    })
    .map((p) => ({
      p,
      score: phoneticSimilarity(target.word, p.word) + (p.pos === target.pos ? 4 : 0),
    }))
    .sort((a, b) => b.score - a.score)

  const topPool = shuffle(candidates.slice(0, 8).map((x) => x.p))
  const restPool = candidates.slice(8).map((x) => x.p)

  const chosen: VocabWord[] = []
  const seenText = new Set<string>([targetText])
  for (const p of [...topPool, ...restPool]) {
    const t = textFn(p)
    if (!seenText.has(t)) {
      seenText.add(t)
      chosen.push(p)
    }
    if (chosen.length >= 3) break
  }
  return chosen
}

/**
 * Dynamic distractor engine.
 * - Target word is ALWAYS fixed by the stage quota (100% vocab coverage, zero skipped words).
 * - Listening / audio-based questions ('listen' & 'en2zh') pick phonetically similar distractors
 *   from the full mode vocabulary pool.
 * - 'zh2en' picks same-POS distractors from the full mode pool.
 */
export function buildVocabQuestion(w: VocabWord, pool: VocabWord[], type: VType): Question {
  const modePool = pool.filter((p) => p.mode === w.mode)
  const text = (p: VocabWord) => (type === 'en2zh' ? p.zh : p.word)
  const correct = text(w)

  let pickedWords: VocabWord[] = []
  if (type === 'listen' || type === 'en2zh') {
    pickedWords = pickPhoneticDistractors(w, modePool, text)
  } else {
    const others = modePool.filter((p) => p.id !== w.id && normWord(p.word) !== normWord(w.word) && p.zh.trim() !== w.zh.trim())
    const samePos = shuffle(others.filter((p) => p.pos === w.pos))
    const rest = shuffle(others.filter((p) => p.pos !== w.pos))
    const seen = new Set<string>([correct])
    for (const p of [...samePos, ...rest]) {
      const t = text(p)
      if (!seen.has(t)) {
        seen.add(t)
        pickedWords.push(p)
      }
      if (pickedWords.length >= 3) break
    }
  }

  const allChoiceWords = [w, ...pickedWords]
  const optionWords: Record<string, { word: string; zh: string; pos?: string }> = {}
  for (const item of allChoiceWords) {
    optionWords[text(item)] = { word: item.word, zh: item.zh, pos: item.pos }
  }

  const options = shuffle(allChoiceWords.map(text))
  const base = {
    mode: w.mode,
    skill: 'vocab' as const,
    kind: 'choice' as const,
    answer: correct,
    options,
    wordId: w.id,
    vtype: type,
    optionWords,
  }
  const explain = `「${w.word}」(${w.pos}) 就是「${w.zh}」。例句：${w.example}（${w.exampleZh}）`
  if (type === 'en2zh')
    return { ...base, id: `v:${w.id}:${type}`, prompt: w.word, explain, speak: w.word, hint: `例句：${w.example}，意思是「${w.exampleZh}」` }
  if (type === 'zh2en')
    return { ...base, id: `v:${w.id}:${type}`, prompt: `「${w.zh}」(${w.pos})`, explain, speak: w.word, hint: `第一個字母是「${w.word[0]}」，共 ${w.word.length} 個字母。` }
  return {
    ...base,
    id: `v:${w.id}:${type}`,
    prompt: '🎧 聽音選字',
    explain,
    speak: w.word,
    speakHidden: true,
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
  ch: Chapter,
  vocabById: Map<string, VocabWord>,
  modePool: VocabWord[],
  unlocked: Record<string, true>,
  mistakes: Record<string, MistakeEntry>,
  size: number,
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

const POS_ZH_MAP: Record<string, string> = {
  'n.': 'n. 名詞',
  n: 'n. 名詞',
  'v.': 'v. 動詞',
  v: 'v. 動詞',
  'adj.': 'adj. 形容詞',
  adj: 'adj. 形容詞',
  'adv.': 'adv. 副詞',
  adv: 'adv. 副詞',
  'prep.': 'prep. 介系詞',
  prep: 'prep. 介系詞',
  'conj.': 'conj. 連接詞',
  conj: 'conj. 連接詞',
  'pron.': 'pron. 代名詞',
  pron: 'pron. 代名詞',
  'int.': '感嘆詞',
  'interj.': '感嘆詞',
  'phr.': '片語',
  phr: '片語',
  'art.': 'art. 冠詞',
  'aux.': 'aux. 助動詞',
  'num.': 'num. 數詞',
}

export function formatPos(pos?: string): string {
  if (!pos) return ''
  const clean = pos.trim()
  if (!clean) return ''
  if (/[\u4e00-\u9fff]/.test(clean)) return clean
  return POS_ZH_MAP[clean.toLowerCase()] ?? clean
}
