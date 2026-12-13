import { useState } from 'react'
import { Lock } from 'lucide-react'
import { Modal } from '../screens/CodexModal'
import { useGame, WEAPON_INFO } from '../store/GameContext'
import { CHARACTERS, STARTER_CHARACTERS } from '../data/characters'
import type { CharacterId, WeaponId } from '../types'
import AvatarBadge from './AvatarBadge'
import WeaponSvg from './WeaponSvg'
import { sfx } from '../utils/sfx'

export default function PartnerDrawer({
  onClose,
  initialTab = 'partner',
  onGoShop,
}: {
  onClose: () => void
  initialTab?: 'partner' | 'weapon'
  onGoShop?: () => void
}) {
  const g = useGame()
  const { save } = g
  const [tab, setTab] = useState<'partner' | 'weapon'>(initialTab)
  const unlocked = save.unlockedCharacters ?? STARTER_CHARACTERS
  const active = save.activeCharacter ?? 'chiikawa'
  const ownedWeapons = save.weapons ?? ['wood']
  const equippedWeapon = save.equippedWeapon ?? 'wood'
  const [banner, setBanner] = useState<string | null>(null)

  const onPartnerAction = (id: CharacterId) => {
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

  const onWeaponEquip = (w: WeaponId) => {
    g.equipWeapon(w)
    setBanner(`⚔️ 已裝備「${WEAPON_INFO[w].name}」！`)
  }

  return (
    <Modal title="🎒 出戰整備（夥伴與裝備）" onClose={onClose}>
      {/* 圓角分段切換器 */}
      <div className="segmented mb-3 grid-cols-2">
        <button data-on={tab === 'partner'} onClick={() => { sfx.click(); setTab('partner') }}>
          🐾 出戰夥伴 ({unlocked.length}/{CHARACTERS.length})
        </button>
        <button data-on={tab === 'weapon'} className="seg-sky" onClick={() => { sfx.click(); setTab('weapon') }}>
          ⚔️ 討伐裝備 ({ownedWeapons.length}/4)
        </button>
      </div>

      <div className="card-paper mb-3 flex items-center justify-between px-3 py-2 text-xs">
        <span className="font-bold text-ink2">
          {tab === 'partner' ? '頭像與出戰夥伴同步切換' : '切換已擁有的討伐叉與揮擊特效'}
        </span>
        <span className="rounded-full bg-[#FFE082] px-2.5 py-0.5 font-black text-[#5C4520]">👝 {save.coins}</span>
      </div>

      {banner && (
        <div className="fade-in mb-3 rounded-2xl border-2 border-[#6BAA6E] bg-[#E5F4E5] px-3 py-2 text-center text-xs font-black text-[#24492A]">
          {banner}
        </div>
      )}

      {tab === 'partner' ? (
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
                    <button onClick={() => onPartnerAction(c.id)} className="btn-3d btn-sky w-full py-1.5 text-xs">
                      切換出戰
                    </button>
                  ) : (
                    <button
                      onClick={() => onPartnerAction(c.id)}
                      disabled={!canBuy}
                      className={canBuy ? 'btn-3d btn-butter w-full py-1.5 text-xs' : 'shop-locked-btn w-full rounded-xl border-2 py-1.5 text-xs font-bold'}
                    >
                      👝 {c.price.toLocaleString()} 招募
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 pb-4">
          {(Object.keys(WEAPON_INFO) as WeaponId[]).map((w) => {
            const info = WEAPON_INFO[w]
            const isOwned = ownedWeapons.includes(w)
            const isEq = equippedWeapon === w
            return (
              <div
                key={w}
                className={`card-paper relative flex flex-col items-center p-3 text-center transition ${
                  isEq ? 'ring-2 ring-sky-400' : !isOwned ? 'opacity-85' : ''
                }`}
              >
                {isEq && (
                  <span className="btn-sky absolute -top-2.5 right-2 rounded-full border px-2 py-0.5 text-[10px] font-black shadow-sm">
                    裝備中 ✓
                  </span>
                )}
                <div className="relative mt-1">
                  <div
                    className={`avatar-cream flex h-16 w-16 items-center justify-center p-2 ${isOwned ? '' : 'opacity-70 grayscale'}`}
                    style={isOwned ? { boxShadow: `0 0 12px ${info.color}44` } : undefined}
                  >
                    <WeaponSvg id={w} size={46} />
                  </div>
                  {!isOwned && (
                    <span className="absolute -bottom-1 -right-1 rounded-full bg-[#5C4D44] p-1 text-white shadow">
                      <Lock size={11} />
                    </span>
                  )}
                </div>

                <div className="mt-2 text-xs font-black text-ink">{info.name}</div>
                <p className="mt-1 flex-1 text-[10px] leading-snug text-ink2">{info.desc}</p>

                <div className="mt-2.5 w-full space-y-1.5">
                  {isEq ? (
                    <button disabled className="btn-3d btn-ghost w-full py-1.5 text-xs">
                      裝備中 ✓
                    </button>
                  ) : isOwned ? (
                    <button onClick={() => onWeaponEquip(w)} className="btn-3d btn-sky w-full py-1.5 text-xs">
                      裝備
                    </button>
                  ) : (
                    <>
                      <div className="text-[11px] font-black text-amber-300">👝 {info.price.toLocaleString()} 報酬</div>
                      {onGoShop && (
                        <button
                          onClick={() => {
                            sfx.click()
                            onClose()
                            onGoShop()
                          }}
                          className="btn-3d btn-butter w-full py-1.5 text-[11px]"
                        >
                          前往鎧甲小攤販購買
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
