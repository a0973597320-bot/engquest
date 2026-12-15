import { useEffect, useMemo, useRef, useState } from 'react'
import Phaser from 'phaser'
import { ArrowLeft, ChevronDown, Compass, DoorOpen, HelpCircle, MessageCircle, Minus, Plus, Volume2, X } from 'lucide-react'
import type { CharacterId } from '../types'
import { useGame } from '../store/GameContext'
import { getCharacter, STARTER_CHARACTERS } from '../data/characters'
import {
  DAILY_CHAR_IMG,
  getEffectiveExploreAvatar,
  setExploreAvatar,
} from '../utils/companionAssets'
import { sfx } from '../utils/sfx'
import { speak } from '../utils/speech'
import { TutorialModalGuide, type GuideStep } from '../components/TutorialOverlay'
import ExploreAvatarPicker from '../components/ExploreAvatarPicker'
import { setTutorialStatus, shouldAutoStartTutorial } from '../utils/tutorialStore'
import {
  IsometricVillageScene,
  type CameraMode,
  type ExploreBridge,
  type ExploreReturnState,
  type WorldLabelPos,
} from '../explore/IsometricVillageScene'
import {
  DEFAULT_SPAWN_TILE,
  FUTURE_SIGNPOSTS,
  VILLAGE_LANDMARKS,
  type LandmarkAction,
  type LandmarkDef,
} from '../explore/villageMapData'
import { VILLAGE_NPCS, type NpcDialogueLine, type VillageNpcDef } from '../explore/npcData'
import { EXPLORE_CHAR_ANIMS, isExploreSheetReady, type ExploreActorId } from '../explore/exploreAnimMeta'

/**
 * Renders the front-facing Idle Frame 0 of an actor's official 4x8 Walking Sprite Sheet
 * (used for Special NPCs like Kabutomushi in dialogue & encounter toast without generating extra assets).
 */
function ExploreActorPortrait({ id, name, sizeClass }: { id: ExploreActorId; name: string; sizeClass: string }) {
  const cfg = EXPLORE_CHAR_ANIMS[id]
  if (cfg.role === 'special_npc' || !(id in DAILY_CHAR_IMG)) {
    return (
      <div
        role="img"
        aria-label={name}
        className={`${sizeClass} shrink-0`}
        style={{
          backgroundImage: `url(${cfg.sheetUrl})`,
          backgroundSize: '400% 800%',
          backgroundPosition: '0% 0%',
          backgroundRepeat: 'no-repeat',
        }}
      />
    )
  }
  return <img src={DAILY_CHAR_IMG[id as CharacterId]} alt={name} className={`${sizeClass} shrink-0 object-contain`} />
}

const TC_FONT_STACK = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, -apple-system, sans-serif'

interface Props {
  initialState?: ExploreReturnState
  onExitQuickNav: () => void
  onEnterLandmark: (action: LandmarkAction, returnState: ExploreReturnState) => void
}

const EXPLORE_TUTORIAL_STEPS: GuideStep[] = [
  {
    title: '自由移動與切換化身',
    text: '用左下角虛擬搖桿（或電腦 WASD／方向鍵、點擊草地）自由散步！點上方角色膠囊還能切換已招募的 2.5D 村莊化身，不影響戰鬥與其他夥伴設定喔！',
    speaker: '小八貓',
    avatarImg: '/assets/characters/daily/hachiware_daily.png',
  },
  {
    title: 'Hybrid 混合相機',
    text: '平常鏡頭會平滑跟隨你；你也可以直接拖曳地圖查看遠方，點右側「＋／－」縮放或點指南針「回到角色」恢復跟隨！',
    speaker: '吉伊卡哇',
    avatarImg: '/assets/characters/daily/chiikawa_daily.png',
  },
  {
    title: '遇見夥伴聊天與進入建築',
    text: '直接點擊或靠近散步中的小可愛就能聊天；點擊或靠近六大建築門口就能主動確認進入既有功能，隨時可切回快速導航！',
    speaker: '烏薩奇',
    avatarImg: '/assets/characters/daily/usagi_daily.png',
  },
]

const JOYSTICK_MAX_RADIUS = 40

