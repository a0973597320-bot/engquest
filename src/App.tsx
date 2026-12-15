import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, BookX, Home, ScrollText, Settings, ShoppingBag } from 'lucide-react'
import { GameProvider, useGame } from './store/GameContext'
import AuthScreen from './screens/AuthScreen'
import CharacterForm from './screens/CharacterForm'
import VillageScreen from './screens/VillageScreen'
import WeedingScreen from './screens/WeedingScreen'
import RoomScreen from './screens/RoomScreen'
import RamenScreen from './screens/RamenScreen'
import MapScreen from './screens/MapScreen'
import MistakesScreen from './screens/MistakesScreen'
import ShopScreen from './screens/ShopScreen'
import SettingsScreen from './screens/SettingsScreen'
import BattleScreen, { type BattleConfig } from './screens/BattleScreen'
import type { ExploreReturnState } from './explore/IsometricVillageScene'
import { getActive, listProfiles, saveProfiles, setActive } from './utils/storage'
import { supabase } from './lib/supabase'
import { initSpeech } from './utils/speech'
import { sfx } from './utils/sfx'
import { bgm } from './utils/bgm'

// Strictly lazy-loaded 2.5D Phaser village prototype (never bundled into home JS or initial PWA precache)
const ExploreVillageScreen = lazy(() => import('./screens/ExploreVillageScreen'))

class ExploreErrorBoundary extends Component<
  { onFallback: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full flex-col items-center justify-center bg-[#FFF9EE] p-6 text-center text-[#4A3728]">
          <div className="text-base font-black">2.5D 探索村莊載入失敗</div>
          <p className="mt-1.5 text-xs font-bold text-[#7C6758]">
            可能是網路中斷或裝置不支援 WebGL，別擔心，你的存檔與報酬完全不受影響！
          </p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] px-4 text-xs font-black"
            >
              重試載入
            </button>
            <button
              type="button"
              onClick={this.props.onFallback}
              className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-white px-4 text-xs font-black"
            >
              返回快速導航生活村
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

type Tab = 'village' | 'map' | 'mistakes' | 'shop'
const TABS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'village', label: '生活村', icon: Home },
  { id: 'map', label: '委託板', icon: ScrollText },
  { id: 'mistakes', label: '特訓場', icon: BookX },
  { id: 'shop', label: '小攤販', icon: ShoppingBag },
]

interface Session {
  profileId: string
  cloudUserId: string | null
}

function resolveInitialLocalSession(): Session | null {
  try {
    const activeId = getActive()
    if (!activeId || activeId.startsWith('sb_')) return null
    const exists = listProfiles().some((p) => p.id === activeId)
    return exists ? { profileId: activeId, cloudUserId: null } : null
  } catch {
    return null
  }
}

