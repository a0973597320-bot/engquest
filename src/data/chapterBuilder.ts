import type { Boss, Chapter, Mode, Question, VocabWord } from '../types'
import type { VocabTuple } from './helpers'

const MIMICS_ROTATE = [
  ['tofu', 'janken_rabbit', 'beetle', 'giftbox'],
  ['janken_rabbit', 'giftbox', 'tofu', 'beetle'],
  ['beetle', 'tofu', 'giftbox', 'janken_rabbit'],
  ['giftbox', 'beetle', 'janken_rabbit', 'tofu'],
]

const MINI_BOSSES: Boss[] = [
  { name: '奇美拉小隊', emoji: 'chimera_squad', taunt: '嘿嘿嘿！抓到了！把剛背起來的單字跟報酬交出來！', rage: '可惡！居然敢反抗？奇美拉小隊，圍上去！', defeat: '嗚哇——逃跑囉！報酬還給你們啦！' },
  { name: '賽蓮海妖', emoji: 'siren', taunt: '♪ 聽聽我的歌聲吧…你能聽懂海風裡的英文嗎？', rage: '♫ 高音共振！！讓你的耳朵嗡嗡作響！！', defeat: '♪ 居然沒被歌聲迷惑…你的聽力真厲害…' },
  { name: '奇妙生物群', emoji: 'chimera_party', taunt: '嘰嘰喳喳！整片森林的奇妙生物都聚集過來了！', rage: '大家一起撲上去！！別讓他們過關！', defeat: '呼…大家一哄而散了…' },
  { name: '三隻奇美拉', emoji: 'chimera_trio', taunt: '我們三個聯手，你撐得住這一輪連擊嗎？', rage: '三倍壓迫感！！休想輕易過去！！', defeat: '咕嗚…居然被一一擊破了…' },
]

const BIG_BOSSES: Boss[] = [
  { name: '那孩子（愛心形態）', emoji: 'anoko_heart', taunt: '……變成這樣了……跟我一起待在這裡玩吧……', rage: '變成這樣了…不要啊…別想逃走！！', defeat: '……原來還有回去的路……謝謝你們阻止我……' },
  { name: '那孩子（拉麵形態）', emoji: 'anoko_ramen', taunt: '……好香的拉麵……可是吃了就會忘記單字喔……', rage: '變成這樣了…不要啊…全都留給我！！', defeat: '……吃飽了……討伐報酬就交給你們吧……' },
  { name: '狂暴奇美拉軍團', emoji: 'chimera_trio', taunt: '……忘掉所有英文單字吧……開口說不出來對吧……', rage: '變成這樣了…不要啊…語言碎片全都歸我！！', defeat: '……語言的光芒回來了……我們撤退了……' },
]

export const NOOB_CHAPTER_TITLES: Record<number, string> = {
  4: '第 4 章：湧出地與美食大騷動',
  5: '第 5 章：除草草原的迷途小旅行',
  6: '第 6 章：洞穴外的晴雨與四季風',
  7: '第 7 章：小八的洞穴與貼貼紙代工',
  8: '第 8 章：心動泡泡與情緒小劇場',
  9: '第 9 章：古本屋與大家的午茶約定',
  10: '第 10 章：海獺師父的體能特訓日',
  11: '第 11 章：陽光海邊與神祕島嶼',
  12: '第 12 章：發光蘑菇的洞窟探險',
  13: '第 13 章：郎拉麵與美食湧出地',
  14: '第 14 章：深夜的奇美拉警報',
}

export const TOEIC_CHAPTER_TITLES: Record<number, string> = {
  3: '第 3 章：勞動受理處的新人報到',
  4: '第 4 章：拉麵店「郎」的點單與算帳',
  5: '第 5 章：夜間採集與倉庫盤點委託',
  6: '第 6 章：古本屋特賣與跨區特級討伐',
  7: '第 7 章：鎧甲工房的採購與物流',
  8: '第 8 章：除草高階・會議與簡報',
}

