import { useEffect, useState } from 'react'
import { useGame } from '../store/GameContext'
import CharacterForm from './CharacterForm'
import { Modal } from './CodexModal'
import PartnerDrawer from '../components/PartnerDrawer'
import AvatarBadge from '../components/AvatarBadge'
import { CHARACTERS, getCharacter, STARTER_CHARACTERS } from '../data/characters'
import { download } from '../engine/importer'
import type { BgmTrack, Save } from '../types'
import { normalizeSyncCode, supabaseEnabled } from '../lib/supabase'
import { getRankTitle } from '../utils/storage'
import {
  getSpeechSnapshot,
  resetSpeechService,
  setPreferredVoiceURI,
  speak,
  subscribeSpeech,
  type SpeechSnapshot,
} from '../utils/speech'
import { sfx } from '../utils/sfx'
import { TutorialModalGuide } from '../components/TutorialOverlay'
import { SCENE_GUIDES } from '../data/tutorialGuides'
import {
  TUTORIAL_CATALOG,
  getTutorialRecord,
  resetTutorialForReplay,
  setTutorialStatus,
  type TutorialId,
} from '../utils/tutorialStore'

export default function SettingsScreen() {
  const g = useGame()
  const { save } = g
  const [edit, setEdit] = useState(false)
  const [showPartners, setShowPartners] = useState(false)
  const [log, setLog] = useState<{ ok: boolean; lines: string[] } | null>(null)
  const [resetStep, setResetStep] = useState<0 | 1>(0)
  const [speechSnap, setSpeechSnap] = useState<SpeechSnapshot>(() => getSpeechSnapshot())
  const [copiedCode, setCopiedCode] = useState(false)
  const [loadCodeInput, setLoadCodeInput] = useState('')
  const [confirmLoadCode, setConfirmLoadCode] = useState<string | null>(null)
  const [syncBusy, setSyncBusy] = useState(false)
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [replayGuideId, setReplayGuideId] = useState<keyof typeof SCENE_GUIDES | null>(null)
  const [tutorialToast, setTutorialToast] = useState<string | null>(null)
  const [tutTick, setTutTick] = useState(0)

  const handleReplayTutorial = (id: TutorialId, title: string) => {
    sfx.click()
    if (id in SCENE_GUIDES) {
      setReplayGuideId(id as keyof typeof SCENE_GUIDES)
      return
    }
    resetTutorialForReplay(g.profileId, id)
    setTutTick((n) => n + 1)
    setTutorialToast(`已重置「${title}」，下次進入該場景即可重新體驗互動教學！`)
    window.setTimeout(() => setTutorialToast(null), 3500)
  }

  useEffect(() => subscribeSpeech(setSpeechSnap), [])

  const copySyncCode = async () => {
    sfx.click()
    try {
      await navigator.clipboard.writeText(g.syncCode)
      setCopiedCode(true)
      window.setTimeout(() => setCopiedCode(false), 1800)
    } catch {
      setSyncMsg({ ok: true, text: `你的 6 碼同步碼：${g.syncCode}` })
    }
  }

  const handleManualUpload = async () => {
    sfx.click()
    setSyncBusy(true)
    setSyncMsg(null)
    const res = await g.uploadCloudSave()
    setSyncBusy(false)
    setSyncMsg(res.ok ? { ok: true, text: '✅ 已上傳至雲端並更新排行榜！' } : { ok: false, text: `⚠️ ${res.error}` })
  }

  const handleConfirmLoad = async () => {
    if (!confirmLoadCode) return
    sfx.click()
    setSyncBusy(true)
    setSyncMsg(null)
    const res = await g.loadCloudSaveByCode(confirmLoadCode)
    setSyncBusy(false)
    setConfirmLoadCode(null)
    if (res.ok) {
      setLoadCodeInput('')
      setSyncMsg({ ok: true, text: `✅ 已成功載入「${res.nickname}」的雲端存檔，並綁定此裝置！` })
    } else {
      setSyncMsg({ ok: false, text: `❌ ${res.error}` })
    }
  }

  const formattedLastSync = g.lastSyncedAt
    ? new Date(g.lastSyncedAt).toLocaleString('zh-TW', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '尚未同步'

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

  return (
    <div className="scroll-y h-full bg-rpg p-3 pb-8">
      <h2 className="mb-3 text-xl font-black text-amber-300">⚙️ 設定與同步</h2>

      {/* 0. 🎨 外觀主題 */}
      <section className="card-paper mb-4 space-y-2 p-3">
        <h3 className="text-sm font-black text-ink">🎨 外觀主題</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => { sfx.click(); g.setSettings({ theme: 'pastel' }) }}
            className={`btn-3d py-2.5 text-sm ${theme === 'pastel' ? 'btn-pink' : 'btn-ghost'}`}
          >
            🌸 粉嫩吉伊
          </button>
          <button
            onClick={() => { sfx.click(); g.setSettings({ theme: 'dark' }) }}
            className={`btn-3d py-2.5 text-sm ${theme === 'dark' ? 'btn-butter' : 'btn-ghost'}`}
          >
            🌃 星空森林
          </button>
        </div>
      </section>

      {/* 1. 🎵 聲音與語音設定 */}
      <section className="card-paper mb-4 space-y-2.5 p-3">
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
        <Toggle label="🗣️ 英文語音朗讀" sub="與遊戲音效獨立控制，關閉音效不影響英文發音" on={st.speech} set={(v) => g.setSettings({ speech: v })} />
        <Toggle label="▶️ 出題自動朗讀" on={st.autoSpeak} set={(v) => g.setSettings({ autoSpeak: v })} />

        {/* 英文語音試聽、語音選擇與診斷 */}
        <div className="space-y-2.5 rounded-xl bg-black/25 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-200">🐢 預設朗讀語速</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-300">
              {speechSnap.status === 'speaking'
                ? '🔊 播放中…'
                : speechSnap.status === 'error'
                  ? '⚠️ 播放失敗'
                  : speechSnap.status === 'unsupported'
                    ? '❌ 不支援語音'
                    : '✅ 待命中'}
            </span>
          </div>

          <div className="flex gap-2">
            <button className={seg(speechRate === 1.0)} onClick={() => g.setSettings({ speechRate: 1.0 })}>
              正常 (1.0x)
            </button>
            <button className={seg(speechRate === 0.75)} onClick={() => g.setSettings({ speechRate: 0.75 })}>
              慢速 (0.75x)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => speak('Hello! Nice to meet you.', 1.0, true)}
              className="min-h-[40px] rounded-xl border border-sky-400/50 bg-sky-500/20 px-2.5 py-1.5 text-xs font-black text-sky-200 active:scale-95"
            >
              🔊 試聽正常速
            </button>
            <button
              type="button"
              onClick={() => speak('Hello! Nice to meet you.', 0.75, true)}
              className="min-h-[40px] rounded-xl border border-sky-400/50 bg-sky-500/20 px-2.5 py-1.5 text-xs font-black text-sky-200 active:scale-95"
            >
              🐢 試聽慢速
            </button>
          </div>

          {/* Available English voices selector */}
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-400">
              目前裝置可用英文語音（{speechSnap.englishVoices.length} 個）
            </label>
            <select
              value={speechSnap.preferredVoiceURI ?? ''}
              onChange={(e) => setPreferredVoiceURI(e.target.value || null)}
              className="w-full rounded-xl border border-white/15 bg-panel px-2.5 py-2 text-xs font-bold text-ink"
            >
              <option value="">
                系統自動選擇（{speechSnap.selectedVoiceName ? `${speechSnap.selectedVoiceName} / ${speechSnap.selectedVoiceLang}` : '預設 en-US'}）
              </option>
              {speechSnap.englishVoices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang}){v.localService ? ' ・本機' : ''}
                </option>
              ))}
            </select>
          </div>

          {speechSnap.lastError && (
            <p className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-bold text-rose-400">
              ⚠️ {speechSnap.lastError}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] text-slate-400">
            <span>
              模式：{speechSnap.standalonePwa ? 'PWA 滿版' : '瀏覽器'}・語音總數 {speechSnap.voiceCount}
            </span>
            <button
              type="button"
              onClick={() => resetSpeechService()}
              className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-200 active:scale-95"
            >
              🔄 重新初始化語音
            </button>
          </div>
        </div>
      </section>

      {/* 2. ⚔️ 討伐與操作偏好 */}
      <section className="card-paper mb-4 space-y-2.5 p-3">
        <h3 className="text-sm font-black text-sky-200">⚔️ 討伐與操作偏好</h3>
        <Toggle label="⏭ 自動略過劇情對話" sub="重刷關卡時直接開打不拖節奏" on={autoSkipStory} set={(v) => g.setSettings({ autoSkipStory: v })} />
        <Toggle label="📳 手機受擊震動" sub="答錯扣血時觸發短震動回饋" on={vibrateOn} set={(v) => g.setSettings({ vibrate: v })} />
      </section>

      {/* 3. 🐹 角色與帳號同步 */}
      <section className="card-paper mb-4 space-y-2.5 p-3">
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

        {/* 跨裝置雲端存檔（6 碼同步碼） */}
        <div className="space-y-2.5 rounded-xl bg-black/25 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-slate-400">☁️ 我的 6 碼同步碼</div>
              <div className="mt-0.5 font-mono text-xl font-black tracking-[0.22em] text-amber-300">
                {g.syncCode}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void copySyncCode()}
              className="min-h-[38px] rounded-xl border border-amber-300/60 bg-amber-400/20 px-3 py-1.5 text-xs font-black text-amber-200 active:scale-95"
            >
              {copiedCode ? '已複製 ✓' : '📋 複製同步碼'}
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              狀態：
              <b className="text-slate-200">
                {!supabaseEnabled
                  ? '純本地模式'
                  : { local: '本機', syncing: '同步中…', synced: '✅ 已同步', error: '⚠️ 連線異常' }[g.syncState]}
              </b>
            </span>
            <span>最後同步：{formattedLastSync}</span>
          </div>

          {supabaseEnabled ? (
            <>
              <button
                type="button"
                disabled={syncBusy}
                onClick={() => void handleManualUpload()}
                className="btn-3d btn-sky w-full !rounded-xl py-2.5 text-xs disabled:opacity-50"
              >
                {syncBusy ? '同步中…' : '☁️ 立即上傳雲端'}
              </button>

              <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                <div className="text-[11px] font-bold text-slate-300">📥 輸入其他裝置的 6 碼同步碼載入存檔</div>
                <div className="flex gap-2">
                  <input
                    value={loadCodeInput}
                    maxLength={6}
                    onChange={(e) => {
                      setLoadCodeInput(normalizeSyncCode(e.target.value))
                      setConfirmLoadCode(null)
                    }}
                    placeholder="例如：CH7K8P"
                    className="flex-1 rounded-xl border border-white/15 bg-panel px-3 py-2 font-mono text-sm font-black tracking-widest text-ink uppercase outline-none"
                  />
                  <button
                    type="button"
                    disabled={syncBusy || loadCodeInput.length !== 6}
                    onClick={() => {
                      sfx.click()
                      setConfirmLoadCode(loadCodeInput)
                    }}
                    className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-black disabled:opacity-40"
                  >
                    載入
                  </button>
                </div>

                {confirmLoadCode && (
                  <div className="rounded-xl border border-amber-300/60 bg-amber-400/15 p-2.5 text-xs">
                    <p className="font-bold text-ink">
                      確定要載入同步碼 <b className="font-mono">{confirmLoadCode}</b> 的雲端存檔嗎？這會覆蓋目前本機進度並綁定此同步碼。
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmLoadCode(null)}
                        className="rounded-lg bg-white/15 py-1.5 font-bold"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => void handleConfirmLoad()}
                        className="rounded-lg bg-emerald-500 py-1.5 font-black text-black"
                      >
                        確定覆蓋載入
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-[11px] text-slate-400">
              目前為純本地離線模式（設定 Supabase 環境變數後即可自動啟用跨裝置同步與好友排行榜）。
            </p>
          )}

          {syncMsg && (
            <p className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${syncMsg.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
              {syncMsg.text}
            </p>
          )}
        </div>
        <button onClick={g.logout} className="w-full rounded-xl bg-rose-600/80 py-2.5 text-sm font-black text-white">
          🔄 切換討伐證 / 登出
        </button>
      </section>

      {/* 4. 📖 玩法教學清單（隨時重看，不需重置存檔） */}
      <section className="card-paper mb-4 space-y-2.5 p-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-ink">📖 玩法教學清單</h3>
          <span className="text-[10px] font-bold text-ink2">可隨時重看</span>
        </div>
        {tutorialToast && (
          <div className="rounded-xl border border-[#86C28F] bg-[#E8F6E8] px-3 py-1.5 text-xs font-black text-[#266331]">
            {tutorialToast}
          </div>
        )}
        <div className="space-y-1.5">
          {TUTORIAL_CATALOG.map((item) => {
            void tutTick
            const rec = getTutorialRecord(g.profileId, item.id)
            const statusText =
              rec.status === 'completed' ? '已完成' : rec.status === 'skipped' ? '已略過' : '未觀看'
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E6D5C3] bg-[#FFFDF8] px-2.5 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-black text-[#4A3728]">{item.title}</span>
                    <span className="shrink-0 rounded-full bg-[#F5EAE0] px-1.5 py-0.5 text-[9px] font-black text-[#7C6758]">
                      {statusText}
                    </span>
                  </div>
                  <div className="truncate text-[10px] font-bold text-[#8C7A6B]">{item.subtitle}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleReplayTutorial(item.id, item.title)}
                  className="min-h-[40px] shrink-0 rounded-xl border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFE082] px-2.5 text-[11px] font-black text-[#4A3728] active:translate-y-0.5"
                >
                  {item.id in SCENE_GUIDES ? '重看' : '重播'}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {/* 5. 📦 討伐證存檔備份 */}
      <section className="card-paper mb-4 space-y-2.5 p-3">
        <h3 className="text-sm font-black text-ink">📦 討伐證存檔備份</h3>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={exportSave}
            className="btn-3d btn-grass !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-xs text-[#5C4D44]"
          >
            💾 匯出存檔 (JSON)
          </button>
          <label className="btn-3d btn-butter block cursor-pointer !border-2 !border-b-4 !border-[#6B4E3D] py-2.5 text-center text-xs text-[#5C4D44]">
            📂 還原備份
            <input type="file" accept=".json" hidden onChange={(e) => { void restoreSave(e.target.files?.[0]); e.target.value = '' }} />
          </label>
        </div>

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
      {replayGuideId && (
        <TutorialModalGuide
          title={SCENE_GUIDES[replayGuideId].title}
          steps={SCENE_GUIDES[replayGuideId].steps}
          onComplete={() => {
            setTutorialStatus(g.profileId, replayGuideId, 'completed')
            setTutTick((n) => n + 1)
            setReplayGuideId(null)
          }}
          onSkip={() => {
            setReplayGuideId(null)
          }}
        />
      )}
    </div>
  )
}
