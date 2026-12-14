import type { CharacterId } from '../types'

export interface VillageNpcDef {
  id: CharacterId
  name: string
  spriteUrl: string
  /** Patrol waypoints along walkable roads & plaza (guaranteed obstacle-free) */
  waypoints: Array<{ tx: number; ty: number }>
  speed: number // tiles per second
  dialogues: string[]
}

/**
 * All 8 official EngQuest characters configured as autonomous village NPCs.
 * Unrecruited characters can stroll and chat in the village without unlocking recruitment perks.
 */
export const VILLAGE_NPCS: VillageNpcDef[] = [
  {
    id: 'chiikawa',
    name: '吉伊卡哇',
    spriteUrl: '/assets/characters/daily/chiikawa_daily.png',
    waypoints: [
      { tx: 12.2, ty: 13.2 },
      { tx: 14.5, ty: 13.2 },
      { tx: 14.5, ty: 15.4 },
      { tx: 12.2, ty: 15.4 },
    ],
    speed: 1.35,
    dialogues: [
      'わァ……！（在廣場上開心地揮揮手！）',
      'フンッ……！（今天也要一起努力喔！）',
      '……！（指著遠方的美食湧出地微笑！）',
    ],
  },
  {
    id: 'hachiware',
    name: '小八貓',
    spriteUrl: '/assets/characters/daily/hachiware_daily.png',
    waypoints: [
      { tx: 9.8, ty: 13.5 },
      { tx: 13.0, ty: 13.5 },
      { tx: 13.0, ty: 9.4 },
      { tx: 8.4, ty: 9.4 },
    ],
    speed: 1.5,
    dialogues: [
      '哇！這座村莊走起來好寬敞喔！竟然還可以過木橋呢！',
      'なんとかなれー！走累了就在中央廣場的長椅休息一下吧！',
      '待會要不要一起去除草草原或拉麵店「郎」逛逛呢？',
    ],
  },
  {
    id: 'usagi',
    name: '烏薩奇',
    spriteUrl: '/assets/characters/daily/usagi_daily.png',
    waypoints: [
      { tx: 16.0, ty: 13.6 },
      { tx: 19.6, ty: 13.6 },
      { tx: 19.8, ty: 19.6 },
      { tx: 15.5, ty: 19.2 },
    ],
    speed: 1.9,
    dialogues: [
      'ヤハ！ウラ！（活力滿滿地在木橋邊來回奔跑！）',
      'プルルル！（聞到了拉麵與布丁的香味！）',
      'イヤッハー！（對著你比出大大讚的手勢！）',
    ],
  },
  {
    id: 'shisa',
    name: '獅薩',
    spriteUrl: '/assets/characters/ramen/shisa_welcome.png',
    waypoints: [
      { tx: 20.1, ty: 12.8 },
      { tx: 20.1, ty: 15.6 },
      { tx: 19.5, ty: 13.8 },
    ],
    speed: 1.45,
    dialogues: [
      '拉麵店「郎」今天也熱騰騰營業中喔！歡迎隨時進來！',
      '師父教我的煮麵技巧，我每天都有認真複習呢！',
      '辛苦了！有空也可以來店裡幫忙打工或吃碗拉麵喔！',
    ],
  },
  {
    id: 'kurimanju',
    name: '栗子饅頭',
    spriteUrl: '/assets/characters/daily/kurimanju_daily.png',
    waypoints: [
      { tx: 11.4, ty: 18.6 },
      { tx: 14.2, ty: 18.6 },
      { tx: 13.2, ty: 16.2 },
    ],
    speed: 1.15,
    dialogues: [
      '哈——！微風吹過河面的感覺真舒服啊。',
      '偶爾不趕時間，在村莊裡慢慢散步也很棒。',
      '（悠閒地舉起杯子向你點點頭 🍵）',
    ],
  },
  {
    id: 'furuhonya',
    name: '古本屋',
    spriteUrl: '/assets/characters/daily/furuhonya_daily.png',
    waypoints: [
      { tx: 7.4, ty: 10.0 },
      { tx: 7.4, ty: 16.6 },
      { tx: 10.6, ty: 16.6 },
    ],
    speed: 1.25,
    dialogues: [
      '（害羞地微笑，懷裡抱著幾本可愛的繪本 ♡）',
      '今天村莊的天氣很適合在長椅上看書呢…',
      '如果背單字累了，記得回小屋休息一下喔 ♪',
    ],
  },
  {
    id: 'momonga',
    name: '小桃',
    spriteUrl: '/assets/characters/daily/momonga_daily.png',
    waypoints: [
      { tx: 19.8, ty: 9.3 },
      { tx: 22.6, ty: 9.3 },
      { tx: 16.0, ty: 9.3 },
    ],
    speed: 1.65,
    dialogues: [
      '喂！快看我散步的樣子是不是超級可愛ッ！',
      '哼哼，這座村莊裡最顯眼的當然是我啦！快誇我！',
      '美食湧出地那邊好像有好吃的，快帶我去看看ッ！',
    ],
  },
  {
    id: 'rakko',
    name: '海獺師父',
    spriteUrl: '/assets/characters/daily/rakko_daily.png',
    waypoints: [
      { tx: 12.6, ty: 6.2 },
      { tx: 12.6, ty: 10.4 },
      { tx: 13.4, ty: 8.6 },
    ],
    speed: 1.35,
    dialogues: [
      '嗯，每天穩紮穩打地鍛鍊，實力自然會累積起來。',
      '北邊這條路未來將通往特訓場，好好期待吧。',
      '討伐之餘也要懂得享受村莊的寧靜時光。',
    ],
  },
]
