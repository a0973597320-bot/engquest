import { useEffect, useState } from 'react'
import { Flame, Music, Volume2, VolumeX, Mic, MicOff, Lock } from 'lucide-react'
import type { Chapter, Mode, StageNo } from '../types'
import { useGame } from '../store/GameContext'
import { getRankTitle, todayStr } from '../utils/storage'
import { sfx } from '../utils/sfx'
import CodexModal from './CodexModal'
import LeaderboardModal from './LeaderboardModal'
import { getBossImage } from '../components/BattleFx'
import AvatarBadge from '../components/AvatarBadge'
import WeaponSvg from '../components/WeaponSvg'
import PartnerDrawer from '../components/PartnerDrawer'
import { CHARACTERS, getCharacter, STARTER_CHARACTERS } from '../data/characters'
import MomongaEventModal from '../components/MomongaEventModal'
import FoodSpringModal, { rollFoodSpring, type SpringEvent } from '../components/FoodSpringModal'
import type { BattleConfig } from './BattleScreen'

const NOOB_SCENES = [
  '/assets/scenes/meadow.png',
  '/assets/scenes/forest.png',
  '/assets/scenes/patrol.png',
  '/assets/scenes/food_spring_1.png',
  '/assets/scenes/meadow.png',
  '/assets/scenes/forest.png',
  '/assets/scenes/comic_daily.png',
  '/assets/scenes/patrol.png',
  '/assets/scenes/study_hachiware.png',
  '/assets/scenes/ramen_rou.png',
]
const TOEIC_SCENES = [
  '/assets/scenes/work_hall.png',
  '/assets/scenes/comic_daily.png',
  '/assets/scenes/work_hall.png',
  '/assets/scenes/ramen_rou.png',
  '/assets/scenes/patrol.png',
  '/assets/scenes/study_hachiware.png',
]

const MOMONGA_COOLDOWN_MS = 5 * 60 * 1000

