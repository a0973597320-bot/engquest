import type { ExploreActorId } from './exploreAnimMeta'

export type NpcMoodIcon = '💭 思考中' | '📖 看書' | '🍜 吃東西' | '✨ 開心' | '💤 休息' | '🎵 哼歌'

export interface NpcDialogueLine {
  text: string
  /** Optional simple English phrase + Chinese meaning with TTS audio button */
  en?: string
  enZh?: string
}

export interface VillageNpcDef {
  id: ExploreActorId
  name: string
  jpName?: string
  /** True for village-only special residents like Kabutomushi (NOT recruitable, NOT in avatar picker) */
  isSpecialNpc?: boolean
  /** Custom nearby action button text (defaults to "向 {name} 打招呼") */
  interactPrompt?: string
  homeZone: string
  /** Patrol waypoints along verified obstacle-free roads, plaza & paths */
  waypoints: Array<{ tx: number; ty: number }>
  speed: number // tiles per second
  restMinSec: number
  restMaxSec: number
  moodBubbles: NpcMoodIcon[]
  encounterChance: number // 0..1 chance to wave/greet when player passes by
  encounterReaction: 'wave' | 'happy'
  encounterLines: string[]
  /** At least 5 original, personality-authentic Traditional Chinese dialogues */
  dialogues: NpcDialogueLine[]
}

/**
 * Phase 3.1 Living Village NPC definitions for all 8 official EngQuest characters.
 * Every waypoint is verified against TERRAIN_GRID & VILLAGE_LANDMARKS collision bounds.
 */
