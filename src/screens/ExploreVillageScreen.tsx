import { useEffect, useMemo, useRef, useState } from 'react'
import Phaser from 'phaser'
import { ArrowLeft, Compass, HelpCircle, MessageCircle, Minus, Plus, DoorOpen, X } from 'lucide-react'
import { useGame } from '../store/GameContext'
import { STARTER_CHARACTERS } from '../data/characters'
import { DAILY_CHAR_IMG, getEffectiveDailyPartner } from '../utils/companionAssets'
import { sfx } from '../utils/sfx'
import { TutorialModalGuide, type GuideStep } from '../components/TutorialOverlay'
import { setTutorialStatus, shouldAutoStartTutorial } from '../utils/tutorialStore'
import { IsometricVillageScene, type ExploreBridge } from '../explore/IsometricVillageScene'
import { DEFAULT_SPAWN_TILE, type LandmarkAction, type LandmarkDef } from '../explore/villageMapData'
import type { VillageNpcDef } from '../explore/npcData'

interface Props {
  initialSpawn?: { tx: number; ty: number }
  onExitQuickNav: () => void
  onEnterLandmark: (action: LandmarkAction, returnTile: { tx: number; ty: number }) => void
}

const EXPLORE_TUTORIAL_STEPS: GuideStep[] = [
  {
    title: '用左下角搖桿自由移動',
    text: '按住左下角的圓形虛擬搖桿就能往任意方向散步！電腦版支援 WASD／方向鍵，也可以直接點擊草地自動走過去喔！',
    speaker: '小八貓',
    avatarImg: '/assets/characters/daily/hachiware_daily.png',
  },
  {
    title: '鏡頭縮放與置中',
    text: '右側有「＋／－」可放大縮小視野，點指南針按鈕可讓鏡頭平滑回到角色身上。',
    speaker: '吉伊卡哇',
    avatarImg: '/assets/characters/daily/chiikawa_daily.png',
  },
  {
    title: '靠近夥伴打招呼聊天',
    text: '其他小可愛會在村莊道路與廣場自由散步！靠近他們時會出現「聊天」按鈕，點擊即可聽聽他們的心情。',
    speaker: '烏薩奇',
    avatarImg: '/assets/characters/daily/usagi_daily.png',
  },
  {
    title: '靠近建築入口主動進入',
    text: '走到我的小屋、除草草原、勞動受理處、拉麵店「郎」、鎧甲小攤販或美食湧出地門口時，會出現進入按鈕，由你決定是否進入！',
    speaker: '獅薩',
    avatarImg: '/assets/characters/ramen/shisa_welcome.png',
  },
  {
    title: '隨時切換回快速導航',
    text: '這是 2.5D 探索試玩版（不額外發放工資），隨時可按左上角「快速導航」回到原本的生活村！',
    speaker: '小八貓',
    avatarImg: '/assets/characters/daily/hachiware_daily.png',
  },
]

const JOYSTICK_MAX_RADIUS = 40

