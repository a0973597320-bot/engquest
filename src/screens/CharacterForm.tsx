import { useState } from 'react'
import { AVATARS, resolveAvatar } from '../utils/storage'
import { sfx } from '../utils/sfx'

export default function CharacterForm({
  initial,
  onSave,
  title,
  defaultName,
  submitLabel = '🐾 領取討伐證，出發！',
}: {
  initial?: { nickname: string; avatar: string } | null
  onSave: (p: { nickname: string; avatar: string }) => void
  title: string
  defaultName?: string
  submitLabel?: string
}) {
  const [name, setName] = useState(initial?.nickname ?? defaultName ?? '除草新人')
  const [avatar, setAvatar] = useState(() => resolveAvatar(initial?.avatar).id)

  return (
    <div className="space-y-4">
      <h2 className="text-center text-2xl font-black text-amber-300">{title}</h2>
      <input
        value={name}
        maxLength={12}
        onChange={(e) => setName(e.target.value)}
        placeholder="除草新人"
        className="w-full rounded-xl border-2 border-white/20 bg-panel2 px-4 py-3 text-lg outline-none focus:border-amber-300"
      />
      <div className="grid grid-cols-3 gap-2.5">
        {AVATARS.map((a) => {
          const on = avatar === a.id
          return (
            <button
              key={a.id}
              onClick={() => { sfx.click(); setAvatar(a.id) }}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2.5 text-center transition active:scale-95 ${on ? 'border-amber-300 bg-amber-400/15 ring-2 ring-amber-300/40' : 'border-white/15 bg-panel2'}`}
            >
              <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 border-white/80 bg-white">
                <img
                  src={a.img}
                  alt={a.name}
                  className={`h-full w-full ${a.crop ? 'object-cover object-center scale-110' : 'object-contain p-1'}`}
                />
              </span>
              <div className="text-xs font-bold">{a.name}</div>
            </button>
          )
        })}
      </div>
      <button
        disabled={!name.trim()}
        onClick={() => onSave({ nickname: name.trim(), avatar })}
        className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3.5 text-lg font-black text-black shadow-lg disabled:opacity-40 active:scale-[.98]"
      >
        {submitLabel}
      </button>
    </div>
  )
}
