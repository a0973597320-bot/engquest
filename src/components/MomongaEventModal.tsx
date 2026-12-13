import { useMemo, useState } from 'react'
import { ITEM_INFO, useGame } from '../store/GameContext'
import type { ItemKey } from '../types'
import { sfx } from '../utils/sfx'

const TAUNTS = [
  '「喂！看我看我！快點稱讚我超級可愛的ッ！（褒めろッ！）」',
  '「哼！這麼努力討伐，應該順便誇獎一下可愛的我吧！」',
  '「喂——！不要只顧著看委託板！快說『飛鼠世界第一可愛』ッ！」',
]

const PRAISE_REPLIES = [
  '「哼哼，算你識貨！這些報酬就賞給你吧！」',
  '「哇哈哈！我就知道我很可愛！拿去吧，這是獎賞！」',
]

const IGNORE_REPLIES = [
  '「喂！不准無視我啦！下次一定要誇我！」',
  '「呿！居然假裝沒看到…我會記住的喔！！」',
]

const ITEM_KEYS: ItemKey[] = ['fifty', 'hint', 'heal', 'double']

export default function MomongaEventModal({ onClose }: { onClose: () => void }) {
  const g = useGame()
  const taunt = useMemo(() => TAUNTS[Math.floor(Math.random() * TAUNTS.length)], [])
  const [outcome, setOutcome] = useState<{ reply: string; reward?: string } | null>(null)

  const onPraise = () => {
    sfx.coin()
    sfx.playVoice('armor_shop')
    g.addCoins(10)
    let reward = '獲得 +10 報酬 👝'
    if (Math.random() < 0.4) {
      const k = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)]
      g.update((s) => ({ ...s, items: { ...s.items, [k]: (s.items[k] ?? 0) + 1 } }))
      reward += ` ＋ 額外贈送 ${ITEM_INFO[k].icon} ${ITEM_INFO[k].name} ×1！`
    }
    setOutcome({
      reply: PRAISE_REPLIES[Math.floor(Math.random() * PRAISE_REPLIES.length)],
      reward,
    })
  }

  const onIgnore = () => {
    sfx.click()
    setOutcome({
      reply: IGNORE_REPLIES[Math.floor(Math.random() * IGNORE_REPLIES.length)],
    })
  }

  return (
    <div className="fade-in absolute inset-0 z-[85] flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border-2 border-pink-300/70 bg-panel shadow-2xl">
        <div className="relative">
          <img src="/assets/scenes/momonga_night.png" alt="飛鼠突襲" className="h-44 w-full object-cover" />
          <span className="absolute left-3 top-3 rounded-full bg-fuchsia-600 px-3 py-1 text-xs font-black text-white shadow">
            ✨ 突發事件・飛鼠突襲！
          </span>
        </div>

        <div className="space-y-3 p-4 text-center">
          <h3 className="text-lg font-black text-pink-200">飛鼠（モモンガ）</h3>
          <p className="rounded-xl bg-white/5 p-3 text-sm leading-relaxed text-slate-100">
            {outcome ? outcome.reply : taunt}
          </p>

          {outcome ? (
            <>
              {outcome.reward && (
                <div className="rounded-xl border border-amber-300/50 bg-amber-400/15 p-2.5 text-sm font-black text-amber-200">
                  🎁 {outcome.reward}
                </div>
              )}
              <button
                onClick={onClose}
                className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 font-black text-black active:scale-95"
              >
                收下並回到委託板
              </button>
            </>
          ) : (
            <div className="space-y-2">
              <button
                onClick={onPraise}
                className="w-full rounded-xl bg-gradient-to-r from-pink-400 to-amber-300 py-3 text-sm font-black text-black shadow active:scale-95"
              >
                ✨ 哇—！世界第一可愛!!
              </button>
              <button
                onClick={onIgnore}
                className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 text-xs font-bold text-slate-300 active:scale-95"
              >
                🏃（假裝沒看到，默默走開）
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