const NOOB_INTROS: Record<number, string[]> = {
  4: [
    '小八：「快看！前面就是傳說中的食物湧出地！可是混進了好多擬態怪！」',
    '吉伊：「哇…！」（緊緊握住粉紅討伐叉）',
    '烏薩奇：「呀哈—！嗚啦！」（已經對準美食衝過去了！）',
  ],
  5: [
    '海獺師父：「想走得更遠，就得先認得草原與道路的方向。出發吧！」',
    '小八：「跟著海獺師父的腳步，一定能順利完成這張遠征委託！」',
    '吉伊：「咿呀！」（用力點點頭）',
  ],
  6: [
    '栗子饅頭：「哈啊——！下雨天配一杯熱茶最棒了，不過外頭的怪雲有點不對勁啊。」',
    '小八：「難道說…天氣變怪也是奇妙生物搞的鬼？！大家小心！」',
    '烏薩奇：「嗚啦—！」',
  ],
  7: [
    '小八：「今天來我的洞穴一起做貼貼紙代工吧！咦，牆角的箱子怎麼自己動起來了！？」',
    '吉伊：「嗚…咿…！」（耳朵抖了一下）',
    '小八：「果然是擬態型！快把房間裡作亂的傢伙通通趕出去！」',
  ],
  8: [
    '風獅爺：「大家今天心情都好嗎？聽說附近飄著會讓人突然想哭的奇妙泡泡喔！」',
    '吉伊：「哇…！」（努力擦乾眼角）',
    '小八：「學會表達各種心情，就不會被情緒擬態怪嚇到了！」',
  ],
  9: [
    '古本屋：「歡迎光臨…今天店裡新進了好多書，可是書架後面好像躲著什麼…」',
    '小八：「我們來幫忙看店兼討伐吧！順便一起開個讀書午茶會！」',
    '烏薩奇：「呀哈—！」',
  ],
  10: [
    '海獺師父：「想成為上位討伐者，強健的體魄與活力不可或缺！今天來場體能特訓！」',
    '小八：「有師父帶著練習，我們一定能變得更強！」',
    '吉伊：「咿呀—！」（鼓起腮幫子全力衝刺！）',
  ],
  11: [
    '小八：「哇——是閃亮亮的陽光海灘！聽說對面的神祕島嶼上貼了高報酬委託單喔！」',
    '吉伊：「哇…！」（盯著沙灘上的粉紅貝殼眼睛發亮）',
    '烏薩奇：「ヤハ！ウラ！」（已經衝進海浪裡揮舞討伐棒了！）',
  ],
  12: [
    '小八：「這座洞窟裡長滿了會發光的蘑菇耶…提好燈籠，我們一邊整理路線一邊探險吧！」',
    '古本屋：「書上寫著，洞窟深處常常藏著會偽裝成箱子跟家具的擬態怪喔…」',
    '吉伊：「嗚…咿…！」（緊緊抓住小八的手往前走）',
  ],
  13: [
    '風獅爺：「歡迎來到拉麵店「郎」！今天還有美食湧出地的限定食材委託，一起加油吧！」',
    '栗子饅頭：「哈啊——！熱騰騰的拉麵配蒜泥跟酥脆點心，討伐完一定要大吃一頓。」',
    '烏薩奇：「プルルルル！ヤハ！」（端著巨無霸布丁轉圈圈）',
  ],
  14: [
    '海獺師父：「全員戒備！深夜森林拉響奇美拉警報了，保持冷靜，絕不能慌亂。」',
    '小八：「只要大家緊緊靠在一起，一定能撐過今晚！なんとかなれー！」',
    '吉伊：「ヤー！」（擦乾眼淚，勇敢舉起粉紅討伐叉！）',
  ],
}

