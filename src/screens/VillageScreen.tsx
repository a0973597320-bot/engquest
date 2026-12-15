import { useEffect, useState } from 'react'
import { ChevronDown, Compass, HelpCircle, Settings } from 'lucide-react'
import { useGame } from '../store/GameContext'
import { getRankTitle, todayStr } from '../utils/storage'
import { STARTER_CHARACTERS } from '../data/characters'
import FoodSpringModal, { rollFoodSpring, type SpringEvent } from '../components/FoodSpringModal'
import CompanionSelector from '../components/CompanionSelector'
import { TutorialModalGuide } from '../components/TutorialOverlay'
import { SCENE_GUIDES } from '../data/tutorialGuides'
import { DAILY_CHAR_IMG, getEffectiveDailyPartner } from '../utils/companionAssets'
import { getWeedingVillageBadge } from '../utils/weedingStore'
import { getRamenVillageBadge } from '../utils/ramenStore'
import { setTutorialStatus, shouldAutoStartTutorial } from '../utils/tutorialStore'
import { sfx } from '../utils/sfx'

interface Props {
  onGoMap: () => void
  onGoShop: () => void
  onOpenWeeding: () => void
  onOpenRoom: () => void
  onOpenRamen: () => void
  onOpenExplore: () => void
  onOpenSettings: () => void
  autoOpenFoodSpring?: boolean
  onFoodSpringHandled?: () => void
  onFoodSpringClosed?: () => void
}

interface LandmarkNotice {
  title: string
  message: string
  accent: string
}

