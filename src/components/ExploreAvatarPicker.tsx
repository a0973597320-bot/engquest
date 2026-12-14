import { useState } from 'react'
import { Check, Lock, Sparkles, X } from 'lucide-react'
import type { CharacterId } from '../types'
import { CHARACTERS } from '../data/characters'
import { CHARACTER_PERSONALITY, DAILY_CHAR_IMG } from '../utils/companionAssets'
import { isExploreSheetReady } from '../explore/exploreAnimMeta'
import { sfx } from '../utils/sfx'

interface Props {
  currentAvatarId: CharacterId
  unlockedChars: CharacterId[]
  onConfirm: (id: CharacterId) => void
  onClose: () => void
}

/**
 * Reusable 2.5D Village Player Avatar Selector.
 * Strictly allows choosing only recruited characters; changing village avatar NEVER affects
 * battle activeCharacter, daily companion, weeding companion, or room visitors.
 */
export default function ExploreAvatarPicker({ currentAvatarId, unlockedChars, onConfirm, onClose }: Props) {
  const [picked, setPicked] = useState<CharacterId>(currentAvatarId)

  const pickedChar = CHARACTERS.find((c) => c.id === picked) ?? CHARACTERS[0]
  const changed = picked !== currentAvatarId

  return (
    <div
      className="fade-in fixed inset-0 z-[105] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(26, 20, 16, 0.48)' }}
      onClick={onClose}
    >
      <div
        className="voucher-slide-in flex max-h-[86dvh] w-full max-w-[360px] flex-col rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-base font-black text-[#4A3728]">
            <Sparkles size={17} className="text-[#D96B27]" />
            <span>選擇 2.5D 村莊化身</span>
          </div>
          <button
            type="button"
            aria-label="關閉化身選擇"
            onClick={() => {
              sfx.click()
              onClose()
            }}
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#DFC7AE] bg-white text-[#5C4D44]"
          >
            <X size={16} />
          </button>
        </div>

        <p className="mt-1 shrink-0 text-[11px] font-bold leading-snug text-[#7C6758]">
          僅影響你在 2.5D 村莊裡走動的角色外觀，不影響討伐出戰、日常同行、除草或小屋夥伴設定。
        </p>

        {/* Scrollable 8-character grid */}
        <div className="scroll-y mt-3 min-h-0 flex-1 pr-0.5">
          <div className="grid grid-cols-2 gap-2.5">
            {CHARACTERS.map((c) => {
              const owned = unlockedChars.includes(c.id)
              const isCurrent = c.id === currentAvatarId
              const isSelected = c.id === picked

              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={!owned}
                  onClick={() => {
                    if (!owned) return
                    sfx.click()
                    setPicked(c.id)
                  }}
                  className={`relative flex flex-col items-center rounded-2xl border-2 p-2.5 text-center transition ${
                    !owned
                      ? 'cursor-not-allowed border-[#E5DACD] bg-[#F4EFE8]/85'
                      : isSelected
                        ? 'border-[#D96B27] bg-[#FFF2D9] shadow-sm'
                        : 'border-[#E2CEBA] bg-white active:scale-[0.98]'
                  }`}
                >
                  {isCurrent && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-[#E4F4E5] px-1.5 py-0.5 text-[9px] font-black text-[#2F6834]">
                      使用中
                    </span>
                  )}
                  {isSelected && owned && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#D96B27] text-white shadow-sm">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}
                  {!owned && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#B5A596] text-white">
                      <Lock size={11} />
                    </span>
                  )}

                  <img
                    src={DAILY_CHAR_IMG[c.id]}
                    alt={c.name}
                    className={`mt-2 h-14 w-14 object-contain ${!owned ? 'grayscale opacity-50' : ''}`}
                  />
                  <div className="mt-1 text-xs font-black text-[#4A3728]">{c.name}</div>
                  {owned && !isExploreSheetReady(c.id) && (
                    <div className="mt-0.5 rounded-full bg-[#EFE6DA] px-2 py-0.5 text-[9px] font-bold text-[#7C6758]">
                      中性佔位・行走圖待補
                    </div>
                  )}
                  {owned ? (
                    <div className="mt-0.5 line-clamp-1 text-[10px] font-bold text-[#7C6758]">
                      {CHARACTER_PERSONALITY[c.id]}
                    </div>
                  ) : (
                    <div className="mt-0.5 rounded-full bg-[#EAE0D5] px-2 py-0.5 text-[9px] font-black text-[#7C6758]">
                      🔒 需 {c.price.toLocaleString()} 報酬招募
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Footer confirm action */}
        <div className="mt-3 shrink-0 border-t border-dashed border-[#E2CEBA] pt-3">
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#6B4E3D]">
            <span>已選擇：{pickedChar.name}</span>
            <span className="text-[10px] text-[#8C7A6B]">
              已解鎖 {unlockedChars.length}/{CHARACTERS.length} 位
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                sfx.click()
                onClose()
              }}
              className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-white text-xs font-black text-[#5C4D44] active:translate-y-0.5 active:border-b-2"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click()
                onConfirm(picked)
              }}
              className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
            >
              {changed ? `換成 ${pickedChar.name} ✨` : '維持目前化身'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
