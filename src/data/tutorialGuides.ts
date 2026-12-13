import type { GuideStep } from '../components/TutorialOverlay'
import { SHISA_POSE_IMG } from '../utils/ramenStore'

export const SCENE_GUIDES: Record<'village' | 'battle' | 'room' | 'shop' | 'mistakes' | 'food_spring', { title: string; steps: GuideStep[] }> = {
  village: {
    title: '小可愛生活村導覽',
    steps: [
      {
        title: '六大地標探索',
        text: '點擊地圖上的建築或名稱，就能前往我的小屋、除草草原、勞動受理處（英文討伐）、拉麵店「郎」、鎧甲小攤販與美食湧出地！',
        speaker: '小八貓',
        avatarImg: '/assets/characters/daily/hachiware_daily.png',
      },
      {
        title: '夥伴管理與角色分工',
        text: '點左上角頭像膠囊可以管理夥伴！日常同行、討伐出戰（含專屬被動技能）、除草陪伴與小屋作客都可以分開指定喔！',
        speaker: '吉伊卡哇',
        avatarImg: '/assets/characters/daily/chiikawa_daily.png',
      },
      {
        title: '共用報酬錢包',
        text: '英文討伐、除草打工與拉麵打工賺到的報酬全部放進同一個錢包，可以用來招募夥伴、買裝備、布置小屋與吃拉麵！',
        speaker: '烏薩奇',
        avatarImg: '/assets/characters/daily/usagi_daily.png',
      },
    ],
  },
  battle: {
    title: '英文討伐戰鬥導覽',
    steps: [
      {
        title: '答題討伐與連擊',
        text: '選出正確答案就能攻擊怪物累積 Combo 連擊！答錯會扣一顆愛心，下方答題解析會標出關鍵字與中文翻譯。',
        speaker: '吉伊卡哇',
        avatarImg: '/assets/characters/daily/chiikawa_daily.png',
      },
      {
        title: '正常速與慢速英文朗讀',
        text: '題目與解析區都有「🔊 正常速」與「🐢 慢速」發音按鈕，聽力題也能重複聆聽再作答！',
        speaker: '小八貓',
        avatarImg: '/assets/characters/daily/hachiware_daily.png',
      },
    ],
  },
  room: {
    title: '我的小屋導覽',
    steps: [
      {
        title: '布置風格與邀請夥伴',
        text: '點下方「布置小屋」可購買並切換不同房間主題；「邀請夥伴」可讓 1～2 位已招募的小可愛來作客！',
        speaker: '吉伊卡哇',
        avatarImg: '/assets/characters/daily/chiikawa_daily.png',
      },
      {
        title: '收藏圖鑑與日夜光影',
        text: '「收藏圖鑑」展示除草撿到的小物與除草檢定獎狀；點「休息一下」可隨時切換白天與夜晚睡眠模式喔！',
        speaker: '小八貓',
        avatarImg: '/assets/characters/daily/hachiware_daily.png',
      },
    ],
  },
  shop: {
    title: '鎧甲小攤販導覽',
    steps: [
      {
        title: '補給道具與討伐裝備',
        text: '這裡可以購買戰鬥用的提示、刪錯、回血與加倍道具，以及更帥氣的討伐叉裝備！',
        speaker: '獅薩',
        avatarImg: SHISA_POSE_IMG.welcome,
      },
      {
        title: '招募新夥伴',
        text: '存夠報酬後也能在夥伴管理或出戰整備抽屜招募風獅爺（獅薩）、栗子饅頭、古本屋、小桃與海獺師父加入喔！',
        speaker: '海獺師父',
        avatarImg: '/assets/characters/daily/rakko_daily.png',
      },
    ],
  },
  mistakes: {
    title: '師父特訓場導覽',
    steps: [
      {
        title: '錯題復仇戰與紀錄',
        text: '討伐中答錯的單字與文法題都會自動收錄在這裡！點「開始復仇特訓」專攻弱點，答對後就能標記為已掌握。',
        speaker: '海獺師父',
        avatarImg: '/assets/characters/daily/rakko_daily.png',
      },
    ],
  },
  food_spring: {
    title: '美食湧出地導覽',
    steps: [
      {
        title: '每日免費驚喜領取',
        text: '每天都可以來美食湧出地免費探索一次，隨機獲得討伐報酬或實用戰鬥補給道具！記得每天回來逛逛喔！',
        speaker: '烏薩奇',
        avatarImg: '/assets/characters/daily/usagi_daily.png',
      },
    ],
  },
}
