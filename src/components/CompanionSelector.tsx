import { useEffect, useRef, useState } from 'react'
import { Check, Link2, Lock, X } from 'lucide-react'
import type { CharacterId } from '../types'
import { useGame } from '../store/GameContext'
import { CHARACTERS, STARTER_CHARACTERS } from '../data/characters'
import {
  CHARACTER_PERSONALITY,
  DAILY_CHAR_IMG,
  getEffectiveDailyPartner,
  readLifestyleCompanions,
  writeLifestyleCompanions,
} from '../utils/companionAssets'
import { sfx } from '../utils/sfx'

export type CompanionSelectorMode = 'village' | 'weeding' | 'shop'

interface Props {
  mode: CompanionSelectorMode
  /** For 'weeding' mode: currently active weeding companion & whether following daily */
  weedingCurrentId?: CharacterId
  weedingFollowingDaily?: boolean
  onSelectWeeding?: (id: CharacterId | null) => void
  onClose: () => void
}

export default function CompanionSelector({
  mode,
  weedingCurrentId,
  weedingFollowingDaily = true,
  onSelectWeeding,
  onClose,
}: Props) {
  const g = useGame()
  const { save, profileId } = g
  const unlocked = save.unlockedCharacters ?? STARTER_CHARACTERS
  const battleChar: CharacterId = save.activeCharacter ?? 'chiikawa'

  const [villageTab, setVillageTab] = useState<'daily' | 'battle'>('daily')
  const [dailyChar, setDailyChar] = useState<CharacterId>(() =>
    getEffectiveDailyPartner(profileId, battleChar, unlocked),
  )
  const listRef = useRef<HTMLDivElement | null>(null)

  // Always reset scroll position to top when drawer opens or mode tab switches
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = 0
    }
  }, [villageTab, mode])

  const handlePickDaily = (id: CharacterId) => {
    if (!unlocked.includes(id)) return
    sfx.click()
    const prev = readLifestyleCompanions(profileId)
    writeLifestyleCompanions(profileId, { ...prev, dailyPartnerId: id })
    setDailyChar(id)
  }

  const handlePickBattle = (id: CharacterId) => {
    if (!unlocked.includes(id)) return
    sfx.click()
    g.selectCharacter(id)
  }

  const handleRecruit = (id: CharacterId) => {
    if (g.recruitCharacter(id)) {
      sfx.victory()
    }
  }

  const title =
    mode === 'weeding'
      ? '🐾 選擇除草陪伴夥伴'
      : mode === 'shop'
        ? '🐾 夥伴招募一覽'
        : '🐾 我的夥伴'

  const subtitle =
    mode === 'weeding'
      ? '僅更換草原陪伴角色，不影響討伐出戰陣容與目前進度'
      : mode === 'shop'
        ? '查看已招募與可招募夥伴，招募後可用於討伐與生活場景'
        : villageTab === 'daily'
          ? '設定生活村與休閒活動的日常同行夥伴（不影響戰鬥）'
          : '設定下一場英文討伐的出戰夥伴與被動技能'

  return (
    <div
      className="fade-in fixed inset-0 z-[90] flex flex-col justify-end bg-black/45 pt-[calc(var(--sat)+16px)] backdrop-blur-[1px]"
      onClick={onClose}
    >
      {/* Explicit height + overflow-hidden prevents iOS WebKit flexbox from clipping top cards under header */}
      <div
        className="drawer-up mx-auto flex h-[84dvh] max-h-[calc(100dvh-var(--sat)-18px)] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border-t-2 border-[#6B4E3D] bg-[#FFFDF6] text-[#4A3728] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header — occupies real flex height, never overlaps card list */}
        <div className="shrink-0 border-b border-[#E8D5C4] bg-[#FFFDF6] px-4 pb-2.5 pt-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 pt-0.5">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-[#4A3728]">{title}</h3>
                <span className="rounded-full bg-[#FFF4CC] px-2 py-0.5 text-[10px] font-black text-[#8F5312]">
                  👝 {save.coins.toLocaleString()}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] font-bold leading-snug text-[#8C7A6B]">{subtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉夥伴清單"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#D8BFA8] bg-[#FFF5E8] text-[#5C4D44] active:scale-95"
            >
              <X size={18} strokeWidth={2.5} />
            </button>
          </div>

          {/* Village mode: 2-tab switch (Daily Companion vs Battle Companion) */}
          {mode === 'village' && (
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-full border border-[#DFC7AE] bg-[#F7EFE4] p-1">
              <button
                type="button"
                onClick={() => {
                  sfx.click()
                  setVillageTab('daily')
                }}
                className={`min-h-[38px] rounded-full py-1.5 text-xs font-black transition ${
                  villageTab === 'daily'
                    ? 'bg-[#D8F3DA] text-[#255C2A] shadow-sm'
                    : 'text-[#8C7A6B]'
                }`}
              >
                🌿 日常同行夥伴
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click()
                  setVillageTab('battle')
                }}
                className={`min-h-[38px] rounded-full py-1.5 text-xs font-black transition ${
                  villageTab === 'battle'
                    ? 'bg-[#F8BBD0] text-[#5C3443] shadow-sm'
                    : 'text-[#8C7A6B]'
                }`}
              >
                ⚔️ 討伐出戰夥伴
              </button>
            </div>
          )}

          {/* Weeding mode: quick button to follow daily companion */}
          {mode === 'weeding' && onSelectWeeding && (
            <div className="mt-2 flex items-center justify-between rounded-2xl border border-[#DFC7AE] bg-[#FFF8EC] px-3 py-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#5C4D44]">
                <Link2 size={13} className="text-[#5D9460]" />
                {weedingFollowingDaily ? '目前跟隨日常同行夥伴' : '目前為除草專屬指定夥伴'}
              </span>
              {!weedingFollowingDaily && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click()
                    onSelectWeeding(null)
                    onClose()
                  }}
                  className="min-h-[32px] rounded-full border border-[#5D9460] bg-[#E4F4E5] px-2.5 py-0.5 text-[10px] font-black text-[#2F6834]"
                >
                  恢復跟隨日常
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Character Grid — starts cleanly below fixed header, resets to top on tab switch */}
        <div
          ref={listRef}
          className="scroll-y min-h-0 flex-1 overscroll-contain px-3.5 pt-3 pb-[calc(var(--sab)+24px)]"
        >
          <div className="grid grid-cols-2 gap-2.5">
            {CHARACTERS.map((c) => {
              const isUnlocked = unlocked.includes(c.id)
              const canAfford = save.coins >= c.price
              const isSelected =
                mode === 'weeding'
                  ? weedingCurrentId === c.id
                  : mode === 'village'
                    ? villageTab === 'daily'
                      ? dailyChar === c.id
                      : battleChar === c.id
                    : battleChar === c.id

              const selectedBorder =
                mode === 'weeding' || (mode === 'village' && villageTab === 'daily')
                  ? 'border-[#5D9460] bg-[#F1FAF0] ring-2 ring-[#A5D6A7]/70'
                  : 'border-[#D9849F] bg-[#FFF5F8] ring-2 ring-[#F8BBD0]/70'

              return (
                <div
                  key={c.id}
                  onClick={() => {
                    if (!isUnlocked) return
                    if (mode === 'weeding' && onSelectWeeding) {
                      sfx.click()
                      onSelectWeeding(c.id)
                      onClose()
                    } else if (mode === 'village') {
                      if (villageTab === 'daily') handlePickDaily(c.id)
                      else handlePickBattle(c.id)
                    } else if (mode === 'shop') {
                      handlePickBattle(c.id)
                    }
                  }}
                  role={isUnlocked ? 'button' : undefined}
                  tabIndex={isUnlocked ? 0 : -1}
                  onKeyDown={(e) => {
                    if (!isUnlocked || (e.key !== 'Enter' && e.key !== ' ')) return
                    e.preventDefault()
                    if (mode === 'weeding' && onSelectWeeding) {
                      sfx.click()
                      onSelectWeeding(c.id)
                      onClose()
                    } else if (mode === 'village') {
                      if (villageTab === 'daily') handlePickDaily(c.id)
                      else handlePickBattle(c.id)
                    } else if (mode === 'shop') {
                      handlePickBattle(c.id)
                    }
                  }}
                  className={`relative flex flex-col items-center rounded-2xl border-2 p-2 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B4E3D] ${
                    isSelected
                      ? selectedBorder
                      : isUnlocked
                        ? 'cursor-pointer border-[#E8D5C4] bg-white active:scale-[0.98]'
                        : 'border-dashed border-[#DFC7AE] bg-[#F7F1E8]'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#5D9460] text-white shadow-sm">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}

                  <div className="relative h-16 w-16">
                    <img
                      src={DAILY_CHAR_IMG[c.id]}
                      alt={c.name}
                      draggable={false}
                      className={`h-full w-full object-contain ${isUnlocked ? '' : 'opacity-50 grayscale'}`}
                    />
                    {!isUnlocked && (
                      <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[#5C4D44] p-1 text-white shadow">
                        <Lock size={9} />
                      </span>
                    )}
                  </div>

                  <div className="mt-1 text-xs font-black text-[#4A3728]">{c.name}</div>
                  <p className="mt-0.5 line-clamp-2 min-h-[24px] text-[10px] font-bold leading-tight text-[#8C7A6B]">
                    {mode === 'village' && villageTab === 'battle'
                      ? `${c.skillName}：${c.skillDesc}`
                      : CHARACTER_PERSONALITY[c.id]}
                  </p>

                  <div className="mt-1.5 w-full">
                    {isUnlocked ? (
                      <div
                        className={`rounded-xl py-1 text-[10px] font-black ${
                          isSelected
                            ? 'bg-[#E4F4E5] text-[#2F6834]'
                            : 'bg-[#FFF5E8] text-[#6B5344]'
                        }`}
                      >
                        {isSelected
                          ? mode === 'weeding'
                            ? '除草陪伴中 ✓'
                            : mode === 'village' && villageTab === 'daily'
                              ? '日常同行中 ✓'
                              : '討伐出戰中 ✓'
                          : '點擊切換'}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRecruit(c.id)
                        }}
                        className={
                          canAfford
                            ? 'btn-3d btn-butter min-h-[34px] w-full !rounded-xl !border-2 !border-b-[3px] !border-[#6B4E3D] py-1 text-[11px]'
                            : 'min-h-[34px] w-full rounded-xl border border-[#D8C6B6] bg-[#EFE6DA] py-1 text-[10px] font-black text-[#8C7A6B]'
                        }
                      >
                        👝 {c.price.toLocaleString()} 招募
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
