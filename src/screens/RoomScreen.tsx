import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, Check, HelpCircle, Lock, Moon, Paintbrush, Sparkles, Sun, Users, X } from 'lucide-react'
import type { CharacterId } from '../types'
import { useGame } from '../store/GameContext'
import { CHARACTERS, STARTER_CHARACTERS, getCharacter } from '../data/characters'
import { todayStr } from '../utils/storage'
import AvatarBadge from '../components/AvatarBadge'
import { sfx } from '../utils/sfx'
import { DAILY_CHAR_IMG, GRASSLAND_COLLECTIBLES, SLEEP_CHAR_IMG, readWeedingStore, type CollectibleDef } from '../utils/weedingStore'
import { getCharacterVisualScale, hasDedicatedSleepSprite } from '../utils/companionAssets'
import { TutorialModalGuide } from '../components/TutorialOverlay'
import { SCENE_GUIDES } from '../data/tutorialGuides'
import { setTutorialStatus, shouldAutoStartTutorial } from '../utils/tutorialStore'
import { makeTxId, spendServerEconomy } from '../lib/economyClient'

type RoomThemeId = 'wood' | 'sky' | 'pink' | 'pudding'
type DrawerTab = 'theme' | 'visitors' | 'collection' | null

interface RoomThemeDef {
  id: RoomThemeId
  name: string
  img: string
  nightImg: string
  price: number
  desc: string
  tag: string
}

const ROOM_THEMES: RoomThemeDef[] = [
  { id: 'wood', name: '初始木質風', img: '/assets/scenes/room_wood.png', nightImg: '/assets/scenes/room_wood_night.png', price: 0, desc: '溫暖的原木地板與小書桌，最放鬆的起點。', tag: '免費預設' },
  { id: 'sky', name: '小八天空風', img: '/assets/scenes/room_sky.jpg', nightImg: '/assets/scenes/room_sky_night.png', price: 2500, desc: '清爽藍白配色配溫馨書架，彷彿來到小八的家。', tag: '小八推薦' },
  { id: 'pink', name: '吉伊卡哇粉色風', img: '/assets/scenes/room_pink.jpg', nightImg: '/assets/scenes/room_pink_night.png', price: 3500, desc: '軟綿綿櫻花粉與可愛抱枕，療癒感滿分！', tag: '人氣款式' },
  { id: 'pudding', name: '烏薩奇布丁風', img: '/assets/scenes/room_pudding.jpg', nightImg: '/assets/scenes/room_pudding_night.png', price: 4000, desc: '滿滿巨無霸布丁與焦糖奶油色，ヤハ！', tag: '特級豪華' },
]

interface RoomState {
  ownedThemes: RoomThemeId[]
  activeTheme: RoomThemeId
  visitMode: 'pick' | 'random'
  visitors: CharacterId[]
  greetDate?: string
}

/** Exact idle status matched to each character's actual daily/ artwork pose */
const DAILY_IDLE_STATUS: Record<CharacterId, string> = {
  chiikawa: '💗 抱著抱枕',
  hachiware: '📖 專心看書',
  usagi: '🍮 享用布丁',
  shisa: '✨ 精神滿滿',
  kurimanju: '🍵 悠閒品茶',
  furuhonya: '📚 翻閱繪本',
  momonga: '✨ 撒嬌討誇',
  rakko: '🍵 靜心休憩',
}

const ROOM_QUOTES: Record<CharacterId, string[]> = {
  chiikawa: ['わァ…（開心地搖搖尾巴）', 'フ！（拍拍軟綿綿的抱枕）', 'えへ…（小口喝著溫牛奶）', 'ヤ！（拿出小筆記本翻看）'],
  hachiware: ['這個房間整理得好舒服喔！', '要不要一起泡杯熱茶休息一下？', '今天也努力了呢，なんとかなれー！', '剛才在窗邊看到雲朵長得好像布丁喔！'],
  usagi: ['ヤハ！（在房間裡蹦蹦跳跳）', 'ウラ！（盯著桌上的點心不放）', 'プルルルル！（滾來滾去超放鬆）', 'イヤッハー！（發現軟軟的抱枕！）'],
  shisa: ['師父！今天房間也打掃得亮晶晶的喔！', '休息完再一起去拉麵店「郎」吃一碗吧！', '能來小屋作客真是太幸福了！'],
  kurimanju: ['ハーッ…房間裡安靜又舒服，真適合小酌一杯。', '辛苦了，坐下來慢慢喘口氣吧。', 'ハーッ…今天的天氣配熱茶剛剛好。'],
  furuhonya: ['我帶了幾本新進的繪本來跟你分享喔…', '在安靜的小屋裡看書最放鬆了…', '這本單字筆記整理得真仔細呢…'],
  momonga: ['喂！我難得大駕光臨，快點誇我可愛ッ！', '哼哼，這張地毯坐起來還勉強可以啦！', '快拿出好吃的布丁招待我ッ！'],
  rakko: ['養精蓄銳也是上位討伐者的必修課。', '別忘了適度休息，明天才能發揮全力。', '嗯，這間小屋的氛圍讓人很安心。'],
}

