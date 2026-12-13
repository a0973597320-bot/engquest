import { useMemo, useState } from 'react'
import { ArrowLeft, Trash2 } from 'lucide-react'
import type { CharacterId, ProfileMeta, ThemeMode } from '../types'
import { defaultSave, deleteProfile, getActive, getRankTitle, listProfiles, loadSave, newLocalProfileId, saveProfiles, writeSave } from '../utils/storage'
import { supabase, supabaseEnabled } from '../lib/supabase'
import { initSpeech } from '../utils/speech'
import { sfx } from '../utils/sfx'
import AvatarBadge from '../components/AvatarBadge'
import CharacterForm from './CharacterForm'

export default function AuthScreen({ onPick }: { onPick: (profileId: string, cloudUserId: string | null) => void }) {
  const [profiles, setProfiles] = useState<ProfileMeta[]>(() => listProfiles())
  const [stage, setStage] = useState<'splash' | 'reception'>('splash')
  const [creating, setCreating] = useState(() => listProfiles().length === 0)
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const lastActiveId = useMemo(() => getActive(), [])
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('engquest_theme') === 'dark' ? 'dark' : 'pastel'
    } catch {
      return 'pastel'
    }
  })

  // Sort last-used profile to top while preserving original certificate number
  const orderedProfiles = useMemo(() => {
    const withNo = profiles.map((p, idx) => ({ p, no: idx + 1 }))
    return withNo.sort((a, b) => {
      if (a.p.id === lastActiveId) return -1
      if (b.p.id === lastActiveId) return 1
      return a.no - b.no
    })
  }, [profiles, lastActiveId])

  const toggleTheme = () => {
    sfx.click()
    const next: ThemeMode = theme === 'pastel' ? 'dark' : 'pastel'
    setTheme(next)
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('engquest_theme', next)
    } catch {
      /* ignore */
    }
  }

  const start = (fn: () => void) => {
    sfx.unlock()
    initSpeech()
    sfx.playVoice('start')
    fn()
  }

  const enterReception = () => {
    sfx.unlock()
    initSpeech()
    sfx.click()
    setCreating(profiles.length === 0)
    setStage('reception')
  }

  const createAndStart = (p: { nickname: string; avatar: CharacterId }) => {
    const id = newLocalProfileId()
    const meta: ProfileMeta = { id, nickname: p.nickname, avatar: p.avatar, kind: 'local' }
    const next = [...profiles, meta]
    saveProfiles(next)
    setProfiles(next)
    const fresh = defaultSave()
    fresh.profile = { nickname: p.nickname, avatar: p.avatar }
    fresh.activeCharacter = p.avatar
    fresh.hero = p.avatar === 'usagi' ? 'usagi' : 'chiikawa'
    fresh.settings.theme = theme
    fresh.updatedAt = Date.now()
    writeSave(id, fresh)
    start(() => onPick(id, null))
  }

  const del = (p: ProfileMeta) => {
    if (!confirm(`確定刪除「${p.nickname}」的討伐證？此動作無法復原。`)) return
    deleteProfile(p.id)
    const rest = listProfiles()
    setProfiles(rest)
    if (rest.length === 0) setCreating(true)
  }

  const auth = async (kind: 'in' | 'up') => {
    if (!supabase) return
    setBusy(true)
    setMsg('')
    const r = kind === 'in' ? await supabase.auth.signInWithPassword({ email, password: pw }) : await supabase.auth.signUp({ email, password: pw })
    setBusy(false)
    if (r.error) return setMsg(r.error.message)
    const u = r.data.user
    if (kind === 'up' && !r.data.session) return setMsg('註冊成功！請到信箱點擊驗證信後再登入。')
    if (u) start(() => onPick(`sb_${u.id}`, u.id))
  }

  const isPastel = theme === 'pastel'

  /* ========== Stage 1: Title Splash（全畫面點擊＋呼吸閃爍引導字） ========== */
  if (stage === 'splash') {
    return (
      <div
        onClick={enterReception}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') enterReception() }}
        className="fade-in relative h-full w-full cursor-pointer select-none overflow-hidden"
      >
        <img
          src="/assets/scenes/title_splash.png"
          alt="吉伊卡哇英文討伐"
          className="h-full w-full object-cover object-center"
        />

        {/* 右上角小巧主題切換圓鈕（阻止事件冒泡避免誤進下一頁） */}
        <button
          onClick={(e) => {
            e.stopPropagation()
            toggleTheme()
          }}
          aria-label="切換外觀主題"
          className="btn-3d btn-butter safe-top-pos absolute right-3.5 z-10 flex h-11 w-11 items-center justify-center !rounded-full text-base shadow-md"
        >
          {isPastel ? '🌸' : '🌃'}
        </button>

        {/* 底部草地留白區：純白粗描邊＋呼吸閃爍遊戲引導文字 */}
        <div className="pointer-events-none absolute inset-x-0 bottom-8 z-10 px-4 text-center safe-b">
          <div className="splash-breathe splash-tap-text text-lg font-black tracking-wider">
            {profiles.length > 0 ? '點擊任意處・前往任務受理處 ▶' : '點擊任意處・領取討伐證 ▶'}
          </div>
        </div>
      </div>
    )
  }

  /* ========== Stage 2: 任務受理處（柔和漸層銜接＋實體討伐證卡片） ========== */
  return (
    <div className="fade-in scroll-y h-full bg-rpg pb-6">
      {/* 頂部露出上半部 52.5% 任務受理處，底部加柔和漸層自然過渡 */}
      <div className="relative aspect-[10/7] w-full overflow-hidden">
        <img
          src="/assets/scenes/reception_counter.png"
          alt="任務受理處"
          className="h-full w-full object-cover object-top"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14"
          style={{
            background: isPastel
              ? 'linear-gradient(180deg, rgba(255,249,238,0) 0%, rgba(255,249,238,0.88) 72%, #FFF9EE 100%)'
              : 'linear-gradient(180deg, rgba(31,29,54,0) 0%, rgba(31,29,54,0.85) 72%, #1F1D36 100%)',
          }}
        />
        <button
          onClick={() => { sfx.click(); setStage('splash') }}
          aria-label="返回標題畫面"
          className="btn-3d btn-ghost absolute left-3 top-3 z-10 flex items-center gap-1 !rounded-full px-3 py-1.5 text-xs"
        >
          <ArrowLeft size={14} /> 首頁
        </button>
        <button
          onClick={toggleTheme}
          aria-label="切換外觀主題"
          className="btn-3d btn-butter absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center !rounded-full text-sm"
        >
          {isPastel ? '🌸' : '🌃'}
        </button>
      </div>

      {/* 下半部奶油手帳登記區 */}
      <div className="relative z-10 -mt-3 px-3.5 safe-b">
        <div className="notebook-card px-4 pb-5 pt-6">
          <div className="-mt-10 mb-4 flex justify-center">
            <span className="btn-butter rounded-full border-2 border-[#6B4E3D] px-5 py-1.5 text-base font-black shadow-sm">
              {creating ? '領取討伐證' : '任務受理處・討伐證'}
            </span>
          </div>

          {creating ? (
            <div className="space-y-3">
              <CharacterForm
                title="領取討伐證"
                hideHeader
                defaultName="除草新人"
                submitLabel="🐾 領取討伐證，出發！"
                onSave={createAndStart}
              />
              {profiles.length > 0 && (
                <button
                  onClick={() => { sfx.click(); setCreating(false) }}
                  className="w-full py-2 text-center text-xs font-black text-ink2 underline"
                >
                  ← 返回已有的討伐證清單
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {orderedProfiles.map(({ p, no }) => {
                const sv = loadSave(p.id)
                const vocabCount = Object.keys(sv.unlocked || {}).length
                const rank = getRankTitle(vocabCount)
                const isLast = p.id === lastActiveId
                const serial = `NO.${String(no).padStart(3, '0')}`
                return (
                  <div
                    key={p.id}
                    onClick={() => start(() => onPick(p.id, null))}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') start(() => onPick(p.id, null)) }}
                    className="relative cursor-pointer overflow-hidden rounded-2xl border-2 border-[#A67B5B] bg-[#FFFDF7] p-3 text-[#5C4D44] shadow-md ring-1 ring-inset ring-[#E8D5C4] transition active:scale-[.98]"
                  >
                    {/* 右上角半透明紅印章 */}
                    <span className="pointer-events-none absolute right-2.5 top-2 -rotate-12 rounded-full border-2 border-rose-500/70 px-2 py-0.5 text-[10px] font-black tracking-widest text-rose-500/80">
                      {isLast ? '現役' : '核發'}
                    </span>

                    {/* 證件頂部標頭列 */}
                    <div className="mb-2 flex items-center gap-2 border-b border-dashed border-[#D8C2B4] pb-1.5 text-[10px] font-black text-[#8C7A6B]">
                      <span>吉伊卡哇討伐證</span>
                      <span className="rounded bg-[#F5E6D3] px-1.5 py-0.5 text-[#5C4D44]">{serial}</span>
                      {isLast && (
                        <span className="rounded-full bg-[#FFE082] px-2 py-0.5 text-[#5C4520]">上次使用</span>
                      )}
                    </div>

                    {/* 證件內文 */}
                    <div className="flex items-center gap-3">
                      <AvatarBadge id={sv.activeCharacter || sv.profile?.avatar || p.avatar} size={52} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-base font-black text-[#4A3728]">
                          {sv.profile?.nickname || p.nickname}
                        </div>
                        <div className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#FDE7EF] px-2 py-0.5 text-[10px] font-black text-[#B35676]">
                          {rank.badge} {rank.title}
                        </div>
                        <div className="mt-1 flex items-center gap-3 text-[11px] font-bold text-[#6B5344]">
                          <span>📖 掌握 {vocabCount} 字</span>
                          <span>👝 {sv.coins} 報酬</span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          del(p)
                        }}
                        aria-label="刪除討伐證"
                        className="self-end rounded-lg p-1.5 text-rose-400/80 hover:bg-rose-500/10 active:scale-90"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                )
              })}

              <button
                onClick={() => { sfx.click(); setCreating(true) }}
                className="btn-3d btn-pink w-full !rounded-full !border-2 !border-b-4 !border-[#6B4E3D] py-3.5 text-sm shadow"
              >
                ＋ 辦理新討伐證
              </button>
            </div>
          )}

          {supabaseEnabled && (
            <div className="mt-4 space-y-2 border-t-2 border-dashed border-[#E8D5C4] pt-4">
              <h3 className="text-xs font-black text-ink">☁️ 雲端討伐證同步</h3>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" className="w-full rounded-xl border-2 border-[#E8D5C4] bg-white/10 px-3 py-2 text-sm outline-none" />
              <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" placeholder="密碼（至少 6 碼）" className="w-full rounded-xl border-2 border-[#E8D5C4] bg-white/10 px-3 py-2 text-sm outline-none" />
              <div className="grid grid-cols-2 gap-2">
                <button disabled={busy || !email || pw.length < 6} onClick={() => auth('in')} className="btn-3d btn-sky py-2 text-sm">登入</button>
                <button disabled={busy || !email || pw.length < 6} onClick={() => auth('up')} className="btn-3d btn-grass py-2 text-sm">註冊</button>
              </div>
              {msg && <p className="text-xs font-bold text-amber-300">{msg}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
