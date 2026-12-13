import type { Chapter, Mode, Question, VocabWord } from '../types'
import { builtinVocab } from '../data'

export interface ParseResult<T> {
  ok: T[]
  errors: string[]
}

function parseCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') q = false
      else cur += ch
    } else if (ch === '"') q = true
    else if (ch === ',') {
      out.push(cur)
      cur = ''
    } else cur += ch
  }
  out.push(cur)
  return out.map((s) => s.trim())
}

type Row = { word: string; pos: string; zh: string; example: string; exampleZh: string }

export function parseVocabText(text: string, fileName: string): ParseResult<Row> {
  const errors: string[] = []
  const rows: Row[] = []
  const t = text.replace(/^\uFEFF/, '').trim()
  if (!t) return { ok: [], errors: ['檔案是空的'] }
  const check = (o: Partial<Row>, label: string) => {
    if (!o.word || !/^[A-Za-z][A-Za-z' -]*$/.test(o.word)) return errors.push(`${label}：單字格式不正確（只能含英文字母）`)
    if (!o.zh) return errors.push(`${label}：缺少中文 zh`)
    rows.push({ word: o.word, pos: o.pos || 'n.', zh: o.zh, example: o.example || `${o.word}.`, exampleZh: o.exampleZh || '' })
  }
  if (fileName.toLowerCase().endsWith('.json') || t.startsWith('[') || t.startsWith('{')) {
    try {
      const data = JSON.parse(t)
      const arr = Array.isArray(data) ? data : Array.isArray(data?.vocab) ? data.vocab : null
      if (!arr) return { ok: [], errors: ['JSON 必須是陣列，或含 vocab 陣列的物件'] }
      arr.forEach((o: Partial<Row>, i: number) => (o && typeof o === 'object' ? check(o, `第 ${i + 1} 筆`) : errors.push(`第 ${i + 1} 筆不是物件`)))
    } catch (e) {
      return { ok: [], errors: ['JSON 解析失敗：' + (e as Error).message] }
    }
  } else {
    const lines = t.split(/\r?\n/).filter((l) => l.trim())
    lines.forEach((ln, i) => {
      const c = parseCsvLine(ln)
      if (i === 0 && /^word$/i.test(c[0])) return
      if (c.length < 3) return void errors.push(`第 ${i + 1} 行：至少需要 word,pos,zh 三欄`)
      check({ word: c[0], pos: c[1], zh: c[2], example: c[3], exampleZh: c[4] }, `第 ${i + 1} 行`)
    })
  }
  return { ok: rows, errors }
}

/** Convert parsed rows into VocabWords with fresh ids, skipping duplicates. */
export function rowsToVocab(rows: Row[], mode: Mode, existing: VocabWord[]): { added: VocabWord[]; skipped: number } {
  const all = [...builtinVocab, ...existing].filter((v) => v.mode === mode)
  const seen = new Set(all.map((v) => v.word.toLowerCase()))
  let next = all.reduce((m, v) => Math.max(m, Number(v.id.slice(1)) || 0), 0) + 1
  const prefix = mode === 'noob' ? 'n' : 't'
  const added: VocabWord[] = []
  let skipped = 0
  for (const r of rows) {
    const k = r.word.toLowerCase()
    if (seen.has(k)) {
      skipped++
      continue
    }
    seen.add(k)
    added.push({ ...r, id: `${prefix}${next++}`, chapter: 0, stage: 1, mode })
  }
  return { added, skipped }
}

export function validateChapterJson(text: string, vocabIds: Set<string>, existing: Chapter[]): { chapters: Chapter[]; errors: string[] } {
  const errors: string[] = []
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (e) {
    return { chapters: [], errors: ['JSON 解析失敗：' + (e as Error).message] }
  }
  const list = Array.isArray(data) ? data : [data]
  const chapters: Chapter[] = []
  list.forEach((raw, i) => {
    const o = raw as Partial<Chapter>
    const L = `章節 #${i + 1}`
    if (!o || typeof o !== 'object') return void errors.push(`${L} 不是物件`)
    if (o.mode !== 'noob' && o.mode !== 'toeic') errors.push(`${L}：mode 必須是 "noob" 或 "toeic"`)
    if (!Number.isInteger(o.index) || (o.index as number) < 1) errors.push(`${L}：index 需為正整數`)
    if (!o.title) errors.push(`${L}：缺少 title`)
    if (!Array.isArray(o.intro) || !o.intro.length) errors.push(`${L}：intro 需為字串陣列`)
    if (!Array.isArray(o.wordIds) || o.wordIds.length !== 30) errors.push(`${L}：wordIds 必須剛好 30 個`)
    else o.wordIds.forEach((id) => !vocabIds.has(id) && errors.push(`${L}：找不到單字 id「${id}」`))
    for (const k of ['mini', 'big'] as const) {
      const b = o[k]
      if (!b || !b.name || !b.emoji || !b.taunt || !b.defeat) errors.push(`${L}：${k} 需含 name/emoji/taunt/rage/defeat`)
    }
    const qs: Question[] = []
    if (!Array.isArray(o.questions)) errors.push(`${L}：questions 需為陣列（可為空）`)
    else
      o.questions.forEach((q, qi) => {
        const Q = `${L} 題 ${qi + 1}`
        if (!q.prompt || !q.answer || !q.explain) return void errors.push(`${Q}：需含 prompt/answer/explain`)
        if (!['vocab', 'grammar', 'listening', 'reading'].includes(q.skill)) return void errors.push(`${Q}：skill 不合法`)
        if (q.kind === 'order') {
          if (!q.orderWords?.length) return void errors.push(`${Q}：order 題需有 orderWords`)
        } else {
          if (!Array.isArray(q.options) || q.options.length < 2) return void errors.push(`${Q}：options 至少 2 個`)
          if (!q.options.includes(q.answer)) return void errors.push(`${Q}：answer 必須出現在 options 中`)
        }
        qs.push({ ...q, id: q.id || `${o.mode}${o.index}-x${qi + 1}`, mode: o.mode as Mode, kind: q.kind || 'choice', chapterKey: `${o.mode}-${o.index}` })
      })
    if (o.mode && o.index && existing.some((c) => c.id === `${o.mode}-${o.index}` && !c.generated))
      errors.push(`${L}：${o.mode}-${o.index} 已是內建章節，請換個 index`)
    if (!errors.length || errors.every((e) => !e.startsWith(L)))
      chapters.push({
        id: `${o.mode}-${o.index}`, mode: o.mode as Mode, index: o.index as number, title: o.title!, intro: o.intro!, wordIds: o.wordIds!,
        mini: { ...o.mini!, rage: o.mini?.rage || '…' }, big: { ...o.big!, rage: o.big?.rage || '…' }, monsters: o.monsters?.length ? o.monsters : ['👾', '🐛', '🦇'], questions: qs,
      })
  })
  return { chapters, errors }
}

export function download(name: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime + ';charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export const VOCAB_CSV_TEMPLATE = `word,pos,zh,example,exampleZh
apple,n.,蘋果,I eat an apple.,我吃一顆蘋果。
run,v.,跑,I run every morning.,我每天早上跑步。
happy,adj.,快樂的,She is happy today.,她今天很開心。
`

export const VOCAB_JSON_TEMPLATE = JSON.stringify(
  [
    { word: 'apple', pos: 'n.', zh: '蘋果', example: 'I eat an apple.', exampleZh: '我吃一顆蘋果。' },
    { word: 'run', pos: 'v.', zh: '跑', example: 'I run every morning.', exampleZh: '我每天早上跑步。' },
  ],
  null,
  2,
)

export const CHAPTER_JSON_TEMPLATE = JSON.stringify(
  {
    mode: 'noob',
    index: 20,
    title: '第 20 章・自訂章節',
    intro: ['第一句劇情。', '第二句劇情。'],
    wordIds: Array.from({ length: 30 }, (_, i) => `n${i + 1}`),
    mini: { name: '小 Boss', emoji: '👹', taunt: '來啊！', rage: '我生氣了！', defeat: '我輸了……' },
    big: { name: '大 Boss', emoji: '🐉', taunt: '你逃不掉！', rage: '看我的厲害！', defeat: '不可能……' },
    monsters: ['👾', '🐛', '🦇'],
    questions: [
      { id: 'custom-1', skill: 'grammar', kind: 'choice', prompt: 'I ___ a student.', options: ['am', 'is', 'are', 'be'], answer: 'am', explain: '我(I) 後面固定接 am。', speak: 'I am a student.' },
    ],
  },
  null,
  2,
)
