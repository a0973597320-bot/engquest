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
    title: '小八的洞窟暖呼呼家常餐',
    img: '/assets/scenes/food_spring_1.png',
    desc: '在小八的洞窟家裡，兩個人一起捧著熱騰騰的碗開心吃飯，幸福感滿滿！',
  },
  {
    title: '草原上的巨無霸鬆餅湧出地',
    img: '/assets/scenes/food_spring_2.png',
    desc: '草地上冒出比身體還大的香甜鬆餅！吉伊與烏薩奇大口啃著奶油鬆餅超滿足！',
  },
  {
    title: '大樹草原的彈珠汽水糖驚喜',
    img: '/assets/scenes/meadow.png',
    desc: '在微風吹拂的大樹草原溪邊散步，意外發現亮晶晶的驚喜補給，心情瞬間變好了！',
  },
  {
    title: '拉麵店「郎」特製招待碗',
    img: '/assets/scenes/ramen_rou.png',
    desc: '風獅爺與拉麵盔甲人端出蒜泥蔬菜滿滿的特製招待拉麵，吃完元氣百倍！',
  },
]

const ITEM_KEYS: ItemKey[] = ['fifty', 'hint', 'heal', 'double']

export function rollFoodSpring(): SpringEvent {
  const base = EVENTS[Math.floor(Math.random() * EVENTS.length)]
  if (Math.random() < 0.6) {
    const coins = 35 + Math.floor(Math.random() * 16) // 35 ~ 50 報酬
    return { ...base, coins, rewardText: `免費獲得 +${coins} 報酬` }
  }
  const item = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)]
  return { ...base, item, rewardText: `免費獲得「${ITEM_INFO[item].name}」×1` }
}

export default function FoodSpringModal({ event, onClose }: { event: SpringEvent; onClose: () => void }) {
  return (
    <div className="fade-in absolute inset-0 z-[85] flex items-center justify-center bg-black/80 p-4">
      <div className="notebook-card w-full max-w-sm overflow-hidden shadow-2xl">
        <div className="relative">
          <img src={event.img} alt={event.title} className="h-48 w-full object-cover" />
          <span className="btn-butter absolute left-3 top-3 rounded-full border-2 border-[#6B4E3D] px-3 py-1 text-xs font-black text-[#5C4D44] shadow">
            每日食物湧出地
          </span>
        </div>
        <div className="space-y-3 p-4 text-center">
          <h3 className="text-lg font-black text-ink">{event.title}</h3>
          <p className="rounded-2xl border border-[#E8D5C4] bg-white/5 px-3.5 py-2.5 text-sm leading-relaxed text-ink2">
            {event.desc}
          </p>
          <div className="rounded-2xl border-2 border-[#81C784] bg-[#E5F4E5] px-3 py-2 text-sm font-black text-[#24492A]">
            {event.rewardText}
          </div>
          <button
            onClick={onClose}
            className="btn-3d btn-butter w-full !rounded-full !border-2 !border-b-4 !border-[#6B4E3D] py-3 text-base text-[#5C4D44]"
          >
            開心收下！
          </button>
        </div>
      </div>
    </div>
  )
}