const TOEIC_INTROS: Record<number, string[]> = {
  3: [
    '風獅爺：「師父！勞動受理處今天有好多新人來報到，我也想幫忙帶大家！」',
    '小八：「只要把招募與報到的規則全部弄懂，檢定一定能過關！」',
    '吉伊：「哇…！」（認真記下重點）',
  ],
  4: [
    '風獅爺：「拉麵店「郎」尖峰時段開始囉！蒜泥、蔬菜、算帳跟發票都不能出錯！」',
    '栗子饅頭：「哈啊——！先把帳目跟預算對清楚，下班再來好好吃一碗吧。」',
    '烏薩奇：「呀哈—！嗚啦！」',
  ],
  5: [
    '海獺師父：「夜間採集與倉庫清點藏著不少棘手目標，千萬別掉以輕心。」',
    '小八：「把貨品、物流跟品管都確認好，就能安全領到高額報酬！」',
    '吉伊：「嗚…咿…！」（舉起討伐叉警戒）',
  ],
  6: [
    '古本屋：「特賣會來了好多客人…請大家幫忙招待與回覆大家的問題吧！」',
    '小八：「這是除草檢定＆特級委託的最終考驗，衝啊!!」',
    '烏薩奇：「呀哈—！嗚啦！」',
  ],
  7: [
    '風獅爺：「師父！鎧甲工房今天進了大批貨櫃跟採購清單，我們來幫忙核對物流跟庫存吧！」',
    '栗子饅頭：「哈啊——！報價單、清關跟補貨數量都不能算錯，仔細點喔。」',
    '吉伊：「フ！」（認真拿著小筆記本核對貨箱）',
  ],
  8: [
    '海獺師父：「恭喜來到除草高階特訓！這次的課題是跨區會議、簡報提案與合約條款。」',
    '小八：「把所有策略跟共識都整理進投影片裡，拿下最高等級的特級報酬吧！」',
    '烏薩奇：「ヤハ！ウラ！」（信心滿滿敲了敲簡報板）',
  ],
}

/**
 * Append-only batch vocab builder.
 * Automatically assigns sequential IDs (n91.. / t61..), chapter numbers, and locked stage (1/2/4).
 */
