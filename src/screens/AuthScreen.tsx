import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { ProfileMeta, ThemeMode } from '../types'
import { deleteProfile, getRankTitle, listProfiles, loadSave, newLocalProfileId, saveProfiles } from '../utils/storage'
import { supabase, supabaseEnabled } from '../lib/supabase'
import { initSpeech } from '../utils/speech'
import { sfx } from '../utils/sfx'
import AvatarBadge from '../components/AvatarBadge'

export default function AuthScreen({ onPick }: { onPick: (profileId: string, cloudUserId: string | null) => void }) {
  const [profiles, setProfiles] = useState<ProfileMeta[]>(() => listProfiles())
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

  const addLocal = () => {
    const n = profiles.length + 1
    const meta: ProfileMeta = { id: newLocalProfileId(), nickname: `討伐證 ${n} 號`, avatar: 'chiikawa', kind: 'local' }
    const next = [...profiles, meta]
    saveProfiles(next)
    setProfiles(next)
    start(() => onPick(meta.id, null))
  }

  const del = (p: ProfileMeta) => {
    if (!confirm(`確定刪除「${p.nickname}」的討伐證？此動作無法復原。`)) return
    deleteProfile(p.id)
    setProfiles(listProfiles())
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

  return (
    <div className="scroll-y flex h-full flex-col bg-rpg px-4 pb-5 pt-3">
      {/* 頂部主視覺卡片（草原背景 + 三小隻漂浮 + 主題切換） */}
      <div className="relative overflow-hidden rounded-3xl border-2 border-[#5C4033]/70 shadow-lg">
        <img src="/assets/scenes/meadow.png" alt="除草大樹草原" className="h-56 w-full object-cover" />
        {/* 柔和漸層遮罩確保文字清晰 */}
        <div
          className="absolute inset-0"
          style={{
            background: isPastel
              ? 'linear-gradient(180deg, rgba(255,249,238,0.22) 0%, rgba(255,249,238,0.68) 58%, rgba(255,249,238,0.97) 100%)'
              : 'linear-gradient(180deg, rgba(11,15,30,0.35) 0%, rgba(11,15,30,0.72) 58%, rgba(20,26,48,0.98) 100%)',
          }}
        />

        {/* 右上角小巧主題切換鈕 */}
        <button
          onClick={toggleTheme}
          aria-label="切換外觀主題"
          className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-full border-2 border-[#5C4033]/50 bg-[#FFF9EE]/90 px-2.5 py-1 text-xs font-black text-[#4A3728] shadow active:scale-95"
        >
          <span>{isPastel ? '🌸 粉嫩' : '🌃 深夜'}</span>
        </button>

        {/* 前方三小隻並排可愛登場 */}
        <div className="absolute inset-x-0 top-6 flex items-end justify-center gap-2 px-4">
          <img
            src="/assets/characters/chiikawa.png"
            alt="吉伊卡哇"
            className="hero-idle sticker-outline h-24 w-24 object-contain"
          />
          <div className="hero-idle mb-1 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-[3px] border-white bg-white shadow-md" style={{ animationDelay: '0.25s' }}>
            <img
              src="/assets/characters/hachiware_charge.png"
              alt="小八"
              className="h-full w-full scale-110 object-cover object-center"
            />
          </div>
          <img
            src="/assets/characters/usagi.png"
            alt="烏薩奇"
            className="hero-idle sticker-outline h-24 w-24 object-contain"
            style={{ animationDelay: '0.5s' }}
          />
        </div>

        {/* 圓潤手繪質感標題與世界觀副標 */}
        <div className="relative z-10 -mt-14 px-4 pb-4 pt-2 text-center">
          <div
            className="mx-auto inline-block rounded-2xl border-2 px-4 py-1.5 shadow-sm"
            style={{
              backgroundColor: isPastel ? '#FFFDF7' : '#1c2442',
              borderColor: isPastel ? '#5C4033' : '#fbbf24',
            }}
          >
            <h1 className="text-2xl font-black tracking-wide" style={{ color: isPastel ? '#4A3728' : '#fde68a' }}>
              🐾 吉伊卡哇英文討伐
            </h1>
          </div>
          <p className="mt-2 text-xs font-bold" style={{ color: isPastel ? '#625B57' : '#cbd5e1' }}>
            領取你的討伐證，今天也要努力除草與背單字！
          </p>
        </div>
      </div>

      {/* 討伐證區域 */}
      <div className="mt-4 flex-1 space-y-3">
        {profiles.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-black" style={{ color: isPastel ? '#4A3728' : '#fde68a' }}>
                🪪 我的討伐證
              </h3>
              <span className="text-[11px] font-bold" style={{ color: isPastel ? '#6B5344' : '#94a3b8' }}>
                點擊卡片即可出勤
              </span>
            </div>

            {profiles.map((p) => {
              const sv = loadSave(p.id)
              const vocabCount = Object.keys(sv.unlocked || {}).length
              const rank = getRankTitle(vocabCount)
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-2 rounded-2xl border-2 p-2.5 shadow-sm transition"
                  style={{
                    backgroundColor: isPastel ? '#FFFDF7' : '#1c2442',
                    borderColor: isPastel ? '#8D6E63' : 'rgba(255,255,255,0.16)',
                  }}
                >
                  <button
                    onClick={() => start(() => onPick(p.id, null))}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left active:scale-[.98]"
                  >
                    <AvatarBadge id={sv.profile?.avatar || p.avatar} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-base font-black" style={{ color: isPastel ? '#4A3728' : '#f8fafc' }}>
                          {sv.profile?.nickname || p.nickname}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className="rounded-full px-2 py-0.5 font-bold"
                          style={{
                            backgroundColor: isPastel ? '#F8D7E2' : 'rgba(251,191,36,0.2)',
                            color: isPastel ? '#6B3646' : '#fde68a',
                          }}
                        >
                          {rank.badge} {rank.title}
                        </span>
                        <span className="font-bold" style={{ color: isPastel ? '#6B5344' : '#cbd5e1' }}>
                          📖 {vocabCount} 單
                        </span>
                      </div>
                    </div>
                    <span
                      className="shrink-0 rounded-xl border-b-2 px-3 py-1.5 text-xs font-black shadow-sm"
                      style={{
                        backgroundColor: isPastel ? '#89CFF0' : '#38bdf8',
                        borderColor: '#0284c7',
                        color: '#0f172a',
                      }}
                    >
                      出發！
                    </span>
                  </button>
                  <button
                    onClick={() => del(p)}
                    aria-label="刪除討伐證"
                    className="rounded-xl p-2 text-rose-400 hover:bg-rose-500/15 active:scale-90"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {/* 立體軟萌感主行動大按鈕（無虛線框） */}
        <button
          onClick={addLocal}
          className="w-full rounded-2xl border-2 border-[#C2788A] border-b-[5px] bg-gradient-to-r from-[#F8D7E2] via-[#FFE6EC] to-[#FFF0B8] py-4 text-base font-black text-[#4A3728] shadow-md transition active:translate-y-0.5 active:border-b-2"
        >
          ✨ 領取新討伐證・開始冒險
        </button>

        {/* 僅在真正設定 Supabase 時顯示雲端登入區；未設定時完全隱藏零雜訊 */}
        {supabaseEnabled && (
          <div className="mt-4 space-y-2 rounded-2xl border-2 border-white/15 bg-panel2 p-3">
            <h3 className="text-xs font-black text-amber-200">☁️ 雲端討伐證同步</h3>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" className="w-full rounded-xl border border-white/20 bg-black/20 px-3 py-2 text-sm outline-none" />
            <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" placeholder="密碼（至少 6 碼）" className="w-full rounded-xl border border-white/20 bg-black/20 px-3 py-2 text-sm outline-none" />
            <div className="grid grid-cols-2 gap-2">
              <button disabled={busy || !email || pw.length < 6} onClick={() => auth('in')} className="rounded-xl bg-sky-400 py-2 text-sm font-black text-black disabled:opacity-40">登入</button>
              <button disabled={busy || !email || pw.length < 6} onClick={() => auth('up')} className="rounded-xl bg-emerald-400 py-2 text-sm font-black text-black disabled:opacity-40">註冊</button>
            </div>
            {msg && <p className="text-xs font-bold text-amber-300">{msg}</p>}
          </div>
        )}
      </div>

      {/* 底部溫馨勞動盔甲人小點綴 */}
      <div
        className="mt-5 flex items-center gap-3 rounded-2xl border-2 p-2.5"
        style={{
          backgroundColor: isPastel ? '#FFFDF7' : 'rgba(28,36,66,0.75)',
          borderColor: isPastel ? '#D8C2B4' : 'rgba(255,255,255,0.12)',
        }}
      >
        <img
          src="/assets/scenes/armor_counter.png"
          alt="勞動盔甲人"
          className="h-12 w-12 shrink-0 rounded-full border-2 border-amber-300/80 object-cover shadow-sm"
        />
        <p className="text-xs leading-relaxed" style={{ color: isPastel ? '#625B57' : '#cbd5e1' }}>
          <b style={{ color: isPastel ? '#4A3728' : '#fde68a' }}>勞動盔甲人：</b>
          「討伐證記得收好喔！完成委託就可以來櫃檯領取滿滿報酬！」
        </p>
      </div>
    </div>
  )
}