export default function ExploreVillageScreen({ initialSpawn, onExitQuickNav, onEnterLandmark }: Props) {
  const g = useGame()
  const { save, profileId } = g
  const unlockedChars = save.unlockedCharacters ?? STARTER_CHARACTERS
  const dailyPartnerId = useMemo(
    () => getEffectiveDailyPartner(profileId, save.activeCharacter ?? 'chiikawa', unlockedChars),
    [profileId, save.activeCharacter, unlockedChars],
  )

  const hostRef = useRef<HTMLDivElement | null>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const [sceneReady, setSceneReady] = useState(false)
  const [nearbyLandmark, setNearbyLandmark] = useState<LandmarkDef | null>(null)
  const [nearbyNpc, setNearbyNpc] = useState<VillageNpcDef | null>(null)
  const [activeChat, setActiveChat] = useState<{ npc: VillageNpcDef; line: string } | null>(null)
  const [showGuide, setShowGuide] = useState(() => shouldAutoStartTutorial(profileId, 'explore_village'))
  const chatIdxRef = useRef<Record<string, number>>({})

  // Virtual joystick visual knob offset
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false })
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null)

  const bridgeRef = useRef<ExploreBridge>({
    playerCharId: dailyPartnerId,
    playerNickname: save.profile?.nickname ?? '除草新人',
    spawnTile: initialSpawn ?? DEFAULT_SPAWN_TILE,
    joystick: { x: 0, y: 0 },
    paused: false,
    onNearbyLandmark: (lm) => setNearbyLandmark(lm),
    onNearbyNpc: (npc) => setNearbyNpc(npc),
    onReady: () => setSceneReady(true),
  })

  // Keep pause state synced when modal/chat is open
  useEffect(() => {
    bridgeRef.current.paused = !!activeChat || showGuide
    if (bridgeRef.current.paused) {
      bridgeRef.current.joystick = { x: 0, y: 0 }
      setKnob({ x: 0, y: 0, active: false })
    }
  }, [activeChat, showGuide])

  // Mount Phaser Game cleanly (StrictMode-safe, single instance, full teardown on unmount)
  useEffect(() => {
    const parent = hostRef.current
    if (!parent) return

    // Destroy any stray instance defensively
    if (gameRef.current) {
      gameRef.current.destroy(true)
      gameRef.current = null
    }

    bridgeRef.current.playerCharId = dailyPartnerId
    bridgeRef.current.playerNickname = save.profile?.nickname ?? '除草新人'
    bridgeRef.current.spawnTile = initialSpawn ?? DEFAULT_SPAWN_TILE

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

    // Pause game loop when mobile browser goes to background; resume on foreground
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
      if (gameRef.current) {
        gameRef.current.destroy(true)
        gameRef.current = null
      }
    }
    // Re-init cleanly if profileId or active daily character changes
  }, [profileId, dailyPartnerId, initialSpawn, save.profile?.nickname])

  // ---- Mobile Virtual Joystick Pointer Handlers (touch-action: none, zero page scroll) ----
  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    const rect = e.currentTarget.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    joyOriginRef.current = { x: cx, y: cy }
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

  const openNpcChat = (npc: VillageNpcDef) => {
    sfx.click()
    const idx = chatIdxRef.current[npc.id] ?? 0
    chatIdxRef.current[npc.id] = (idx + 1) % npc.dialogues.length
    setActiveChat({ npc, line: npc.dialogues[idx] })
  }

  return (
    <div className="relative h-full w-full overflow-hidden select-none bg-[#A6D89A]">
      {/* Phaser 2.5D Isometric Canvas Host */}
      <div
        ref={hostRef}
        className="absolute inset-0 h-full w-full"
        style={{ touchAction: 'none' }}
      />

      {/* Lightweight loading curtain while Phaser boots */}
      {!sceneReady && (
        <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#FFF9EE]/90">
          <img
            src={DAILY_CHAR_IMG[dailyPartnerId]}
            alt=""
            className="h-16 w-16 animate-bounce object-contain"
          />
          <div className="mt-2 text-xs font-black text-[#5C4D44]">正在準備 2.5D 探索生活村…</div>
        </div>
      )}

      {/* Top Safe-Area HUD (fixed on screen, never moves with camera) */}
      <div className="safe-t pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3">
        <button
          type="button"
          onClick={() => {
            sfx.click()
            onExitQuickNav()
          }}
          className="pointer-events-auto inline-flex min-h-[44px] items-center gap-1 rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6] px-3 text-xs font-black text-[#4A3728] shadow-md active:translate-y-0.5"
        >
          <ArrowLeft size={15} /> 快速導航
        </button>

        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border-2 border-[#6B4E3D] bg-[#FFF8E9] py-1 pl-1.5 pr-3 shadow-md">
          <img src={DAILY_CHAR_IMG[dailyPartnerId]} alt="" className="h-6 w-6 object-contain" />
          <div className="leading-none">
            <div className="text-[10px] font-black text-[#4A3728]">探索村莊・試玩版</div>
            <div className="mt-0.5 text-[9px] font-bold text-[#9A5B25]">占位原型</div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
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

      {/* Right-side Camera Zoom & Recenter Controls (>=44px touch targets) */}
      <div className="pointer-events-none absolute right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2">
        <button
          type="button"
          aria-label="放大鏡頭"
          onClick={() => {
            sfx.click()
            bridgeRef.current.zoomBy?.(0.16)
          }}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6]/95 text-[#4A3728] shadow-md active:translate-y-0.5"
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
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFFDF6]/95 text-[#4A3728] shadow-md active:translate-y-0.5"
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
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border-2 border-b-[3px] border-[#6B4E3D] bg-[#FFE8B6] text-[#5C3A21] shadow-md active:translate-y-0.5"
        >
          <Compass size={18} strokeWidth={2.4} />
        </button>
      </div>

      {/* Bottom Interactive Controls (Virtual Joystick Left + Context Action Buttons Right) */}
      <div className="safe-b pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 px-4 pb-4">
        {/* Left: Virtual Joystick (touch-action: none, stops immediately on release/cancel/blur) */}
        <div
          role="application"
          aria-label="移動虛擬搖桿"
          onPointerDown={onJoyDown}
          onPointerMove={onJoyMove}
          onPointerUp={resetJoy}
          onPointerCancel={resetJoy}
          onLostPointerCapture={resetJoy}
          style={{ touchAction: 'none' }}
          className="pointer-events-auto relative flex h-[112px] w-[112px] shrink-0 items-center justify-center rounded-full border-2 border-[#6B4E3D]/70 bg-[#FFFDF6]/65 shadow-lg backdrop-blur-[2px]"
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

        {/* Right: Contextual Interaction Prompts (NPC Chat & Landmark Enter — player-confirmed!) */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {nearbyNpc && !activeChat && (
            <button
              type="button"
              onClick={() => openNpcChat(nearbyNpc)}
              className="fade-in inline-flex min-h-[46px] items-center gap-1.5 rounded-full border-2 border-b-4 border-[#6B4E3D] bg-[#FFFDF6] px-4 py-2 text-xs font-black text-[#4A3728] shadow-xl active:translate-y-0.5 active:border-b-2"
            >
              <MessageCircle size={16} className="text-[#D96B27]" />
              和 {nearbyNpc.name} 聊天
            </button>
          )}

          {nearbyLandmark && !activeChat && (
            <button
              type="button"
              onClick={() => {
                sfx.click()
                onEnterLandmark(nearbyLandmark.id, nearbyLandmark.returnTile)
              }}
              className="fade-in inline-flex min-h-[48px] items-center gap-1.5 rounded-full border-2 border-b-4 border-[#6B4E3D] bg-[#FFE082] px-4 py-2 text-xs font-black text-[#4A3728] shadow-xl active:translate-y-0.5 active:border-b-2"
            >
              <DoorOpen size={16} className="text-[#8B4C12]" />
              {nearbyLandmark.promptText}
            </button>
          )}
        </div>
      </div>

      {/* NPC Dialogue Modal (pauses player movement while open) */}
      {activeChat && (
        <div
          className="fade-in fixed inset-0 z-[95] flex items-end justify-center bg-black/30 p-4 pb-8"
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
                <img
                  src={activeChat.npc.spriteUrl}
                  alt={activeChat.npc.name}
                  className="h-full w-full object-contain"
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
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DFC7AE] bg-white text-[#5C4D44]"
                  >
                    <X size={15} />
                  </button>
                </div>
                <p className="mt-1.5 text-sm font-bold leading-relaxed text-[#4A3728]">{activeChat.line}</p>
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

      {/* First-Time Exploration Guide (using shared TutorialOverlay) */}
      {showGuide && (
        <TutorialModalGuide
          title="2.5D 探索村莊・試玩導覽"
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
