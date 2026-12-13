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
      setBanner(`已切換「${c.name}」出戰！（頭像與討伐證已同步）`)
      return
    }
    const ok = g.recruitCharacter(id)
    if (ok) {
      const c = CHARACTERS.find((x) => x.id === id)!
      setBanner(`🎉 成功招募「${c.name}」加入討伐小隊！`)
    }
  }

  return (
    <Modal title={`🐾 小可愛夥伴圖鑑（${unlocked.length}/${CHARACTERS.length}）`} onClose={onClose}>
      <div className="card-paper mb-3 flex items-center justify-between px-3 py-2 text-xs">
        <span className="font-bold text-ink2">頭像與出戰夥伴同步切換</span>
        <span className="rounded-full bg-[#FFE082] px-2.5 py-0.5 font-black text-[#5C4520]">👝 {save.coins} 報酬</span>
      </div>

      {banner && (
        <div className="fade-in mb-3 rounded-2xl border-2 border-[#6BAA6E] bg-[#E5F4E5] px-3 py-2 text-center text-xs font-black text-[#24492A]">
          {banner}
        </div>
      )}

      {/* 兩欄粉嫩手遊角色卡片 */}
      <div className="grid grid-cols-2 gap-3 pb-4">
        {CHARACTERS.map((c) => {
          const isUnlocked = unlocked.includes(c.id)
          const isActive = active === c.id
          const canBuy = save.coins >= c.price

          return (
            <div
              key={c.id}
              className={`card-paper relative flex flex-col items-center p-3 text-center transition ${
                isActive ? 'ring-2 ring-pink-400' : !isUnlocked ? 'opacity-85' : ''
              }`}
              style={isActive ? { borderColor: '#D9849F' } : undefined}
            >
              {isActive && (
                <span className="btn-pink absolute -top-2.5 right-2 rounded-full border px-2 py-0.5 text-[10px] font-black shadow-sm">
                  出戰中 ✓
                </span>
              )}

              <div className="relative mt-1">
                <AvatarBadge id={c.id} size={64} className={isUnlocked ? '' : 'opacity-75 grayscale'} />
                {!isUnlocked && (
                  <span className="absolute -bottom-1 -right-1 rounded-full bg-[#5C4D44] p-1 text-white shadow">
                    <Lock size={11} />
                  </span>
                )}
              </div>

              <div className="mt-2 text-sm font-black text-ink">{c.name}</div>
              <span className="chip mt-1">{c.skillName}</span>
              <p className="mt-1.5 flex-1 text-[11px] leading-snug text-ink2">{c.skillDesc}</p>

              <div className="mt-3 w-full">
                {isActive ? (
                  <button disabled className="btn-3d btn-ghost w-full py-1.5 text-xs">
                    目前出戰
                  </button>
                ) : isUnlocked ? (
                  <button onClick={() => onAction(c.id)} className="btn-3d btn-sky w-full py-1.5 text-xs">
                    切換出戰
                  </button>
                ) : (
                  <button
                    onClick={() => onAction(c.id)}
                    disabled={!canBuy}
                    className={canBuy ? 'btn-3d btn-butter w-full py-1.5 text-xs' : 'shop-locked-btn w-full rounded-xl border-2 py-1.5 text-xs font-bold'}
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
