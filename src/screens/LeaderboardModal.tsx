import { useEffect, useState } from 'react'
import { useGame } from '../store/GameContext'
import { Modal } from './CodexModal'
import { fetchLeaderboard, supabaseEnabled, type LbRow } from '../lib/supabase'
import { getRankTitle, listProfiles, loadSave, totalStars } from '../utils/storage'
import AvatarBadge from '../components/AvatarBadge'

export default function LeaderboardModal({ onClose }: { onClose: () => void }) {
  const { cloudUserId, profileId, save } = useGame()
  const [by, setBy] = useState<'vocab_unlocked_count' | 'streak_days'>('vocab_unlocked_count')
  const [rows, setRows] = useState<LbRow[]>([])
  const [loading, setLoading] = useState(false)
  const cloud = !!cloudUserId && supabaseEnabled

  useEffect(() => {
    if (cloud) {
      setLoading(true)
      void fetchLeaderboard(by).then((r) => {
        setRows(r)
        setLoading(false)
      })
    } else {
      const local: LbRow[] = listProfiles().map((p) => {
        const s = p.id === profileId ? save : loadSave(p.id)
        return {
          user_id: p.id, nickname: s.profile?.nickname || p.nickname, avatar: s.profile?.avatar || p.avatar,
          streak_days: s.streak.count, vocab_unlocked_count: Object.keys(s.unlocked).length, total_stars: totalStars(s),
        }
      })
      setRows(local.sort((a, b) => b[by] - a[by]))
    }
  }, [by, cloud, profileId, save])

  const seg = (a: boolean) => `flex-1 rounded-lg py-2 text-sm font-bold ${a ? 'bg-amber-400 text-black' : 'bg-white/10'}`
  return (
    <Modal title={`🏆 討伐排行榜 ${cloud ? '（全球）' : '（本機角色）'}`} onClose={onClose}>
      <div className="mb-3 flex gap-2">
        <button className={seg(by === 'vocab_unlocked_count')} onClick={() => setBy('vocab_unlocked_count')}>📖 檢定單字數</button>
        <button className={seg(by === 'streak_days')} onClick={() => setBy('streak_days')}>🔥 連續出勤</button>
      </div>
      {loading && <p className="py-6 text-center text-slate-400">鎧甲先生正在準備排行榜…</p>}
      <div className="space-y-2">
        {rows.map((r, i) => {
          const me = r.user_id === profileId || r.user_id === cloudUserId
          const rk = getRankTitle(r.vocab_unlocked_count)
          return (
            <div key={r.user_id} className={`flex items-center gap-3 rounded-xl border p-3 ${me ? 'border-amber-300 bg-amber-400/10' : 'border-white/10 bg-panel2'}`}>
              <div className="w-8 text-center text-xl font-black">{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</div>
              <AvatarBadge id={r.avatar} size={40} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{r.nickname}{me ? '（你）' : ''}</div>
                <div className="text-[11px] text-amber-200">{rk.badge} {rk.title}</div>
                <div className="text-xs text-slate-400">⭐ {r.total_stars}</div>
              </div>
              <div className="text-right text-sm">
                <div className={by === 'vocab_unlocked_count' ? 'font-black text-amber-300' : 'text-slate-400'}>📖 {r.vocab_unlocked_count}</div>
                <div className={by === 'streak_days' ? 'font-black text-amber-300' : 'text-slate-400'}>🔥 {r.streak_days}</div>
              </div>
            </div>
          )
        })}
        {!loading && rows.length === 0 && <p className="py-8 text-center text-slate-500">還沒有玩家上榜，快去闖關！</p>}
      </div>
    </Modal>
  )
}
