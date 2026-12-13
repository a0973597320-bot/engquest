import { useEffect, useState } from 'react'
import { Flame, Music, Volume2, VolumeX, Mic, MicOff, Lock, X } from 'lucide-react'
import type { Chapter, Mode, StageNo } from '../types'
import { useGame, WEAPON_INFO } from '../store/GameContext'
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

const PIN_COLORS = ['#F48FB1', '#81D4FA', '#FFD54F', '#A5D6A7', '#CE93D8']

export default function MapScreen({
  onStart,
  shouldRollMomonga = false,
  onMomongaChecked,
  onGoShop,
}: {
  onStart: (c: BattleConfig) => void
  shouldRollMomonga?: boolean
  onMomongaChecked?: () => void
  onGoShop?: () => void
}) {
  const g = useGame()
  const { save, content, profileId } = g
  const [codexTab, setCodexTab] = useState<'words' | 'certs' | null>(null)
  const [lb, setLb] = useState(false)
  const [loadoutTab, setLoadoutTab] = useState<'partner' | 'weapon' | null>(null)
  const [showMomonga, setShowMomonga] = useState(false)
  const [selectedChapter, setSelectedChapter] = useState<{ chapter: Chapter; listIdx: number } | null>(null)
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
  const equippedWeaponId = save.equippedWeapon ?? 'wood'
  const equippedWeapon = WEAPON_INFO[equippedWeaponId]

  // Momonga surprise raid: ONLY rolls when returning from a battle (never on mount/refresh/tab switch).
  // Rules: max 1 per day, at least 4 battles between triggers, 15% chance.
  useEffect(() => {
    if (!shouldRollMomonga) return
    onMomongaChecked?.()
    const dayKey = `engquest_momonga_day_${profileId}`
    const gapKey = `engquest_momonga_gap_${profileId}`
    const today = todayStr()
    const nextGap = Number(localStorage.getItem(gapKey) || '0') + 1
    localStorage.setItem(gapKey, String(nextGap))

    if (localStorage.getItem(dayKey) === today) return
    if (nextGap < 4) return
    if (Math.random() < 0.15) {
      localStorage.setItem(dayKey, today)
      localStorage.setItem(gapKey, '0')
      setShowMomonga(true)
    }
  }, [shouldRollMomonga, onMomongaChecked, profileId])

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

  const scenePool = mode === 'noob' ? NOOB_SCENES : TOEIC_SCENES

  return (
    <div className={`relative h-full ${mode === 'noob' ? 'bg-rpg' : 'bg-rpg-toeic'}`}>
      <div className="scroll-y h-full pb-5">
        {/* 緊湊手遊頂部玩家 HUD */}
        <div className="sticky top-0 z-10 space-y-2 border-b-2 border-white/10 bg-ink/95 px-3 pb-2.5 pt-2.5 backdrop-blur">
          <div className="flex items-center gap-2">
            <button onClick={() => { sfx.click(); setLoadoutTab('partner') }} aria-label="切換或招募夥伴" className="active:scale-95">
              <AvatarBadge id={activeChar.id} size={44} />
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
              <div className="mt-0.5 flex items-center gap-2 text-[11px] font-bold">
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/15 px-2 py-0.5 text-orange-400">
                  <Flame size={12} /> {save.streak.count}天
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-pink-400/20 px-2 py-0.5 font-black text-pink-200">
                  👝 {save.coins}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <button onClick={() => g.setSettings({ bgm: !(save.settings.bgm ?? true) })} className="btn-3d btn-ghost flex h-8 w-8 items-center justify-center !rounded-full !border-b-2" aria-label="背景音樂">
                <Music size={14} className={save.settings.bgm ?? true ? 'text-pink-200' : 'opacity-40'} />
              </button>
              <button onClick={() => g.setSettings({ sfx: !save.settings.sfx })} className="btn-3d btn-ghost flex h-8 w-8 items-center justify-center !rounded-full !border-b-2" aria-label="遊戲音效">
                {save.settings.sfx ? <Volume2 size={14} className="text-amber-200" /> : <VolumeX size={14} className="opacity-40" />}
              </button>
              <button onClick={() => g.setSettings({ speech: !save.settings.speech })} className="btn-3d btn-ghost flex h-8 w-8 items-center justify-center !rounded-full !border-b-2" aria-label="英文朗讀">
                {save.settings.speech ? <Mic size={14} className="text-sky-200" /> : <MicOff size={14} className="opacity-40" />}
              </button>
            </div>
          </div>

          {/* 單字手冊 + 排行榜 + 夥伴整備快捷列 */}
          <div className="grid grid-cols-3 gap-1.5">
            <button onClick={() => { sfx.click(); setCodexTab('words') }} className="card-paper col-span-2 px-2.5 py-1.5 text-left active:scale-[.98]">
              <div className="flex items-center justify-between text-[11px] font-black text-ink">
                <span>📖 檢定單字手冊</span>
                <span className="text-ink2">{unlocked}/{vocab.length}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-700">
                <div className="h-full rounded-full bg-gradient-to-r from-[#F8BBD0] via-[#FFE082] to-[#A5D6A7]" style={{ width: `${vocab.length ? (unlocked / vocab.length) * 100 : 0}%` }} />
              </div>
            </button>
            <button onClick={() => { sfx.click(); setLb(true) }} className="btn-3d btn-butter flex items-center justify-center gap-1 px-2 py-1.5 text-xs">
              🏆 排行
            </button>
          </div>

          {/* 出戰整備快捷列：左邊夥伴 / 右邊目前裝備討伐叉 */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => { sfx.click(); setLoadoutTab('partner') }}
              className="card-paper flex items-center gap-2 px-2 py-1.5 text-left active:scale-[.98]"
            >
              <AvatarBadge id={activeChar.id} size={30} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-black text-ink">{activeChar.name}</div>
                <div className="truncate text-[10px] font-bold text-ink2">夥伴 {unlockedCharCount}/{CHARACTERS.length}</div>
              </div>
            </button>
            <button
              onClick={() => { sfx.click(); setLoadoutTab('weapon') }}
              className="card-paper flex items-center gap-2 px-2 py-1.5 text-left active:scale-[.98]"
            >
              <span className="avatar-cream flex h-8 w-8 shrink-0 items-center justify-center p-0.5">
                <WeaponSvg id={equippedWeaponId} size={24} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-black text-ink">{equippedWeapon.name}</div>
                <div className="truncate text-[10px] font-bold text-ink2">點擊切換裝備</div>
              </div>
            </button>
          </div>
        </div>

        <div className="space-y-3 p-3">
          {/* 每日食物湧出地 */}
          {springClaimed ? (
            <div className="card-paper flex items-center justify-between px-3 py-1.5 text-xs opacity-80">
              <span className="font-bold text-ink2">✨ 今日食物湧出地已探索完畢</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-black text-ink2">明天再來</span>
            </div>
          ) : (
            <button onClick={exploreFoodSpring} className="btn-3d btn-butter flex w-full items-center gap-2.5 p-2 text-left">
              <img src="/assets/scenes/food_spring_1.png" alt="食物湧出地" className="h-11 w-14 shrink-0 rounded-xl border-2 border-[#D8A93A] object-cover" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-black">✨ 探索今日食物湧出地！</div>
                <div className="text-[10px] opacity-85">每日免費領取報酬或補給道具</div>
              </div>
              <span className="shrink-0 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-black text-[#5C4520]">去看看</span>
            </button>
          )}

          {/* ========== 世界觀木框委託牆（Diegetic Notice Board） ========== */}
          <div className="wood-board p-3 pt-4">
            {/* 頂部木牌招牌（帶左右圓釘） */}
            <div className="mb-3 flex flex-col items-center gap-2.5">
              <div className="wood-sign relative flex items-center justify-center gap-3 rounded-2xl px-6 py-1.5">
                <span className="h-2 w-2 rounded-full bg-[#FFE082] shadow-inner" />
                <span className="text-base font-black tracking-widest">📌 討伐委託牆</span>
                <span className="h-2 w-2 rounded-full bg-[#FFE082] shadow-inner" />
              </div>

              {/* 統一邊框與厚度的模式切換器 */}
              <div className="grid w-full grid-cols-2 gap-2 rounded-2xl bg-black/20 p-1.5">
                <button
                  onClick={() => switchMode('noob')}
                  className={`btn-3d !border-2 !border-b-2 py-1.5 text-xs ${
                    mode === 'noob' ? 'btn-grass !border-[#6B4E3D]' : 'btn-ghost opacity-80'
                  }`}
                >
                  🌿 日常討伐篇
                </button>
                <button
                  onClick={() => switchMode('toeic')}
                  className={`btn-3d !border-2 !border-b-2 py-1.5 text-xs ${
                    mode === 'toeic' ? 'btn-sky !border-[#6B4E3D]' : 'btn-ghost opacity-80'
                  }`}
                >
                  📋 除草檢定篇
                </button>
              </div>

              {/* 除草檢定篇精巧一行考場便條（置於木框內部，不推擠版面） */}
              {mode === 'toeic' && (
                <div className="flex w-full items-center gap-2 rounded-xl border border-[#D9C3AC] bg-[#FFFDF8]/95 px-2.5 py-1.5 text-[11px] text-[#5C4D44] shadow-sm">
                  <span className="avatar-cream flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden p-0.5">
                    <img src="/assets/characters/office_examiner.png" alt="西裝考官" className="h-full w-full object-contain" />
                  </span>
                  <span className="truncate font-bold">西裝考官：「專心作答，合格即可領取證書與高額報酬。」</span>
                </div>
              )}
            </div>

            {/* 2 欄格狀・釘在軟木塞牆上的奶油紙本委託單 */}
            <div className="grid grid-cols-2 gap-3 pb-1 pt-1">
              {chapters.map((c, i) => {
                const open = chapterOpen(i)
                const st = save.stars[c.id] ?? [0, 0, 0, 0, 0]
                const starSum = st.reduce((a, b) => a + b, 0)
                const cleared = starSum > 0 && st[4] > 0
                const tilt = i % 2 === 0 ? '-rotate-[1.2deg]' : 'rotate-[1.2deg]'
                const pinColor = PIN_COLORS[i % PIN_COLORS.length]
                const slipThumb = c.id === 'toeic-1' ? '/assets/characters/armor_pochette.png' : getBossImage(c.big.emoji, true, false)

                return (
                  <button
                    key={c.id}
                    onClick={() => { sfx.click(); setSelectedChapter({ chapter: c, listIdx: i }) }}
                    className={`relative flex flex-col items-center p-2.5 pt-4 text-center ${tilt} ${
                      open ? 'quest-slip' : 'quest-slip quest-slip-locked'
                    }`}
                  >
                    {/* 上方圖釘或紙膠帶裝飾 */}
                    {i % 3 === 0 ? (
                      <span
                        className="pointer-events-none absolute -top-2 left-1/2 h-3.5 w-10 -translate-x-1/2 -rotate-2 rounded-sm opacity-85 shadow-sm"
                        style={{ backgroundColor: pinColor }}
                      />
                    ) : (
                      <span
                        className="pointer-events-none absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-[#5C4033] shadow"
                        style={{ backgroundColor: pinColor }}
                      />
                    )}

                    {/* 章節編號標籤 + 狀態 */}
                    <div className="flex w-full items-center justify-between text-[10px] font-black">
                      <span className="rounded-md bg-[#F8BBD0]/40 px-1.5 py-0.5 text-[#5C3443]">CH.{c.index}</span>
                      <span className={open ? 'text-[#B7791F]' : 'text-[#8C7A6B]'}>
                        ★ {starSum}/15
                      </span>
                    </div>

                    {/* 中央怪物/任務縮圖 */}
                    <div className="relative my-2 flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#E8D5C4] bg-[#FFF9EE] p-1">
                      {slipThumb ? (
                        <img
                          src={slipThumb}
                          alt={c.title}
                          className={`h-full w-full object-contain ${open ? '' : 'opacity-45 grayscale'}`}
                        />
                      ) : (
                        <WeaponSvg id={save.equippedWeapon ?? 'wood'} size={36} />
                      )}
                      {!open && (
                        <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#C62828] text-white shadow">
                          <Lock size={11} />
                        </span>
                      )}
                      {cleared && (
                        <span className="absolute -bottom-1 -right-1 -rotate-12 rounded border border-rose-500 bg-white px-1 text-[9px] font-black text-rose-600 shadow">
                          合格
                        </span>
                      )}
                    </div>

                    {/* 章節名稱 */}
                    <div className="line-clamp-2 min-h-[2rem] text-xs font-black leading-snug">
                      {c.title.replace(/^第\s*\d+\s*章[：:・]\s*/, '')}
                    </div>

                    <div className="mt-1.5 w-full rounded-full bg-[#F5E6D3] py-0.5 text-[10px] font-black text-[#6B5344]">
                      {open ? '查看委託單 ▶' : '🔒 尚未解鎖'}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ========== 委託詳情單 Modal ========== */}
      {selectedChapter && (() => {
        const { chapter: c, listIdx } = selectedChapter
        const open = chapterOpen(listIdx)
        const st = save.stars[c.id] ?? [0, 0, 0, 0, 0]
        const sceneImg = scenePool[(c.index - 1) % scenePool.length]
        return (
          <div className="fade-in absolute inset-0 z-[75] flex items-center justify-center bg-black/75 p-4" onClick={() => setSelectedChapter(null)}>
            <div
              className="notebook-card relative max-h-[88%] w-full max-w-sm overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 頂部場景橫幅 */}
              <div className="relative h-28 w-full">
                <img src={sceneImg} alt={c.title} className={`h-full w-full object-cover ${open ? '' : 'grayscale'}`} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <button
                  onClick={() => setSelectedChapter(null)}
                  aria-label="關閉委託單"
                  className="absolute right-2.5 top-2.5 rounded-full bg-black/55 p-1.5 text-white active:scale-90"
                >
                  <X size={18} />
                </button>
                <div className="absolute inset-x-3 bottom-2 flex items-end justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-[#FFE082] px-2 py-0.5 text-[10px] font-black text-[#5C4520]">
                      委託書 CH.{c.index}
                    </span>
                    <h3 className="mt-0.5 text-base font-black text-white" style={{ textShadow: '0 1px 3px #000' }}>
                      {c.title}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-black text-[#FFE082]">
                    ⭐ {st.reduce((a, b) => a + b, 0)}/15
                  </span>
                </div>
              </div>

              <div className="scroll-y max-h-[55vh] space-y-3 p-4">
                {/* 完整故事台詞 */}
                <div className="rounded-2xl border-2 border-dashed border-[#E8D5C4] bg-amber-400/10 p-3 text-xs leading-relaxed text-ink">
                  {c.intro.map((line, idx) => (
                    <p key={idx} className={idx > 0 ? 'mt-1.5' : ''}>{line}</p>
                  ))}
                </div>

                {/* 獎勵資訊 */}
                <div className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-[11px] font-bold text-ink2">
                  <span>📖 專屬詞庫：30 新單字</span>
                  <span>👝 過關領取報酬＋星等</span>
                </div>

                {!open && (
                  <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-3 py-2 text-center text-xs font-black text-rose-400">
                    🔒 請先通過上一章第 5 關大 Boss 即可撕開此封蠟！
                  </div>
                )}

                {/* 5 個立體關卡印章按鈕 */}
                <div>
                  <div className="mb-2 text-xs font-black text-ink">🐾 選擇討伐關卡</div>
                  <div className="grid grid-cols-5 gap-2">
                    {([1, 2, 3, 4, 5] as StageNo[]).map((s) => {
                      const ok = stageOpen(c, listIdx, s)
                      const boss = s === 3 || s === 5
                      const bossThumb = boss ? getBossImage(s === 5 ? c.big.emoji : c.mini.emoji, s === 5, false) : undefined
                      const done = st[s - 1] > 0
                      return (
                        <button
                          key={s}
                          disabled={!ok}
                          onClick={() => {
                            sfx.click()
                            setSelectedChapter(null)
                            onStart({ type: 'stage', chapterId: c.id, stage: s })
                          }}
                          className={`btn-3d flex flex-col items-center py-2 text-center ${
                            ok ? (boss ? 'btn-pink' : done ? 'btn-grass' : 'btn-sky') : 'btn-ghost opacity-55'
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
                              <Lock size={16} className="mx-auto opacity-70" />
                            )}
                          </div>
                          <div className="text-[10px] font-black">第{s}關</div>
                          <div className="text-[9px] tracking-tighter">
                            {[1, 2, 3].map((n) => <span key={n} className={n <= st[s - 1] ? '' : 'opacity-25 grayscale'}>⭐</span>)}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                  <p className="mt-2 text-center text-[10px] font-bold text-ink2">
                    第 1·2·4 關：擬態怪連斬（各10字）｜第 3 關：{c.mini.name}｜第 5 關：{c.big.name}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {codexTab && <CodexModal initialTab={codexTab} onClose={() => setCodexTab(null)} />}
      {lb && <LeaderboardModal onClose={() => setLb(false)} />}
      {loadoutTab && <PartnerDrawer initialTab={loadoutTab} onGoShop={onGoShop} onClose={() => setLoadoutTab(null)} />}
      {showMomonga && <MomongaEventModal onClose={() => setShowMomonga(false)} />}
      {springEvent && <FoodSpringModal event={springEvent} onClose={() => setSpringEvent(null)} />}
    </div>
  )
}
