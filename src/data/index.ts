import type { Chapter, Mode, VocabWord } from '../types'
import { noobVocab } from './vocab/noob'
import { noobBatch2 } from './vocab/noob_batch2'
import { noobBatch3 } from './vocab/noob_batch3'
import { toeicVocab } from './vocab/toeic'
import { toeicBatch2 } from './vocab/toeic_batch2'
import { toeicBatch3 } from './vocab/toeic_batch3'
import { noob1 } from './chapters/noob1'
import { noob2 } from './chapters/noob2'
import { noob3 } from './chapters/noob3'
import { toeic1 } from './chapters/toeic1'
import { toeic2 } from './chapters/toeic2'
import { buildChapterFrom30, buildChaptersFromVocab } from './chapterBuilder'

// Append-only built-in vocab (n1..n420, t1..t240)
export const builtinVocab: VocabWord[] = [
  ...noobVocab,
  ...noobBatch2,
  ...noobBatch3,
  ...toeicVocab,
  ...toeicBatch2,
  ...toeicBatch3,
]

// Append-only built-in chapters: existing noob1..10 & toeic1..6 untouched, followed by batch3 chapters
const noobAutoChapters = buildChaptersFromVocab('noob', [...noobBatch2, ...noobBatch3])
const toeicAutoChapters = buildChaptersFromVocab('toeic', [...toeicBatch2, ...toeicBatch3])

export const builtinChapters: Chapter[] = [
  noob1,
  noob2,
  noob3,
  ...noobAutoChapters,
  toeic1,
  toeic2,
  ...toeicAutoChapters,
]

export interface Content {
  vocab: VocabWord[]
  vocabById: Map<string, VocabWord>
  chapters: Chapter[]
  byMode: (m: Mode) => { vocab: VocabWord[]; chapters: Chapter[] }
}

export function buildContent(customVocab: VocabWord[], customChapters: Chapter[]): Content {
  const seen = new Set(builtinVocab.map((v) => v.id))
  const vocab = [...builtinVocab, ...customVocab.filter((v) => !seen.has(v.id))]
  const vocabById = new Map(vocab.map((v) => [v.id, v]))
  const cs = new Map<string, Chapter>()
  builtinChapters.forEach((c) => cs.set(c.id, c))
  customChapters.forEach((c) => cs.set(c.id, c))
  const chapters = [...cs.values()].sort((a, b) => (a.mode === b.mode ? a.index - b.index : a.mode === 'noob' ? -1 : 1))
  return {
    vocab,
    vocabById,
    chapters,
    byMode: (m) => ({ vocab: vocab.filter((v) => v.mode === m), chapters: chapters.filter((c) => c.mode === m) }),
  }
}

/** Auto-generate chapters from every full 30 words that don't yet belong to a chapter (for CSV/JSON imports). */
export function autoGenerateChapters(mode: Mode, vocabOfMode: VocabWord[], existing: Chapter[]): { vocab: VocabWord[]; chapters: Chapter[] } {
  const ordered = [...vocabOfMode].sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))
  const used = new Set(existing.filter((c) => c.mode === mode).flatMap((c) => c.wordIds))
  const free = ordered.filter((v) => !used.has(v.id))
  let idx = existing.filter((c) => c.mode === mode).reduce((m, c) => Math.max(m, c.index), 0)
  const chapters: Chapter[] = []
  const reassigned = new Map<string, VocabWord>()
  for (let i = 0; i + 30 <= free.length; i += 30) {
    idx += 1
    const slice = free.slice(i, i + 30).map((w, k) => ({
      ...w,
      chapter: idx,
      stage: [1, 2, 4][Math.floor(k / 10)],
    }))
    slice.forEach((w) => reassigned.set(w.id, w))
    chapters.push({ ...buildChapterFrom30(mode, idx, slice), generated: true })
  }
  return { vocab: [...reassigned.values()], chapters }
}
