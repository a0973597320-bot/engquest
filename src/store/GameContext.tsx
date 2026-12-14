import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { CharacterId, HeroId, ItemKey, Mode, Question, Save, Settings, VocabWord, Chapter, WeaponId } from '../types'
import { buildContent, type Content } from '../data'
import { getCharacter, STARTER_CHARACTERS } from '../data/characters'
import { defaultSave, loadSave, normalizeSave, todayStr, totalStars, writeSave } from '../utils/storage'
import {
  fetchPlayerSaveByCode,
  getOrCreateSyncCode,
  normalizeSyncCode,
  pullProgress,
  pushLeaderboard,
  pushProgress,
  readLastSyncedAt,
  restoreCloudLifestyleData,
  setProfileSyncCode,
  supabaseEnabled,
  upsertPlayerSave,
} from '../lib/supabase'
import {
  creditServerReward,
  flushPendingEconomyQueue,
  getPendingCoinsTotal,
  initServerWallet,
  isNavigatorOnline,
  makeTxId,
  readPendingEconomyQueue,
  spendServerEconomy,
  type EconomyRewardType,
} from '../lib/economyClient'
import { sfx } from '../utils/sfx'
import { bgm } from '../utils/bgm'
import { setSpeechEnabled, setSpeechRate } from '../utils/speech'

export const ITEM_INFO: Record<ItemKey, { name: string; icon: string; price: number; desc: string }> = {
  fifty: { name: '海獺師父的指點', icon: '🦦', price: 120, desc: '刪掉 2 個錯誤選項' },
  hint: { name: '小八的考前筆記', icon: '📓', price: 80, desc: '顯示白話提示，不扣血' },
  heal: { name: '郎拉麵（大碗全加）', icon: '🍜', price: 150, desc: '回復 1 顆愛心' },
  double: { name: '巨無霸布丁', icon: '🍮', price: 180, desc: '下次答對傷害 ×2' },
}

export const WEAPON_INFO: Record<WeaponId, { name: string; icon: string; price: number; desc: string; color: string }> = {
  wood: { name: '練習用木製討伐叉', icon: '🪵', price: 0, desc: '討伐練習基本款・暖木揮擊特效', color: '#f59e0b' },
  iron: { name: '小八的藍柄討伐叉', icon: '🔱', price: 800, desc: '雙叉銳利連擊・藍銀雙軌斬擊特效', color: '#38bdf8' },
  star: { name: '吉伊的粉紅討伐叉', icon: '🌟', price: 1800, desc: '粉嫩勇氣爆發・粉金星芒散射特效', color: '#f472b6' },
  golden: { name: '烏薩奇的火藥討伐棒', icon: '👑', price: 3200, desc: '呀哈！最高階神兵・金虹三連爆裂斬', color: '#facc15' },
}

interface Ctx {
  save: Save
  content: Content
  profileId: string
  cloudUserId: string | null
  syncCode: string
  lastSyncedAt: string | null
  syncState: 'local' | 'syncing' | 'synced' | 'error'
  serverEconomyActive: boolean
  isOnline: boolean
  pendingTxCount: number
  pendingCoins: number
  economyNotice: string | null
  clearEconomyNotice: () => void
  retryEconomySync: () => Promise<void>
  applyAuthoritativeBalance: (balance: number) => void
  uploadCloudSave: () => Promise<{ ok: boolean; error?: string }>
  loadCloudSaveByCode: (code: string) => Promise<{ ok: boolean; nickname?: string; error?: string }>
  update: (fn: (s: Save) => Save) => void
  addCoins: (n: number) => void
  spendCoins: (n: number) => boolean
  useItem: (k: ItemKey) => boolean
  buyItem: (k: ItemKey) => boolean
  buyWeapon: (w: WeaponId) => boolean
  equipWeapon: (w: WeaponId) => void
  setHero: (h: HeroId) => void
  selectCharacter: (id: CharacterId) => void
  recruitCharacter: (id: CharacterId) => boolean
  unlockWord: (id: string) => void
  setStars: (chapterId: string, stage: number, stars: number) => void
  recordMistake: (q: Question, picked: string) => void
  recordRevengeCorrect: (q: Question) => void
  setMastered: (qid: string, v: boolean) => void
  touchStreak: () => void
  setMode: (m: Mode) => void
  setSettings: (p: Partial<Settings>) => void
  addCustom: (vocab: VocabWord[], chapters: Chapter[]) => void
  replaceSave: (next: Save) => void
  resetProgress: () => void
  syncLeaderboard: () => void
  forcePush: () => Promise<void>
  logout: () => void
}

