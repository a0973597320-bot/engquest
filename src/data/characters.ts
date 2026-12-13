import type { CharacterId } from '../types'

export interface CharacterDef {
  id: CharacterId
  name: string
  img: string
  crop?: boolean
  flipInBattle?: boolean
  price: number
  skillName: string
  skillDesc: string
  shortBadge: string
  quotes: {
    attack: string[]
    passive: string
    win: string
    fail: string
  }
}

export const STARTER_CHARACTERS: CharacterId[] = ['chiikawa', 'hachiware', 'usagi']

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'chiikawa',
    name: '吉伊卡哇',
    img: '/assets/characters/chiikawa.png',
    flipInBattle: true,
    price: 0,
    skillName: '緊張但勇敢',
    skillDesc: '答錯時 30% 機率閃避扣血',
    shortBadge: '30% 閃避扣血',
    quotes: {
      attack: ['ヤー！', 'フ！', 'えいっ！', 'やった！'],
      passive: 'わァ…躲開了！',
      win: 'やった！',
      fail: '嗚…！',
    },
  },
  {
    id: 'hachiware',
    name: '小八貓',
    img: '/assets/characters/hachiware_charge.png',
    flipInBattle: true,
    price: 0,
    skillName: 'なんとかなれー！',
    skillDesc: '每場戰鬥免費提供 1 次提示',
    shortBadge: '每場免費提示 ×1',
    quotes: {
      attack: ['なんとかなれー！', '衝啊!!', '漂亮的一擊！', '節奏超棒的！'],
      passive: 'なんとかなれー！給你提示！',
      win: 'なんとかなれー！成功了！',
      fail: 'なんとかなれー！下題加油！',
    },
  },
  {
    id: 'usagi',
    name: '烏薩奇',
    img: '/assets/characters/usagi.png',
    flipInBattle: false,
    price: 0,
    skillName: '火藥暴擊',
    skillDesc: '答對時 25% 機率觸發 2 倍傷害暴擊，過關隨機多撿 0～8 報酬',
    shortBadge: '25% 雙倍暴擊',
    quotes: {
      attack: ['ヤハ！', 'ウラ！', 'プルルルル！', 'イヤッハー！'],
      passive: 'ヤハ！暴擊！',
      win: 'ヤハ！ウラ！',
      fail: 'ハァ？',
    },
  },
  {
    id: 'shisa',
    name: '風獅爺',
    img: '/assets/characters/shisa.png',
    flipInBattle: false,
    price: 600,
    skillName: '超級打工人',
    skillDesc: '過關結算勞動報酬 +25%',
    shortBadge: '結算報酬 +25%',
    quotes: {
      attack: ['師父，我會努力的！', '全力上工！', '絕不偷懶！'],
      passive: '師父，我會努力的！報酬 +25%！',
      win: '師父，我會努力的！收工囉！',
      fail: '對不起師父，我會更努力！',
    },
  },
  {
    id: 'kurimanju',
    name: '栗子饅頭',
    img: '/assets/characters/kurimanju.png',
    flipInBattle: false,
    price: 1000,
    skillName: '悠閒前輩',
    skillDesc: '戰鬥初始血量上限 +1，使用補給道具回復量加倍',
    shortBadge: 'HP +1・回血 ×2',
    quotes: {
      attack: ['ハーッ…', '慢慢來吧…', '乾杯的時機到了…'],
      passive: 'ハーッ…先喝一口回回血！',
      win: 'ハーッ…真是好滋味！',
      fail: 'ハーッ…別慌別慌。',
    },
  },
  {
    id: 'furuhonya',
    name: '古本屋',
    img: '/assets/characters/furuhonya.png',
    flipInBattle: false,
    price: 1500,
    skillName: '舊書商筆記',
    skillDesc: '答對尚未熟練的新單字時額外 +3 報酬',
    shortBadge: '新單字 +3 報酬',
    quotes: {
      attack: ['這題書上有寫喔…', '翻到重點了…', '筆記派上用場了…'],
      passive: '這題書上有寫喔…（+3 報酬）',
      win: '太好了，書都記起來了…',
      fail: '沒關係，再翻一次書吧…',
    },
  },
  {
    id: 'momonga',
    name: '飛鼠',
    img: '/assets/scenes/momonga_night.png',
    crop: true,
    flipInBattle: false,
    price: 2200,
    skillName: '褒めろッ！耍賴',
    skillDesc: '3 連擊以上傷害 +15%，每場首次答錯可耍賴免扣血並重答該題',
    shortBadge: '3連傷+15%・耍賴×1',
    quotes: {
      attack: ['快誇我可愛ッ！', '看我看我ッ！', '哼哼，我最強吧！'],
      passive: '快誇我可愛ッ！這題不算！',
      win: '快誇我可愛ッ！我最強啦！',
      fail: '喂！不算不算ッ！',
    },
  },
  {
    id: 'rakko',
    name: '海獺師父',
    img: '/assets/characters/rakko.png',
    flipInBattle: false,
    price: 3500,
    skillName: '討伐排行第一',
    skillDesc: '對第 3 關小 Boss 與第 5 關大 Boss 傷害 +25%',
    shortBadge: 'Boss 傷害 +25%',
    quotes: {
      attack: ['看準破綻，斬！', '一擊必殺！', '不錯的連擊！'],
      passive: '看準破綻，斬！（Boss +25%）',
      win: '看準破綻，斬！完美的討伐！',
      fail: '切莫鬆懈，再接再厲！',
    },
  },
]

const CHAR_MAP = new Map<CharacterId, CharacterDef>(CHARACTERS.map((c) => [c.id, c]))

export function isCharacterId(id: string | undefined): id is CharacterId {
  return !!id && CHAR_MAP.has(id as CharacterId)
}

export function getCharacter(id: string | undefined): CharacterDef {
  return (id && CHAR_MAP.get(id as CharacterId)) || CHARACTERS[0]
}