export default function MapScreen({ onStart, battleReturnSeq = 0 }: { onStart: (c: BattleConfig) => void; battleReturnSeq?: number }) {
  const g = useGame()
  const { save, content, profileId } = g
  const [codexTab, setCodexTab] = useState<'words' | 'certs' | null>(null)
  const [lb, setLb] = useState(false)
  const [showPartners, setShowPartners] = useState(false)
  const [showMomonga, setShowMomonga] = useState(false)
  const [springEvent, setSpringEvent] = useState<SpringEvent | null>(null)
  const springKey = `engquest_food_spring_${profileId}`
  const [springClaimed, setSpringClaimed] = useState(() => localStorage.getItem(springKey) === todayStr())

  const mode = save.mode
  const { vocab, chapters } = content.byMode(mode)
  const unlocked = vocab.filter((v) => save.unlocked[v.id]).length
  const totalUnlocked = Object.keys(save.unlocked).length
  const rank = getRankTitle(totalUnlocked)
  const activeChar = getCharacter(save.activeCharacter ?? save.profile?.avatar)
  const unlockedCharCount = (save.unlockedCharacters ?? STARTER_CHARACTERS).length

  useEffect(() => {
    const firstKey = `engquest_momonga_seen_v1_${profileId}`
    const cdKey = `engquest_momonga_cd_${profileId}`
    const now = Date.now()
    if (!localStorage.getItem(firstKey)) {
      localStorage.setItem(firstKey, '1')
      localStorage.setItem(cdKey, String(now))
      setShowMomonga(true)
      return
    }
    if (battleReturnSeq > 0) {
      const last = Number(localStorage.getItem(cdKey) || '0')
      if (now - last >= MOMONGA_COOLDOWN_MS && Math.random() < 0.3) {
        localStorage.setItem(cdKey, String(now))
        setShowMomonga(true)
      }
    }
  }, [battleReturnSeq, profileId])

  const chapterOpen = (i: number) => i === 0 || (save.stars[chapters[i - 1].id]?.[4] ?? 0) > 0
  const stageOpen = (c: Chapter, i: number, s: number) => chapterOpen(i) && (s === 1 || (save.stars[c.id]?.[s - 2] ?? 0) > 0)

  const switchMode = (m: Mode) => {
    sfx.click()
    g.setMode(m)
  }

  const exploreFoodSpring = () => {
    if (springClaimed) return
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

  return (
    <div className={`relative h-full ${mode === 'noob' ? 'bg-rpg' : 'bg-rpg-toeic'}`}>
      <div className="scroll-y h-full pb-4">
        {/* 緊湊手遊頂部狀態 HUD */}
        <div className="sticky top-0 z-10 space-y-2.5 border-b-2 border-white/10 bg-ink/95 px-3 pb-3 pt-3 backdrop-blur">
          <div className="flex items-center gap-2">
            <button onClick={() => { sfx.click(); setShowPartners(true) }} aria-label="切換或招募夥伴" className="active:scale-95">
              <AvatarBadge id={activeChar.id} size={46} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-black text-ink">{save.profile?.nickname}</span>
                <button
                  onClick={() => { sfx.click(); setCodexTab('certs') }}
                  className="chip shrink-0 active:scale-95"
                  title="查看資格證書"
                >
                  {rank.badge} {rank.title}
                </button>
              </div>
              <div className="mt-1 flex items-center gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/15 px-2 py-0.5 text-orange-400">
                  <Flame size={12} /> {save.streak.count}天
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-pink-400/20 px-2 py-0.5 font-black text-pink-200">
                  👝 {save.coins}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <button onClick={() => g.setSettings({ bgm: !(save.settings.bgm ?? true) })} className="btn-3d btn-ghost flex h-9 w-9 items-center justify-center !rounded-full !border-b-2" aria-label="背景音樂">
                <Music size={15} className={save.settings.bgm ?? true ? 'text-pink-200' : 'opacity-40'} />
              </button>
              <button onClick={() => g.setSettings({ sfx: !save.settings.sfx })} className="btn-3d btn-ghost flex h-9 w-9 items-center justify-center !rounded-full !border-b-2" aria-label="遊戲音效">
                {save.settings.sfx ? <Volume2 size={15} className="text-amber-200" /> : <VolumeX size={15} className="opacity-40" />}
              </button>
              <button onClick={() => g.setSettings({ speech: !save.settings.speech })} className="btn-3d btn-ghost flex h-9 w-9 items-center justify-center !rounded-full !border-b-2" aria-label="英文朗讀">
                {save.settings.speech ? <Mic size={15} className="text-sky-200" /> : <MicOff size={15} className="opacity-40" />}
              </button>
            </div>
          </div>

          {/* 快捷入口：單字手冊 + 排行榜 + 出戰夥伴 */}
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => { sfx.click(); setCodexTab('words') }} className="card-paper col-span-2 px-3 py-2 text-left active:scale-[.98]">
              <div className="flex items-center justify-between text-xs font-black text-ink">
                <span>📖 檢定單字手冊</span>
                <span className="text-ink2">{unlocked}/{vocab.length}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-700">
                <div className="h-full rounded-full bg-gradient-to-r from-[#F8BBD0] via-[#FFE082] to-[#A5D6A7]" style={{ width: `${vocab.length ? (unlocked / vocab.length) * 100 : 0}%` }} />
              </div>
            </button>
            <button onClick={() => { sfx.click(); setLb(true) }} className="btn-3d btn-butter flex flex-col items-center justify-center px-2 py-1.5 text-xs leading-tight">
              <span>🏆</span>
              <span>討伐排行</span>
            </button>
          </div>

          {/* 出戰夥伴快捷條 */}
          <button
            onClick={() => { sfx.click(); setShowPartners(true) }}
            className="card-paper flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs active:scale-[.98]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <AvatarBadge id={activeChar.id} size={32} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-black text-ink">
                  <span>{activeChar.name}</span>
                  <span className="chip">{activeChar.shortBadge}</span>
                </div>
                <div className="truncate text-[10px] font-bold text-ink2">已招募 {unlockedCharCount}/{CHARACTERS.length} 位夥伴</div>
              </div>
            </div>
            <span className="btn-3d btn-pink shrink-0 px-2.5 py-1 text-[11px]">切換／招募</span>
          </button>

          {/* 圓角 Segmented Control 模式切換 */}
          <div className="segmented grid-cols-2">
            <button data-on={mode === 'noob'} className="seg-grass" onClick={() => switchMode('noob')}>
              🌿 日常討伐篇
            </button>
            <button data-on={mode === 'toeic'} className="seg-sky" onClick={() => switchMode('toeic')}>
              📋 除草檢定＆特級委託
            </button>
          </div>
        </div>

        <div className="space-y-3.5 p-3">
          {/* 每日食物湧出地（已領取收合為低調一行） */}
          {springClaimed ? (
            <div className="card-paper flex items-center justify-between px-3 py-2 text-xs opacity-80">
              <span className="font-bold text-ink2">✨ 今日食物湧出地已探索完畢</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-black text-ink2">明天再來</span>
            </div>
          ) : (
            <button
              onClick={exploreFoodSpring}
              className="btn-3d btn-butter flex w-full items-center gap-3 p-2.5 text-left"
            >
              <img src="/assets/scenes/food_spring_1.png" alt="食物湧出地" className="h-12 w-16 shrink-0 rounded-xl border-2 border-[#D8A93A] object-cover" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-black">✨ 探索今日食物湧出地！</div>
                <div className="text-[11px] opacity-85">免費領取今日美食報酬或補給道具</div>
              </div>
              <span className="shrink-0 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-black text-[#5C4520]">去看看</span>
            </button>
          )}

          {/* 除草檢定西裝考官橫幅 */}
          {mode === 'toeic' && (
            <div className="card-paper flex items-center gap-3 p-3">
              <span className="avatar-cream flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden p-1">
                <img src="/assets/characters/office_examiner.png" alt="西裝考官" className="h-12 w-12 object-contain" />
              </span>
              <div className="min-w-0 flex-1 text-xs">
                <div className="font-black text-ink">📋 除草檢定＆特級委託考場</div>
                <p className="mt-0.5 text-ink2">西裝考官：「專心作答，合格後即可至受理處領取證書與高額報酬。」</p>
              </div>
            </div>
          )}

          {/* 布告欄委託紙卡 */}
          {chapters.map((c, i) => {
            const open = chapterOpen(i)
            const st = save.stars[c.id] ?? [0, 0, 0, 0, 0]
            const scenePool = mode === 'noob' ? NOOB_SCENES : TOEIC_SCENES
            const sceneImg = scenePool[(c.index - 1) % scenePool.length]
            return (
              <div key={c.id} className={`card-paper overflow-hidden ${open ? '' : 'opacity-65'}`}>
                <div className="relative h-20 w-full">
                  <img src={sceneImg} alt={c.title} className={`h-full w-full object-cover ${open ? '' : 'grayscale'}`} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute inset-x-3 bottom-2 flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-black text-white" style={{ textShadow: '0 1px 3px rgba(0,0,0,.7)' }}>
                      {open ? '📌 ' : '🔒 '}{c.title}
                    </h3>
                    <span className="shrink-0 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-black text-[#FFE082]">
                      ⭐ {st.reduce((a, b) => a + b, 0)}/15
                    </span>
                  </div>
                </div>
                <div className="p-3">
                  <p className="mb-3 text-xs leading-relaxed text-ink2">{c.intro[0]}</p>
                  <div className="grid grid-cols-5 gap-2">
                    {([1, 2, 3, 4, 5] as StageNo[]).map((s) => {
                      const ok = stageOpen(c, i, s)
                      const boss = s === 3 || s === 5
                      const bossThumb = boss ? getBossImage(s === 5 ? c.big.emoji : c.mini.emoji, s === 5, false) : undefined
                      return (
                        <button
                          key={s}
                          disabled={!ok}
                          onClick={() => { sfx.click(); onStart({ type: 'stage', chapterId: c.id, stage: s }) }}
                          className={`btn-3d flex flex-col items-center py-2 text-center ${
                            ok ? (boss ? 'btn-pink' : 'btn-sky') : 'btn-ghost opacity-55'
                          }`}
                        >
                          <div className="flex h-8 items-center justify-center">
                            {ok ? (
                              boss && bossThumb ? (
                                <img src={bossThumb} alt="Boss" className="h-8 w-8 object-contain" />
                              ) : (
                                <WeaponSvg id={save.equippedWeapon ?? 'wood'} size={28} />
                              )
                            ) : (
                              <Lock size={18} className="mx-auto opacity-70" />
                            )}
                          </div>
                          <div className="text-[10px] font-black">第{s}關</div>
                          <div className="text-[10px] tracking-tighter">{[1, 2, 3].map((n) => <span key={n} className={n <= st[s - 1] ? '' : 'opacity-25 grayscale'}>⭐</span>)}</div>
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-2.5 text-[10px] font-bold text-ink2">第1·2·4關：擬態怪連斬（各10字）｜第3關小Boss｜第5關大Boss</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {codexTab && <CodexModal initialTab={codexTab} onClose={() => setCodexTab(null)} />}
      {lb && <LeaderboardModal onClose={() => setLb(false)} />}
      {showPartners && <PartnerDrawer onClose={() => setShowPartners(false)} />}
      {showMomonga && <MomongaEventModal onClose={() => setShowMomonga(false)} />}
      {springEvent && <FoodSpringModal event={springEvent} onClose={() => setSpringEvent(null)} />}
    </div>
  )
}
