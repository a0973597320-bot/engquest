import { useEffect, useState } from 'react'
import { Map as MapIcon, BookX, ShoppingBag, Settings } from 'lucide-react'
import { GameProvider, useGame } from './store/GameContext'
import AuthScreen from './screens/AuthScreen'
import CharacterForm from './screens/CharacterForm'
import MapScreen from './screens/MapScreen'
import MistakesScreen from './screens/MistakesScreen'
import ShopScreen from './screens/ShopScreen'
import SettingsScreen from './screens/SettingsScreen'
import BattleScreen, { type BattleConfig } from './screens/BattleScreen'
import { getActive, listProfiles, saveProfiles, setActive } from './utils/storage'
import { supabase } from './lib/supabase'
import { initSpeech } from './utils/speech'
import { sfx } from './utils/sfx'
import { bgm } from './utils/bgm'

type Tab = 'map' | 'mistakes' | 'shop' | 'settings'
const TABS: { id: Tab; label: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: '討伐委託板', icon: MapIcon },
  { id: 'mistakes', label: '師父特訓場', icon: BookX },
  { id: 'shop', label: '鎧甲小攤販', icon: ShoppingBag },
  { id: 'settings', label: '設定與同步', icon: Settings },
]

interface Session {
  profileId: string
  cloudUserId: string | null
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    try {
      const t = localStorage.getItem('engquest_theme')
      document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'pastel'
    } catch {
      document.documentElement.dataset.theme = 'pastel'
    }
    const unlock = () => {
      sfx.unlock()
      initSpeech()
      bgm.unlock()
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  useEffect(() => {
    void (async () => {
      const id = getActive()
      if (!id) return setSession(null)
      if (id.startsWith('sb_')) {
        const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } }
        const u = data.session?.user
        if (u && `sb_${u.id}` === id) return setSession({ profileId: id, cloudUserId: u.id })
        setActive(null)
        return setSession(null)
      }
      if (listProfiles().some((p) => p.id === id)) return setSession({ profileId: id, cloudUserId: null })
      setActive(null)
      setSession(null)
    })()
  }, [])

  const pick = (profileId: string, cloudUserId: string | null) => {
    setActive(profileId)
    setSession({ profileId, cloudUserId })
  }
  const logout = async () => {
    const wasCloud = session?.cloudUserId
    setActive(null)
    setSession(null) // unmounts GameProvider -> all React state of previous player is discarded
    if (wasCloud) await supabase?.auth.signOut()
  }

  return (
    <div className="mx-auto h-[100dvh] max-w-md overflow-hidden border-x border-white/5 bg-ink text-slate-100 shadow-2xl">
      {session === undefined ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 bg-rpg p-6 text-center">
          <img src="/assets/characters/chiikawa.png" alt="" className="hero-idle h-20 w-20 object-contain" />
          <p className="text-sm font-bold text-amber-200">鎧甲先生正在準備委託板…</p>
        </div>
      ) : session === null ? (
        <AuthScreen onPick={pick} />
      ) : (
        // key => hard reset of every piece of state when the profile changes
        <GameProvider key={session.profileId} profileId={session.profileId} cloudUserId={session.cloudUserId} onLogout={() => void logout()}>
          <Shell />
        </GameProvider>
      )}
    </div>
  )
}

function Shell() {
  const g = useGame()
  const { save, profileId, cloudUserId } = g
  const [tab, setTab] = useState<Tab>('map')
  const [battle, setBattle] = useState<{ cfg: BattleConfig; key: number } | null>(null)
  const [pendingMomongaCheck, setPendingMomongaCheck] = useState(false)

  useEffect(() => {
    bgm.setInBattle(!!battle)
    return () => bgm.setInBattle(false)
  }, [battle])

  // keep local profile list metadata (name/avatar) in sync
  useEffect(() => {
    if (cloudUserId || !save.profile) return
    const list = listProfiles()
    const me = list.find((p) => p.id === profileId)
    if (me && (me.nickname !== save.profile.nickname || me.avatar !== save.profile.avatar)) {
      saveProfiles(list.map((p) => (p.id === profileId ? { ...p, ...save.profile! } : p)))
    }
  }, [save.profile, profileId, cloudUserId])

  if (!save.profile)
    return (
      <div className="scroll-y h-full bg-rpg pb-6">
        <div className="aspect-[10/7] w-full overflow-hidden">
          <img src="/assets/scenes/reception_counter.png" alt="任務受理處" className="h-full w-full object-cover object-top" />
        </div>
        <div className="relative z-10 -mt-3 px-3.5 safe-b">
          <div className="notebook-card px-4 pb-5 pt-6">
            <div className="-mt-10 mb-4 flex justify-center">
              <span className="btn-butter rounded-full border-2 border-[#6B4E3D] px-5 py-1.5 text-base font-black shadow-sm">領取討伐證</span>
            </div>
            <CharacterForm
              title="領取討伐證"
              hideHeader
              defaultName="除草新人"
              submitLabel="🐾 領取討伐證，出發！"
              onSave={(p) => {
                g.update((s) => ({
                  ...s,
                  profile: p,
                  activeCharacter: p.avatar,
                  hero: p.avatar === 'usagi' ? 'usagi' : 'chiikawa',
                }))
                g.syncLeaderboard()
              }}
            />
          </div>
        </div>
      </div>
    )

  if (battle)
    return (
      <BattleScreen
        key={battle.key}
        config={battle.cfg}
        onExit={() => {
          setBattle(null)
          setPendingMomongaCheck(true)
        }}
        onRetry={() => setBattle({ cfg: battle.cfg, key: battle.key + 1 })}
      />
    )

  const start = (cfg: BattleConfig) => setBattle({ cfg, key: Date.now() })

  return (
    <div className="flex h-full flex-col bg-rpg">
      <div className="min-h-0 flex-1">
        {tab === 'map' && (
          <MapScreen
            onStart={start}
            shouldRollMomonga={pendingMomongaCheck}
            onMomongaChecked={() => setPendingMomongaCheck(false)}
            onGoShop={() => setTab('shop')}
          />
        )}
        {tab === 'mistakes' && <MistakesScreen onStart={start} />}
        {tab === 'shop' && <ShopScreen />}
        {tab === 'settings' && <SettingsScreen />}
      </div>
      <div className="bg-transparent pt-1 safe-b">
        <nav className="nav-capsule grid grid-cols-4 gap-1">
          {TABS.map((t) => {
            const Icon = t.icon
            const on = tab === t.id
            return (
              <button
                key={t.id}
                data-on={on}
                onClick={() => { sfx.click(); setTab(t.id) }}
                className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-black active:scale-95"
              >
                <Icon size={20} />
                {t.label}
              </button>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