export function buildVocabBatch(
  mode: Mode,
  startWordNo: number,
  startChapter: number,
  tuples: VocabTuple[],
): VocabWord[] {
  const prefix = mode === 'noob' ? 'n' : 't'
  return tuples.map(([word, pos, zh, example, exampleZh], i) => ({
    id: `${prefix}${startWordNo + i}`,
    word,
    pos,
    zh,
    example,
    exampleZh,
    chapter: startChapter + Math.floor(i / 30),
    stage: [1, 2, 4][Math.floor((i % 30) / 10)],
    mode,
  }))
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function pickDistractors(target: VocabWord, pool: VocabWord[], field: 'word' | 'exampleZh', count = 3): string[] {
  const samePos = pool.filter((p) => p.id !== target.id && p.pos === target.pos)
  const otherPos = pool.filter((p) => p.id !== target.id && p.pos !== target.pos)
  const out: string[] = []
  for (const p of [...samePos, ...otherPos]) {
    const val = p[field]
    if (val && val !== target[field] && !out.includes(val)) out.push(val)
    if (out.length >= count) break
  }
  return out
}

function deterministicRotate<T>(arr: T[], shift: number): T[] {
  if (!arr.length) return arr
  const k = ((shift % arr.length) + arr.length) % arr.length
  return [...arr.slice(k), ...arr.slice(0, k)]
}

/**
 * Automatically builds mixed Boss questions (fill-in grammar, listening, word-order) from 30 chapter words.
 */
function buildAutoQuestions(mode: Mode, chIdx: number, words: VocabWord[]): Question[] {
  const chapterKey = `${mode}-${chIdx}`
  const qs: Question[] = []
  let seq = 0

  // 1. Example fill-in-the-blank grammar questions (up to 10)
  for (const w of words) {
    if (qs.length >= 10) break
    const re = new RegExp(`\\b${escapeRegExp(w.word)}\\b`, 'i')
    const m = w.example.match(re)
    if (!m) continue
    const exactMatch = m[0]
    const stem = w.example.replace(re, '___')
    const dist = pickDistractors(w, words, 'word', 3)
    if (dist.length < 3) continue
    const options = deterministicRotate([exactMatch, ...dist], seq + chIdx)
    qs.push({
      id: `${mode}${chIdx}-ag${++seq}`,
      mode,
      skill: 'grammar',
      kind: 'choice',
      prompt: stem,
      options,
      answer: exactMatch,
      explain: `這句要填入「${w.word}」(${w.pos}，意思是「${w.zh}」)，符合前後文語意。`,
      sentenceZh: w.exampleZh,
      hint: `中文意思是「${w.zh}」，開頭字母是「${w.word[0]}」。`,
      speak: w.example,
      chapterKey,
    })
  }

  // 2. Listening comprehension questions (up to 8)
  let lCount = 0
  for (let i = 0; i < words.length && lCount < 8; i += 3) {
    const w = words[i]
    const dist = pickDistractors(w, words, 'exampleZh', 3)
    if (dist.length < 3) continue
    const options = deterministicRotate([w.exampleZh, ...dist], i + chIdx)
    lCount++
    qs.push({
      id: `${mode}${chIdx}-al${lCount}`,
      mode,
      skill: 'listening',
      kind: 'choice',
      prompt: '🎧 聽聽這句話，選出最正確的中文意思：',
      options,
      answer: w.exampleZh,
      explain: `這句的關鍵字是「${w.word}」（${w.zh}），整句意思是「${w.exampleZh}」。`,
      audio: [{ spk: 'A', text: w.example }],
      transcriptZh: w.exampleZh,
      speak: w.example,
      speakHidden: true,
      chapterKey,
    })
  }

  // 3. Word-order puzzle questions (up to 6, short natural sentences)
  let oCount = 0
  for (const w of words) {
    if (oCount >= 6) break
    const clean = w.example.replace(/[.?!]$/, '')
    const parts = clean.split(' ')
    if (parts.length < 4 || parts.length > 7 || /[,;:]/.test(clean)) continue
    const extraWord = words.find((x) => x.id !== w.id && !parts.includes(x.word) && !x.word.includes(' '))?.word
    oCount++
    qs.push({
      id: `${mode}${chIdx}-ao${oCount}`,
      mode,
      skill: 'grammar',
      kind: 'order',
      prompt: w.exampleZh,
      answer: w.example,
      orderWords: extraWord ? [...parts, extraWord] : parts,
      explain: `正確語順是「${w.example}」，其中「${w.word}」意思是「${w.zh}」。`,
      hint: '先找主詞，再放動詞，最後把時間或地點放後面。',
      speak: w.example,
      chapterKey,
    })
  }

  return qs
}

/**
 * Given a 30-word array, builds a complete 5-stage Chiikawa chapter.
 */
export function buildChapterFrom30(
  mode: Mode,
  chapterIndex: number,
  words30: VocabWord[],
  customTitle?: string,
): Chapter {
  const titleMap = mode === 'noob' ? NOOB_CHAPTER_TITLES : TOEIC_CHAPTER_TITLES
  const introMap = mode === 'noob' ? NOOB_INTROS : TOEIC_INTROS
  const title = customTitle ?? titleMap[chapterIndex] ?? `第 ${chapterIndex} 章・擴充討伐委託`
  const intro =
    introMap[chapterIndex] ??
    (mode === 'noob'
      ? [
          `小八：「布告欄貼出『${title}』的新委託了！難道說又有擬態型出沒？！衝啊!!」`,
          '吉伊：「嗚…咿…！」',
          '烏薩奇：「呀哈—！嗚啦！」',
        ]
      : [
          `風獅爺：「師父！『${title}』的特級委託已經受理完成，我們出發吧！」`,
          '小八：「拿好考前筆記，30 個新單字全部拿下！」',
          '吉伊：「咿呀！」',
        ])

  return {
    id: `${mode}-${chapterIndex}`,
    mode,
    index: chapterIndex,
    title,
    intro,
    wordIds: words30.map((w) => w.id),
    mini: MINI_BOSSES[(chapterIndex - 1) % MINI_BOSSES.length],
    big: BIG_BOSSES[(chapterIndex - 1) % BIG_BOSSES.length],
    monsters: MIMICS_ROTATE[(chapterIndex - 1) % MIMICS_ROTATE.length],
    questions: buildAutoQuestions(mode, chapterIndex, words30),
  }
}

/**
 * Groups a vocab batch by chapter (every 30 words) and builds all chapters automatically.
 */
export function buildChaptersFromVocab(mode: Mode, vocab: VocabWord[]): Chapter[] {
  const byCh = new Map<number, VocabWord[]>()
  for (const w of vocab) {
    if (w.mode !== mode) continue
    const arr = byCh.get(w.chapter) ?? []
    arr.push(w)
    byCh.set(w.chapter, arr)
  }
  const chapters: Chapter[] = []
  for (const [chIdx, list] of [...byCh.entries()].sort((a, b) => a[0] - b[0])) {
    if (list.length === 30) {
      chapters.push(buildChapterFrom30(mode, chIdx, list))
    }
  }
  return chapters
}