export default function VillageScreen({
  onGoMap,
  onGoShop,
  onOpenWeeding,
  onOpenRoom,
  onOpenRamen,
  onOpenExplore,
  onOpenSettings,
  autoOpenFoodSpring = false,
  onFoodSpringHandled,
  onFoodSpringClosed,
}: Props) {
  const g = useGame()
  const { save, profileId } = g
  const [notice, setNotice] = useState<LandmarkNotice | null>(null)
  const [showPartners, setShowPartners] = useState(false)
  const [springEvent, setSpringEvent] = useState<SpringEvent | null>(null)
  const [activeGuide, setActiveGuide] = useState<'village' | 'food_spring' | null>(() =>
    shouldAutoStartTutorial(profileId, 'village') ? 'village' : null,
  )
  const springKey = `engquest_food_spring_${profileId}`
  const [springClaimed, setSpringClaimed] = useState(() => localStorage.getItem(springKey) === todayStr())

  const totalUnlocked = Object.keys(save.unlocked).length
  const rank = getRankTitle(totalUnlocked)
  const unlockedChars = save.unlockedCharacters ?? STARTER_CHARACTERS
  const dailyPartnerId = getEffectiveDailyPartner(profileId, save.activeCharacter ?? 'chiikawa', unlockedChars)
  const weedingBadge = getWeedingVillageBadge(profileId)
  const ramenBadge = getRamenVillageBadge(profileId)

  const tap = (fn: () => void) => {
    sfx.click()
    fn()
  }

  const openFoodSpring = () => {
    if (springClaimed) {
      sfx.click()
      setNotice({
        title: '美食湧出地',
        message: '今天的湧出地美食已經領取完畢囉！明天再來看看會湧出什麼驚喜吧 🍮',
        accent: '#FFF0B3',
      })
      return
    }
    sfx.coin()
    const ev = rollFoodSpring()
    if (ev.coins) g.addCoins(ev.coins)
    if (ev.item) {
      const k = ev.item
      g.update((s) => ({ ...s, items: { ...s.items, [k]: (s.items[k] ?? 0) + 1 } }))
    }
    localStorage.setItem(springKey, todayStr())
    setSpringClaimed(true)
    setSpringEvent(ev)
  }

  useEffect(() => {
    if (!autoOpenFoodSpring) return
    onFoodSpringHandled?.()
    openFoodSpring()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenFoodSpring])

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      {/* Full-bleed 9:16 Chiikawa Village world map */}
      <img
        src="/assets/scenes/village_map.png"
        alt="小可愛生活村"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Top HUD overlaid cleanly on the blue sky area — >= 44px touch targets, protected by Safe Area */}
      <div className="safe-t relative z-20 flex items-center justify-between gap-2 px-3">
        {/* Left: entire pill (avatar + player nickname + rank + chevron) opens Global CompanionSelector */}
        <button
          type="button"
          onClick={() => tap(() => setShowPartners(true))}
          aria-label="管理我的夥伴"
          className="flex min-h-[44px] min-w-0 items-center gap-2 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] py-1 pl-1.5 pr-3 text-left shadow-md transition active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B4E3D]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#DFC7AE] bg-[#FFF8E9] p-0.5">
            <img src={DAILY_CHAR_IMG[dailyPartnerId]} alt="" className="h-full w-full object-contain" />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-xs font-black text-[#4A3728]">{save.profile?.nickname ?? '除草新人'}</div>
            <div className="truncate text-[10px] font-bold text-[#9A6619]">{rank.title}</div>
          </div>
          <ChevronDown size={15} className="shrink-0 text-[#8C7A6B]" />
        </button>

        {/* Right: coins display + Help (?) + 44x44 Settings gear button */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-1.5 text-xs font-black text-[#6B4E3D] shadow-md">
            👝 {save.coins.toLocaleString()}
          </div>
          <button
            type="button"
            onClick={() => tap(() => setActiveGuide('village'))}
            aria-label="生活村玩法導覽"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B4E3D]"
          >
            <HelpCircle size={18} strokeWidth={2.4} />
          </button>
          <button
            type="button"
            onClick={() => tap(onOpenSettings)}
            aria-label="設定與同步"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5 active:border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B4E3D]"
          >
            <Settings size={19} strokeWidth={2.4} />
          </button>
        </div>
      </div>

      {/* Compact 2.5D Explore Prototype entry pill cleanly tucked in upper sky area */}
      <div className="pointer-events-none relative z-20 mt-1.5 flex justify-center px-3">
        <button
          type="button"
          onClick={() => tap(onOpenExplore)}
          className="pointer-events-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF8E9]/95 px-3.5 py-1 text-xs font-black text-[#5C3A21] shadow-md active:translate-y-0.5 active:border-b-2"
        >
          <Compass size={15} className="text-[#D96B27]" />
          <span>探索村莊・試玩版</span>
          <span className="rounded-full bg-[#FFE082] px-1.5 py-0.5 text-[9px] font-black text-[#6B4E3D]">2.5D</span>
        </button>
      </div>

      {/* 6 Non-overlapping Interactive Building + Label Hit Zones (tapping building OR label works!) */}
      <div className="pointer-events-none absolute inset-0 z-10">
        {/* 1. Top-Left: Pink dome house -> 我的小屋 */}
        <LandmarkZone
          className="left-[4%] top-[16%] h-[19%] w-[44%]"
          label="我的小屋"
          onClick={() => tap(onOpenRoom)}
        />

        {/* 2. Top-Right: Clover & dandelion hill -> 除草草原 (打工 / 工作中 / 散步) */}
        <LandmarkZone
          className="right-[4%] top-[16%] h-[19%] w-[44%]"
          label="除草草原"
          badge={weedingBadge.label}
          highlight={weedingBadge.isActive}
          onClick={() => tap(onOpenWeeding)}
        />

        {/* 3. Middle-Left: Wooden cabin & notice board -> 勞動受理處 */}
        <LandmarkZone
          className="left-[4%] top-[39%] h-[20%] w-[44%]"
          label="勞動受理處"
          onClick={() => tap(onGoMap)}
        />

        {/* 4. Middle-Right: Orange-red curtain ramen shop -> 拉麵店「郎」 */}
        <LandmarkZone
          className="right-[4%] top-[39%] h-[20%] w-[44%]"
          label="拉麵店「郎」"
          badge={ramenBadge.label}
          highlight={ramenBadge.isActive}
          onClick={() => tap(onOpenRamen)}
        />

        {/* 5. Bottom-Left: Pink-white striped stall -> 鎧甲小攤販 */}
        <LandmarkZone
          className="left-[4%] top-[63%] h-[20%] w-[44%]"
          label="鎧甲小攤販"
          onClick={() => tap(onGoShop)}
        />

        {/* 6. Bottom-Right: Giant pudding spring -> 美食湧出地 (Daily Free Reward) */}
        <LandmarkZone
          className="right-[4%] top-[63%] h-[20%] w-[44%]"
          label="美食湧出地"
          badge={!springClaimed ? '✨領獎' : undefined}
          dot={!springClaimed}
          onClick={openFoodSpring}
        />
      </div>

      {springEvent && (
        <FoodSpringModal
          event={springEvent}
          onClose={() => {
            setSpringEvent(null)
            onFoodSpringClosed?.()
          }}
        />
      )}
      {showPartners && <CompanionSelector mode="village" onClose={() => setShowPartners(false)} />}
      {activeGuide && (
        <TutorialModalGuide
          title={SCENE_GUIDES[activeGuide].title}
          steps={SCENE_GUIDES[activeGuide].steps}
          onComplete={() => {
            setTutorialStatus(profileId, activeGuide, 'completed')
            setActiveGuide(null)
          }}
          onSkip={() => {
            setTutorialStatus(profileId, activeGuide, 'skipped')
            setActiveGuide(null)
          }}
        />
      )}

      {/* Cute Coming-Soon Modal Card */}
      {notice && (
        <div
          className="fade-in fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-6 backdrop-blur-[1px]"
          onClick={() => setNotice(null)}
        >
          <div
            className="voucher-slide-in w-full max-w-[300px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <span
              className="inline-block rounded-full border-2 border-[#6B4E3D] px-3.5 py-0.5 text-xs font-black text-[#4A3728]"
              style={{ backgroundColor: notice.accent }}
            >
              {notice.title}
            </span>
            <p className="mt-3.5 text-base font-black leading-relaxed text-[#4A3728]">{notice.message}</p>
            <button
              type="button"
              onClick={() => {
                sfx.click()
                setNotice(null)
                onFoodSpringClosed?.()
              }}
              className="btn-3d btn-butter mt-4 min-h-[44px] w-full !rounded-full !border-2 !border-b-4 !border-[#6B4E3D] py-2 text-sm"
            >
              好喔！
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function LandmarkZone({
  className,
  label,
  badge,
  highlight = false,
  dot = false,
  onClick,
}: {
  className: string
  label: string
  badge?: string
  highlight?: boolean
  dot?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`pointer-events-auto group absolute flex flex-col items-center justify-end pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B4E3D] rounded-3xl ${className}`}
    >
      <span
        style={{ backgroundColor: '#FFF8E9' }}
        className={`relative inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-full border-2 border-b-[3.5px] border-[#6B4E3D] bg-[#FFF8E9] px-3 py-1 text-xs font-black text-[#4A3728] shadow-md transition group-active:translate-y-0.5 group-active:border-b-2 ${
          highlight ? 'ring-2 ring-[#A5D6A7]' : dot ? 'ring-2 ring-[#FFE082]' : ''
        }`}
      >
        {dot && (
          <span className="absolute -right-1 -top-1 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full border border-white bg-rose-500" />
          </span>
        )}
        <span>{label}</span>
        {badge && (
          <span className="rounded-full border border-[#5D9460] bg-[#D8F3DA] px-1.5 py-0.5 text-[9px] font-black leading-none text-[#255C2A]">
            {badge}
          </span>
        )}
      </span>
    </button>
  )
}