export const VILLAGE_NPCS: VillageNpcDef[] = [
  {
    id: 'chiikawa',
    name: '吉伊卡哇',
    homeZone: '住宅區與花園小徑',
    waypoints: [
      { tx: 7.2, ty: 9.2 },
      { tx: 10.6, ty: 9.2 },
      { tx: 11.4, ty: 10.4 },
      { tx: 9.2, ty: 10.2 },
    ],
    speed: 1.25,
    restMinSec: 2.2,
    restMaxSec: 4.5,
    moodBubbles: ['💭 思考中', '✨ 開心', '💤 休息'],
    encounterChance: 0.65,
    encounterReaction: 'wave',
    encounterLines: [
      '吉伊卡哇害羞地朝你揮揮小手！',
      '吉伊卡哇開心地小跳了一下！',
    ],
    dialogues: [
      { text: '剛剛在花園旁邊看到一朵開得圓滾滾的小花，好想也給你看！', en: 'Look at that cute flower!', enZh: '你看那朵可愛的小花！' },
      { text: '雖然有時候會有點緊張，但只要你在身邊就覺得安心多了呢。' },
      { text: '小屋前面吹來的微風暖暖的，讓人好想深呼吸一口氣！', en: 'The breeze feels so warm.', enZh: '微風吹起來好溫暖。' },
      { text: '今天也慢慢走、慢慢努力就好了，對吧？' },
      { text: '待會散步結束後，我們要不要一起吃點甜甜的點心呢？', en: 'Let us have a sweet snack!', enZh: '我們一起吃點甜點吧！' },
    ],
  },
  {
    id: 'hachiware',
    name: '小八貓',
    homeZone: '村莊主道路與河岸邊',
    waypoints: [
      { tx: 13.0, ty: 9.4 },
      { tx: 15.8, ty: 9.4 },
      { tx: 15.8, ty: 13.6 },
      { tx: 13.0, ty: 13.6 },
    ],
    speed: 1.5,
    restMinSec: 1.6,
    restMaxSec: 3.4,
    moodBubbles: ['✨ 開心', '💭 思考中', '📖 看書'],
    encounterChance: 0.75,
    encounterReaction: 'wave',
    encounterLines: [
      '小八貓開朗地招手：「嗨！今天也在散步嗎？」',
      '小八貓笑著說：「河面的波光好漂亮喔！」',
    ],
    dialogues: [
      { text: '河邊的木橋走起來叩叩響的，每次經過都會心情變好呢！', en: 'The river looks so bright today!', enZh: '今天的河面看起來好閃亮！' },
      { text: '我剛剛記了幾個新單字，邊散步邊在心裡複習感覺更容易記住喔！' },
      { text: '就算遇到難題也沒關係，我們一步一步來，一定會有辦法的！', en: 'Everything will be fine!', enZh: '一切都會沒問題的！' },
      { text: '你看那邊的雲朵，是不是長得有點像蓬鬆的棉花糖？' },
      { text: '待會如果經過廣場，我們再一起坐下來聊聊天吧！' },
    ],
  },
  {
    id: 'usagi',
    name: '烏薩奇',
    homeZone: '中央廣場與開闊草地',
    waypoints: [
      { tx: 12.0, ty: 13.0 },
      { tx: 15.0, ty: 13.0 },
      { tx: 15.0, ty: 15.8 },
      { tx: 12.0, ty: 15.8 },
    ],
    speed: 1.95,
    restMinSec: 0.9,
    restMaxSec: 2.0,
    moodBubbles: ['✨ 開心', '🍜 吃東西'],
    encounterChance: 0.7,
    encounterReaction: 'happy',
    encounterLines: [
      '烏薩奇元氣滿滿地蹦蹦跳跳經過你身邊！',
      '烏薩奇朝你比出大大讚的手勢！',
    ],
    dialogues: [
      { text: '（原地轉了一圈又跳起來，看起來精神百倍！）', en: 'Let us go on an adventure!', enZh: '一起去冒險吧！' },
      { text: '（鼻子動了動，好像聞到了遠方拉麵跟布丁的香味！）' },
      { text: '（拍拍廣場石板地，邀你一起來比賽誰走得比較快！）', en: 'Ready, set, go!', enZh: '預備，開始，衝啊！' },
      { text: '（從口袋裡掏出一顆亮晶晶的小石頭炫耀了一下又收回去！）' },
      { text: '（開心地豎起長耳朵，活力十足地替你加油打氣！）' },
    ],
  },
  {
    id: 'shisa',
    name: '獅薩',
    homeZone: '拉麵店「郎」門口道路',
    waypoints: [
      { tx: 20.0, ty: 10.6 },
      { tx: 20.0, ty: 13.6 },
      { tx: 20.0, ty: 15.8 },
      { tx: 19.6, ty: 13.6 },
    ],
    speed: 1.45,
    restMinSec: 1.8,
    restMaxSec: 3.2,
    moodBubbles: ['🍜 吃東西', '✨ 開心', '💭 思考中'],
    encounterChance: 0.7,
    encounterReaction: 'wave',
    encounterLines: [
      '獅薩精神抖擻地鞠躬：「歡迎隨時來拉麵店『郎』！」',
      '獅薩笑著揮手：「今天也要全力以赴喔！」',
    ],
    dialogues: [
      { text: '拉麵店「郎」的湯頭今天也熬得超級濃郁，香氣飄到門外來了呢！', en: 'Fresh hot ramen is ready!', enZh: '熱騰騰的拉麵準備好了！' },
      { text: '每天把店門口掃得乾乾淨淨，迎接客人時自己也會充滿幹勁！' },
      { text: '煮麵的火候跟背單字一樣，每天練習就會越來越順手喔！', en: 'Practice makes perfect!', enZh: '熟能生巧！' },
      { text: '如果討伐累了，隨時可以來店裡吃碗拉麵補充元氣！' },
      { text: '看到你這麼認真學習，我也跟著更有動力繼續加油了！' },
    ],
  },
  {
    id: 'kurimanju',
    name: '栗子饅頭',
    homeZone: '美食湧出地與南側河橋',
    waypoints: [
      { tx: 20.0, ty: 18.2 },
      { tx: 20.0, ty: 20.4 },
      { tx: 16.0, ty: 19.2 },
      { tx: 19.6, ty: 19.2 },
    ],
    speed: 1.1,
    restMinSec: 2.8,
    restMaxSec: 5.0,
    moodBubbles: ['🍜 吃東西', '💤 休息', '💭 思考中'],
    encounterChance: 0.5,
    encounterReaction: 'wave',
    encounterLines: [
      '栗子饅頭悠閒地舉起茶杯向你致意。',
      '栗子饅頭微笑點頭：「慢慢來就好。」',
    ],
    dialogues: [
      { text: '美食湧出地這帶的空氣特別香甜，很適合散步完來喘口氣。', en: 'Take a nice break.', enZh: '好好休息一下吧。' },
      { text: '工作跟讀書都很重要，但偶爾放空吹吹風也是不可或缺的享受。' },
      { text: '剛剛泡了一杯溫熱的好茶，苦中帶甘的味道最讓人放鬆了。', en: 'Warm tea tastes great.', enZh: '溫熱的茶真好喝。' },
      { text: '南邊木橋上看出去的河景很寧靜，有空不妨也停下來欣賞一下。' },
      { text: '不用急著一天把全部事情做完，明天也有明天的步調喔。' },
    ],
  },
  {
    id: 'furuhonya',
    name: '古本屋',
    homeZone: '安靜西側小路與休憩區',
    waypoints: [
      { tx: 7.2, ty: 15.6 },
      { tx: 7.2, ty: 18.0 },
      { tx: 10.6, ty: 18.2 },
      { tx: 9.6, ty: 16.4 },
    ],
    speed: 1.2,
    restMinSec: 2.6,
    restMaxSec: 4.8,
    moodBubbles: ['📖 看書', '💭 思考中', '✨ 開心'],
    encounterChance: 0.55,
    encounterReaction: 'wave',
    encounterLines: [
      '古本屋溫柔地微笑，輕輕向你揮了揮手。',
      '古本屋合上手中的書，對你點頭打招呼。',
    ],
    dialogues: [
      { text: '這條安靜的小路很適合捧著繪本慢慢讀，偶爾還能聽見鳥叫聲呢。', en: 'I love reading quiet books.', enZh: '我喜歡安靜地看書。' },
      { text: '我整理了一份新進書單，裡面有好多有趣的英文小故事喔！' },
      { text: '每學到一個新單字，就像在心裡多收藏了一頁珍貴的書籤。', en: 'Every word is a little treasure.', enZh: '每個單字都是小小的寶藏。' },
      { text: '如果覺得眼睛累了，記得看看遠方的綠色樹葉休息一下喔。' },
      { text: '能和你在村莊裡安靜地聊聊天，我覺得很幸福呢。' },
    ],
  },
  {
    id: 'momonga',
    name: '小桃',
    homeZone: '廣場北緣與住宅路口',
    waypoints: [
      { tx: 9.6, ty: 13.6 },
      { tx: 12.6, ty: 13.6 },
      { tx: 12.6, ty: 11.4 },
      { tx: 9.6, ty: 11.6 },
    ],
    speed: 1.65,
    restMinSec: 1.4,
    restMaxSec: 2.8,
    moodBubbles: ['✨ 開心', '💭 思考中', '🍜 吃東西'],
    encounterChance: 0.75,
    encounterReaction: 'happy',
    encounterLines: [
      '小桃得意地轉了個圈：「快看我今天是不是特別亮眼！」',
      '小桃湊過來笑嘻嘻地要你多注意他！',
    ],
    dialogues: [
      { text: '哼哼，我一走到廣場中間，大家都忍不住多看我兩眼呢！', en: 'Look how cute I am!', enZh: '你看我多可愛！' },
      { text: '你剛剛路過怎麼沒有先誇獎我毛茸茸的尾巴？現在補誇也可以喔！' },
      { text: '聽說今天美食湧出地有好吃的點心，你待會順便幫我看看嘛！', en: 'Share some snacks with me!', enZh: '分我一點點心嘛！' },
      { text: '雖然我最喜歡被大家關注，但看你這麼努力背單字，我也願意幫你加油啦！' },
      { text: '記住喔，下次散步遇到我一定要第一個跟我打招呼！' },
    ],
  },
  {
    id: 'rakko',
    name: '海獺師父',
    homeZone: '北側特訓場大道',
    waypoints: [
      { tx: 12.6, ty: 5.0 },
      { tx: 12.6, ty: 9.4 },
      { tx: 13.4, ty: 7.4 },
      { tx: 12.6, ty: 6.4 },
    ],
    speed: 1.35,
    restMinSec: 2.2,
    restMaxSec: 4.0,
    moodBubbles: ['💭 思考中', '✨ 開心', '💤 休息'],
    encounterChance: 0.6,
    encounterReaction: 'wave',
    encounterLines: [
      '海獺師父沉穩地點頭：「今天的步伐很穩健。」',
      '海獺師父向你舉手致意：「保持這股幹勁！」',
    ],
    dialogues: [
      { text: '實力不是一天就能累積的，每天踏實前進一點就足夠了。', en: 'Keep going step by step.', enZh: '一步一步繼續前進。' },
      { text: '北邊這條大道未來會通往正式特訓場，現在先好好熟悉村莊吧。' },
      { text: '答錯題目並不可恥，願意回頭複習並克服弱點才是真正的強者。', en: 'Never give up on learning.', enZh: '永遠不要放棄學習。' },
      { text: '戰鬥之餘也要懂得照顧自己，吃頓好飯、睡個好覺同樣重要。' },
      { text: '你最近的進步我都看在眼裡，繼續保持這份專注吧！' },
    ],
  },
  {
    id: 'kabutomushi',
    name: '小甲蟲',
    jpName: 'カブトムシ',
    isSpecialNpc: true,
    interactPrompt: '和小甲蟲聊天',
    homeZone: '廣場南側草地與花叢小徑',
    waypoints: [
      { tx: 10.8, ty: 15.6 },
      { tx: 13.4, ty: 16.2 },
      { tx: 15.2, ty: 16.0 },
      { tx: 12.2, ty: 16.8 },
    ],
    speed: 1.3,
    restMinSec: 2.0,
    restMaxSec: 4.2,
    moodBubbles: ['🎵 哼歌', '✨ 開心', '💤 休息'],
    encounterChance: 0.65,
    encounterReaction: 'happy',
    encounterLines: [
      '「♪～」小甲蟲開心地晃了晃小角！',
      '小甲蟲好奇地轉過頭望著你！',
    ],
    dialogues: [
      { text: '「♪～」（開心地晃了晃小角。）' },
      { text: '（好奇地望著你，圓圓的眼睛眨了眨。）' },
      { text: '（在陽光暖暖的草地上輕快地蹦蹦跳跳。）' },
      { text: '（似乎很喜歡開在路邊的小花，湊過去聞了聞。）' },
      { text: '（開心地舉起短短的小手向你打招呼！）' },
      { text: '（微微偏著頭，發出舒服滿足的小聲音。）' },
    ],
  },
]
