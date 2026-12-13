import { useState } from 'react'
import { ArrowLeft, Trash2 } from 'lucide-react'
import type { CharacterId, ProfileMeta, ThemeMode } from '../types'
import { defaultSave, deleteProfile, getRankTitle, listProfiles, loadSave, newLocalProfileId, saveProfiles, writeSave } from '../utils/storage'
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
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('engquest_theme') === 'dark' ? 'dark' : 'pastel'
    } catch {
      return 'pastel'
    }
  })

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

  /* ========== Stage 1: Title Splash（滿版世界觀沉浸入口） ========== */
  if (stage === 'splash') {
    return (
      <div className="fade-in relative h-full w-full overflow-hidden">
        <img
          src="/assets/scenes/title_splash.png"
          alt="吉伊卡哇英文討伐"
          className="h-full w-full object-cover object-center"
        />

        {/* 右上角小巧主題切換圓鈕 */}
        <button
          onClick={toggleTheme}
          aria-label="切換外觀主題"
          className="btn-3d btn-butter absolute right-3.5 top-3.5 z-10 flex h-10 w-10 items-center justify-center !rounded-full text-base shadow-md"
        >
          {isPastel ? '🌸' : '🌃'}
        </button>

        {/* 底部草地區懸浮置中立體粉紅膠囊大按鈕 */}
        <div className="absolute inset-x-0 bottom-8 z-10 flex justify-center px-4 safe-b">
          <button
            onClick={enterReception}
            className="btn-3d btn-pink mx-auto w-[78%] max-w-[300px] !rounded-full !border-2 !border-b-4 !border-[#6B4E3D] py-3.5 text-base tracking-wide shadow-xl"
          >
            {profiles.length > 0 ? '繼續冒險・打開討伐證 ▶' : '前往領取討伐證 ▶'}
          </button>
        </div>
      </div>
    )
  }

  /* ========== Stage 2: 任務受理處（領取討伐證與切換存檔） ========== */
  return (
    <div className="fade-in scroll-y h-full bg-rpg pb-6">
      {/* 頂部完整露出上半部 52.5% 任務受理處木頭櫃檯、盔甲先生、小吉伊與討伐證印章 */}
      <div className="relative aspect-[10/7] w-full overflow-hidden">
        <img
          src="/assets/scenes/reception_counter.png"
          alt="任務受理處"
          className="h-full w-full object-cover object-top"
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

      {/* 下半部自然銜接在桌布邊緣下方 */}
      <div className="relative z-10 -mt-3 px-3.5 safe-b">
        <div className="notebook-card px-4 pb-5 pt-6">
          {/* 暖棕描邊標題小牌（無多餘蝴蝶結） */}
          <div className="-mt-10 mb-4 flex justify-center">
            <span className="btn-butter rounded-full border-2 border-[#6B4E3D] px-5 py-1.5 text-base font-black shadow-sm">
              {creating ? '領取討伐證' : '選擇討伐證'}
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
              {profiles.map((p) => {
                const sv = loadSave(p.id)
                const vocabCount = Object.keys(sv.unlocked || {}).length
                const rank = getRankTitle(vocabCount)
                return (
                  <div key={p.id} className="card-paper flex items-center gap-2 p-2.5">
                    <button
                      onClick={() => start(() => onPick(p.id, null))}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left active:scale-[.98]"
                    >
                      <AvatarBadge id={sv.activeCharacter || sv.profile?.avatar || p.avatar} size={48} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-base font-black text-ink">
                          {sv.profile?.nickname || p.nickname}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="chip">{rank.badge} {rank.title}</span>
                          <span className="font-bold text-ink2">📖 {vocabCount} 單</span>
                        </div>
                      </div>
                      <span className="btn-3d btn-sky shrink-0 px-3 py-1.5 text-xs">出發！</span>
                    </button>
                    <button
                      onClick={() => del(p)}
                      aria-label="刪除討伐證"
                      className="rounded-xl p-2 text-rose-400 active:scale-90"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )
              })}

              <button
                onClick={() => { sfx.click(); setCreating(true) }}
                className="btn-3d btn-pink w-full !rounded-full py-3.5 text-sm shadow"
              >
                ＋ 辦理新討伐證
              </button>
            </div>
          )}

          {/* 僅在真正設定 Supabase 時顯示 */}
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
