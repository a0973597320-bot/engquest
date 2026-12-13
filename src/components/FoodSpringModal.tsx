import { useMemo } from 'react'
import { ITEM_INFO } from '../store/GameContext'
import type { ItemKey } from '../types'

export interface SpringEvent {
  title: string
  img: string
  desc: string
  rewardText: string
  coins?: number
  item?: ItemKey
}

const EVENTS: Omit<SpringEvent, 'rewardText' | 'coins' | 'item'>[] = [
  {
    title: '彈珠汽水糖泉水',
    img: '/assets/scenes/food_spring_1.png',
    desc: '在草原深處發現冒著泡泡的彈珠汽水糖泉水！吉伊開心地裝了一小袋！',
  },
  {
    title: '巨無霸美食湧出地',
    img: '/assets/scenes/food_spring_2.png',
    desc: '天哪！比小可愛還高的巨無霸布丁與點心從地底湧出來了！',
  },
  {
    title: '埋在地裡的熱騰騰電鍋',
    img: '/assets/scenes/meadow.png',
    desc: '大樹草原裡居然埋著剛煮好白飯的電鍋！配上一點香鬆超級幸福！',
  },
  {
    title: '拉麵店「郎」神秘招待',
    img: '/assets/scenes/ramen_rou.png',
    desc: '風獅爺與拉麵盔甲人端出特製招待碗，吃完元氣滿滿！',
  },
  {
    title: '滾燙的味噌湯小河',
    img: '/assets/scenes/food_spring_1.png',
    desc: '小八發現了飄著海帶芽香氣的味噌湯小河，喝一口身心都暖起來了！',
  },
]

const ITEM_KEYS: ItemKey[] = ['fifty', 'hint', 'heal', 'double']

export function rollFoodSpring(): SpringEvent {
  const base = EVENTS[Math.floor(Math.random() * EVENTS.length)]
  if (Math.random() < 0.55) {
    return { ...base, coins: 15, rewardText: '免費獲得 +15 報酬 👝' }
  }
  const item = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)]
  return { ...base, item, rewardText: `免費獲得 ${ITEM_INFO[item].icon} ${ITEM_INFO[item].name} ×1` }
}

export default function FoodSpringModal({ event, onClose }: { event: SpringEvent; onClose: () => void }) {
  const sparkle = useMemo(() => ['✨', '🍡', '🍮', '🍜'][Math.floor(Math.random() * 4)], [])
  return (
    <div className="fade-in absolute inset-0 z-[85] flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border-2 border-amber-300/70 bg-panel shadow-2xl">
        <div className="relative">
          <img src={event.img} alt={event.title} className="h-44 w-full object-cover" />
          <span className="absolute left-3 top-3 rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-black shadow">
            {sparkle} 每日食物湧出地
          </span>
        </div>
        <div className="space-y-3 p-4 text-center">
          <h3 className="text-lg font-black text-amber-200">{event.title}</h3>
          <p className="rounded-xl bg-white/5 p-3 text-sm leading-relaxed text-slate-200">{event.desc}</p>
          <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 p-2.5 text-sm font-black text-emerald-300">
            🎁 {event.rewardText}
          </div>
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 font-black text-black active:scale-95"
          >
            開心收下！
          </button>
        </div>
      </div>
    </div>
  )
}
