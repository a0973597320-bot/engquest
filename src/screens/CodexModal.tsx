import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import type { Mode } from '../types'
import { useGame } from '../store/GameContext'
import { SpeakIcon } from '../components/Speak'
import { speak } from '../utils/speech'
import CertificateWall from '../components/CertificateWall'

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fade-in absolute inset-0 z-[80] flex flex-col bg-ink">
      <div className="safe-t flex items-center justify-between border-b border-white/10 px-4 pb-3">
        <h2 className="text-lg font-black text-amber-300">{title}</h2>
        <button onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10" aria-label="關閉">
          <X size={19} />
        </button>
      </div>
      <div className="scroll-y safe-b flex-1 p-3">{children}</div>
    </div>
  )
}

export default function CodexModal({ onClose, initialTab = 'words' }: { onClose: () => void; initialTab?: 'words' | 'certs' }) {
  const { save, content } = useGame()
  const [tab, setTab] = useState<'words' | 'certs'>(initialTab)
  const [mode, setMode] = useState<Mode>(save.mode)
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all')
  const [open, setOpen] = useState<string | null>(null)
  const list = useMemo(() => content.vocab.filter((v) => v.mode === mode), [content, mode])
  const unlocked = list.filter((v) => save.unlocked[v.id]).length
  const totalUnlocked = Object.keys(save.unlocked).length
  const shown = list.filter((v) => (filter === 'all' ? true : filter === 'unlocked' ? save.unlocked[v.id] : !save.unlocked[v.id]))
  const seg = (active: boolean) => `flex-1 rounded-lg py-2 text-xs font-black ${active ? 'bg-amber-400 text-black' : 'bg-white/10'}`

  return (
    <Modal title={tab === 'certs' ? '📜 我的資格證書' : `📖 檢定單字手冊 ${unlocked}/${list.length}`} onClose={onClose}>
      {/* 古本屋與小八備考橫幅 */}
      <div className="card-paper mb-3 overflow-hidden">
        <div className="relative h-24 w-full">
          <img src="/assets/scenes/study_hachiware.png" alt="小八讀書備考" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
          <div className="absolute bottom-2 left-2.5 flex items-center gap-2">
            <span className="avatar-cream flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden p-0.5">
              <img src="/assets/characters/furuhonya.png" alt="古本屋" className="h-full w-full object-contain" />
            </span>
            <div className="text-left text-xs text-white" style={{ textShadow: '0 1px 3px #000' }}>
              <div className="font-black">古本屋的除草檢定參考書</div>
              <div className="text-[11px] opacity-95">小八：「每天翻翻手冊，檢定一定會合格的！」</div>
            </div>
          </div>
        </div>
      </div>

      {/* 手冊 / 證書切換 */}
      <div className="segmented mb-3 grid-cols-2">
        <button data-on={tab === 'words'} onClick={() => setTab('words')}>📖 單字手冊</button>
        <button data-on={tab === 'certs'} onClick={() => setTab('certs')}>📜 我的資格證書</button>
      </div>

      {tab === 'certs' ? (
        <CertificateWall unlockedCount={totalUnlocked} />
      ) : (
        <>
          <div className="mb-2 flex gap-2">
            <button className={seg(mode === 'noob')} onClick={() => setMode('noob')}>🌿 日常討伐篇</button>
            <button className={seg(mode === 'toeic')} onClick={() => setMode('toeic')}>📋 除草檢定</button>
          </div>
          <div className="mb-2 flex gap-2">
            <button className={seg(filter === 'all')} onClick={() => setFilter('all')}>全部</button>
            <button className={seg(filter === 'unlocked')} onClick={() => setFilter('unlocked')}>已掌握</button>
            <button className={seg(filter === 'locked')} onClick={() => setFilter('locked')}>未遭遇</button>
          </div>
          <div className="mb-3 h-2 overflow-hidden rounded-full bg-slate-700">
            <div className="h-full bg-gradient-to-r from-amber-300 to-orange-500" style={{ width: `${list.length ? (unlocked / list.length) * 100 : 0}%` }} />
          </div>
          <div className="space-y-2">
            {shown.map((w) => {
              const on = !!save.unlocked[w.id]
              return (
                <div key={w.id} className={`rounded-xl border p-3 ${on ? 'border-amber-300/30 bg-panel2' : 'border-white/5 bg-panel2/40'}`}>
                  <button
                    className="flex w-full items-center justify-between gap-2 text-left"
                    onClick={() => {
                      if (!on) return
                      setOpen(open === w.id ? null : w.id)
                      speak(w.word, undefined, true)
                    }}
                  >
                    <span className="min-w-0">
                      <span className={`text-lg font-bold ${on ? 'text-amber-200' : 'text-slate-500'}`}>{on ? w.word : '？？？'}</span>
                      <span className="ml-2 text-xs text-slate-400">{w.pos}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-sm">
                      {on ? (
                        <>
                          <span className="text-slate-200">{w.zh}</span>
                          <span className="inline-block -rotate-6 rounded border-2 border-rose-500 px-1.5 py-0.5 text-[10px] font-black text-rose-500">
                            合格 💮
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">🔒 尚未遭遇的討伐目標</span>
                      )}
                    </span>
                  </button>
                  {on && open === w.id && (
                    <div className="mt-2 flex items-start gap-2 border-t border-white/10 pt-2 text-sm">
                      <div className="flex-1">
                        <p>{w.example}</p>
                        <p className="text-slate-400">{w.exampleZh}</p>
                      </div>
                      <SpeakIcon text={w.example} />
                    </div>
                  )}
                </div>
              )
            })}
            {shown.length === 0 && <p className="py-8 text-center text-slate-500">沒有符合的單字</p>}
          </div>
        </>
      )}
    </Modal>
  )
}
