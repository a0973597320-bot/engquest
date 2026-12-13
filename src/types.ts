export type Mode = 'noob' | 'toeic'
export type Skill = 'vocab' | 'grammar' | 'listening' | 'reading'
export type Pos = 'n.' | 'v.' | 'adj.' | 'adv.' | 'prep.' | 'conj.' | 'pron.' | 'phr.'

export interface VocabWord {
  id: string
  word: string
  pos: string
  zh: string
  example: string
  exampleZh: string
  chapter: number
  stage: number // 1 | 2 | 4  (which small-monster stage owns this word)
  mode: Mode
}

export interface DialogLine {
  spk: 'A' | 'B'
  text: string
}

export type QKind = 'choice' | 'order'

export interface Question {
  id: string
  mode: Mode
  skill: Skill
  kind: QKind
  prompt: string // stem shown on screen (may contain ___ for blanks)
  options?: string[] // choice
  answer: string // correct option text, or the correct sentence for 'order'
  orderWords?: string[] // order: cards (already includes distractors, will be shuffled by UI)
  explain: string // 一句話白話解析
  sentenceZh?: string // 完整句子的繁體中文翻譯
  hint?: string // 白話小抄
  speak?: string // text spoken by the 🔊 buttons (en)
  speakHidden?: boolean // listening: prompt is hidden until answered
  audio?: DialogLine[] // listening script (hidden before answering)
  transcriptZh?: string
  passage?: string // reading passage
  passageZh?: string
  passageTitle?: string
  wordId?: string
  vtype?: 'zh2en' | 'en2zh' | 'listen'
  /** Runtime map of option label -> { word, zh, pos } for clickable distractor audio review */
  optionWords?: Record<string, { word: string; zh: string; pos?: string }>
  chapterKey?: string
}

export interface Boss {
  name: string
  emoji: string
  taunt: string
  rage: string
  defeat: string
}

export interface Chapter {
  id: string // e.g. noob-1
  mode: Mode
  index: number
  title: string
  intro: string[]
  wordIds: string[] // exactly 30 : [0-9] stage1, [10-19] stage2, [20-29] stage4
  mini: Boss
  big: Boss
  monsters: string[] // emoji for small monsters
  questions: Question[]
  generated?: boolean
}

export type ItemKey = 'fifty' | 'hint' | 'heal' | 'double'
export type WeaponId = 'wood' | 'iron' | 'star' | 'golden'
export type HeroId = 'chiikawa' | 'usagi'
export type CharacterId = 'chiikawa' | 'hachiware' | 'usagi' | 'shisa' | 'kurimanju' | 'furuhonya' | 'momonga' | 'rakko'
export type MonsterId =
  | 'tofu' | 'janken_rabbit' | 'beetle' | 'giftbox'
  | 'baku' | 'goblin' | 'siren' | 'cockroach'
  | 'chimera' | 'bigbird' | 'aphasia_lord'

export interface MistakeEntry {
  q: Question
  wrongCount: number
  lastWrongAt: number
  lastPicked: string
  mastered: boolean
  streak: number // consecutive correct in revenge mode
}

export type BgmTrack = 'pajama' | 'hachiware'
export type ThemeMode = 'dark' | 'pastel'

export interface Settings {
  sfx: boolean
  speech: boolean
  autoSpeak: boolean
  bgm: boolean
  bgmVolume: number
  bgmTrack: BgmTrack
  voice: boolean
  speechRate: number
  autoSkipStory: boolean
  vibrate: boolean
  theme?: ThemeMode
}

export interface Save {
  v: 1
  profile: { nickname: string; avatar: string } | null
  coins: number
  items: Record<ItemKey, number>
  weapons: WeaponId[]
  equippedWeapon: WeaponId
  hero: HeroId
  unlockedCharacters?: CharacterId[]
  activeCharacter?: CharacterId
  streak: { count: number; last: string }
  stars: Record<string, number[]> // chapterId -> stars for stages 1..5
  unlocked: Record<string, true> // wordId -> true
  mistakes: Record<string, MistakeEntry>
  custom: { vocab: VocabWord[]; chapters: Chapter[] }
  settings: Settings
  mode: Mode
  updatedAt: number
}

export interface ProfileMeta {
  id: string
  nickname: string
  avatar: string
  kind: 'local' | 'cloud'
}

export type StageNo = 1 | 2 | 3 | 4 | 5
