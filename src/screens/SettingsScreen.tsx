import { useState } from 'react'
import { useGame } from '../store/GameContext'
import CharacterForm from './CharacterForm'
import { Modal } from './CodexModal'
import PartnerDrawer from '../components/PartnerDrawer'
import AvatarBadge from '../components/AvatarBadge'
import { CHARACTERS, getCharacter, STARTER_CHARACTERS } from '../data/characters'
import { autoGenerateChapters } from '../data'
import {
  CHAPTER_JSON_TEMPLATE, VOCAB_CSV_TEMPLATE, VOCAB_JSON_TEMPLATE, download, parseVocabText, rowsToVocab, validateChapterJson,
} from '../engine/importer'
import type { BgmTrack, Mode, Save } from '../types'
import { supabaseEnabled } from '../lib/supabase'
import { getRankTitle } from '../utils/storage'
import { speak } from '../utils/speech'
import { sfx } from '../utils/sfx'

export default function SettingsScreen() {
  const g = useGame()
  const { save, content } = g
  const [edit, setEdit] = useState(false)
  const [showPartners, setShowPartners] = useState(false)
  const [impMode, setImpMode] = useState<Mode>('noob')
  const [log, setLog] = useState<{ ok: boolean; lines: string[] } | null>(null)
  const [resetStep, setResetStep] = useState<0 | 1>(0)

  const st = save.settings
  const bgmOn = st.bgm ?? true
  const bgmVol = Math.round((st.bgmVolume ?? 0.4) * 100)
  const bgmTrack: BgmTrack = st.bgmTrack ?? 'pajama'
  const voiceOn = st.voice ?? true
  const speechRate = st.speechRate ?? 1.0
  const autoSkipStory = st.autoSkipStory ?? false
  const vibrateOn = st.vibrate ?? true
  const theme = st.theme ?? 'dark'
  const rank = getRankTitle(Object.keys(save.unlocked).length)

  const readFile = (f: File): Promise<string> =>
    new Promise((res, rej) => {
      const r = new FileReader()
      r.onload = () => res(String(r.result))
      r.onerror = () => rej(new Error('讀檔失敗'))
      r.readAsText(f)
    })

  const importVocab = async (f?: File) => {
    if (!f) return
    try {
      const text = await readFile(f)
      const { ok, errors } = parseVocabText(text, f.name)
      if (!ok.length) return setLog({ ok: false, lines: errors.length ? errors : ['沒有可匯入的單字'] })
      const { added, skipped } = rowsToVocab(ok, impMode, save.custom.vocab)
      const allMode = [...content.vocab.filter((v) => v.mode === impMode), ...added]
      const gen = autoGenerateChapters(impMode, allMode, content.chapters)
      g.addCustom([...added, ...gen.vocab], gen.chapters)
      const pending = added.length + content.vocab.filter((v) => v.mode === impMode && v.chapter === 0).length - gen.vocab.length
      setLog({
        ok: true,
        lines: [
          `✅ 匯入 ${added.length} 個新字（略過重複 ${skipped}）`,
          `🏗️ 自動生成 ${gen.chapters.length} 個新章節（每 30 字一章，各含 5 關）`,
          ...(pending > 0 ? [`⏳ 另有約 ${pending} 字待湊滿 30 字後自動成章`] : []),
          ...errors.slice(0, 8).map((e) => '⚠️ ' + e),
        ],
      })
    } catch (e) {
      setLog({ ok: false, lines: [(e as Error).message] })
    }
  }

  const importChapter = async (f?: File) => {
    if (!f) return
    try {
      const text = await readFile(f)
      const { chapters, errors } = validateChapterJson(text, new Set(content.vocab.map((v) => v.id)), content.chapters)
      if (errors.length) return setLog({ ok: false, lines: errors.slice(0, 12) })
      g.addCustom([], chapters)
      setLog({ ok: true, lines: [`✅ 匯入 ${chapters.length} 個章節：${chapters.map((c) => c.id).join(', ')}`] })
    } catch (e) {
      setLog({ ok: false, lines: [(e as Error).message] })
    }
  }

  const exportSave = () => {
    sfx.click()
    const name = `engquest_backup_${save.profile?.nickname || g.profileId}_${new Date().toISOString().slice(0, 10)}.json`
    download(name, JSON.stringify(save, null, 2), 'application/json')
    setLog({ ok: true, lines: [`✅ 已匯出備份檔：${name}`] })
  }

  const restoreSave = async (f?: File) => {
    if (!f) return
    try {
      const text = await readFile(f)
      const parsed = JSON.parse(text) as Partial<Save>
      if (!parsed || parsed.v !== 1 || typeof parsed.coins !== 'number' || typeof parsed.unlocked !== 'object') {
        return setLog({ ok: false, lines: ['❌ 備份檔格式不正確（請選擇由 EngQuest 匯出的 JSON）'] })
      }
      g.replaceSave(parsed as Save)
      setLog({ ok: true, lines: ['✅ 備份還原成功！目前角色存檔已更新。'] })
    } catch (e) {
      setLog({ ok: false, lines: ['❌ 備份還原失敗：' + (e as Error).message] })
    }
  }

  const confirmReset = () => {
    if (resetStep === 0) {
      setResetStep(1)
      return
    }
    g.resetProgress()
    setResetStep(0)
    setLog({ ok: true, lines: ['🔄 已重置目前角色的討伐進度（其他角色存檔不受影響）。'] })
  }

  const Toggle = ({ label, sub, on, set }: { label: string; sub?: string; on: boolean; set: (v: boolean) => void }) => (
    <button onClick={() => set(!on)} className="flex w-full items-center justify-between gap-2 rounded-xl bg-black/25 px-3.5 py-2.5 text-left">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold text-slate-100">{label}</div>
        {sub && <div className="text-[11px] text-slate-400">{sub}</div>}
      </div>
      <span className={`h-6 w-11 shrink-0 rounded-full p-0.5 transition ${on ? 'bg-emerald-500' : 'bg-slate-600'}`}>
        <span className={`block h-5 w-5 rounded-full bg-white transition ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  )

  const seg = (active: boolean) => `flex-1 rounded-lg py-2 text-xs font-black transition ${active ? 'bg-amber-400 text-black' : 'bg-black/30 text-slate-300'}`
  const btn = 'rounded-xl bg-white/10 px-3 py-2 text-xs font-bold active:scale-95'
  const fileBtn = 'block cursor-pointer rounded-xl bg-sky-500 px-3 py-2.5 text-center text-sm font-black text-black active:scale-95'

  return (
    <div className="scroll-y h-full bg-rpg p-3 pb-8">
      <h2 className="mb-3 text-xl font-black text-amber-300">⚙️ 設定與同步</h2>

      {/* 0. 🎨 外觀主題 */}
      <section className="mb-4 space-y-2 rounded-2xl border border-white/10 bg-panel2/80 p-3">
        <h3 className="text-sm font-black text-amber-200">🎨 外觀主題</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => { sfx.click(); g.setSettings({ theme: 'dark' }) }}
            className={`rounded-xl border-2 py-2.5 text-sm font-black transition active:scale-95 ${theme === 'dark' ? 'border-amber-300 bg-amber-400 text-black' : 'border-white/15 bg-black/25 text-slate-300'}`}
          >
            🌌 深夜討伐
          </button>
          <button
            onClick={() => { sfx.click(); g.setSettings({ theme: 'pastel' }) }}
            className={`rounded-xl border-2 py-2.5 text-sm font-black transition active:scale-95 ${theme === 'pastel' ? 'border-pink-400 bg-pink-300 text-[#4A3728]' : 'border-white/15 bg-black/25 text-slate-300'}`}
          >
            🌸 粉嫩吉伊
          </button>
        </div>
      </section>

      {/* 1. 🎵 聲音與語音設定 */}
      <section className="mb-4 space-y-2.5 rounded-2xl border border-white/10 bg-panel2/80 p-3">
        <h3 className="text-sm font-black text-pink-200">🎵 聲音與語音設定</h3>
        <Toggle label="🎶 大廳背景音樂（BGM）" sub="進關卡與聽力題時自動淡出暫停" on={bgmOn} set={(v) => g.setSettings({ bgm: v })} />

        <div className="rounded-xl bg-black/25 px-3.5 py-2.5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-200">🔊 BGM 音量</span>
            <span className="font-black text-amber-300">{bgmVol}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={bgmVol}
            onChange={(e) => g.setSettings({ bgmVolume: Number(e.target.value) / 100 })}
            className="w-full accent-amber-400"
          />
          <div className="mt-2.5 flex gap-2">
            <button className={seg(bgmTrack === 'pajama')} onClick={() => g.setSettings({ bgmTrack: 'pajama', bgm: true })}>
              ♪ 睡衣派對
            </button>
            <button className={seg(bgmTrack === 'hachiware')} onClick={() => g.setSettings({ bgmTrack: 'hachiware', bgm: true })}>
              ♫ 小八獨白
            </button>
          </div>
        </div>

        <Toggle label="🐹 角色原聲語音" sub="吉伊／烏薩奇／小八／鎧甲先生配音" on={voiceOn} set={(v) => g.setSettings({ voice: v })} />
        <Toggle label="⚔️ 復古戰鬥音效（SFX）" sub="斬擊、連擊升調、報酬音效" on={st.sfx} set={(v) => g.setSettings({ sfx: v })} />
        <Toggle label="🗣️ 英文語音朗讀" on={st.speech} set={(v) => g.setSettings({ speech: v })} />
        <Toggle label="▶️ 出題自動朗讀" on={st.autoSpeak} set={(v) => g.setSettings({ autoSpeak: v })} />

        <div className="rounded-xl bg-black/25 px-3.5 py-2.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">🐢 預設朗讀語速</span>
            <button
              onClick={() => speak('Hello! Let us go on an English quest together!', speechRate, true)}
              className="rounded-full border border-sky-400/50 bg-sky-500/20 px-3 py-1 text-xs font-bold text-sky-200 active:scale-95"
            >
              🔊 試聽發音
            </button>
          </div>
          <div className="flex gap-2">
            <button className={seg(speechRate === 1.0)} onClick={() => g.setSettings({ speechRate: 1.0 })}>
              正常 (1.0x)
            </button>
            <button className={seg(speechRate === 0.75)} onClick={() => g.setSettings({ speechRate: 0.75 })}>
              慢速 (0.75x)
            </button>
          </div>
        </div>
      </section>

      {/* 2. ⚔️ 討伐與操作偏好 */}
      <section className="mb-4 space-y-2.5 rounded-2xl border border-white/10 bg-panel2/80 p-3">
        <h3 className="text-sm font-black text-sky-200">⚔️ 討伐與操作偏好</h3>
        <Toggle label="⏭ 自動略過劇情對話" sub="重刷關卡時直接開打不拖節奏" on={autoSkipStory} set={(v) => g.setSettings({ autoSkipStory: v })} />
        <Toggle label="📳 手機受擊震動" sub="答錯扣血時觸發短震動回饋" on={vibrateOn} set={(v) => g.setSettings({ vibrate: v })} />
      </section>

      {/* 3. 🐹 角色與帳號同步 */}
      <section className="mb-4 space-y-2.5 rounded-2xl border border-white/10 bg-panel2/80 p-3">
        <h3 className="text-sm font-black text-amber-200">🐹 角色與帳號同步</h3>
        <button onClick={() => setEdit(true)} className="flex w-full items-center justify-between rounded-xl bg-black/25 px-3.5 py-3 text-left text-sm">
          <span>✏️ 修改暱稱與頭像（{save.profile?.nickname}）</span>
          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">{rank.badge} {rank.title}</span>
        </button>

        <button
          onClick={() => { sfx.click(); setShowPartners(true) }}
          className="flex w-full items-center justify-between rounded-xl bg-black/25 px-3.5 py-2.5 text-left"
        >
          <div className="flex items-center gap-2.5">
            <AvatarBadge id={save.activeCharacter ?? save.profile?.avatar} size={36} />
            <div>
              <div className="text-xs font-bold text-slate-200">
                🐾 出戰小可愛：{getCharacter(save.activeCharacter ?? save.profile?.avatar).name}
              </div>
              <div className="text-[11px] text-slate-400">
                已招募 {(save.unlockedCharacters ?? STARTER_CHARACTERS).length}/{CHARACTERS.length} 位・點擊切換或招募
              </div>
            </div>
          </div>
          <span className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-black text-black">開啟名單</span>
        </button>

        <div className="rounded-xl bg-black/25 p-3 text-xs">
          {g.cloudUserId ? (
            <>
              <p className="text-slate-200">
                ☁️ 雲端帳號已登入，狀態：<b>{{ local: '本機', syncing: '同步中…', synced: '✅ 已同步', error: '⚠️ 同步失敗' }[g.syncState]}</b>
              </p>
              <button className={`${btn} mt-2 w-full bg-sky-500/25 text-sky-200`} onClick={() => void g.forcePush()}>
                立即上傳同步
              </button>
            </>
          ) : (
            <p className="text-slate-300">
              目前為本機存檔{supabaseEnabled ? '（切換角色後可用 Email 登入雲端）' : '（未設定 Supabase，僅本機）'}。槽位：<code>engquest_save_{g.profileId}</code>
            </p>
          )}
        </div>
        <button onClick={g.logout} className="w-full rounded-xl bg-rose-600/80 py-2.5 text-sm font-black text-white">
          🔄 切換討伐證 / 登出
        </button>
      </section>

      {/* 4. 📦 題庫與存檔管理 */}
      <section className="mb-4 space-y-2.5 rounded-2xl border border-white/10 bg-panel2/80 p-3">
        <h3 className="text-sm font-black text-emerald-200">📦 題庫與存檔管理</h3>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
          <button onClick={() => setImpMode('noob')} className={`rounded-lg py-1.5 text-xs font-black ${impMode === 'noob' ? 'bg-emerald-500 text-black' : ''}`}>
            🌿 日常討伐篇
          </button>
          <button onClick={() => setImpMode('toeic')} className={`rounded-lg py-1.5 text-xs font-black ${impMode === 'toeic' ? 'bg-sky-400 text-black' : ''}`}>
            📋 除草檢定
          </button>
        </div>
        <label className={fileBtn}>
          📥 匯入單字表（CSV / JSON）— 自動每 30 字成章
          <input type="file" accept=".csv,.json,.txt" hidden onChange={(e) => { void importVocab(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <label className={fileBtn}>
          📥 匯入新章節（JSON）
          <input type="file" accept=".json" hidden onChange={(e) => { void importChapter(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <button className={btn} onClick={() => download('vocab_template.csv', VOCAB_CSV_TEMPLATE, 'text/csv')}>CSV 範本</button>
          <button className={btn} onClick={() => download('vocab_template.json', VOCAB_JSON_TEMPLATE, 'application/json')}>單字 JSON</button>
          <button className={btn} onClick={() => download('chapter_template.json', CHAPTER_JSON_TEMPLATE, 'application/json')}>章節範本</button>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5">
          <button onClick={exportSave} className="rounded-xl bg-emerald-500/25 py-2.5 text-xs font-black text-emerald-200 active:scale-95">
            💾 匯出存檔（JSON）
          </button>
          <label className="cursor-pointer rounded-xl bg-amber-400/25 py-2.5 text-center text-xs font-black text-amber-200 active:scale-95">
            📂 還原備份
            <input type="file" accept=".json" hidden onChange={(e) => { void restoreSave(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>

        <p className="text-[11px] text-slate-400">
          已匯入自訂單字 {save.custom.vocab.length} 個、自訂／生成章節 {save.custom.chapters.length} 章。
        </p>

        {log && (
          <div className={`space-y-1 rounded-xl border p-3 text-xs ${log.ok ? 'border-emerald-400/50 bg-emerald-500/10' : 'border-rose-400/50 bg-rose-500/10'}`}>
            {log.lines.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </div>
        )}
      </section>

      {/* 危險操作區 */}
      <section className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-3">
        <h3 className="mb-1 text-sm font-black text-rose-300">⚠️ 危險操作區</h3>
        <p className="mb-2.5 text-xs text-slate-400">僅清空目前角色（{save.profile?.nickname}）的關卡星等、報酬、道具、單字手冊與錯題，絕不影響其他角色存檔。</p>
        {resetStep === 0 ? (
          <button onClick={confirmReset} className="w-full rounded-xl border border-rose-400/60 bg-rose-600/30 py-2.5 text-sm font-black text-rose-200">
            🗑️ 重置目前角色進度
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-center text-xs font-bold text-rose-300">確定要清空目前角色的所有進度嗎？此動作無法復原！</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setResetStep(0)} className="rounded-xl bg-white/10 py-2.5 text-sm font-bold">取消</button>
              <button onClick={confirmReset} className="rounded-xl bg-rose-600 py-2.5 text-sm font-black text-white">確定重置</button>
            </div>
          </div>
        )}
      </section>

      {edit && (
        <Modal title="修改討伐證" onClose={() => setEdit(false)}>
          <CharacterForm
            title="🐾 修改討伐證"
            onboarding={false}
            unlockedIds={save.unlockedCharacters ?? STARTER_CHARACTERS}
            submitLabel="✅ 儲存修改"
            initial={save.profile}
            onSave={(p) => {
              g.update((s) => ({
                ...s,
                profile: p,
                activeCharacter: p.avatar,
                hero: p.avatar === 'usagi' ? 'usagi' : 'chiikawa',
              }))
              setEdit(false)
              g.syncLeaderboard()
            }}
          />
        </Modal>
      )}
      {showPartners && <PartnerDrawer onClose={() => setShowPartners(false)} />}
    </div>
  )
}
