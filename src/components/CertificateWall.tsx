import { Lock } from 'lucide-react'
import { getRankTitle } from '../utils/storage'

const CERTS = [
  { id: 'weeding5', title: '除草檢定 5 級證書', req: 150, img: '/assets/scenes/cert_weeding_5.png' },
  { id: 'weeding2', title: '除草檢定 2 級證書', req: 450, img: '/assets/scenes/cert_weeding_2.png' },
  { id: 'super', title: '超級打工人證書', req: 900, img: '/assets/scenes/cert_super_worker.png' },
]

export default function CertificateWall({ unlockedCount }: { unlockedCount: number }) {
  const rank = getRankTitle(unlockedCount)
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-amber-300/40 bg-amber-400/10 p-3 text-center">
        <div className="text-xs text-slate-300">目前檢定稱號</div>
        <div className="mt-0.5 text-lg font-black text-amber-200">
          {rank.badge} {rank.title}
        </div>
        <div className="mt-0.5 text-[11px] text-slate-400">已掌握單字：{unlockedCount} 字（1,500 字晉級「討伐上位者」）</div>
      </div>

      <div className="grid gap-3">
        {CERTS.map((c) => {
          const ok = unlockedCount >= c.req
          const remain = Math.max(0, c.req - unlockedCount)
          return (
            <div key={c.id} className={`relative overflow-hidden rounded-2xl border-2 bg-panel2 ${ok ? 'border-amber-300' : 'border-white/10 opacity-80'}`}>
              <div className="relative">
                <img
                  src={c.img}
                  alt={c.title}
                  className={`h-36 w-full object-cover transition ${ok ? '' : 'grayscale brightness-50'}`}
                />
                {ok ? (
                  <span className="absolute right-2.5 top-2.5 -rotate-12 rounded-lg border-2 border-rose-500 bg-white/90 px-2.5 py-0.5 text-xs font-black text-rose-600 shadow">
                    合格 💮
                  </span>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-white">
                    <Lock size={26} />
                    <span className="mt-1 text-xs font-bold">再解鎖 {remain} 字即可領取</span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between px-3 py-2 text-xs">
                <span className="font-black text-amber-200">📜 {c.title}</span>
                <span className={ok ? 'font-bold text-emerald-300' : 'text-slate-400'}>
                  {ok ? '已取得' : `需 ${c.req} 字`}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