function readRoomState(key: string, fallbackVisitors: CharacterId[]): RoomState {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const p = JSON.parse(raw) as Partial<RoomState>
      const owned: RoomThemeId[] = Array.isArray(p.ownedThemes) && p.ownedThemes.length ? p.ownedThemes : ['wood']
      if (!owned.includes('wood')) owned.unshift('wood')
      const active: RoomThemeId = p.activeTheme && owned.includes(p.activeTheme) ? p.activeTheme : 'wood'
      const visitors = Array.isArray(p.visitors) && p.visitors.length ? p.visitors.slice(0, 2) : fallbackVisitors
      return {
        ownedThemes: owned,
        activeTheme: active,
        visitMode: p.visitMode === 'random' ? 'random' : 'pick',
        visitors,
        greetDate: p.greetDate,
      }
    }
  } catch {
    /* ignore */
  }
  return { ownedThemes: ['wood'], activeTheme: 'wood', visitMode: 'pick', visitors: fallbackVisitors }
}

function writeRoomState(key: string, st: RoomState) {
  try {
    localStorage.setItem(key, JSON.stringify(st))
  } catch {
    /* ignore */
  }
}

export default function RoomScreen({ onBack }: { onBack: () => void }) {
  const g = useGame()
  const { save, content, profileId } = g
  const storageKey = `engquest_room_${profileId}`

  const unlockedChars = useMemo<CharacterId[]>(() => {
    const list = save.unlockedCharacters ?? STARTER_CHARACTERS
    return list.length ? list : STARTER_CHARACTERS
  }, [save.unlockedCharacters])

  const defaultVisitors = useMemo<CharacterId[]>(() => {
    const active = save.activeCharacter ?? 'chiikawa'
    const second = unlockedChars.find((id) => id !== active)
    return second ? [active, second] : [active]
  }, [save.activeCharacter, unlockedChars])

  const [room, setRoom] = useState<RoomState>(() => readRoomState(storageKey, defaultVisitors))
  const [drawer, setDrawer] = useState<DrawerTab>(null)
  const [showGuide, setShowGuide] = useState(() => shouldAutoStartTutorial(profileId, 'room'))
  const [selectedCollectible, setSelectedCollectible] = useState<CollectibleDef | null>(null)
  const weedingCollectibles = useMemo(() => readWeedingStore(profileId).collectibles, [profileId, drawer])
  const discoveredGrasslandCount = GRASSLAND_COLLECTIBLES.filter((c) => !!weedingCollectibles[c.id]).length
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'night'>(() => {
    const h = new Date().getHours()
    return h >= 6 && h < 18 ? 'day' : 'night'
  })

  // Random visitors picked once when entering random mode
  const [randomPair, setRandomPair] = useState<CharacterId[]>(() => {
    const copy = [...unlockedChars].sort(() => Math.random() - 0.5)
    return copy.slice(0, Math.min(2, copy.length))
  })

  // Partner bounce & speech bubble state
  const [bubbles, setBubbles] = useState<Record<string, string>>({})
  const [bouncing, setBouncing] = useState<Record<string, number>>({})
  const [greetToast, setGreetToast] = useState<string | null>(null)
  const [showIdlePills, setShowIdlePills] = useState(true)
  const quoteCursor = useRef<Record<string, number>>({})
  const bubbleTimers = useRef<Record<string, number>>({})

  const updateRoom = (fn: (prev: RoomState) => RoomState) => {
    setRoom((prev) => {
      const next = fn(prev)
      writeRoomState(storageKey, next)
      return next
    })
  }

  const activeTheme = ROOM_THEMES.find((t) => t.id === room.activeTheme) ?? ROOM_THEMES[0]
  const activeVisitors: CharacterId[] = useMemo(() => {
    if (room.visitMode === 'random') return randomPair
    const valid = room.visitors.filter((id) => unlockedChars.includes(id))
    return valid.length ? valid.slice(0, 2) : defaultVisitors
  }, [room.visitMode, room.visitors, randomPair, unlockedChars, defaultVisitors])

  const visitorsKey = activeVisitors.join(',')
  useEffect(() => {
    setShowIdlePills(true)
    const t = window.setTimeout(() => setShowIdlePills(false), 4500)
    return () => window.clearTimeout(t)
  }, [timeOfDay, visitorsKey])

  const showBubble = (id: CharacterId, text: string, ms = 2400) => {
    window.clearTimeout(bubbleTimers.current[id])
    setBubbles((b) => ({ ...b, [id]: text }))
    bubbleTimers.current[id] = window.setTimeout(() => {
      setBubbles((b) => {
        const copy = { ...b }
        delete copy[id]
        return copy
      })
    }, ms)
  }

  const triggerBounce = (id: CharacterId) => {
    setBouncing((b) => ({ ...b, [id]: (b[id] ?? 0) + 1 }))
    window.setTimeout(() => {
      setBouncing((b) => ({ ...b, [id]: 0 }))
    }, 340)
  }

  const tapPartner = (id: CharacterId) => {
    const isSleeping = timeOfDay === 'night' && hasDedicatedSleepSprite(id)
    if (!isSleeping) triggerBounce(id)
    if (isSleeping) {
      showBubble(id, '💤 呼呼…（安心地翻了個身）', 2200)
    } else if (timeOfDay === 'night') {
      showBubble(id, id === 'rakko' ? '夜深了，你也早點休息吧。' : '（在柔和燈光下靜靜翻著書 ♡）', 2200)
    } else {
      const pool = ROOM_QUOTES[id] ?? ROOM_QUOTES.chiikawa
      const idx = quoteCursor.current[id] ?? 0
      quoteCursor.current[id] = idx + 1
      showBubble(id, pool[idx % pool.length])
    }

    // Daily first greeting bonus (+10 coins, once per day)
    const today = todayStr()
    if (room.greetDate !== today) {
      updateRoom((prev) => ({ ...prev, greetDate: today }))
      g.addCoins(10)
      sfx.coin()
      sfx.heal()
      setGreetToast('❤️ 今日打招呼成功！獲得 +10 報酬')
      window.setTimeout(() => setGreetToast(null), 2600)
    } else {
      sfx.click()
    }
  }

  const toggleDayNight = () => {
    const next = timeOfDay === 'day' ? 'night' : 'day'
    setTimeOfDay(next)
    sfx.heal()
    activeVisitors.forEach((id) => {
      if (next === 'day') triggerBounce(id)
      const msg =
        next === 'night'
          ? hasDedicatedSleepSprite(id)
            ? '💤 晚安…今天辛苦了！'
            : '🌙 晚安，夜裡也很寧靜呢。'
          : '☀️ 早安！今天也一起加油！'
      showBubble(id, msg, 2200)
    })
  }

  const selectOrBuyTheme = (t: RoomThemeDef) => {
    const owned = room.ownedThemes.includes(t.id)
    if (owned) {
      sfx.click()
      updateRoom((prev) => ({ ...prev, activeTheme: t.id }))
      return
    }
    if (!g.spendCoins(t.price)) return
    sfx.buy()
    updateRoom((prev) => ({
      ...prev,
      ownedThemes: [...prev.ownedThemes, t.id],
      activeTheme: t.id,
    }))
    if (g.serverEconomyActive) {
      void spendServerEconomy({ txId: makeTxId(`room_${t.id}`), txType: 'room_theme', itemId: t.id }).then((res) => {
        if (res.handledByServer && res.ok && typeof res.balance === 'number') {
          g.applyAuthoritativeBalance(res.balance)
        } else if (res.handledByServer && !res.ok) {
          updateRoom((prev) => ({
            ...prev,
            ownedThemes: prev.ownedThemes.filter((x) => x !== t.id),
            activeTheme: prev.activeTheme === t.id ? 'wood' : prev.activeTheme,
          }))
          if (typeof res.balance === 'number') g.applyAuthoritativeBalance(res.balance)
        }
      })
    }
  }

  const toggleVisitor = (id: CharacterId) => {
    if (!unlockedChars.includes(id)) return
    sfx.click()
    updateRoom((prev) => {
      const cur = prev.visitors.filter((x) => unlockedChars.includes(x))
      let next: CharacterId[]
      if (cur.includes(id)) {
        if (cur.length <= 1) return { ...prev, visitMode: 'pick' } // keep at least 1 companion
        next = cur.filter((x) => x !== id)
      } else if (cur.length >= 2) {
        next = [cur[1], id]
      } else {
        next = [...cur, id]
      }
      return { ...prev, visitMode: 'pick', visitors: next }
    })
  }

  // Collection stats derived cleanly from existing save data (no save schema change!)
  const totalUnlockedWords = Object.keys(save.unlocked).length
  const clearedToeicChapters = useMemo(
    () => content.byMode('toeic').chapters.filter((ch) => (save.stars[ch.id]?.[4] ?? 0) > 0).length,
    [content, save.stars],
  )
  const clearedNoobChapters = useMemo(
    () => content.byMode('noob').chapters.filter((ch) => (save.stars[ch.id]?.[4] ?? 0) > 0).length,
    [content, save.stars],
  )
  const totalClearedStages = useMemo(
    () => Object.values(save.stars).reduce((acc, arr) => acc + arr.filter((s) => s > 0).length, 0),
    [save.stars],
  )
  const hasWeeded = useMemo(() => {
    try {
      return !!localStorage.getItem(`engquest_weeding_${profileId}`)
    } catch {
      return false
    }
  }, [profileId])

  const keepsakes = [
    { id: 'clover', icon: '🍀', name: '四葉草標本', desc: '在除草草原打工 1 次解鎖', unlocked: hasWeeded || totalClearedStages >= 1 },
    { id: 'soda', icon: '🍬', name: '彈珠汽水糖瓶', desc: '累計掌握 30 個單字解鎖', unlocked: totalUnlockedWords >= 30 },
    { id: 'ramen', icon: '🍜', name: '郎拉麵常客貼紙', desc: '通過任意 5 個討伐關卡解鎖', unlocked: totalClearedStages >= 5 },
    { id: 'shell', icon: '🐚', name: '神祕島粉紅貝殼', desc: '通關日常討伐篇 3 章解鎖', unlocked: clearedNoobChapters >= 3 },
    { id: 'mushroom', icon: '🍄', name: '發光小蘑菇燈', desc: '累計掌握 150 個單字解鎖', unlocked: totalUnlockedWords >= 150 },
    { id: 'trophy', icon: '🏆', name: '上位討伐者徽章', desc: '通關除草檢定篇 2 章解鎖', unlocked: clearedToeicChapters >= 2 },
  ]

  const certificates = [
    { name: '除草檢定 5 級獎狀', img: '/assets/scenes/cert_weeding_5.png', req: '通關除草檢定第 1 章或掌握 150 字', unlocked: clearedToeicChapters >= 1 || totalUnlockedWords >= 150 },
    { name: '除草檢定 2 級獎狀', img: '/assets/scenes/cert_weeding_2.png', req: '通關除草檢定第 3 章或掌握 450 字', unlocked: clearedToeicChapters >= 3 || totalUnlockedWords >= 450 },
    { name: '超級打工人證書', img: '/assets/scenes/cert_super_worker.png', req: '通關除草檢定第 6 章或掌握 900 字', unlocked: clearedToeicChapters >= 6 || totalUnlockedWords >= 900 },
  ]

  const greetedToday = room.greetDate === todayStr()

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden select-none">
      {/* Full-room background image with smooth day/night cross-fade */}
      <img
        src={activeTheme.img}
        alt={activeTheme.name}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 ${
          timeOfDay === 'day' ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <img
        src={activeTheme.nightImg}
        alt={`${activeTheme.name}（夜晚）`}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-500 ${
          timeOfDay === 'night' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Gentle Night Ambient Glow & Sparkles */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          timeOfDay === 'night' ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 66%, rgba(255, 224, 145, 0.16) 0%, rgba(26, 19, 54, 0.18) 72%)',
          }}
        />
        <div className="absolute inset-x-0 top-12 h-32 opacity-75">
          <span className="absolute left-[18%] top-4 text-xs text-amber-200 animate-pulse">✦</span>
          <span className="absolute left-[76%] top-6 text-[10px] text-amber-100 animate-pulse">✦</span>
          <span className="absolute left-[46%] top-2 text-[9px] text-sky-200 animate-pulse">✧</span>
        </div>
      </div>

      {/* Top Compact Toolbar — protected by iPhone Safe Area */}
      <div className="safe-t relative z-20 flex items-center justify-between gap-2 px-3">
        <button
          onClick={() => {
            sfx.click()
            onBack()
          }}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF8E9] px-3.5 py-1 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5 active:border-b-2"
        >
          <ArrowLeft size={15} /> 返回村莊
        </button>

        <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9]/95 px-3.5 py-1.5 text-xs font-black text-[#4A3728] shadow-md">
          我的小屋・{timeOfDay === 'day' ? '☀️ 白天' : '🌙 夜晚'}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="我的小屋導覽"
            onClick={() => {
              sfx.click()
              setShowGuide(true)
            }}
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5"
          >
            <HelpCircle size={17} />
          </button>
          <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-1.5 text-xs font-black text-[#6B4E3D] shadow-md">
            👝 {save.coins.toLocaleString()}
          </div>
        </div>
      </div>

      {showGuide && (
        <TutorialModalGuide
          title={SCENE_GUIDES.room.title}
          steps={SCENE_GUIDES.room.steps}
          onComplete={() => {
            setTutorialStatus(profileId, 'room', 'completed')
            setShowGuide(false)
          }}
          onSkip={() => {
            setTutorialStatus(profileId, 'room', 'skipped')
            setShowGuide(false)
          }}
        />
      )}

      {/* Daily greeting toast / hint */}
      <div className="relative z-20 mt-2 flex justify-center px-4">
        {greetToast ? (
          <div className="fade-in rounded-full border-2 border-[#D97A96] bg-[#FFF0F5] px-4 py-1 text-xs font-black text-[#A83858] shadow-md">
            {greetToast}
          </div>
        ) : !greetedToday ? (
          <div className="rounded-full border border-[#6B4E3D]/40 bg-[#FFFDF6]/85 px-3 py-0.5 text-[11px] font-bold text-[#6B4E3D] shadow-sm">
            ✨ 點點小可愛打招呼，每天領 +10 報酬！
          </div>
        ) : null}
      </div>

      {/* Room Floor / Cushion Area: 1-2 Visiting Companions (Daily in Day / Sleep in Night) */}
      <div className="relative z-10 flex-1">
        {activeVisitors.map((cid, idx) => {
          const ch = getCharacter(cid)
          const bubble = bubbles[cid]
          const isNight = timeOfDay === 'night'
          const hasSleepArt = hasDedicatedSleepSprite(cid)
          const isSleeping = isNight && hasSleepArt
          const statusText = isSleeping
            ? idx % 2 === 0
              ? '💤 Zzz…'
              : '💤 呼呼…'
            : isNight
              ? '🌙 靜靜休息'
              : DAILY_IDLE_STATUS[cid]
          const isBouncing = !isSleeping && (bouncing[cid] ?? 0) > 0
          const scale = getCharacterVisualScale(cid, isSleeping ? 'sleep' : 'daily')

          // Natural room rug / round cushion coordinates (positioned right around cushion, not below it)
          const posStyle =
            activeVisitors.length === 1
              ? { left: '50%', bottom: isSleeping ? '16%' : '20%' }
              : idx === 0
                ? { left: '30%', bottom: isSleeping ? '17%' : '21%' }
                : { left: '70%', bottom: isSleeping ? '15%' : '19%' }

          return (
            <button
              key={cid}
              type="button"
              onClick={() => tapPartner(cid)}
              style={posStyle}
              className="absolute -translate-x-1/2 flex flex-col items-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B4E3D]"
              aria-label={`與${ch.name}互動`}
            >
              {/* Speech Bubble anchored snug above character head */}
              {bubble ? (
                <div className="speech-bubble fade-in pointer-events-none absolute bottom-[calc(100%-2px)] left-1/2 z-30 w-max max-w-[168px] -translate-x-1/2 px-3 py-1.5 text-center text-[11px] font-black leading-snug shadow-lg">
                  {bubble}
                </div>
              ) : (
                <div
                  className={`pointer-events-none mb-0.5 rounded-full border px-2 py-0.5 text-[10px] font-black shadow-sm transition-opacity duration-700 ${
                    showIdlePills ? 'opacity-100' : 'opacity-0'
                  } ${
                    isNight
                      ? 'border-amber-200/40 bg-[#261E46]/80 text-amber-100'
                      : 'border-[#6B4E3D]/35 bg-[#FFFDF6]/90 text-[#6B5344]'
                  }`}
                >
                  {statusText}
                </div>
              )}

              {/* Cross-fading Daily (Day) & Sleep (Night) Sprites — grounded breathing, no constant floating */}
              <div
                className={`relative h-[116px] w-[116px] ${
                  isSleeping ? 'sleep-breathe' : isBouncing ? 'hero-cheer' : 'ground-breathe'
                }`}
                style={{ transform: `scale(${scale})` }}
              >
                <img
                  src={DAILY_CHAR_IMG[cid]}
                  alt={ch.name}
                  draggable={false}
                  className={`sticker-outline absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ${
                    isSleeping ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <img
                  src={SLEEP_CHAR_IMG[cid]}
                  alt={isSleeping ? `${ch.name}睡覺中` : ch.name}
                  draggable={false}
                  className={`sticker-outline absolute inset-0 h-full w-full object-contain transition-opacity duration-500 ${
                    isSleeping ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                {/* Snug subtle ground shadow right at character base */}
                <div
                  className={`ground-shadow absolute bottom-[1px] left-1/2 -translate-x-1/2 h-2.5 transition-all duration-500 ${
                    isSleeping ? 'w-20 opacity-45' : 'w-16 opacity-35'
                  }`}
                />
              </div>
            </button>
          )
        })}
      </div>

      {/* Bottom 4 Hand-Drawn Circular Function Buttons */}
      <div className="relative z-20 px-4 pb-4 safe-b">
        <div className="mx-auto grid max-w-[340px] grid-cols-4 gap-2">
          <RoomActionBtn icon={Paintbrush} label="布置小屋" onClick={() => { sfx.click(); setDrawer('theme') }} />
          <RoomActionBtn icon={Users} label="邀請夥伴" onClick={() => { sfx.click(); setDrawer('visitors') }} />
          <RoomActionBtn icon={BookOpen} label="收藏圖鑑" onClick={() => { sfx.click(); setDrawer('collection') }} />
          <RoomActionBtn
            icon={timeOfDay === 'day' ? Moon : Sun}
            label={timeOfDay === 'day' ? '切換夜晚' : '切換白天'}
            onClick={toggleDayNight}
          />
        </div>
      </div>

      {/* ==================== DRAWER: 布置小屋 / 邀請夥伴 / 收藏圖鑑 ==================== */}
      {drawer && (
        <div
          className="fade-in absolute inset-0 z-40 flex items-end bg-black/50 backdrop-blur-[1px]"
          onClick={() => setDrawer(null)}
        >
          <div
            className="drawer-up flex max-h-[calc(100dvh-var(--sat)-24px)] w-full flex-col rounded-t-3xl border-t-2 border-[#6B4E3D] bg-[#FFFDF6] text-[#4A3728] shadow-2xl safe-b"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#E8D5C4] px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-[#4A3728]">
                  {drawer === 'theme' ? '🎨 布置小屋風格' : drawer === 'visitors' ? '🐾 邀請夥伴作客' : '📚 我的收藏圖鑑'}
                </h3>
                {drawer === 'theme' && (
                  <span className="rounded-full bg-[#FFF4CC] px-2.5 py-0.5 text-[11px] font-black text-[#8F5312]">
                    👝 {save.coins.toLocaleString()}
                  </span>
                )}
              </div>
              <button
                onClick={() => setDrawer(null)}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#D8BFA8] bg-[#FFF5E8] text-[#5C4D44]"
                aria-label="關閉"
              >
                <X size={18} />
              </button>
            </div>

            {/* Drawer Scrollable Body */}
            <div className="scroll-y min-h-0 flex-1 space-y-3 p-4">
              {drawer === 'theme' && (
                <div className="grid grid-cols-1 gap-3">
                  {ROOM_THEMES.map((t) => {
                    const owned = room.ownedThemes.includes(t.id)
                    const active = room.activeTheme === t.id
                    const canBuy = save.coins >= t.price
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center gap-3 rounded-2xl border-2 p-2.5 ${
                          active ? 'border-[#D9849F] bg-[#FFF5F8] ring-2 ring-[#F8BBD0]/60' : 'border-[#E8D5C4] bg-white'
                        }`}
                      >
                        <img
                          src={t.img}
                          alt={t.name}
                          className="h-16 w-20 shrink-0 rounded-xl border border-[#DFC7AE] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-black text-[#4A3728]">{t.name}</span>
                            <span className="rounded-full bg-[#FFF4CC] px-1.5 py-0.5 text-[9px] font-black text-[#8C6D2E]">{t.tag}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-bold leading-snug text-[#8C7A6B]">{t.desc}</p>
                        </div>
                        <div className="shrink-0">
                          {active ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#E4F4E5] px-2.5 py-1 text-[11px] font-black text-[#2F6834]">
                              <Check size={12} /> 使用中
                            </span>
                          ) : owned ? (
                            <button
                              onClick={() => selectOrBuyTheme(t)}
                              className="btn-3d btn-butter !rounded-xl !border-2 !border-b-[3px] !border-[#6B4E3D] px-3 py-1.5 text-xs"
                            >
                              套用
                            </button>
                          ) : (
                            <button
                              disabled={!canBuy}
                              onClick={() => selectOrBuyTheme(t)}
                              className={
                                canBuy
                                  ? 'btn-3d btn-pink !rounded-xl !border-2 !border-b-[3px] !border-[#6B4E3D] px-2.5 py-1.5 text-xs'
                                  : 'rounded-xl border-2 border-[#D8C6B6] bg-[#F1E6DA] px-2.5 py-1.5 text-xs font-black text-[#8C7A6B]'
                              }
                            >
                              👝 {t.price.toLocaleString()}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {drawer === 'visitors' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-2xl border border-[#E8D5C4] bg-[#FFF8EC] px-3 py-2">
                    <div>
                      <div className="text-xs font-black text-[#4A3728]">來訪方式</div>
                      <div className="text-[10px] font-bold text-[#8C7A6B]">可自由指定 1～2 位已招募夥伴，或隨機來訪</div>
                    </div>
                    <button
                      onClick={() => {
                        sfx.click()
                        if (room.visitMode === 'random') {
                          updateRoom((prev) => ({ ...prev, visitMode: 'pick' }))
                        } else {
                          const shuffled = [...unlockedChars].sort(() => Math.random() - 0.5)
                          setRandomPair(shuffled.slice(0, Math.min(2, shuffled.length)))
                          updateRoom((prev) => ({ ...prev, visitMode: 'random' }))
                        }
                      }}
                      className={`rounded-full border-2 px-3 py-1 text-[11px] font-black ${
                        room.visitMode === 'random'
                          ? 'border-[#5D9460] bg-[#E4F4E5] text-[#2F6834]'
                          : 'border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44]'
                      }`}
                    >
                      {room.visitMode === 'random' ? '🎲 隨機來訪中' : '🎲 切換隨機'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {CHARACTERS.map((c) => {
                      const unlocked = unlockedChars.includes(c.id)
                      const picked = room.visitMode === 'pick' && activeVisitors.includes(c.id)
                      return (
                        <button
                          key={c.id}
                          disabled={!unlocked}
                          onClick={() => toggleVisitor(c.id)}
                          className={`relative flex items-center gap-2.5 rounded-2xl border-2 p-2.5 text-left transition ${
                            picked
                              ? 'border-[#D9849F] bg-[#FFF5F8] ring-2 ring-[#F8BBD0]/60'
                              : unlocked
                                ? 'border-[#E8D5C4] bg-white active:scale-[0.98]'
                                : 'border-dashed border-[#DFC7AE] bg-[#F7F1E8] opacity-75'
                          }`}
                        >
                          <div className="relative shrink-0">
                            <AvatarBadge id={c.id} size={42} className={unlocked ? '' : 'opacity-65'} />
                            {!unlocked && (
                              <span className="absolute -bottom-1 -right-1 rounded-full bg-[#5C4D44] p-0.5 text-white">
                                <Lock size={9} />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-black text-[#4A3728]">{c.name}</div>
                            <div className="mt-0.5 text-[10px] font-bold text-[#8C7A6B]">
                              {!unlocked ? `需 ${c.price.toLocaleString()} 報酬招募` : picked ? '作客中 ✓' : '點擊邀請'}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {drawer === 'collection' && (
                <div className="space-y-4">
                  {/* Section 0: 草原的小小發現 (6 official collectibles from Weeding v2) */}
                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs font-black text-[#4A3728]">
                      <span>🌿 草原的小小發現</span>
                      <span className="rounded-full bg-[#E4F4E5] px-2.5 py-0.5 text-[10px] font-black text-[#2F6834]">
                        草原收藏進度：{discoveredGrasslandCount}/{GRASSLAND_COLLECTIBLES.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {GRASSLAND_COLLECTIBLES.map((def) => {
                        const rec = weedingCollectibles[def.id]
                        const found = !!rec
                        const isSelected = selectedCollectible?.id === def.id
                        return (
                          <button
                            key={def.id}
                            type="button"
                            onClick={() => {
                              if (!found) return
                              sfx.click()
                              setSelectedCollectible(isSelected ? null : def)
                            }}
                            className={`relative flex flex-col items-center rounded-2xl border-2 p-2 text-center transition ${
                              isSelected
                                ? 'border-[#D9849F] bg-[#FFF5F8] ring-2 ring-[#F8BBD0]/70'
                                : found
                                  ? 'border-[#E8D5C4] bg-white active:scale-95'
                                  : 'border-dashed border-[#DFC7AE] bg-[#F7F1E8]'
                            }`}
                          >
                            {found && rec && (
                              <span className="absolute right-1.5 top-1 rounded-full bg-[#FFF4CC] px-1.5 py-0.5 text-[9px] font-black text-[#8F5312]">
                                ×{rec.count}
                              </span>
                            )}
                            <img
                              src={def.img}
                              alt={found ? def.name : '尚未發現'}
                              className={`h-12 w-12 object-contain ${found ? '' : 'opacity-20 brightness-0'}`}
                            />
                            <div className="mt-1 truncate w-full text-[10px] font-black text-[#4A3728]">
                              {found ? def.name : '尚未發現'}
                            </div>
                          </button>
                        )
                      })}
                    </div>

                    {/* Selected Collectible Detail Card */}
                    {selectedCollectible && weedingCollectibles[selectedCollectible.id] && (
                      <div className="fade-in mt-2 flex items-center gap-3 rounded-2xl border-2 border-[#E8C882] bg-[#FFFDF5] p-2.5">
                        <img
                          src={selectedCollectible.img}
                          alt={selectedCollectible.name}
                          className="h-12 w-12 shrink-0 object-contain"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-[#4A3728]">{selectedCollectible.name}</span>
                            <span className="rounded-full bg-[#FFF4CC] px-1.5 py-0.5 text-[9px] font-black text-[#8C6D2E]">
                              {selectedCollectible.category}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] font-bold leading-snug text-[#7A6352]">
                            {selectedCollectible.desc}
                          </p>
                          <div className="mt-0.5 text-[10px] font-bold text-[#9A7E6B]">
                            首次發現：{weedingCollectibles[selectedCollectible.id]?.firstFoundDate} · 累計 ×{weedingCollectibles[selectedCollectible.id]?.count}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 1: 除草檢定合格獎狀 */}
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-[#4A3728]">
                      <Sparkles size={13} className="text-[#D8A93A]" />
                      <span>除草檢定合格獎狀（已通關 {clearedToeicChapters} 章檢定）</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {certificates.map((cert) => (
                        <div
                          key={cert.name}
                          className={`rounded-2xl border-2 p-1.5 text-center ${
                            cert.unlocked ? 'border-[#E8C882] bg-[#FFFDF6]' : 'border-dashed border-[#DFC7AE] bg-[#F6EFE6]'
                          }`}
                        >
                          <div className="relative overflow-hidden rounded-xl">
                            <img
                              src={cert.img}
                              alt={cert.name}
                              className={`h-16 w-full object-cover ${cert.unlocked ? '' : 'opacity-45 grayscale'}`}
                            />
                            {cert.unlocked && (
                              <span className="absolute right-1 top-1 rounded-full bg-[#DF6589] px-1.5 py-0.5 text-[8px] font-black text-white">
                                合格
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-[10px] font-black leading-tight text-[#4A3728]">{cert.name}</div>
                          {!cert.unlocked && (
                            <div className="mt-0.5 text-[9px] font-bold leading-tight text-[#9A7E6B]">{cert.req}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 2: 日常除草與討伐小物收藏 */}
                  <div>
                    <div className="mb-2 text-xs font-black text-[#4A3728]">
                      🧺 日常除草與討伐小物（{keepsakes.filter((k) => k.unlocked).length} / {keepsakes.length}）
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {keepsakes.map((item) => (
                        <div
                          key={item.id}
                          className={`flex items-center gap-2.5 rounded-2xl border-2 p-2.5 ${
                            item.unlocked ? 'border-[#E8D5C4] bg-white' : 'border-dashed border-[#DFC7AE] bg-[#F7F1E8] opacity-75'
                          }`}
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8D5C4] text-xl ${
                              item.unlocked ? 'bg-[#FFF8E9]' : 'bg-[#EFE6DA] grayscale opacity-55'
                            }`}
                          >
                            {item.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-black text-[#4A3728]">{item.name}</div>
                            <div className="text-[10px] font-bold leading-snug text-[#8C7A6B]">
                              {item.unlocked ? '已收入小屋 ✓' : item.desc}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function RoomActionBtn({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Paintbrush
  label: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1 active:scale-95"
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3.5px] border-[#6B4E3D] bg-[#FFF8E9] text-[#5C4D44] shadow-md">
        <Icon size={19} strokeWidth={2.3} />
      </span>
      <span className="rounded-full border border-[#6B4E3D]/35 bg-[#FFFDF6]/95 px-2 py-0.5 text-[10px] font-black text-[#4A3728] shadow-sm">
        {label}
      </span>
    </button>
  )
}
