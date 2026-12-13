import { useState } from 'react'
import type { ProfileMeta } from '../types'
import { deleteProfile, listProfiles, newLocalProfileId, saveProfiles } from '../utils/storage'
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
    if (!confirm(`確定刪除「${p.nickname}」的本機討伐證？此動作無法復原。`)) return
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

  return (
    <div className="scroll-y h-full bg-rpg p-5">
      <div className="pb-6 pt-5 text-center">
        <img src="/assets/characters/chiikawa.png" alt="吉伊卡哇" className="sticker-outline mx-auto h-24 w-24 object-contain" />
        <h1 className="mt-2 bg-gradient-to-r from-amber-300 to-pink-400 bg-clip-text text-3xl font-black text-transparent">吉伊卡哇英文討伐</h1>
        <p className="mt-1 text-sm text-slate-400">EngQuest・日常討伐與除草檢定</p>
      </div>

      <h3 className="mb-2 font-bold text-slate-200">🐾 本機討伐證（存檔互相獨立）</h3>
      <div className="space-y-2">
        {profiles.map((p) => (
          <div key={p.id} className="flex items-center gap-2">
            <button onClick={() => start(() => onPick(p.id, null))} className="flex flex-1 items-center gap-3 rounded-2xl border border-white/15 bg-panel2 p-3 text-left active:scale-[.98]">
              <AvatarBadge id={p.avatar} size={42} />
              <span className="font-bold">{p.nickname}</span>
            </button>
            <button onClick={() => del(p)} className="rounded-xl bg-white/10 px-3 py-3 text-sm text-rose-300">刪除</button>
          </div>
        ))}
        <button onClick={addLocal} className="w-full rounded-2xl border-2 border-dashed border-amber-300/60 py-4 font-bold text-amber-300">➕ 領取新討伐證</button>
      </div>

      <h3 className="mb-2 mt-8 font-bold text-slate-200">☁️ 雲端帳號（跨裝置同步）</h3>
      {supabaseEnabled ? (
        <div className="space-y-2 rounded-2xl border border-white/10 bg-panel2 p-3">
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email" className="w-full rounded-lg border border-white/20 bg-black/30 px-3 py-2 outline-none" />
          <input value={pw} onChange={(e) => setPw(e.target.value)} type="password" placeholder="密碼（至少 6 碼）" className="w-full rounded-lg border border-white/20 bg-black/30 px-3 py-2 outline-none" />
          <div className="grid grid-cols-2 gap-2">
            <button disabled={busy || !email || pw.length < 6} onClick={() => auth('in')} className="rounded-lg bg-sky-500 py-2 font-bold text-black disabled:opacity-40">登入</button>
            <button disabled={busy || !email || pw.length < 6} onClick={() => auth('up')} className="rounded-lg bg-emerald-500 py-2 font-bold text-black disabled:opacity-40">註冊</button>
          </div>
          {msg && <p className="text-sm text-amber-300">{msg}</p>}
        </div>
      ) : (
        <p className="rounded-2xl border border-white/10 bg-panel2 p-3 text-sm text-slate-400">
          尚未設定 Supabase（.env 的 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY），目前使用本機討伐證模式，所有功能皆可正常遊玩。
        </p>
      )}
    </div>
  )
}
