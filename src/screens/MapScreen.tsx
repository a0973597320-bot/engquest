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

  // Momonga surprise event: guaranteed once on first visit after update, or 30% chance (5 min cooldown) on returning from battle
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
        <div className="sticky top-0 z-10 space-y-2 border-b border-white/10 bg-ink/90 px-3 pb-3 pt-3 backdrop-blur">
          <div className="flex items-center gap-2">
            <button onClick={() => { sfx.click(); setShowPartners(true) }} aria-label="切換或招募夥伴" className="active:scale-95">
              <AvatarBadge id={activeChar.id} size={44} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-black">{save.profile?.nickname}</span>
                <button
                  onClick={() => { sfx.click(); setCodexTab('certs') }}
                  className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 active:scale-95"
                  title="查看資格證書"
                >
                  {rank.badge} {rank.title}
                </button>
              </div>
              <div className="mt-0.5 flex gap-3 text-xs">
                <span className="flex items-center gap-1 text-orange-400"><Flame size={13} /> 連續出勤 {save.streak.count} 天</span>
                <span className="flex items-center gap-1 font-bold text-yellow-300">👝 報酬 {save.coins}</span>
              </div>
            </div>
            <button onClick={() => g.setSettings({ bgm: !(save.settings.bgm ?? true) })} className="rounded-full bg-white/10 p-2" aria-label="背景音樂">
              <Music size={17} className={save.settings.bgm ?? true ? 'text-pink-300' : 'text-slate-500'} />
            </button>
            <button onClick={() => g.setSettings({ sfx: !save.settings.sfx })} className="rounded-full bg-white/10 p-2" aria-label="遊戲音效">
              {save.settings.sfx ? <Volume2 size={17} /> : <VolumeX size={17} className="text-slate-500" />}
            </button>
            <button onClick={() => g.setSettings({ speech: !save.settings.speech })} className="rounded-full bg-white/10 p-2" aria-label="英文朗讀">
              {save.settings.speech ? <Mic size={17} className="text-sky-300" /> : <MicOff size={17} className="text-slate-500" />}
            </button>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setCodexTab('words')} className="flex-1 rounded-xl border border-amber-300/40 bg-panel2 px-3 py-2 text-left">
              <div className="text-sm font-bold">📖 檢定單字手冊</div>
              <div className="text-[11px] text-slate-300">{unlocked} / {vocab.length}</div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-700">
                <div className="h-full bg-amber-300" style={{ width: `${vocab.length ? (unlocked / vocab.length) * 100 : 0}%` }} />
              </div>
            </button>
            <button onClick={() => setLb(true)} className="rounded-xl border border-amber-300/40 bg-panel2 px-3 py-2 text-xs font-bold leading-tight">🏆<br />討伐排行榜</button>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
            <button onClick={() => switchMode('noob')} className={`rounded-lg py-2 text-xs font-black ${mode === 'noob' ? 'bg-emerald-500 text-black' : 'text-slate-300'}`}>🌿 日常討伐篇</button>
            <button onClick={() => switchMode('toeic')} className={`rounded-lg py-2 text-xs font-black ${mode === 'toeic' ? 'bg-sky-400 text-black' : 'text-slate-300'}`}>📋 除草檢定＆特級委託</button>
          </div>
          <button
            onClick={() => { sfx.click(); setShowPartners(true) }}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-pink-300/35 bg-panel2/80 px-2.5 py-2 text-left text-xs active:scale-[.98]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <AvatarBadge id={activeChar.id} size={32} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-black text-pink-200">
                  <span>出戰小可愛：{activeChar.name}</span>
                  <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-200">{activeChar.shortBadge}</span>
                </div>
                <div className="truncate text-[10px] text-slate-400">已招募夥伴 {unlockedCharCount}/{CHARACTERS.length}・點擊切換或招募新夥伴</div>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-pink-400 px-2.5 py-1 text-[11px] font-black text-black">切換／招募</span>
          </button>
        </div>

        <div className="space-y-3.5 p-3">
          {/* 每日食物湧出地 */}
          <button
            onClick={exploreFoodSpring}
            disabled={springClaimed}
            className={`flex w-full items-center gap-3 rounded-2xl border-2 p-2.5 text-left transition active:scale-[.98] ${
              springClaimed
                ? 'border-white/10 bg-panel2/60 opacity-75'
                : 'border-amber-300/70 bg-gradient-to-r from-amber-500/20 via-pink-500/15 to-sky-500/20 shadow'
            }`}
          >
            <img src="/assets/scenes/food_spring_1.png" alt="食物湧出地" className="h-12 w-16 shrink-0 rounded-xl border border-white/20 object-cover" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-black text-amber-200">✨ 探索今日食物湧出地（湧きドコロ）</div>
              <div className="text-[11px] text-slate-300">
                {springClaimed ? '今日已探索完畢，明天再來尋寶吧！' : '點擊領取今日限定美食驚喜（報酬或補給道具）'}
              </div>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-black ${springClaimed ? 'bg-white/10 text-slate-400' : 'bg-amber-400 text-black'}`}>
              {springClaimed ? '已領取' : '去看看'}
            </span>
          </button>

          {/* 除草檢定西裝考官橫幅 */}
          {mode === 'toeic' && (
            <div className="flex items-center gap-3 rounded-2xl border border-sky-400/40 bg-panel2 p-2.5">
              <img
                src="/assets/characters/office_examiner.png"
                alt="西裝考官"
                className="h-14 w-14 shrink-0 rounded-full border-2 border-sky-300/70 bg-[#FFF9EE] object-contain p-1"
              />
              <div className="min-w-0 flex-1 text-xs">
                <div className="font-black text-sky-200">📋 除草檢定＆特級委託考場</div>
                <p className="mt-0.5 text-slate-300">西裝考官：「請專心作答，合格後即可至受理處領取證書與高額報酬。」</p>
              </div>
            </div>
          )}

          {chapters.map((c, i) => {
            const open = chapterOpen(i)
            const st = save.stars[c.id] ?? [0, 0, 0, 0, 0]
            const scenePool = mode === 'noob' ? NOOB_SCENES : TOEIC_SCENES
            const sceneImg = scenePool[(c.index - 1) % scenePool.length]
            return (
              <div key={c.id} className={`overflow-hidden rounded-2xl border ${open ? 'border-white/15 bg-panel/80' : 'border-white/5 bg-panel/40 opacity-60'}`}>
                <div className="relative h-16 w-full">
                  <img src={sceneImg} alt={c.title} className={`h-full w-full object-cover ${open ? '' : 'grayscale'}`} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute inset-x-3 bottom-1.5 flex items-center justify-between">
                    <h3 className="truncate font-black text-white" style={{ textShadow: '0 1px 3px #000' }}>
                      {open ? '' : '🔒 '}{c.title}
                    </h3>
                    <span className="shrink-0 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                      ⭐ {st.reduce((a, b) => a + b, 0)}/15
                    </span>
                  </div>
                </div>
                <div className="p-3">
                  <p className="mb-2.5 text-xs text-slate-400">{c.intro[0]}</p>
                  <div className="grid grid-cols-5 gap-2">
                    {([1, 2, 3, 4, 5] as StageNo[]).map((s) => {
                      const ok = stageOpen(c, i, s)
                      const boss = s === 3 || s === 5
                      const bossThumb = boss ? getBossImage(s, c.index, false) : undefined
                      return (
                        <button
                          key={s}
                          disabled={!ok}
                          onClick={() => { sfx.click(); onStart({ type: 'stage', chapterId: c.id, stage: s }) }}
                          className={`flex flex-col items-center rounded-xl border-2 py-2 text-center active:scale-95 ${ok ? (boss ? 'border-rose-400/70 bg-rose-900/30' : 'border-sky-400/50 bg-sky-900/20') : 'border-white/5 bg-black/20 opacity-50'}`}
                        >
                          <div className="flex h-8 items-center justify-center">
                            {ok ? (
                              boss && bossThumb ? (
                                <img src={bossThumb} alt="Boss" className="h-8 w-8 object-contain" />
                              ) : (
                                <WeaponSvg id={save.equippedWeapon ?? 'wood'} size={28} />
                              )
                            ) : (
                              <Lock size={20} className="mx-auto" />
                            )}
                          </div>
                          <div className="text-[10px] font-bold">第{s}關</div>
                          <div className="text-[10px] tracking-tighter">{[1, 2, 3].map((n) => <span key={n} className={n <= st[s - 1] ? '' : 'opacity-25 grayscale'}>⭐</span>)}</div>
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-2 text-[10px] text-slate-500">第1·2·4關：擬態怪連斬（各10新字）｜第3關小Boss 100HP｜第5關大Boss 160HP</p>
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
