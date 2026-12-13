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
    <div className="scroll-y h-full bg-rpg">
      <div className="flex min-h-full flex-col justify-center gap-5 px-4 py-7">
        {/* 頂部草原主視覺卡片（三小隻全透明無白框並排漂浮） */}
        <div className="card-paper relative overflow-hidden">
          <div className="relative h-52 w-full">
            <img src="/assets/scenes/meadow.png" alt="除草大樹草原" className="h-full w-full object-cover" />
            <div
              className="absolute inset-0"
              style={{
                background: isPastel
                  ? 'linear-gradient(180deg, rgba(255,249,238,0.12) 0%, rgba(255,249,238,0.58) 60%, rgba(255,253,248,0.98) 100%)'
                  : 'linear-gradient(180deg, rgba(31,29,54,0.28) 0%, rgba(31,29,54,0.72) 62%, rgba(46,42,74,0.98) 100%)',
              }}
            />

            {/* 右上角小巧主題切換鈕 */}
            <button
              onClick={toggleTheme}
              aria-label="切換外觀主題"
              className="btn-3d btn-butter absolute right-3 top-3 z-10 px-3 py-1 text-xs"
            >
              {isPastel ? '🌸 粉嫩' : '🌃 深夜'}
            </button>

            {/* 三小隻全透明去背並排漂浮 */}
            <div className="absolute inset-x-0 bottom-3 flex items-end justify-center gap-1 px-2">
              <img
                src="/assets/characters/chiikawa.png"
                alt="吉伊卡哇"
                className="soft-float sticker-outline h-24 w-24 object-contain"
              />
              <img
                src="/assets/characters/hachiware_charge.png"
                alt="小八貓"
                className="soft-float sticker-outline mb-1 h-24 w-24 object-contain"
                style={{ animationDelay: '0.35s' }}
              />
              <img
                src="/assets/characters/usagi.png"
                alt="烏薩奇"
                className="soft-float sticker-outline h-24 w-24 object-contain"
                style={{ animationDelay: '0.7s' }}
              />
            </div>
          </div>

          <div className="px-4 pb-4 pt-2 text-center">
            <h1 className="text-2xl font-black tracking-wide text-ink">
              🐾 吉伊卡哇英文討伐
            </h1>
            <p className="mt-1 text-xs font-bold text-ink2">
              領取你的討伐證，今天也要努力除草與背單字！
            </p>
          </div>
        </div>

        {/* 已有討伐證（小可愛工作證樣式） */}
        {profiles.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-black text-ink">🪪 我的討伐證</h3>
              <span className="text-[11px] font-bold text-ink2">點擊即可出勤</span>
            </div>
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
                    <span className="btn-3d btn-sky shrink-0 px-3 py-1.5 text-xs">
                      出發！
                    </span>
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
          </div>
        )}

        {/* 主行動立體軟萌大按鈕 */}
        <button onClick={addLocal} className="btn-3d btn-pink w-full py-4 text-base shadow-md">
          ✨ 領取新討伐證・開始冒險
        </button>

        {/* 僅在有設定 Supabase 時才顯示 */}
        {supabaseEnabled && (
          <div className="card-paper space-y-2 p-3">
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

        {/* 底部勞動盔甲人溫馨提示卡（清楚露出盔甲先生） */}
        <div className="card-paper flex items-center gap-3 p-3">
          <span className="avatar-cream flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden p-1">
            <img src="/assets/characters/armor_pochette.png" alt="盔甲先生" className="h-full w-full object-contain" />
          </span>
          <p className="text-xs leading-relaxed text-ink2">
            <b className="text-ink">盔甲先生：</b>
            「討伐證記得收好喔！完成委託就可以來櫃檯領取滿滿報酬！」
          </p>
        </div>
      </div>
    </div>
  )
}