export default function ExploreVillageScreen({ initialState, onExitQuickNav, onEnterLandmark }: Props) {
  const g = useGame()
  const { save, profileId } = g
  const unlockedChars = useMemo(
    () => (save.unlockedCharacters?.length ? save.unlockedCharacters : STARTER_CHARACTERS),
    [save.unlockedCharacters],
  )

  const [avatarId, setAvatarId] = useState<CharacterId>(() =>
    getEffectiveExploreAvatar(profileId, save.activeCharacter ?? 'chiikawa', unlockedChars),
  )

  // Keep avatar valid if profile switches
  useEffect(() => {
    setAvatarId(getEffectiveExploreAvatar(profileId, save.activeCharacter ?? 'chiikawa', unlockedChars))
  }, [profileId, save.activeCharacter, unlockedChars])

  const hostRef = useRef<HTMLDivElement | null>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const labelRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const moodRefs = useRef<Map<string, HTMLSpanElement>>(new Map())
  const encounterTimerRef = useRef<number | undefined>(undefined)
  const [sceneReady, setSceneReady] = useState(false)
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow')
  const [nearbyLandmark, setNearbyLandmark] = useState<LandmarkDef | null>(null)
  const [nearbyNpc, setNearbyNpc] = useState<VillageNpcDef | null>(null)
  const [activeChat, setActiveChat] = useState<{ npc: VillageNpcDef; line: NpcDialogueLine } | null>(null)
  const [showCaveVisit, setShowCaveVisit] = useState(false)
  const [encounterToast, setEncounterToast] = useState<{ npc: VillageNpcDef; text: string } | null>(null)
  const [showAvatarPicker, setShowAvatarPicker] = useState(false)
  const [showGuide, setShowGuide] = useState(() => shouldAutoStartTutorial(profileId, 'explore_village'))
  const chatIdxRef = useRef<Record<string, number>>({})

  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false })
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null)

  const openNpcChat = (npc: VillageNpcDef) => {
    sfx.click()
    const idx = chatIdxRef.current[npc.id] ?? 0
    chatIdxRef.current[npc.id] = (idx + 1) % npc.dialogues.length
    setActiveChat({ npc, line: npc.dialogues[idx] })
  }

  const openNpcChatRef = useRef(openNpcChat)
  openNpcChatRef.current = openNpcChat
  const handleLandmarkTrigger = (lm: LandmarkDef) => {
    sfx.click()
    if (lm.id === 'hachiware_cave') {
      setShowCaveVisit(true)
      return
    }
    const captured: ExploreReturnState = bridgeRef.current.captureState?.() ?? {
      tx: lm.returnTile.tx,
      ty: lm.returnTile.ty,
      dir: 'down',
      zoom: bridgeRef.current.getZoom?.() ?? 0.9,
      cameraScrollX: 0,
      cameraScrollY: 0,
      cameraMode: 'follow',
    }
    onEnterLandmark(lm.id, captured)
  }
  const handleLandmarkTriggerRef = useRef(handleLandmarkTrigger)
  handleLandmarkTriggerRef.current = handleLandmarkTrigger

  const bridgeRef = useRef<ExploreBridge>({
    playerCharId: avatarId,
    playerNickname: save.profile?.nickname ?? '除草新人',
    spawnTile: initialState ? { tx: initialState.tx, ty: initialState.ty } : DEFAULT_SPAWN_TILE,
    initialState,
    joystick: { x: 0, y: 0 },
    paused: false,
    onNearbyLandmark: (lm) => setNearbyLandmark(lm),
    onNearbyNpc: (npc) => setNearbyNpc(npc),
    onRequestChatNpc: (npc) => openNpcChatRef.current(npc),
    onRequestEnterLandmark: (lm) => handleLandmarkTriggerRef.current(lm),
    onEncounter: (npc, text) => {
      window.clearTimeout(encounterTimerRef.current)
      setEncounterToast({ npc, text })
      encounterTimerRef.current = window.setTimeout(() => setEncounterToast(null), 3200)
    },
    onCameraModeChange: (m) => setCameraMode(m),
    onSyncLabels: (positions: WorldLabelPos[]) => {
      const map = labelRefs.current
      const moods = moodRefs.current
      const seen = new Set<string>()
      for (const p of positions) {
        seen.add(p.id)
        const el = map.get(p.id)
        if (!el) continue
        if (!p.visible) {
          el.style.opacity = '0'
        } else {
          el.style.opacity = '1'
          el.style.transform = `translate3d(${p.sx.toFixed(1)}px, ${p.sy.toFixed(1)}px, 0) translate(-50%, -100%)`
        }
        const mEl = moods.get(p.id)
        if (mEl) {
          if (p.mood) {
            if (mEl.textContent !== p.mood) mEl.textContent = p.mood
            mEl.style.display = 'inline-block'
          } else if (mEl.style.display !== 'none') {
            mEl.style.display = 'none'
          }
        }
      }
      for (const [id, el] of map.entries()) {
        if (!seen.has(id)) el.style.opacity = '0'
      }
    },
    onReady: () => setSceneReady(true),
  })

  // Pause movement cleanly while chat, cave visit, avatar picker, or guide modal is open
  useEffect(() => {
    bridgeRef.current.paused = !!activeChat || showCaveVisit || showAvatarPicker || showGuide
    if (bridgeRef.current.paused) {
      bridgeRef.current.joystick = { x: 0, y: 0 }
      setKnob({ x: 0, y: 0, active: false })
    }
  }, [activeChat, showCaveVisit, showAvatarPicker, showGuide])

  // Mount Phaser Game cleanly (StrictMode-safe, single instance, full teardown on unmount)
  useEffect(() => {
    const parent = hostRef.current
    if (!parent) return

    if (gameRef.current) {
      gameRef.current.destroy(true)
      gameRef.current = null
    }

    bridgeRef.current.playerCharId = getEffectiveExploreAvatar(
      profileId,
      save.activeCharacter ?? 'chiikawa',
      unlockedChars,
    )
    bridgeRef.current.playerNickname = save.profile?.nickname ?? '除草新人'
    bridgeRef.current.spawnTile = initialState
      ? { tx: initialState.tx, ty: initialState.ty }
      : DEFAULT_SPAWN_TILE
    bridgeRef.current.initialState = initialState

    const scene = new IsometricVillageScene(bridgeRef.current)
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: parent.clientWidth || 390,
      height: parent.clientHeight || 760,
      backgroundColor: '#a6d89a',
      antialias: true,
      pixelArt: false,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      fps: {
        target: 60,
        smoothStep: true,
      },
      scene: [scene],
    })
    gameRef.current = game

    const onVisibility = () => {
      if (!gameRef.current) return
      if (document.hidden) {
        bridgeRef.current.joystick = { x: 0, y: 0 }
        setKnob({ x: 0, y: 0, active: false })
        gameRef.current.loop.sleep()
      } else {
        gameRef.current.loop.wake()
      }
    }
    const onBlur = () => {
      bridgeRef.current.joystick = { x: 0, y: 0 }
      setKnob({ x: 0, y: 0, active: false })
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      bridgeRef.current.joystick = { x: 0, y: 0 }
      bridgeRef.current.zoomBy = undefined
      bridgeRef.current.recenter = undefined
      bridgeRef.current.setPlayerAvatar = undefined
      if (gameRef.current) {
        gameRef.current.destroy(true)
        gameRef.current = null
      }
    }
    // Note: avatarId swaps live via bridgeRef.current.setPlayerAvatar without destroying Phaser!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, initialState, save.profile?.nickname])

  const handleConfirmAvatar = (nextId: CharacterId) => {
    setExploreAvatar(profileId, nextId)
    setAvatarId(nextId)
    bridgeRef.current.setPlayerAvatar?.(nextId)
    setShowAvatarPicker(false)
    // Trigger silent cloud backup of lifestyleCompanions without touching Save fields
    void g.syncLeaderboard()
  }

  // ---- Mobile Virtual Joystick Pointer Handlers (touch-action: none, isolated from map drag) ----
  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    const rect = e.currentTarget.getBoundingClientRect()
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    updateJoy(e.clientX, e.clientY)
  }

  const updateJoy = (clientX: number, clientY: number) => {
    const o = joyOriginRef.current
    if (!o) return
    const dx = clientX - o.x
    const dy = clientY - o.y
    const dist = Math.hypot(dx, dy)
    const clamped = Math.min(JOYSTICK_MAX_RADIUS, dist)
    const ang = Math.atan2(dy, dx)
    const kx = Math.cos(ang) * clamped
    const ky = Math.sin(ang) * clamped
    setKnob({ x: kx, y: ky, active: true })
    bridgeRef.current.joystick = {
      x: kx / JOYSTICK_MAX_RADIUS,
      y: ky / JOYSTICK_MAX_RADIUS,
    }
  }

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOriginRef.current) return
    e.preventDefault()
    e.stopPropagation()
    updateJoy(e.clientX, e.clientY)
  }

  const resetJoy = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
    }
    joyOriginRef.current = null
    setKnob({ x: 0, y: 0, active: false })
    bridgeRef.current.joystick = { x: 0, y: 0 }
  }

  const currentAvatarName = getCharacter(avatarId).name

  return (
    <div className="relative h-full w-full overflow-hidden select-none bg-[#A6D89A]">
      {/* Phaser 2.5D Isometric Canvas Host */}
      <div
        ref={hostRef}
        className="absolute inset-0 h-full w-full"
        style={{ touchAction: 'none' }}
      />

      {/* Retina-Crisp HTML/CSS World-Anchored Labels Layer (pointer-events-none, zero React re-renders per frame!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        style={{ fontFamily: TC_FONT_STACK }}
      >
        {/* 7 Building Signplates (13.5px crisp bold TC; softly glows when player approaches entrance!) */}
        {VILLAGE_LANDMARKS.map((lm) => {
          const isNear = nearbyLandmark?.id === lm.id
          return (
            <div
              key={lm.id}
              ref={(el) => {
                if (el) labelRefs.current.set(`lm_${lm.id}`, el)
                else labelRefs.current.delete(`lm_${lm.id}`)
              }}
              style={{ opacity: 0, willChange: 'transform' }}
              className={`absolute left-0 top-0 whitespace-nowrap rounded-full border-2 px-2.5 py-0.5 text-[13.5px] font-bold leading-snug transition-colors ${
                isNear
                  ? 'border-[#C87D28] bg-[#FFE89E] text-[#4A3728] shadow-lg ring-2 ring-[#FFF8E1]'
                  : 'border-[#6B4E3D] bg-[#FFFDF6]/95 text-[#4A3728] shadow-md'
              }`}
            >
              {lm.badge} {lm.name}
            </div>
          )
        })}

        {/* Future Signposts */}
        {FUTURE_SIGNPOSTS.map((sign) => (
          <div
            key={sign.id}
            ref={(el) => {
              if (el) labelRefs.current.set(`sign_${sign.id}`, el)
              else labelRefs.current.delete(`sign_${sign.id}`)
            }}
            style={{ opacity: 0, willChange: 'transform' }}
            className="absolute left-0 top-0 whitespace-nowrap rounded-lg border-[1.5px] border-[#6B4E3D] bg-[#FFF6DF]/95 px-2 py-0.5 text-[11.5px] font-bold leading-snug text-[#5C4D44] shadow-sm"
          >
            {sign.label}
          </div>
        ))}

        {/* Village NPC Nameplates (13px crisp bold TC + honest placeholder badge while sheetReady=false) */}
        {VILLAGE_NPCS.map((npc) => {
          const ready = isExploreSheetReady(npc.id)
          return (
            <div
              key={npc.id}
              ref={(el) => {
                if (el) labelRefs.current.set(`npc_${npc.id}`, el)
                else labelRefs.current.delete(`npc_${npc.id}`)
              }}
              style={{ opacity: 0, willChange: 'transform' }}
              className="absolute left-0 top-0 flex flex-col items-center gap-0.5"
            >
              <span
                ref={(el) => {
                  if (el) moodRefs.current.set(`npc_${npc.id}`, el)
                  else moodRefs.current.delete(`npc_${npc.id}`)
                }}
                style={{ display: 'none' }}
                className="whitespace-nowrap rounded-full border border-[#D8BFA5] bg-[#FFF8E9]/95 px-2 py-0.5 text-[11px] font-bold leading-none text-[#7A4B16] shadow-sm"
              />
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] border-[#8C6A52] bg-[#FFFDF6]/95 px-2.5 py-0.5 text-[13px] font-bold leading-tight text-[#4A3728] shadow-sm">
                <span>{npc.name}</span>
                {!ready && (
                  <span className="rounded-full bg-[#EFE6DA] px-1.5 py-0 text-[10px] font-bold text-[#7C6758]">
                    佔位
                  </span>
                )}
              </span>
            </div>
          )
        })}

        {/* Player Nameplate (13.5px crisp bold TC with warm butter tint) */}
        <div
          ref={(el) => {
            if (el) labelRefs.current.set('player', el)
            else labelRefs.current.delete('player')
          }}
          style={{ opacity: 0, willChange: 'transform' }}
          className="absolute left-0 top-0 inline-flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-0.5 text-[13.5px] font-bold leading-tight text-[#4A3728] shadow-md"
        >
          <span>{save.profile?.nickname ?? '除草新人'} (你)</span>
          {!isExploreSheetReady(avatarId) && (
            <span className="rounded-full bg-[#EFE0B9] px-1.5 py-0 text-[10px] font-bold text-[#7A5A32]">
              佔位
            </span>
          )}
        </div>
      </div>

      {/* Lightweight loading curtain while Phaser boots */}
      {!sceneReady && (
        <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#FFF9EE]/90">
          <img src={DAILY_CHAR_IMG[avatarId]} alt="" className="h-16 w-16 animate-bounce object-contain" />
          <div className="mt-2 text-xs font-black text-[#5C4D44]">正在準備 2.5D 探索生活村…</div>
        </div>
      )}

      {/* Top Safe-Area HUD (fixed on screen, never moves with camera) */}
      <div className="safe-t pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-1.5 px-3">
        <button
          type="button"
          onClick={() => {
            sfx.click()
            onExitQuickNav()
          }}
          className="pointer-events-auto inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] px-3 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5"
        >
          <ArrowLeft size={15} /> 快速導航
        </button>

        {/* Center: Clickable Village Avatar Switcher Pill */}
        <button
          type="button"
          onClick={() => {
            sfx.click()
            setShowAvatarPicker(true)
          }}
          aria-label="切換 2.5D 村莊化身"
          className="pointer-events-auto flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFF8E9] py-1 pl-1.5 pr-2.5 shadow-md active:translate-y-0.5"
        >
          <img src={DAILY_CHAR_IMG[avatarId]} alt={currentAvatarName} className="h-7 w-7 shrink-0 object-contain" />
          <div className="min-w-0 text-left leading-tight">
            <div className="truncate text-[11px] font-black text-[#4A3728]">{currentAvatarName}</div>
            <div className="text-[9px] font-bold text-[#9A5B25]">點此換化身</div>
          </div>
          <ChevronDown size={13} className="shrink-0 text-[#8C7A6B]" />
        </button>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            aria-label="探索玩法說明"
            onClick={() => {
              sfx.click()
              setShowGuide(true)
            }}
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#5C4D44] shadow-md active:translate-y-0.5"
          >
            <HelpCircle size={17} />
          </button>
          <div className="rounded-full border-2 border-[#6B4E3D] bg-[#FFF4CC] px-2.5 py-1.5 text-xs font-black text-[#6B4E3D] shadow-md">
            👝 {save.coins.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Spontaneous Road Encounter Toast (pure social interaction, non-blocking) */}
      {encounterToast && !activeChat && cameraMode === 'follow' && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center px-4 safe-t">
          <button
            type="button"
            onClick={() => openNpcChat(encounterToast.npc)}
            className="pointer-events-auto fade-in flex max-w-[330px] items-center gap-2 rounded-full border-2 border-[#6B4E3D] bg-[#FFFDF6]/95 py-1 pl-1.5 pr-3.5 text-left shadow-lg active:scale-95"
          >
            <ExploreActorPortrait
              id={encounterToast.npc.id}
              name={encounterToast.npc.name}
              sizeClass="h-7 w-7"
            />
            <span className="text-xs font-bold text-[#4A3728]">{encounterToast.text}</span>
          </button>
        </div>
      )}

      {/* Hybrid Camera Mode Indicator (shows clearly when user dragged map manually) */}
      {cameraMode === 'free' && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center safe-t">
          <button
            type="button"
            onClick={() => {
              sfx.click()
              bridgeRef.current.recenter?.()
            }}
            className="pointer-events-auto fade-in inline-flex min-h-[40px] items-center gap-1.5 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFE082] px-3.5 py-1 text-xs font-black text-[#4A3728] shadow-lg active:translate-y-0.5"
          >
            <Compass size={14} /> 自由瀏覽中・點此回到角色
          </button>
        </div>
      )}

      {/* Right-side Camera Zoom & Recenter Controls (>=44px touch targets) */}
      <div className="pointer-events-none absolute right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2">
        <button
          type="button"
          aria-label="放大鏡頭"
          onClick={() => {
            sfx.click()
            bridgeRef.current.zoomBy?.(0.16)
          }}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#4A3728] shadow-md active:translate-y-0.5"
        >
          <Plus size={18} strokeWidth={2.6} />
        </button>
        <button
          type="button"
          aria-label="縮小鏡頭"
          onClick={() => {
            sfx.click()
            bridgeRef.current.zoomBy?.(-0.16)
          }}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] text-[#4A3728] shadow-md active:translate-y-0.5"
        >
          <Minus size={18} strokeWidth={2.6} />
        </button>
        <button
          type="button"
          aria-label="鏡頭回到玩家位置"
          onClick={() => {
            sfx.click()
            bridgeRef.current.recenter?.()
          }}
          className={`pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] shadow-md active:translate-y-0.5 ${
            cameraMode === 'free'
              ? 'bg-[#FFE082] text-[#4A3728] ring-2 ring-[#FFFDF6]'
              : 'bg-[#FFF8E9] text-[#5C3A21]'
          }`}
        >
          <Compass size={18} strokeWidth={2.4} />
        </button>
      </div>

      {/* Bottom Interactive Controls (Virtual Joystick Left + Context Action Buttons Right) */}
      <div className="safe-b pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 px-4 pb-4">
        <div
          role="application"
          aria-label="移動虛擬搖桿"
          onPointerDown={onJoyDown}
          onPointerMove={onJoyMove}
          onPointerUp={resetJoy}
          onPointerCancel={resetJoy}
          onLostPointerCapture={resetJoy}
          style={{ touchAction: 'none' }}
          className="pointer-events-auto relative flex h-[112px] w-[112px] shrink-0 items-center justify-center rounded-full border-2 border-[#6B4E3D]/70 bg-[#FFFDF6]/70 shadow-lg backdrop-blur-[2px]"
        >
          <div className="pointer-events-none h-14 w-14 rounded-full border border-dashed border-[#6B4E3D]/40" />
          <div
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            className={`pointer-events-none absolute flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#6B4E3D] shadow-md transition-colors ${
              knob.active ? 'bg-[#FFE082]' : 'bg-[#FFFDF6]'
            }`}
          >
            <span className="text-xs font-black text-[#6B4E3D]">🐾</span>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {nearbyNpc && !activeChat && (
            <button
              type="button"
              onClick={() => openNpcChat(nearbyNpc)}
              className="fade-in inline-flex min-h-[46px] items-center gap-1.5 rounded-full border-2 border-b-4 border-[#6B4E3D] bg-[#FFFDF6] px-4 py-2 text-xs font-black text-[#4A3728] shadow-xl active:translate-y-0.5 active:border-b-2"
            >
              <MessageCircle size={16} className="text-[#D96B27]" />
              {nearbyNpc.interactPrompt ?? `向 ${nearbyNpc.name} 打招呼`}
            </button>
          )}

          {nearbyLandmark && !activeChat && !showCaveVisit && (
            <button
              type="button"
              onClick={() => handleLandmarkTrigger(nearbyLandmark)}
              className="fade-in inline-flex min-h-[48px] items-center gap-1.5 rounded-full border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] px-4 py-2 text-xs font-black text-[#4A3728] shadow-xl active:translate-y-0.5 active:border-b-2"
            >
              <DoorOpen size={16} className="text-[#8B4C12]" />
              {nearbyLandmark.promptText}
            </button>
          )}
        </div>
      </div>

      {/* Hachiware's Cave NPC Residence Visit Modal (reserved visit interaction, 0 economy changes) */}
      {showCaveVisit && (
        <div
          className="fade-in fixed inset-0 z-[95] flex items-end justify-center p-4 pb-8"
          style={{ backgroundColor: 'rgba(26, 20, 16, 0.34)' }}
          onClick={() => {
            sfx.click()
            setShowCaveVisit(false)
          }}
        >
          <div
            className="voucher-slide-in safe-b w-full max-w-[360px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#C7DCEB] bg-[#EEF7FD] p-1">
                <ExploreActorPortrait id="hachiware" name="小八貓" sizeClass="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#DCEFFC] px-2.5 py-0.5 text-xs font-black text-[#2D5B7A]">
                    🪨 小八貓山洞
                  </span>
                  <button
                    type="button"
                    aria-label="關閉山洞拜訪"
                    onClick={() => {
                      sfx.click()
                      setShowCaveVisit(false)
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DFC7AE] bg-white text-[#5C4D44]"
                  >
                    <X size={16} />
                  </button>
                </div>
                <p className="mt-1.5 text-sm font-bold leading-relaxed text-[#4A3728]">
                  「歡迎來我的山洞看看！裡面正慢慢整理成能一起喝茶、看星星的秘密基地，以後一定要常來作客喔！」
                </p>
              </div>
            </div>
            <div className="mt-3">
              <button
                type="button"
                onClick={() => {
                  sfx.click()
                  setShowCaveVisit(false)
                }}
                className="min-h-[44px] w-full rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
              >
                ← 返回村莊・繼續散步
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NPC Dialogue Overlay (explicit translucent dark tint so 2.5D village remains clearly visible!) */}
      {activeChat && (
        <div
          className="fade-in fixed inset-0 z-[95] flex items-end justify-center p-4 pb-8"
          style={{ backgroundColor: 'rgba(26, 20, 16, 0.34)' }}
          onClick={() => {
            sfx.click()
            setActiveChat(null)
          }}
        >
          <div
            className="voucher-slide-in safe-b w-full max-w-[360px] rounded-3xl border-2 border-[#6B4E3D] bg-[#FFFDF6] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#E6D5C3] bg-[#FFF6E5] p-1">
                <ExploreActorPortrait
                  id={activeChat.npc.id}
                  name={activeChat.npc.name}
                  sizeClass="h-full w-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#FFE8B6] px-2.5 py-0.5 text-xs font-black text-[#7A4B16]">
                    {activeChat.npc.name}
                  </span>
                  <button
                    type="button"
                    aria-label="關閉對話"
                    onClick={() => {
                      sfx.click()
                      setActiveChat(null)
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DFC7AE] bg-white text-[#5C4D44]"
                  >
                    <X size={15} />
                  </button>
                </div>
                <p className="mt-1.5 text-sm font-bold leading-relaxed text-[#4A3728]">{activeChat.line.text}</p>
                {activeChat.line.en && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#E6D5C3] bg-[#FFF8EC] px-2.5 py-1.5">
                    <div className="min-w-0 flex-1 leading-snug">
                      <div className="text-xs font-black text-[#5C3A21]">{activeChat.line.en}</div>
                      {activeChat.line.enZh && (
                        <div className="text-[11px] font-bold text-[#8C7A6B]">{activeChat.line.enZh}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label="聽英文發音"
                      onClick={() => speak(activeChat.line.en!, 1.0)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#6B4E3D] bg-[#FFE082] text-[#4A3728] active:scale-95"
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => openNpcChat(activeChat.npc)}
                className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFF8E9] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
              >
                再聊一句 💬
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click()
                  setActiveChat(null)
                }}
                className="min-h-[44px] rounded-2xl border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] text-xs font-black text-[#4A3728] active:translate-y-0.5 active:border-b-2"
              >
                繼續散步 ▶
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Independent 2.5D Village Avatar Picker */}
      {showAvatarPicker && (
        <ExploreAvatarPicker
          currentAvatarId={avatarId}
          unlockedChars={unlockedChars}
          onConfirm={handleConfirmAvatar}
          onClose={() => setShowAvatarPicker(false)}
        />
      )}

      {/* First-Time Exploration Guide */}
      {showGuide && (
        <TutorialModalGuide
          title="2.5D 探索村莊・操作導覽"
          steps={EXPLORE_TUTORIAL_STEPS}
          onComplete={() => {
            setTutorialStatus(profileId, 'explore_village', 'completed')
            setShowGuide(false)
          }}
          onSkip={() => {
            setTutorialStatus(profileId, 'explore_village', 'skipped')
            setShowGuide(false)
          }}
        />
      )}
    </div>
  )
}
