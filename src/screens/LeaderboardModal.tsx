import { useCallback, useEffect, useState } from 'react'
import { UserPlus, X } from 'lucide-react'
import { useGame } from '../store/GameContext'
import { Modal } from './CodexModal'
import {
  addFriendCode,
  fetchFriendsLeaderboard,
  fetchGlobalLeaderboard,
  getFriendCodes,
  normalizeSyncCode,
  removeFriendCode,
  supabaseEnabled,
  type LeaderboardEntryRow,
} from '../lib/supabase'
import { getRankTitle, listProfiles, loadSave, totalStars } from '../utils/storage'
import { DAILY_CHAR_IMG } from '../utils/companionAssets'
import type { CharacterId } from '../types'
import { isCharacterId } from '../data/characters'
import { sfx } from '../utils/sfx'

function avatarImgOf(id: string): string {
  return isCharacterId(id) ? DAILY_CHAR_IMG[id as CharacterId] : DAILY_CHAR_IMG.chiikawa
}

export default function LeaderboardModal({ onClose }: { onClose: () => void }) {
  const g = useGame()
  const { profileId, save, syncCode } = g

  const [tab, setTab] = useState<'friends' | 'global'>('friends')
  const [friendCodes, setFriendCodes] = useState<string[]>(() => getFriendCodes(profileId))
  const [friendInput, setFriendInput] = useState('')
  const [friendMsg, setFriendMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [rows, setRows] = useState<LeaderboardEntryRow[]>([])
  const [loading, setLoading] = useState(false)
  const [offlineNote, setOfflineNote] = useState<string | null>(null)

  const buildLocalRows = useCallback((): LeaderboardEntryRow[] => {
    return listProfiles()
      .map((p) => {
        const s = p.id === profileId ? save : loadSave(p.id)
        const words = Object.keys(s.unlocked).length
        return {
          sync_code: p.id === profileId ? syncCode : p.id.slice(0, 6).toUpperCase(),
          nickname: s.profile?.nickname || p.nickname,
          avatar_character: s.activeCharacter || s.profile?.avatar || p.avatar,
          title: getRankTitle(words).title,
          total_stars: totalStars(s),
          words_mastered: words,
          coins: s.coins,
        }
      })
      .sort((a, b) => b.total_stars - a.total_stars || b.words_mastered - a.words_mastered)
  }, [profileId, save, syncCode])

  const loadRows = useCallback(async () => {
    if (!supabaseEnabled) {
      setOfflineNote('目前為本機離線模式，顯示本裝置角色排行')
      setRows(buildLocalRows())
      return
    }
    setLoading(true)
    setOfflineNote(null)
    // Ensure own latest stats are uploaded so self appears immediately
    void g.uploadCloudSave()

    if (tab === 'friends') {
      const codes = [syncCode, ...friendCodes]
      const res = await fetchFriendsLeaderboard(codes)
      setLoading(false)
      if (!res.ok) {
        setOfflineNote('雲端連線異常，暫時顯示本機資料')
        setRows(buildLocalRows())
      } else {
        // Ensure self always shows even before first upsert settles
        const list = [...res.rows]
        if (!list.some((r) => r.sync_code === syncCode)) {
          const words = Object.keys(save.unlocked).length
          list.push({
            sync_code: syncCode,
            nickname: save.profile?.nickname || '除草新人',
            avatar_character: save.activeCharacter || save.profile?.avatar || 'chiikawa',
            title: getRankTitle(words).title,
            total_stars: totalStars(save),
            words_mastered: words,
            coins: save.coins,
          })
          list.sort((a, b) => b.total_stars - a.total_stars || b.words_mastered - a.words_mastered)
        }
        setRows(list)
      }
    } else {
      const res = await fetchGlobalLeaderboard(50)
      setLoading(false)
      if (!res.ok) {
        setOfflineNote('雲端連線異常，暫時顯示本機資料')
        setRows(buildLocalRows())
      } else {
        setRows(res.rows)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, syncCode, friendCodes.join(','), supabaseEnabled])

  useEffect(() => {
    void loadRows()
  }, [loadRows])

  const handleAddFriend = () => {
    sfx.click()
    const res = addFriendCode(profileId, friendInput, syncCode)
    if (!res.ok) {
      setFriendMsg({ ok: false, text: res.error || '加入失敗' })
      return
    }
    setFriendCodes(res.codes)
    setFriendInput('')
    setFriendMsg({ ok: true, text: `✅ 已加入好友！好友清單會自動備份到雲端。` })
    // Silently persist updated friends list to player_saves
    if (supabaseEnabled) void g.uploadCloudSave()
  }

  const handleRemoveFriend = (code: string) => {
    sfx.click()
    const next = removeFriendCode(profileId, code)
    setFriendCodes(next)
    if (supabaseEnabled) void g.uploadCloudSave()
  }

  return (
    <Modal title="🏆 討伐排行榜" onClose={onClose}>
      {/* Tabs: 朋友榜 / 全服總榜 */}
      <div className="segmented mb-3 grid-cols-2">
        <button data-on={tab === 'friends'} onClick={() => { sfx.click(); setTab('friends') }}>
          👥 朋友榜
        </button>
        <button data-on={tab === 'global'} onClick={() => { sfx.click(); setTab('global') }}>
          🌍 全服總榜
        </button>
      </div>

      {/* Friends Tab: Own Sync Code + Add Friend Input */}
      {tab === 'friends' && (
        <div className="card-paper mb-3 space-y-2 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-ink2">我的 6 碼同步碼（分享給朋友）</span>
            <span className="rounded-full bg-[#FFF4CC] px-2.5 py-0.5 font-mono text-xs font-black tracking-widest text-[#8F5312]">
              {syncCode}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              value={friendInput}
              maxLength={6}
              onChange={(e) => {
                setFriendInput(normalizeSyncCode(e.target.value))
                setFriendMsg(null)
              }}
              placeholder="輸入朋友的 6 碼同步碼"
              className="flex-1 rounded-xl border-2 border-[#DFC7AE] bg-white px-3 py-2 font-mono text-xs font-black tracking-widest text-[#4A3728] uppercase outline-none"
            />
            <button
              type="button"
              onClick={handleAddFriend}
              disabled={friendInput.length !== 6}
              className="btn-3d btn-grass inline-flex shrink-0 items-center gap-1 !rounded-xl !border-2 !border-b-[3px] !border-[#4C7A4F] px-3 py-1.5 text-xs disabled:opacity-45"
            >
              <UserPlus size={14} /> 加入
            </button>
          </div>
          {friendMsg && (
            <p className={`text-[11px] font-bold ${friendMsg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
              {friendMsg.text}
            </p>
          )}
        </div>
      )}

      {offlineNote && (
        <div className="mb-2.5 rounded-xl bg-amber-400/15 px-3 py-1.5 text-center text-[11px] font-bold text-ink2">
          {offlineNote}
        </div>
      )}

      {loading && <p className="py-6 text-center text-sm font-bold text-ink2">鎧甲先生正在整理排行榜…</p>}

      <div className="space-y-2">
        {rows.map((r, i) => {
          const isMe = r.sync_code === syncCode
          return (
            <div
              key={r.sync_code}
              className={`card-paper flex items-center gap-2.5 p-2.5 ${isMe ? 'ring-2 ring-amber-400' : ''}`}
            >
              <div className="w-7 shrink-0 text-center text-lg font-black">
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#E8D5C4] bg-[#FFF8E9] p-0.5">
                <img src={avatarImgOf(r.avatar_character)} alt={r.nickname} className="h-full w-full object-contain" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-sm font-black text-ink">{r.nickname}</span>
                  {isMe && <span className="shrink-0 rounded-full bg-[#FFE082] px-1.5 py-0.5 text-[9px] font-black text-[#5C4520]">你</span>}
                </div>
                <div className="truncate text-[11px] font-bold text-ink2">{r.title}</div>
              </div>
              <div className="shrink-0 text-right text-xs">
                <div className="font-black text-amber-300">⭐ {r.total_stars}</div>
                <div className="font-bold text-ink2">📖 {r.words_mastered} 字</div>
              </div>
              {tab === 'friends' && !isMe && supabaseEnabled && (
                <button
                  type="button"
                  onClick={() => handleRemoveFriend(r.sync_code)}
                  aria-label="移除好友"
                  className="ml-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-ink2 active:scale-90"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          )
        })}

        {!loading && rows.length === 0 && (
          <p className="py-8 text-center text-sm font-bold text-ink2">
            {tab === 'friends' ? '還沒有好友上榜，輸入朋友的 6 碼同步碼一起比拚吧！' : '目前還沒有玩家上榜，快去討伐搶頭香！'}
          </p>
        )}
      </div>
    </Modal>
  )
}
