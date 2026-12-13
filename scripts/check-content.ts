// Strict content validation: npm.cmd run validate
import { builtinChapters, builtinVocab } from '../src/data'

let bad = 0
const err = (m: string) => {
  bad++
  console.error('✗', m)
}

// 1. Global unique vocab ID + required fields + strict per-mode duplicate word check
const vocabById = new Map<string, (typeof builtinVocab)[number]>()
const seenWordByMode: Record<'noob' | 'toeic', Map<string, string>> = {
  noob: new Map(),
  toeic: new Map(),
}
const counts = { noob: 0, toeic: 0 }

for (const v of builtinVocab) {
  counts[v.mode]++
  if (vocabById.has(v.id)) err(`Duplicate vocab id: ${v.id}`)
  vocabById.set(v.id, v)

  const required = ['id', 'word', 'pos', 'zh', 'example', 'exampleZh', 'mode'] as const
  for (const k of required) {
    if (!v[k] || !String(v[k]).trim()) err(`Vocab ${v.id} missing required field: ${k}`)
  }
  if (!Number.isInteger(v.chapter) || v.chapter < 1) err(`Vocab ${v.id} invalid chapter: ${v.chapter}`)
  if (![1, 2, 4].includes(v.stage)) err(`Vocab ${v.id} invalid stage: ${v.stage}`)

  const norm = v.word.trim().toLowerCase()
  const prev = seenWordByMode[v.mode].get(norm)
  if (prev) {
    err(`Duplicate word in mode [${v.mode}]: "${v.word}" (at ${v.id} ch${v.chapter}, already exists at ${prev})`)
  } else {
    seenWordByMode[v.mode].set(norm, `${v.id} ch${v.chapter}`)
  }
}

// 2. Global unique chapter ID + stage ID + per-chapter 30 words / 10-10-10 stage quota
const seenChIds = new Set<string>()
const seenStageIds = new Set<string>()
const seenQIds = new Set<string>()
let qTotal = 0

for (const c of builtinChapters) {
  if (seenChIds.has(c.id)) err(`Duplicate chapter id: ${c.id}`)
  seenChIds.add(c.id)

  for (const s of [1, 2, 3, 4, 5]) {
    const sid = `${c.id}:s${s}`
    if (seenStageIds.has(sid)) err(`Duplicate stage id: ${sid}`)
    seenStageIds.add(sid)
  }

  if (c.wordIds.length !== 30) err(`Chapter ${c.id} wordIds length is ${c.wordIds.length}, expected 30`)
  const uniqueInCh = new Set(c.wordIds)
  if (uniqueInCh.size !== c.wordIds.length) err(`Chapter ${c.id} has duplicate wordIds inside chapter`)

  const stageCounts: Record<number, number> = { 1: 0, 2: 0, 4: 0 }
  for (const wid of c.wordIds) {
    const w = vocabById.get(wid)
    if (!w) {
      err(`Chapter ${c.id} references missing vocab id: ${wid}`)
    } else {
      if (w.mode !== c.mode) err(`Chapter ${c.id} references wrong-mode vocab ${wid} (${w.mode})`)
      stageCounts[w.stage] = (stageCounts[w.stage] || 0) + 1
    }
  }
  if (stageCounts[1] !== 10 || stageCounts[2] !== 10 || stageCounts[4] !== 10) {
    err(`Chapter ${c.id} stage quota mismatch: s1=${stageCounts[1]}, s2=${stageCounts[2]}, s4=${stageCounts[4]} (expected 10/10/10)`)
  }

  for (const q of c.questions) {
    qTotal++
    if (seenQIds.has(q.id)) err(`Duplicate question id: ${q.id}`)
    seenQIds.add(q.id)
    if (q.kind === 'choice') {
      if (!q.options?.includes(q.answer)) err(`${q.id} answer not in options: ${q.answer}`)
      if (new Set(q.options).size !== q.options?.length) err(`${q.id} duplicate options`)
    } else {
      const words = q.answer.replace(/[.?!]$/, '').split(' ')
      const pool = [...(q.orderWords || [])]
      for (const w of words) {
        const i = pool.indexOf(w)
        if (i < 0) err(`${q.id} order word missing: ${w}`)
        else pool.splice(i, 1)
      }
    }
  }
}

const noobCh = builtinChapters.filter((c) => c.mode === 'noob').length
const toeicCh = builtinChapters.filter((c) => c.mode === 'toeic').length
console.log(`Vocab total: ${builtinVocab.length} (noob: ${counts.noob}, toeic: ${counts.toeic})`)
console.log(`Chapters total: ${builtinChapters.length} (noob: ${noobCh}, toeic: ${toeicCh})`)
console.log(`Boss/mixed questions total: ${qTotal}`)
console.log(bad ? `FAILED with ${bad} error(s)` : 'ALL VALIDATIONS PASSED (0 duplicates, 100% quota OK)')
process.exit(bad ? 1 : 0)