export default function App() {
  // Auto-enter last active local certificate unless the user explicitly logged out / switched
  const [session, setSession] = useState<Session | null>(() => resolveInitialLocalSession())
  const [authInitialStage, setAuthInitialStage] = useState<'splash' | 'reception'>('splash')

  // Auto-restore persistent Supabase cloud session if the last active certificate was a cloud account
  useEffect(() => {
    if (session !== null || !supabase) return
    const activeId = getActive()
    if (!activeId?.startsWith('sb_')) return
    let alive = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      const u = data.session?.user
      if (u && `sb_${u.id}` === activeId) {
        setSession({ profileId: `sb_${u.id}`, cloudUserId: u.id })
      }
    })
    return () => {
      alive = false
    }
  }, [session])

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

  const pick = (profileId: string, cloudUserId: string | null) => {
    setActive(profileId)
    setSession({ profileId, cloudUserId })
  }
  const logout = async () => {
    const wasCloud = session?.cloudUserId
    setActive(null)
    setAuthInitialStage('reception')
    setSession(null) // unmounts GameProvider -> all React state of previous player is discarded
    if (wasCloud) await supabase?.auth.signOut()
  }

  return (
    <div className="mx-auto h-[100dvh] max-w-md overflow-hidden border-x border-white/5 bg-ink text-slate-100 shadow-2xl">
      {session === null ? (
        <AuthScreen onPick={pick} initialStage={authInitialStage} />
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
  const [tab, setTab] = useState<Tab>('village')
  const [showSettings, setShowSettings] = useState(false)
  const [inWeeding, setInWeeding] = useState(false)
  const [inRoom, setInRoom] = useState(false)
  const [inRamen, setInRamen] = useState(false)
  const [inExplore, setInExplore] = useState(false)
  const [exploreReturnState, setExploreReturnState] = useState<ExploreReturnState | undefined>(undefined)
  const [returnToExploreAfterSub, setReturnToExploreAfterSub] = useState(false)
  const [triggerFoodSpring, setTriggerFoodSpring] = useState(false)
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
        onGoMistakes={() => {
          setBattle(null)
          setTab('mistakes')
        }}
        onRetry={() => setBattle({ cfg: battle.cfg, key: battle.key + 1 })}
      />
    )

  if (inRoom)
    return (
      <RoomScreen
        onBack={() => {
          setInRoom(false)
          if (returnToExploreAfterSub) {
            setReturnToExploreAfterSub(false)
            setInExplore(true)
          }
        }}
      />
    )

  if (inRamen)
    return (
      <RamenScreen
        onBack={() => {
          setInRamen(false)
          if (returnToExploreAfterSub) {
            setReturnToExploreAfterSub(false)
            setInExplore(true)
          }
        }}
      />
    )

  if (inWeeding)
    return (
      <WeedingScreen
        onBack={() => {
          setInWeeding(false)
          if (returnToExploreAfterSub) {
            setReturnToExploreAfterSub(false)
            setInExplore(true)
          }
        }}
        onGoMap={() => {
          setInWeeding(false)
          setReturnToExploreAfterSub(false)
          setTab('map')
        }}
        onGoRoom={() => {
          setInWeeding(false)
          setInRoom(true)
        }}
      />
    )

  if (inExplore)
    return (
      <ExploreErrorBoundary onFallback={() => setInExplore(false)}>
        <Suspense
          fallback={
            <div className="flex h-full flex-col items-center justify-center bg-[#FFF9EE] p-6 text-center text-[#4A3728]">
              <img src="/assets/characters/daily/chiikawa_daily.png" alt="" className="h-16 w-16 animate-bounce object-contain" />
              <div className="mt-2 text-sm font-black">正在載入 2.5D 探索村莊…</div>
              <button
                type="button"
                onClick={() => setInExplore(false)}
                className="mt-4 min-h-[44px] rounded-2xl border-2 border-[#6B4E3D] bg-white px-4 text-xs font-black"
              >
                返回快速導航
              </button>
            </div>
          }
        >
          <ExploreVillageScreen
            initialState={exploreReturnState}
            onExitQuickNav={() => setInExplore(false)}
            onEnterLandmark={(action, returnState) => {
              setExploreReturnState(returnState)
              setInExplore(false)
              setReturnToExploreAfterSub(true)
              if (action === 'room') {
                setInRoom(true)
              } else if (action === 'weeding') {
                setInWeeding(true)
              } else if (action === 'ramen') {
                setInRamen(true)
              } else if (action === 'map') {
                setTab('map')
              } else if (action === 'shop') {
                setTab('shop')
              } else if (action === 'food_spring') {
                setTab('village')
                setTriggerFoodSpring(true)
              }
            }}
          />
        </Suspense>
      </ExploreErrorBoundary>
    )

  if (showSettings)
    return (
      <div className="flex h-full flex-col bg-rpg">
        <div className="safe-t flex shrink-0 items-center justify-between border-b border-white/10 bg-ink px-3.5 pb-2.5">
            <button
              onClick={() => {
                sfx.click()
                setShowSettings(false)
              }}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full border-2 border-[#6B4E3D] bg-[#FFFDF6] px-3.5 py-1 text-xs font-black text-[#4A3728] shadow-sm active:scale-95"
            >
              <ArrowLeft size={15} /> 返回
            </button>
          <span className="text-sm font-black text-ink">⚙️ 設定與同步</span>
          <span className="w-14" />
        </div>
        <div className="min-h-0 flex-1">
          <SettingsScreen />
        </div>
      </div>
    )

  const start = (cfg: BattleConfig) => setBattle({ cfg, key: Date.now() })

  return (
    <div className="relative flex h-full flex-col bg-rpg">
      {/* Compact non-blocking Offline / Pending Economy Settlement / Notice Toast */}
      {(g.economyNotice || (!g.isOnline && g.serverEconomyActive) || g.pendingTxCount > 0) && (
        <div className="safe-t pointer-events-none fixed inset-x-0 top-0 z-[120] mx-auto max-w-md px-3 pt-1">
          <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border-2 border-[#6B4E3D] bg-[#FFF8DC] px-3 py-1.5 text-[11px] font-black text-[#5C3A21] shadow-lg">
            <span className="min-w-0 flex-1 leading-snug">
              {g.economyNotice
                ? g.economyNotice
                : !g.isOnline
                  ? '📡 目前離線：休閒玩法與英文學習可照常使用，正式報酬將於連線後確認'
                  : `⏳ 有 ${g.pendingTxCount} 筆待確認報酬（+${g.pendingCoins}）尚未入帳`}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {g.pendingTxCount > 0 && g.isOnline && (
                <button
                  type="button"
                  onClick={() => void g.retryEconomySync()}
                  className="rounded-lg border border-[#6B4E3D] bg-[#FFE082] px-2 py-0.5 text-[10px] font-black text-[#4A3728]"
                >
                  重試同步
                </button>
              )}
              {g.economyNotice && (
                <button
                  type="button"
                  onClick={g.clearEconomyNotice}
                  aria-label="關閉提示"
                  className="rounded-lg px-1.5 py-0.5 text-xs text-[#8C7A6B]"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Unified Safe-Area Top Header Bar on non-village facility tabs (← 返回村莊 + Settings gear) */}
      {tab !== 'village' && (
        <div className="safe-t flex shrink-0 items-center justify-between gap-2 bg-rpg px-3 pb-1.5">
          <button
            type="button"
            onClick={() => {
              sfx.click()
              if (returnToExploreAfterSub) {
                setReturnToExploreAfterSub(false)
                setInExplore(true)
              } else {
                setTab('village')
              }
            }}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] px-3.5 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5 active:border-b-2"
          >
            <ArrowLeft size={15} /> 返回村莊
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click()
              setShowSettings(true)
            }}
            aria-label="設定與同步"
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5 active:border-b-2"
          >
            <Settings size={18} strokeWidth={2.4} />
          </button>
        </div>
      )}

      <div className="min-h-0 flex-1">
        {tab === 'village' && (
          <VillageScreen
            onGoMap={() => setTab('map')}
            onGoShop={() => setTab('shop')}
            onOpenWeeding={() => setInWeeding(true)}
            onOpenRoom={() => setInRoom(true)}
            onOpenRamen={() => setInRamen(true)}
            onOpenExplore={() => setInExplore(true)}
            onOpenSettings={() => setShowSettings(true)}
            autoOpenFoodSpring={triggerFoodSpring}
            onFoodSpringHandled={() => setTriggerFoodSpring(false)}
            onFoodSpringClosed={() => {
              if (returnToExploreAfterSub) {
                setReturnToExploreAfterSub(false)
                setInExplore(true)
              }
            }}
          />
        )}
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
      </div>

      {/* Slim 4-tab hand-drawn bottom navigation */}
      <div className={`shrink-0 pt-1 safe-b ${tab === 'village' ? 'absolute inset-x-0 bottom-0 z-20 bg-transparent' : 'bg-transparent'}`}>
        <nav className="nav-capsule grid grid-cols-4 gap-1 !border-[#6B4E3D]/70 !py-1">
          {TABS.map((t) => {
            const Icon = t.icon
            const on = tab === t.id
            return (
              <button
                key={t.id}
                data-on={on}
                onClick={() => {
                  sfx.click()
                  setTab(t.id)
                }}
                className="flex min-h-[46px] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-black active:scale-95"
              >
                <Icon size={18} strokeWidth={2.3} />
                {t.label}
              </button>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
