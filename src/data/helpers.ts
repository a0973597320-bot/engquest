import type { Boss, Chapter, DialogLine, Mode, Question, VocabWord } from '../types'

/** Compact vocab tuple: [word, pos, zh, example, exampleZh]. Index -> chapter / stage automatically. */
export type VocabTuple = [string, string, string, string, string]

export function buildVocab(mode: Mode, tuples: VocabTuple[]): VocabWord[] {
  const prefix = mode === 'noob' ? 'n' : 't'
  return tuples.map(([word, pos, zh, example, exampleZh], i) => ({
    id: `${prefix}${i + 1}`,
    word,
    pos,
    zh,
    example,
    exampleZh,
    chapter: Math.floor(i / 30) + 1,
    stage: [1, 2, 4][Math.floor((i % 30) / 10)],
    mode,
  }))
}

type Ctx = { mode: Mode; ch: number }
let counter = 0
const nid = (c: Ctx, k: string) => `${c.mode}${c.ch}-${k}${++counter}`

/** 文法選擇題（填空） */
export function g(
  c: Ctx,
  prompt: string,
  options: string[],
  answer: string,
  explain: string,
  sentenceZh?: string,
  hint?: string,
): Question {
  return {
    id: nid(c, 'g'), mode: c.mode, skill: 'grammar', kind: 'choice', prompt, options, answer, explain, sentenceZh, hint,
    speak: prompt.replace(/_{2,}/g, ' ... '),
  }
}

/** 菜雞：詞卡重組 */
export function ord(c: Ctx, zh: string, sentence: string, extra: string[], explain: string): Question {
  const words = sentence.replace(/[.?!]$/, '').split(' ')
  return {
    id: nid(c, 'o'), mode: c.mode, skill: 'grammar', kind: 'order',
    prompt: zh, answer: sentence, orderWords: [...words, ...extra], explain, speak: sentence,
    hint: '先放主詞，再放動詞，最後放其他的字。',
  }
}

/** 聽力題：lines 為逐字稿（可雙人） */
export function l(c: Ctx, lines: string | DialogLine[], prompt: string, options: string[], answer: string, explain: string, zh: string): Question {
  const audio: DialogLine[] = typeof lines === 'string' ? [{ spk: 'A', text: lines }] : lines
  return {
    id: nid(c, 'l'), mode: c.mode, skill: 'listening', kind: 'choice', prompt, options, answer, explain,
    audio, transcriptZh: zh, speak: audio.map((x) => x.text).join(' '), speakHidden: true,
  }
}

/** 閱讀題 */
export function r(c: Ctx, title: string, passage: string, passageZh: string, prompt: string, options: string[], answer: string, explain: string): Question {
  return {
    id: nid(c, 'r'), mode: c.mode, skill: 'reading', kind: 'choice', prompt, options, answer, explain,
    passage, passageZh, passageTitle: title, speak: passage.replace(/\n/g, ' '),
  }
}

export function makeChapter(
  mode: Mode, index: number, title: string, intro: string[], mini: Boss, big: Boss, monsters: string[], questions: Question[],
): Chapter {
  const prefix = mode === 'noob' ? 'n' : 't'
  const wordIds = Array.from({ length: 30 }, (_, i) => `${prefix}${(index - 1) * 30 + i + 1}`)
  return { id: `${mode}-${index}`, mode, index, title, intro, wordIds, mini, big, monsters, questions: questions.map((q) => ({ ...q, chapterKey: `${mode}-${index}` })) }
}