const GameCtx = createContext<Ctx | null>(null)
export const useGame = () => {
  const c = useContext(GameCtx)
  if (!c) throw new Error('GameProvider missing')
  return c
}

export function GameProvider({ profileId, cloudUserId, onLogout, children }: { profileId: string; cloudUserId: string | null; onLogout: () => void; children: ReactNode }) {
  // Lazy init: reads ONLY this profile's slot. Provider is re-keyed by profileId so state is fully reset on switch.
  const [save, setSave] = useState<Save>(() => loadSave(profileId))
  const saveRef = useRef(save)
  const [syncCode, setSyncCode] = useState<string>(() => getOrCreateSyncCode(profileId))
  const syncCodeRef = useRef(syncCode)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => readLastSyncedAt(profileId))
  const [syncState, setSyncState] = useState<Ctx['syncState']>(cloudUserId ? 'syncing' : supabaseEnabled ? 'synced' : 'local')
  const [serverEconomyActive, setServerEconomyActive] = useState(false)
  const serverEconomyRef = useRef(false)
  const [isOnline, setIsOnline] = useState<boolean>(() => isNavigatorOnline())
  const [pendingTxCount, setPendingTxCount] = useState<number>(() => readPendingEconomyQueue(profileId).length)
  const [pendingCoins, setPendingCoins] = useState<number>(() => getPendingCoinsTotal(profileId))
  const [economyNotice, setEconomyNotice] = useState<string | null>(null)
  const ready = useRef(!cloudUserId)
  const pushTimer = useRef<number | undefined>(undefined)

  const refreshPendingSummary = useCallback(() => {
    setPendingTxCount(readPendingEconomyQueue(profileId).length)
    setPendingCoins(getPendingCoinsTotal(profileId))
  }, [profileId])

  const applyAuthoritativeBalance = useCallback(
    (balance: number) => {
      const safe = Math.max(0, Math.round(balance))
      if (saveRef.current.coins === safe) return
      const next = { ...saveRef.current, coins: safe, updatedAt: Date.now() }
      saveRef.current = next
      writeSave(profileId, next)
      setSave(next)
    },
    [profileId],
  )

  const retryEconomySync = useCallback(async () => {
    const snap = await initServerWallet(saveRef.current.coins, syncCodeRef.current)
    if (snap?.active) {
      serverEconomyRef.current = true
      setServerEconomyActive(true)
      applyAuthoritativeBalance(snap.balance)
      const flushed = await flushPendingEconomyQueue(profileId)
      if (typeof flushed.latestBalance === 'number') {
        applyAuthoritativeBalance(flushed.latestBalance)
      }
      refreshPendingSummary()
      if (flushed.flushedCount > 0) {
        setEconomyNotice(`✅ 已自動補登 ${flushed.flushedCount} 筆離線待確認報酬！`)
      }
    }
  }, [applyAuthoritativeBalance, profileId, refreshPendingSummary])

  // Initialize server-authoritative wallet & listen to online/offline transitions
  useEffect(() => {
    void retryEconomySync()
    const onOnline = () => {
      setIsOnline(true)
      void retryEconomySync()
    }
    const onOffline = () => {
      setIsOnline(false)
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [retryEconomySync])

  const schedulePush = useCallback(() => {
    if (!supabaseEnabled && !cloudUserId) return
    window.clearTimeout(pushTimer.current)
    pushTimer.current = window.setTimeout(async () => {
      if (!saveRef.current.profile) return
      setSyncState('syncing')
      let ok = true
      if (cloudUserId && ready.current) {
        ok = await pushProgress(cloudUserId, saveRef.current)
      }
      if (supabaseEnabled) {
        const res = await upsertPlayerSave(syncCodeRef.current, profileId, saveRef.current)
        if (res.ok && res.syncedAt) setLastSyncedAt(res.syncedAt)
        ok = ok && res.ok
      }
      setSyncState(ok ? 'synced' : 'error')
    }, 1800)
  }, [cloudUserId, profileId])

  const update = useCallback(
    (fn: (s: Save) => Save) => {
      const next = { ...fn(saveRef.current), updatedAt: Date.now() }
      saveRef.current = next
      writeSave(profileId, next)
      setSave(next)
      schedulePush()
    },
    [profileId, schedulePush],
  )

  // cloud pull (last-write-wins)
  useEffect(() => {
    if (!cloudUserId) return
    let dead = false
    void (async () => {
      const remote = await pullProgress(cloudUserId)
      if (dead) return
      const local = saveRef.current
      if (remote && remote.updatedAt > local.updatedAt) {
        const merged = normalizeSave(remote)
        saveRef.current = merged
        writeSave(profileId, merged)
        setSave(merged)
        setSyncState('synced')
      } else if (local.profile) {
        const ok = await pushProgress(cloudUserId, local)
        setSyncState(ok ? 'synced' : 'error')
      } else setSyncState('synced')
      ready.current = true
    })()
    return () => {
      dead = true
      window.clearTimeout(pushTimer.current)
    }
  }, [cloudUserId, profileId])

  useEffect(() => {
    sfx.setEnabled(save.settings.sfx)
    sfx.setVoiceEnabled(save.settings.voice ?? true)
    setSpeechEnabled(save.settings.speech)
    setSpeechRate(save.settings.speechRate ?? 1.0)
    bgm.configure({
      enabled: save.settings.bgm ?? true,
      volume: save.settings.bgmVolume ?? 0.4,
      track: save.settings.bgmTrack ?? 'pajama',
    })
    const theme = save.settings.theme ?? 'pastel'
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('engquest_theme', theme)
    } catch {
      /* ignore */
    }
  }, [save.settings])

  const content = useMemo(() => buildContent(save.custom.vocab, save.custom.chapters), [save.custom])

  const addCoins = useCallback(
    (n: number, rewardType: EconomyRewardType = 'battle_reward') => {
      if (n <= 0) return
      if (serverEconomyRef.current) {
        const txId = makeTxId(rewardType)
        if (!isNavigatorOnline()) {
          // Offline under server economy: queue as pending unverified reward (do NOT inflate spendable balance)
          void creditServerReward(profileId, { txId, txType: rewardType, amount: n }).then((res) => {
            refreshPendingSummary()
            if (res.message) setEconomyNotice(res.message)
          })
          return
        }
        update((s) => ({ ...s, coins: Math.max(0, s.coins + n) }))
        void creditServerReward(profileId, { txId, txType: rewardType, amount: n }).then((res) => {
          refreshPendingSummary()
          if (res.ok && typeof res.balance === 'number') {
            applyAuthoritativeBalance(res.balance)
          } else if (res.queued) {
            // Roll back optimistic balance and show friendly pending notice
            update((s) => ({ ...s, coins: Math.max(0, s.coins - n) }))
            if (res.message) setEconomyNotice(res.message)
          }
        })
        return
      }
      update((s) => ({ ...s, coins: Math.max(0, s.coins + n) }))
    },
    [applyAuthoritativeBalance, profileId, refreshPendingSummary, update],
  )
  const spendCoins = (n: number) => {
    if (serverEconomyRef.current && !isNavigatorOnline()) {
      setEconomyNotice('目前為離線狀態，請連線後再進行報酬消費！')
      return false
    }
    if (saveRef.current.coins < n) return false
    update((s) => ({ ...s, coins: s.coins - n }))
    return true
  }
  const useItem = (k: ItemKey) => {
    if (saveRef.current.items[k] <= 0) return false
    update((s) => ({ ...s, items: { ...s.items, [k]: s.items[k] - 1 } }))
    return true
  }
  const buyItem = (k: ItemKey) => {
    if (serverEconomyRef.current && !isNavigatorOnline()) {
      setEconomyNotice('目前為離線狀態，請連線後再購買道具！')
      return false
    }
    const p = ITEM_INFO[k].price
    if (saveRef.current.coins < p) return false
    update((s) => ({ ...s, coins: s.coins - p, items: { ...s.items, [k]: s.items[k] + 1 } }))
    sfx.buy()
    sfx.playVoice('armor_shop')
    if (serverEconomyRef.current) {
      const txId = makeTxId(`item_${k}`)
      void spendServerEconomy({ txId, txType: 'shop_item', itemId: k, quantity: 1 }).then((res) => {
        if (res.handledByServer && res.ok && typeof res.balance === 'number') {
          applyAuthoritativeBalance(res.balance)
        } else if (res.handledByServer && !res.ok) {
          // Roll back optimistic purchase if server rejected
          update((s) => ({
            ...s,
            coins: typeof res.balance === 'number' ? res.balance : s.coins + p,
            items: { ...s.items, [k]: Math.max(0, s.items[k] - 1) },
          }))
          if (res.error) setEconomyNotice(res.error)
        }
      })
    }
    return true
  }
  const buyWeapon = (w: WeaponId) => {
    const owned = saveRef.current.weapons ?? ['wood']
    if (owned.includes(w)) {
      update((s) => ({ ...s, equippedWeapon: w }))
      sfx.click()
      return true
    }
    if (serverEconomyRef.current && !isNavigatorOnline()) {
      setEconomyNotice('目前為離線狀態，請連線後再購買裝備！')
      return false
    }
    const p = WEAPON_INFO[w].price
    if (saveRef.current.coins < p) return false
    update((s) => ({ ...s, coins: s.coins - p, weapons: [...(s.weapons ?? ['wood']), w], equippedWeapon: w }))
    sfx.buy()
    sfx.playVoice('armor_shop')
    if (serverEconomyRef.current) {
      const txId = makeTxId(`weapon_${w}`)
      void spendServerEconomy({ txId, txType: 'shop_weapon', itemId: w }).then((res) => {
        if (res.handledByServer && res.ok && typeof res.balance === 'number') {
          applyAuthoritativeBalance(res.balance)
        } else if (res.handledByServer && !res.ok) {
          update((s) => ({
            ...s,
            coins: typeof res.balance === 'number' ? res.balance : s.coins + p,
            weapons: (s.weapons ?? ['wood']).filter((x) => x !== w),
          }))
          if (res.error) setEconomyNotice(res.error)
        }
      })
    }
    return true
  }
  const equipWeapon = (w: WeaponId) => {
    if (!(saveRef.current.weapons ?? ['wood']).includes(w)) return
    update((s) => ({ ...s, equippedWeapon: w }))
    sfx.click()
  }
  const setHero = (h: HeroId) => {
    update((s) => ({
      ...s,
      hero: h,
      activeCharacter: h,
      profile: s.profile ? { ...s.profile, avatar: h } : s.profile,
    }))
    sfx.click()
  }
  const selectCharacter = (id: CharacterId) => {
    const owned = saveRef.current.unlockedCharacters ?? STARTER_CHARACTERS
    if (!owned.includes(id)) return
    update((s) => ({
      ...s,
      activeCharacter: id,
      hero: id === 'usagi' ? 'usagi' : 'chiikawa',
      profile: s.profile ? { ...s.profile, avatar: id } : s.profile,
    }))
    sfx.click()
    window.setTimeout(() => syncLeaderboard(), 200)
  }
  const recruitCharacter = (id: CharacterId) => {
    const owned = saveRef.current.unlockedCharacters ?? STARTER_CHARACTERS
    if (owned.includes(id)) {
      selectCharacter(id)
      return true
    }
    if (serverEconomyRef.current && !isNavigatorOnline()) {
      setEconomyNotice('目前為離線狀態，請連線後再招募夥伴！')
      return false
    }
    const ch = getCharacter(id)
    if (saveRef.current.coins < ch.price) return false
    update((s) => ({
      ...s,
      coins: s.coins - ch.price,
      unlockedCharacters: [...new Set([...(s.unlockedCharacters ?? STARTER_CHARACTERS), id])],
      activeCharacter: id,
      hero: id === 'usagi' ? 'usagi' : 'chiikawa',
      profile: s.profile ? { ...s.profile, avatar: id } : s.profile,
    }))
    sfx.victory()
    sfx.playVoice('armor_shop')
    if (serverEconomyRef.current) {
      const txId = makeTxId(`char_${id}`)
      void spendServerEconomy({ txId, txType: 'recruit_char', itemId: id }).then((res) => {
        if (res.handledByServer && res.ok && typeof res.balance === 'number') {
          applyAuthoritativeBalance(res.balance)
        } else if (res.handledByServer && !res.ok) {
          update((s) => ({
            ...s,
            coins: typeof res.balance === 'number' ? res.balance : s.coins + ch.price,
            unlockedCharacters: (s.unlockedCharacters ?? STARTER_CHARACTERS).filter((x) => x !== id),
          }))
          if (res.error) setEconomyNotice(res.error)
        }
      })
    }
    window.setTimeout(() => syncLeaderboard(), 200)
    return true
  }
  const unlockWord = (id: string) => {
    if (saveRef.current.unlocked[id]) return
    update((s) => ({ ...s, unlocked: { ...s.unlocked, [id]: true } }))
  }
  const setStars = (chapterId: string, stage: number, stars: number) =>
    update((s) => {
      const arr = [...(s.stars[chapterId] ?? [0, 0, 0, 0, 0])]
      arr[stage - 1] = Math.max(arr[stage - 1] ?? 0, stars)
      return { ...s, stars: { ...s.stars, [chapterId]: arr } }
    })
  const recordMistake = (q: Question, picked: string) =>
    update((s) => {
      const old = s.mistakes[q.id]
      return {
        ...s,
        mistakes: {
          ...s.mistakes,
          [q.id]: { q, wrongCount: (old?.wrongCount ?? 0) + 1, lastWrongAt: Date.now(), lastPicked: picked, mastered: false, streak: 0 },
        },
      }
    })
  const recordRevengeCorrect = (q: Question) =>
    update((s) => {
      const old = s.mistakes[q.id]
      if (!old) return s
      const streak = old.streak + 1
      return { ...s, mistakes: { ...s.mistakes, [q.id]: { ...old, streak, mastered: old.mastered || streak >= 3 } } }
    })
  const setMastered = (qid: string, v: boolean) =>
    update((s) => {
      const old = s.mistakes[qid]
      if (!old) return s
      return { ...s, mistakes: { ...s.mistakes, [qid]: { ...old, mastered: v, streak: v ? old.streak : 0 } } }
    })
  const touchStreak = () =>
    update((s) => {
      const today = todayStr()
      if (s.streak.last === today) return s
      const y = new Date()
      y.setDate(y.getDate() - 1)
      const count = s.streak.last === todayStr(y) ? s.streak.count + 1 : 1
      return { ...s, streak: { count, last: today } }
    })
  const setMode = (m: Mode) => update((s) => ({ ...s, mode: m }))
  const setSettings = (p: Partial<Settings>) => update((s) => ({ ...s, settings: { ...s.settings, ...p } }))
  const addCustom = (vocab: VocabWord[], chapters: Chapter[]) =>
    update((s) => {
      const vm = new Map(s.custom.vocab.map((v) => [v.id, v]))
      vocab.forEach((v) => vm.set(v.id, v))
      const cm = new Map(s.custom.chapters.map((c) => [c.id, c]))
      chapters.forEach((c) => cm.set(c.id, c))
      return { ...s, custom: { vocab: [...vm.values()], chapters: [...cm.values()] } }
    })
  const replaceSave = (next: Save) => {
    update(() => normalizeSave(next))
  }
  const resetProgress = () => {
    update((s) => ({
      ...defaultSave(),
      profile: s.profile ? { ...s.profile, avatar: 'chiikawa' } : null,
      hero: 'chiikawa',
      activeCharacter: 'chiikawa',
      unlockedCharacters: [...STARTER_CHARACTERS],
      settings: s.settings,
    }))
  }
  const syncLeaderboard = () => {
    if (cloudUserId) void pushLeaderboard(cloudUserId, saveRef.current)
    if (supabaseEnabled && saveRef.current.profile) {
      void upsertPlayerSave(syncCodeRef.current, profileId, saveRef.current).then((res) => {
        if (res.ok && res.syncedAt) setLastSyncedAt(res.syncedAt)
      })
    }
  }
  const uploadCloudSave = async (): Promise<{ ok: boolean; error?: string }> => {
    if (!supabaseEnabled) return { ok: false, error: '尚未設定雲端同步環境變數（純本地模式）' }
    setSyncState('syncing')
    const res = await upsertPlayerSave(syncCodeRef.current, profileId, saveRef.current)
    if (res.ok && res.syncedAt) {
      setLastSyncedAt(res.syncedAt)
      setSyncState('synced')
      return { ok: true }
    }
    setSyncState('error')
    return { ok: false, error: res.error || '上傳失敗，請稍後再試' }
  }
  const loadCloudSaveByCode = async (rawCode: string): Promise<{ ok: boolean; nickname?: string; error?: string }> => {
    const code = normalizeSyncCode(rawCode)
    if (code.length !== 6) return { ok: false, error: '請輸入完整的 6 碼同步碼' }
    if (!supabaseEnabled) return { ok: false, error: '尚未設定雲端同步環境變數' }
    setSyncState('syncing')
    const res = await fetchPlayerSaveByCode(code)
    if (!res.ok || !res.bundle) {
      setSyncState('error')
      return { ok: false, error: res.error || '找不到該同步碼的存檔' }
    }
    const normalized = normalizeSave(res.bundle.save)
    restoreCloudLifestyleData(profileId, res.bundle)
    setProfileSyncCode(profileId, code)
    syncCodeRef.current = code
    setSyncCode(code)
    saveRef.current = normalized
    writeSave(profileId, normalized)
    setSave(normalized)
    if (res.updatedAt) setLastSyncedAt(res.updatedAt)
    setSyncState('synced')
    return { ok: true, nickname: res.nickname }
  }
  const forcePush = async () => {
    if (cloudUserId) {
      setSyncState('syncing')
      const ok = await pushProgress(cloudUserId, saveRef.current)
      await pushLeaderboard(cloudUserId, saveRef.current)
      setSyncState(ok ? 'synced' : 'error')
      return
    }
    await uploadCloudSave()
  }

  const value: Ctx = {
    save, content, profileId, cloudUserId, syncCode, lastSyncedAt, syncState,
    serverEconomyActive, isOnline, pendingTxCount, pendingCoins, economyNotice,
    clearEconomyNotice: () => setEconomyNotice(null),
    retryEconomySync, applyAuthoritativeBalance,
    uploadCloudSave, loadCloudSaveByCode,
    update, addCoins, spendCoins, useItem, buyItem, buyWeapon, equipWeapon, setHero, selectCharacter, recruitCharacter, unlockWord, setStars,
    recordMistake, recordRevengeCorrect, setMastered, touchStreak, setMode, setSettings, addCustom, replaceSave, resetProgress, syncLeaderboard, forcePush,
    logout: onLogout,
  }
  void totalStars
  return <GameCtx.Provider value={value}>{children}</GameCtx.Provider>
}
