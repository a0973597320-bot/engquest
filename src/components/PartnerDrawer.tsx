import { useState } from 'react'
import { Lock } from 'lucide-react'
import { Modal } from '../screens/CodexModal'
import { useGame } from '../store/GameContext'
import { CHARACTERS, STARTER_CHARACTERS } from '../data/characters'
import type { CharacterId } from '../types'
import AvatarBadge from './AvatarBadge'

export default function PartnerDrawer({ onClose }: { onClose: () => void }) {
  const g = useGame()
  const { save } = g
  const unlocked = save.unlockedCharacters ?? STARTER_CHARACTERS
  const active = save.activeCharacter ?? 'chiikawa'
  const [banner, setBanner] = useState<string | null>(null)

  const onAction = (id: CharacterId) => {
    if (unlocked.includes(id)) {
      g.selectCharacter(id)
      const c = CHARACTERS.find((x) => x.id === id)!
      setBanner(`已切換「${c.name}」出戰！（頭像與討伐證已同步更新）`)
      return
    }
    const ok = g.recruitCharacter(id)
    if (ok) {
      const c = CHARACTERS.find((x) => x.id === id)!
      setBanner(`🎉 成功招募「${c.name}」加入討伐小隊！已自動設為出戰夥伴！`)
    }
  }

  return (
    <Modal title={`🐾 夥伴圖鑑與招募（${unlocked.length}/${CHARACTERS.length}）`} onClose={onClose}>
      <div className="mb-3 flex items-center justify-between rounded-xl border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-xs">
        <span className="font-bold text-slate-200">切換出戰夥伴會同步更新討伐證與頭像</span>
        <span className="shrink-0 font-black text-amber-300">👝 {save.coins} 報酬</span>
      </div>

      {banner && (
        <div className="fade-in mb-3 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-center text-xs font-black text-emerald-300">
          {banner}
        </div>
      )}

      <div className="space-y-2.5 pb-4">
        {CHARACTERS.map((c) => {
          const isUnlocked = unlocked.includes(c.id)
          const isActive = active === c.id
          const canBuy = save.coins >= c.price

          return (
            <div
              key={c.id}
              className={`flex items-center gap-3 rounded-2xl border-2 p-3 transition ${
                isActive
                  ? 'border-amber-300 bg-amber-400/15'
                  : isUnlocked
                    ? 'border-white/15 bg-panel2'
                    : 'border-white/10 bg-panel2/60'
              }`}
            >
              <div className="relative shrink-0">
                <AvatarBadge id={c.id} size={54} className={isUnlocked ? '' : 'grayscale opacity-80'} />
                {!isUnlocked && (
                  <span className="absolute -bottom-1 -right-1 rounded-full bg-slate-800 p-1 text-white shadow">
                    <Lock size={11} />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-black">{c.name}</span>
                  <span className="rounded-full bg-pink-400/20 px-2 py-0.5 text-[10px] font-bold text-pink-200">
                    {c.skillName}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-snug text-slate-300">{c.skillDesc}</p>
              </div>

              <div className="shrink-0">
                {isActive ? (
                  <span className="inline-block rounded-xl bg-amber-400 px-3 py-2 text-xs font-black text-black">
                    出戰中 ✓
                  </span>
                ) : isUnlocked ? (
                  <button
                    onClick={() => onAction(c.id)}
                    className="rounded-xl bg-sky-400 px-3 py-2 text-xs font-black text-black active:scale-95"
                  >
                    切換出戰
                  </button>
                ) : (
                  <button
                    onClick={() => onAction(c.id)}
                    disabled={!canBuy}
                    className={
                      canBuy
                        ? 'rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-2 text-xs font-black text-black active:scale-95'
                        : 'shop-locked-btn rounded-xl border border-slate-400/50 bg-slate-700/80 px-2.5 py-2 text-[11px] font-bold text-slate-200'
                    }
                  >
                    👝 {c.price} 招募
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Modal>
  )
}
