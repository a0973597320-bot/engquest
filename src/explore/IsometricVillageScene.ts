import Phaser from 'phaser'
import type { CharacterId } from '../types'
import {
  MAP_COLS,
  MAP_ROWS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  depthFromFoot,
  isoToTile,
  screenInputToTileVelocity,
  tileToIso,
} from './isoMath'
import {
  DEFAULT_SPAWN_TILE,
  FUTURE_SIGNPOSTS,
  TERRAIN_GRID,
  VILLAGE_BENCHES,
  VILLAGE_DECOR_PROPS,
  VILLAGE_LANDMARKS,
  VILLAGE_TREES,
  findNearbyLandmark,
  isPositionBlocked,
  type LandmarkDef,
} from './villageMapData'
import {
  ALL_ENV_ASSET_LIST,
  ENV_ASSETS,
} from './villageEnvAssets'
import { VILLAGE_NPCS, type NpcMoodIcon, type VillageNpcDef } from './npcData'
import { IllustrationActor } from './IllustrationActor'
import { ExploreAnimationController } from './ExploreAnimationController'
import type { CardinalDir } from './exploreAnimMeta'

export type CameraMode = 'follow' | 'free'

export interface ExploreReturnState {
  tx: number
  ty: number
  dir: CardinalDir
  zoom: number
  cameraScrollX: number
  cameraScrollY: number
  cameraMode: CameraMode
}

export interface WorldLabelPos {
  id: string
  sx: number
  sy: number
  visible: boolean
  mood?: string
}

export interface ExploreBridge {
  playerCharId: CharacterId
  playerNickname: string
  spawnTile: { tx: number; ty: number }
  /** Full preserved return snapshot (position, facing dir, camera zoom & scroll) when returning from any facility */
  initialState?: ExploreReturnState
  joystick: { x: number; y: number }
  paused: boolean
  onNearbyLandmark: (lm: LandmarkDef | null) => void
  onNearbyNpc: (npc: VillageNpcDef | null) => void
  onRequestChatNpc?: (npc: VillageNpcDef) => void
  onRequestEnterLandmark?: (lm: LandmarkDef) => void
  onEncounter?: (npc: VillageNpcDef, text: string) => void
  onCameraModeChange?: (mode: CameraMode) => void
  onPlayerTileChange?: (tx: number, ty: number) => void
  /** Direct DOM transform sync callback (zero React re-renders per frame!) */
  onSyncLabels?: (positions: WorldLabelPos[]) => void
  onReady?: () => void
  /** Bound by scene for React UI controls */
  zoomBy?: (delta: number) => void
  recenter?: () => void
  getZoom?: () => number
  captureState?: () => ExploreReturnState
  setPlayerAvatar?: (charId: CharacterId) => void
}

interface NpcRuntime {
  def: VillageNpcDef
  tx: number
  ty: number
  wpIndex: number
  waitTimer: number
  isMoving: boolean
  mood: NpcMoodIcon | null
  moodTimer: number
  reactTimer: number
  lastEncounterAt: number
  actor: IllustrationActor
}

const MAX_MOVING_NPCS = 4
const NPC_ENCOUNTER_COOLDOWN_MS = 20_000
const GLOBAL_ENCOUNTER_COOLDOWN_MS = 8_000

export class IsometricVillageScene extends Phaser.Scene {
  private bridge: ExploreBridge
  private animController!: ExploreAnimationController
  private playerTx = DEFAULT_SPAWN_TILE.tx
  private playerTy = DEFAULT_SPAWN_TILE.ty
  private playerActor!: IllustrationActor

  private tapTarget: { tx: number; ty: number; pendingNpcId?: string; pendingLandmarkId?: string } | null = null
  private tapMarker!: Phaser.GameObjects.Graphics
  private waterOverlay!: Phaser.GameObjects.Graphics
  private waterPhase = 0

  private npcs: NpcRuntime[] = []
  private keys!: {
    W: Phaser.Input.Keyboard.Key
    A: Phaser.Input.Keyboard.Key
    S: Phaser.Input.Keyboard.Key
    D: Phaser.Input.Keyboard.Key
    E: Phaser.Input.Keyboard.Key
    UP: Phaser.Input.Keyboard.Key
    DOWN: Phaser.Input.Keyboard.Key
    LEFT: Phaser.Input.Keyboard.Key
    RIGHT: Phaser.Input.Keyboard.Key
  }

  private lastGlobalEncounterAt = 0

  // Hybrid Camera state (follow by default; drag map -> free; recenter or move -> follow)
  private cameraMode: CameraMode = 'follow'
  private dragState: { active: boolean; startX: number; startY: number; lastX: number; lastY: number; dragged: boolean } = {
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    dragged: false,
  }

  private lastLandmarkId: string | null = null
  private lastNpcId: string | null = null
  private lastZoom = 0.92
  private buildingLabelAnchors: Array<{ id: string; wx: number; wy: number }> = []
  private signpostLabelAnchors: Array<{ id: string; wx: number; wy: number }> = []

  constructor(bridge: ExploreBridge) {
    super({ key: 'IsometricVillageScene' })
    this.bridge = bridge
    this.playerTx = bridge.spawnTile.tx
    this.playerTy = bridge.spawnTile.ty
  }

  preload() {
    this.animController = new ExploreAnimationController(this)
    // Priority-load any ready 4-direction explore sprite sheets (player avatar first, lazy on-demand!).
    // Strictly NEVER load daily/ contextual illustrations into the 2.5D exploration world.
    this.animController.preloadReadySheets(this.bridge.playerCharId)

    // Lazy-load the 7 official Batch 1 transparent PNG buildings & landmarks (cached by textureKey, zero duplicate downloads)
    for (const lm of VILLAGE_LANDMARKS) {
      if (!this.textures.exists(lm.sprite.textureKey)) {
        this.load.image(lm.sprite.textureKey, lm.sprite.imageUrl)
      }
    }

    // Lazy-load the 19 official Batch 2 transparent PNG environment assets (trees, props, seamless paths; overview PNGs excluded!)
    for (const env of ALL_ENV_ASSET_LIST) {
      if (!this.textures.exists(env.textureKey)) {
        this.load.image(env.textureKey, env.imageUrl)
      }
    }
  }

  create() {
    this.animController.ensureAllPlaceholders()
    this.animController.registerAllLoaded()
    this.cameras.main.setBackgroundColor('#a8d48e')
    this.cameras.main.setBounds(520, 200, WORLD_WIDTH - 1040, WORLD_HEIGHT - 400)

    // Layer 1 & 2: Gridless Storybook Meadow, Organic Plaza, Seamless Roads, Winding Stream & Wooden Bridges
    this.drawTerrainLayer()
    this.drawStreamLayer()
    this.waterOverlay = this.add.graphics().setDepth(12)
    this.drawBridgesLayer()

    // Layer 3: Ground Decorations (stepping stones, low flower beds, future signposts — zero orange circles!)
    this.drawGroundDecorLayer()

    // Layer 4: 7 Official 2.5D Buildings, Trees, Public Facilities & Natural Perimeter Woodland Belt
    this.drawBuildingsLayer()
    this.drawTreesAndBenchesLayer()
    this.drawPerimeterWoodlandLayer()

    // Tap-to-walk target ring
    this.tapMarker = this.add.graphics().setDepth(25)

    // Layer 5: Player + Autonomous NPCs (IllustrationActor)
    this.createPlayer()
    this.rebuildNpcs()

    // Keyboard input (WASD + Arrow keys + E to greet nearby NPC)
    if (this.input.keyboard) {
      this.keys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        UP: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        DOWN: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        LEFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        RIGHT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      }
      this.keys.E.on('down', () => {
        if (this.bridge.paused || !this.lastNpcId) return
        const hit = this.npcs.find((n) => n.def.id === this.lastNpcId)
        if (hit) {
          hit.actor.setAction('wave')
          this.bridge.onRequestChatNpc?.(hit.def)
        }
      })
    }

    // Hybrid Camera pointer drag + tap-to-walk / click NPC / click Building
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.bridge.paused) return
      this.dragState = {
        active: true,
        startX: pointer.x,
        startY: pointer.y,
        lastX: pointer.x,
        lastY: pointer.y,
        dragged: false,
      }
    })

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.dragState.active || !pointer.isDown || this.bridge.paused) return
      const totalDist = Math.hypot(pointer.x - this.dragState.startX, pointer.y - this.dragState.startY)
      if (!this.dragState.dragged && totalDist > 9) {
        this.dragState.dragged = true
        this.setCameraMode('free')
      }
      if (this.dragState.dragged) {
        const cam = this.cameras.main
        const dx = (pointer.x - this.dragState.lastX) / cam.zoom
        const dy = (pointer.y - this.dragState.lastY) / cam.zoom
        cam.scrollX -= dx
        cam.scrollY -= dy
      }
      this.dragState.lastX = pointer.x
      this.dragState.lastY = pointer.y
    })

    const finishPointer = (pointer: Phaser.Input.Pointer) => {
      if (!this.dragState.active) return
      const wasDrag = this.dragState.dragged
      this.dragState.active = false
      this.dragState.dragged = false
      if (wasDrag || this.bridge.paused) return

      // Short tap -> check NPC click, Building click, or walkable ground tap-to-walk
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
      this.handleWorldTap(worldPt.x, worldPt.y)
    }

    this.input.on('pointerup', finishPointer)
    this.input.on('pointerupoutside', () => {
      this.dragState.active = false
      this.dragState.dragged = false
    })

    // Initial responsive camera zoom & smooth follow (or exact restored snapshot when returning from a facility!)
    const restored = this.bridge.initialState
    const initialZoom = restored?.zoom ?? (this.scale.width < 430 ? 0.88 : 0.98)
    this.lastZoom = initialZoom
    this.cameras.main.setZoom(initialZoom)
    if (restored?.dir) {
      this.playerActor.setDirection(restored.dir)
    }
    if (restored?.cameraMode === 'free') {
      this.cameras.main.setScroll(restored.cameraScrollX, restored.cameraScrollY)
      this.setCameraMode('free')
    } else {
      this.cameras.main.startFollow(this.playerActor.container, true, 0.12, 0.12)
      this.cameras.main.centerOn(this.playerActor.container.x, this.playerActor.container.y)
      this.setCameraMode('follow')
    }

    // Bind camera & state-capture helpers for React HUD & facility navigation
    this.bridge.captureState = (): ExploreReturnState => ({
      tx: this.playerTx,
      ty: this.playerTy,
      dir: this.playerActor.getDirection(),
      zoom: this.lastZoom,
      cameraScrollX: this.cameras.main.scrollX,
      cameraScrollY: this.cameras.main.scrollY,
      cameraMode: this.cameraMode,
    })
    this.bridge.zoomBy = (delta: number) => {
      const next = Phaser.Math.Clamp(Number((this.lastZoom + delta).toFixed(2)), 0.58, 1.45)
      this.lastZoom = next
      this.cameras.main.zoomTo(next, 180, 'Sine.easeOut')
    }
    this.bridge.recenter = () => {
      this.setCameraMode('follow')
    }
    this.bridge.getZoom = () => this.lastZoom
    this.bridge.setPlayerAvatar = (charId: CharacterId) => {
      this.bridge.playerCharId = charId
      this.playerActor.updateCharacter(charId)
      this.animController.ensureSheetLoaded(charId, () => {
        if (this.bridge.playerCharId === charId) {
          this.playerActor.updateCharacter(charId)
        }
      })
      this.playerActor.setAction('idle')
      this.rebuildNpcs()
    }

    this.bridge.onReady?.()
  }

  private setCameraMode(mode: CameraMode) {
    if (mode === 'free') {
      if (this.cameraMode !== 'free') {
        this.cameraMode = 'free'
        this.cameras.main.stopFollow()
        this.bridge.onCameraModeChange?.('free')
      }
      return
    }
    this.cameraMode = 'follow'
    this.cameras.main.startFollow(this.playerActor.container, true, 0.12, 0.12)
    this.bridge.onCameraModeChange?.('follow')
  }

  private handleWorldTap(worldX: number, worldY: number) {
    // 1. Check direct click on an NPC (within 46px of NPC sprite center)
    for (const npc of this.npcs) {
      const nx = npc.actor.container.x
      const ny = npc.actor.container.y - 32
      if (Math.hypot(worldX - nx, worldY - ny) <= 46) {
        const distTiles = Math.hypot(this.playerTx - npc.tx, this.playerTy - npc.ty)
        if (distTiles <= 2.3) {
          npc.actor.setAction('wave')
          this.bridge.onRequestChatNpc?.(npc.def)
        } else {
          // Walk smoothly toward this NPC and open chat on arrival
          this.setCameraMode('follow')
          this.tapTarget = { tx: npc.tx, ty: npc.ty, pendingNpcId: npc.def.id }
          this.drawTapMarker(npc.tx, npc.ty)
        }
        return
      }
    }

    // 2. Check direct click on a Building (near building center/roof or entrance)
    for (const lm of VILLAGE_LANDMARKS) {
      const c = tileToIso((lm.footprint.tx0 + lm.footprint.tx1) / 2, (lm.footprint.ty0 + lm.footprint.ty1) / 2)
      if (Math.hypot(worldX - c.x, worldY - (c.y - 45)) <= 92) {
        const distToDoor = Math.hypot(this.playerTx - lm.entrance.tx, this.playerTy - lm.entrance.ty)
        if (distToDoor <= lm.entrance.radius + 0.5) {
          this.bridge.onRequestEnterLandmark?.(lm)
        } else {
          this.setCameraMode('follow')
          this.tapTarget = { tx: lm.entrance.tx, ty: lm.entrance.ty, pendingLandmarkId: lm.id }
          this.drawTapMarker(lm.entrance.tx, lm.entrance.ty)
        }
        return
      }
    }

    // 3. Otherwise walkable ground tap-to-walk
    const tile = isoToTile(worldX, worldY)
    if (!isPositionBlocked(tile.tx, tile.ty, 0.34)) {
      this.setCameraMode('follow')
      this.tapTarget = { tx: tile.tx, ty: tile.ty }
      this.drawTapMarker(tile.tx, tile.ty)
    }
  }

  /** Smooth deterministic pseudo-random helper for organic grass tufts, flagstones & woodland clusters */
  private seededRand(seed: number): number {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
    return x - Math.floor(x)
  }

  /** Natural multi-harmonic S-curve stream centerline aligned with the tx=17..18 water collision corridor */
  private streamCenterTx(ty: number): number {
    return 18.0 + Math.sin(ty * 0.34) * 0.22 + Math.cos(ty * 0.16) * 0.08
  }

  /** Draws an organic irregular rounded polygon (used for natural flagstones & asymmetrical clearings) */
  private drawOrganicPolygon(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    sides: number,
    seed: number,
    fill: number,
    alpha: number,
    stroke?: number,
    strokeW = 0,
  ) {
    const pts: Array<{ x: number; y: number }> = []
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + this.seededRand(seed + i * 3) * 0.22
      const r = 0.82 + this.seededRand(seed + i * 7 + 19) * 0.32
      pts.push({ x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r })
    }
    g.fillStyle(fill, alpha)
    g.beginPath()
    g.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y)
    g.closePath()
    g.fillPath()
    if (stroke !== undefined && strokeW > 0) {
      g.lineStyle(strokeW, stroke, Math.min(0.65, alpha))
      g.strokePath()
    }
  }

  private drawTerrainLayer() {
    const g = this.add.graphics().setDepth(0)

    // 1. Continuous soft outer woodland & rolling hillside backdrop (zero grid, zero raw diamond edge!)
    g.fillStyle(0xa5d28b, 1)
    g.fillRect(-600, -450, WORLD_WIDTH + 1200, WORLD_HEIGHT + 900)

    // Soft organic overlapping hillside & meadow light/shade patches
    const meadowBlobs: Array<{ tx: number; ty: number; rx: number; ry: number; color: number; alpha: number }> = [
      { tx: 14.0, ty: 14.0, rx: 1450, ry: 760, color: 0xb7e09b, alpha: 0.92 },
      // Warm sunlit residential meadow (Chiikawa home & Hachiware cave)
      { tx: 8.6, ty: 7.4, rx: 560, ry: 290, color: 0xcaefa9, alpha: 0.62 },
      // Bright weeding meadow in northeast
      { tx: 22.8, ty: 7.4, rx: 540, ry: 280, color: 0xd2f4b4, alpha: 0.68 },
      // Soft central village lawn
      { tx: 13.5, ty: 14.5, rx: 680, ry: 350, color: 0xc3e99e, alpha: 0.54 },
      // Warm east meadow (Ramen & Food Spring)
      { tx: 22.2, ty: 17.0, rx: 560, ry: 300, color: 0xc8edaa, alpha: 0.56 },
      // Soft west shop meadow
      { tx: 7.8, ty: 17.8, rx: 500, ry: 260, color: 0xc1e7a0, alpha: 0.56 },
      // Gentle dappled woodland shade pockets around perimeter
      { tx: 3.5, ty: 4.5, rx: 420, ry: 220, color: 0x9ec984, alpha: 0.45 },
      { tx: 14.0, ty: 24.8, rx: 860, ry: 290, color: 0x9ec984, alpha: 0.48 },
      { tx: 13.5, ty: 2.2, rx: 780, ry: 250, color: 0xa2ce88, alpha: 0.45 },
      { tx: 25.5, ty: 22.5, rx: 460, ry: 240, color: 0x9ec984, alpha: 0.44 },
    ]
    for (const b of meadowBlobs) {
      const p = tileToIso(b.tx, b.ty)
      g.fillStyle(b.color, b.alpha)
      g.fillEllipse(p.x, p.y, b.rx * 2, b.ry * 2)
    }

    // 2. Irregular organic grass patches, delicate grass tufts, tiny pebbles & scattered wildflowers
    for (let i = 0; i < 210; i++) {
      const tx = 1.2 + this.seededRand(i * 5 + 1) * (MAP_COLS - 2.4)
      const ty = 1.2 + this.seededRand(i * 5 + 2) * (MAP_ROWS - 2.4)
      const gx = Math.floor(tx)
      const gy = Math.floor(ty)
      const t = TERRAIN_GRID[gy]?.[gx]
      if (t !== 'grass' && t !== 'meadow' && t !== 'forest_floor') continue
      const p = tileToIso(tx, ty)

      // Occasional subtle watercolor grass tone blotch (no square edges!)
      if (i % 5 === 0) {
        const tint = i % 10 === 0 ? 0xd4f4b6 : 0xa5d38c
        g.fillStyle(tint, 0.28)
        g.fillEllipse(p.x, p.y, 38 + this.seededRand(i * 3) * 44, 18 + this.seededRand(i * 7) * 20)
      }

      // Organic varied-size hand-drawn grass tuft
      const h = 3.5 + this.seededRand(i * 11) * 3.5
      const tilt = (this.seededRand(i * 13) - 0.5) * 3
      g.lineStyle(1.6, 0x82b36a, 0.55)
      g.beginPath()
      g.moveTo(p.x - 4, p.y - h * 0.7)
      g.lineTo(p.x - 1, p.y + 2)
      g.lineTo(p.x + 2 + tilt, p.y - h)
      if (i % 3 === 0) {
        g.moveTo(p.x + 1, p.y + 1)
        g.lineTo(p.x + 5, p.y - h * 0.65)
      }
      g.strokePath()

      // Delicate scattered wildflower clusters (pink, butter-yellow, white, baby-blue)
      if (i % 4 === 0) {
        const flowerColors = [0xfac8da, 0xfff3a6, 0xffffff, 0xcce9ff]
        const col = flowerColors[i % flowerColors.length]
        g.fillStyle(col, 0.88)
        g.fillCircle(p.x + 7, p.y - 1, 2.3 + this.seededRand(i * 17) * 1.4)
        if (i % 8 === 0) {
          g.fillCircle(p.x + 12, p.y + 2, 2.0)
          g.fillStyle(0xffe082, 0.9)
          g.fillCircle(p.x + 7, p.y - 1, 1.0)
        }
      } else if (i % 13 === 0) {
        // Occasional tiny smooth meadow pebble
        g.fillStyle(0xdcd0bc, 0.72)
        g.fillEllipse(p.x - 6, p.y + 3, 7, 4)
      }
    }

    // 3. Natural curving country dirt paths (replaces square-tiled roads — ZERO green squares & ZERO 90° crossroads!)
    this.drawCurvingCountryPaths(g)

    // 4. Organic asymmetrical gathering clearing (Central Plaza — ZERO giant circle outlines or summoning rings!)
    this.drawOrganicPlaza(g)
  }

  /** Evaluates a smooth Catmull-Rom spline in tile space for natural curving country lanes */
  private sampleSpline(
    pts: Array<{ tx: number; ty: number }>,
    stepsPerSeg = 14,
  ): Array<{ tx: number; ty: number }> {
    const out: Array<{ tx: number; ty: number }> = []
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)]
      const p1 = pts[i]
      const p2 = pts[i + 1]
      const p3 = pts[Math.min(pts.length - 1, i + 2)]
      for (let s = 0; s < stepsPerSeg; s++) {
        const t = s / stepsPerSeg
        const t2 = t * t
        const t3 = t2 * t
        const tx =
          0.5 *
          (2 * p1.tx +
            (-p0.tx + p2.tx) * t +
            (2 * p0.tx - 5 * p1.tx + 4 * p2.tx - p3.tx) * t2 +
            (-p0.tx + 3 * p1.tx - 3 * p2.tx + p3.tx) * t3)
        const ty =
          0.5 *
          (2 * p1.ty +
            (-p0.ty + p2.ty) * t +
            (2 * p0.ty - 5 * p1.ty + 4 * p2.ty - p3.ty) * t2 +
            (-p0.ty + 3 * p1.ty - 3 * p2.ty + p3.ty) * t3)
        out.push({ tx, ty })
      }
    }
    out.push(pts[pts.length - 1])
    return out
  }

  /** Paints organic, softly curving cream-dirt storybook country lanes with natural width variation */
  private drawCurvingCountryPaths(g: Phaser.GameObjects.Graphics) {
    const lanes: Array<{ baseW: number; pts: Array<{ tx: number; ty: number }> }> = [
      // Main North-South village lane (gently meanders from north trail through plaza to south woodland)
      {
        baseW: 1.08,
        pts: [
          { tx: 13.0, ty: 3.4 },
          { tx: 13.3, ty: 6.4 },
          { tx: 12.7, ty: 9.4 },
          { tx: 13.2, ty: 12.2 },
          { tx: 13.4, ty: 15.2 },
          { tx: 12.8, ty: 18.8 },
          { tx: 13.2, ty: 22.0 },
          { tx: 13.0, ty: 24.6 },
        ],
      },
      // Residential curving garden lane (Chiikawa Cottage -> Hachiware Cave -> North Bridge -> Weeding Meadow)
      {
        baseW: 0.86,
        pts: [
          { tx: 7.0, ty: 8.6 },
          { tx: 8.4, ty: 9.4 },
          { tx: 10.4, ty: 9.1 },
          { tx: 13.0, ty: 9.4 },
          { tx: 15.4, ty: 9.2 },
          { tx: 17.0, ty: 9.5 },
          { tx: 19.6, ty: 9.5 },
          { tx: 21.8, ty: 9.3 },
          { tx: 22.2, ty: 8.5 },
        ],
      },
      // West Work Hall curving lane (staggered Y-junction into the plaza, avoiding any X-crossroad)
      {
        baseW: 0.86,
        pts: [
          { tx: 7.0, ty: 9.1 },
          { tx: 7.4, ty: 11.4 },
          { tx: 9.0, ty: 13.4 },
          { tx: 11.6, ty: 13.8 },
          { tx: 13.3, ty: 14.1 },
        ],
      },
      // Southwest Armor Shop meandering loop (offset south fork connecting cleanly to South Bridge & Food Spring)
      {
        baseW: 0.84,
        pts: [
          { tx: 8.6, ty: 13.8 },
          { tx: 7.4, ty: 16.0 },
          { tx: 7.9, ty: 18.2 },
          { tx: 10.4, ty: 19.3 },
          { tx: 12.9, ty: 19.6 },
          { tx: 15.3, ty: 19.9 },
          { tx: 17.0, ty: 20.0 },
          { tx: 19.8, ty: 20.1 },
          { tx: 20.4, ty: 20.2 },
        ],
      },
      // Central Plaza to Center Bridge & Ramen Shop lane
      {
        baseW: 1.0,
        pts: [
          { tx: 14.2, ty: 14.1 },
          { tx: 16.0, ty: 13.9 },
          { tx: 17.1, ty: 14.0 },
          { tx: 19.6, ty: 14.0 },
          { tx: 20.3, ty: 13.7 },
        ],
      },
      // East Riverside meandering lane (Weeding Meadow -> Ramen Shop -> Food Spring)
      {
        baseW: 0.82,
        pts: [
          { tx: 20.2, ty: 9.6 },
          { tx: 20.4, ty: 11.8 },
          { tx: 20.0, ty: 14.2 },
          { tx: 20.3, ty: 17.0 },
          { tx: 19.9, ty: 20.0 },
        ],
      },
    ]

    const sampledLanes = lanes.map((l) => ({
      baseW: l.baseW,
      pts: this.sampleSpline(l.pts, 12),
    }))

    // Pass 1: Soft grassy-sand feathered outer margin
    for (let li = 0; li < sampledLanes.length; li++) {
      const { baseW, pts } = sampledLanes[li]
      for (let i = 0; i < pts.length; i++) {
        const p = tileToIso(pts[i].tx, pts[i].ty)
        const wobble = 0.88 + Math.sin(i * 0.55 + li * 2.1) * 0.16
        const rx = baseW * 68 * wobble
        const ry = rx * 0.52
        g.fillStyle(0xd5dfb1, 0.62)
        g.fillEllipse(p.x, p.y, rx * 2, ry * 2)
      }
    }

    // Pass 2: Warm storybook cream-dirt path body
    for (let li = 0; li < sampledLanes.length; li++) {
      const { baseW, pts } = sampledLanes[li]
      for (let i = 0; i < pts.length; i++) {
        const p = tileToIso(pts[i].tx, pts[i].ty)
        const wobble = 0.88 + Math.sin(i * 0.55 + li * 2.1) * 0.14
        const rx = baseW * 53 * wobble
        const ry = rx * 0.52
        g.fillStyle(0xf2e3c6, 0.96)
        g.fillEllipse(p.x, p.y, rx * 2, ry * 2)
      }
    }

    // Pass 3: Sunlit lighter center tread + subtle pebbles & tiny animal footprints
    for (let li = 0; li < sampledLanes.length; li++) {
      const { baseW, pts } = sampledLanes[li]
      for (let i = 0; i < pts.length; i++) {
        const p = tileToIso(pts[i].tx, pts[i].ty)
        const rx = baseW * 34
        const ry = rx * 0.5
        g.fillStyle(0xf9f0dc, 0.55)
        g.fillEllipse(p.x, p.y, rx * 2, ry * 2)

        // Sparse tiny hand-drawn path pebbles & gentle pawprints
        if (i % 7 === 2) {
          const ox = (this.seededRand(li * 101 + i) - 0.5) * 34
          const oy = (this.seededRand(li * 131 + i) - 0.5) * 16
          g.fillStyle(0xd8c3a3, 0.72)
          g.fillEllipse(p.x + ox, p.y + oy, 8, 4.5)
        } else if (i % 11 === 5) {
          const ox = (this.seededRand(li * 71 + i) - 0.5) * 20
          const oy = (this.seededRand(li * 89 + i) - 0.5) * 10
          g.fillStyle(0xd7c19e, 0.42)
          g.fillCircle(p.x + ox, p.y + oy, 2.2)
          g.fillCircle(p.x + ox + 5, p.y + oy - 2, 1.8)
        }
      }
    }
  }

  /**
   * Soft, natural cream-earth & short-grass gathering clearing (Central Plaza V3).
   * Zero RPG stone slabs, zero circular rings — just a gentle sunlit clearing where
   * little characters chat and rest, accented by a few small scattered round pebbles & clover.
   */
  private drawOrganicPlaza(g: Phaser.GameObjects.Graphics) {
    const c = tileToIso(13.5, 14.5)

    // Soft grass-to-cream natural transition
    const haloBlobs = [
      { ox: -34, oy: -12, rx: 270, ry: 136 },
      { ox: 46, oy: 14, rx: 255, ry: 130 },
      { ox: -12, oy: 24, rx: 230, ry: 114 },
      { ox: 16, oy: -20, rx: 225, ry: 110 },
    ]
    for (const b of haloBlobs) {
      g.fillStyle(0xd6e1b2, 0.56)
      g.fillEllipse(c.x + b.ox, c.y + b.oy, b.rx * 2, b.ry * 2)
    }

    // Soft cream dirt gathering clearing (organic overlapping clouds, no hard edges)
    const coreBlobs = [
      { ox: -22, oy: -8, rx: 225, ry: 112 },
      { ox: 38, oy: 12, rx: 210, ry: 104 },
      { ox: -8, oy: 18, rx: 188, ry: 92 },
      { ox: 14, oy: -16, rx: 184, ry: 88 },
    ]
    for (const b of coreBlobs) {
      g.fillStyle(0xf5ead5, 0.94)
      g.fillEllipse(c.x + b.ox, c.y + b.oy, b.rx * 2, b.ry * 2)
    }

    // Sunlit soft cream heart
    g.fillStyle(0xfaf3e4, 0.58)
    g.fillEllipse(c.x + 6, c.y - 2, 290, 142)

    // Only 7 small, softly rounded natural pebbles scattered loosely (NOT RPG paving!)
    const pebbleSpots = [
      { ox: -115, oy: -24, rx: 9, ry: 5 },
      { ox: 102, oy: 28, rx: 8, ry: 4.5 },
      { ox: -54, oy: 48, rx: 7, ry: 4 },
      { ox: 66, oy: -42, rx: 8.5, ry: 4.5 },
      { ox: -148, oy: 18, rx: 6.5, ry: 3.8 },
      { ox: 136, oy: -10, rx: 7.5, ry: 4.2 },
      { ox: 14, oy: 56, rx: 7, ry: 3.8 },
    ]
    pebbleSpots.forEach((p, idx) => {
      this.drawOrganicPolygon(
        g,
        c.x + p.ox,
        c.y + p.oy,
        p.rx,
        p.ry,
        6,
        idx * 37 + 5,
        idx % 2 === 0 ? 0xe7d8bc : 0xdfd0b4,
        0.72,
        0xc4ae8e,
        1.1,
      )
    })

    // Gentle grass wisps & tiny clover flowers peeking naturally around the clearing fringe
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + this.seededRand(i * 37) * 0.38
      const gx = c.x + Math.cos(ang) * (212 + this.seededRand(i * 43) * 28)
      const gy = c.y + Math.sin(ang) * (104 + this.seededRand(i * 47) * 16)
      g.lineStyle(1.6, 0x85b56d, 0.62)
      g.beginPath()
      g.moveTo(gx - 3, gy - 4)
      g.lineTo(gx, gy + 1)
      g.lineTo(gx + 3, gy - 5)
      g.strokePath()
      if (i % 3 === 0) {
        g.fillStyle(i % 2 === 0 ? 0xfac8da : 0xfff3a8, 0.88)
        g.fillCircle(gx + 5, gy - 2, 2.3)
      }
    }
  }

  /** Soft, truly winding S-curve Chiikawa creek with natural width variation, shallow rim, stones & reeds */
  private drawStreamLayer() {
    const g = this.add.graphics().setDepth(8)
    const samples: number[] = []
    for (let ty = -24; ty <= MAP_ROWS + 24; ty += 0.45) {
      samples.push(ty)
    }

    const drawBand = (baseHalfW: number, fill: number, alpha: number, stroke?: number, strokeW = 0) => {
      const leftPts: Array<{ x: number; y: number }> = []
      const rightPts: Array<{ x: number; y: number }> = []
      for (const ty of samples) {
        const cx = this.streamCenterTx(ty)
        // Natural width variation: wider sleepy pools between bridges, gently narrower near bridges
        const widthMod = 1 + Math.sin(ty * 0.52 + 0.8) * 0.14 + Math.cos(ty * 0.23) * 0.08
        const leftWobble = Math.sin(ty * 0.88) * 0.09
        const rightWobble = Math.cos(ty * 0.74 + 1.1) * 0.09
        leftPts.push(tileToIso(cx - baseHalfW * widthMod + leftWobble, ty))
        rightPts.push(tileToIso(cx + baseHalfW * widthMod + rightWobble, ty))
      }
      g.fillStyle(fill, alpha)
      g.beginPath()
      g.moveTo(leftPts[0].x, leftPts[0].y)
      for (let i = 1; i < leftPts.length; i++) g.lineTo(leftPts[i].x, leftPts[i].y)
      for (let i = rightPts.length - 1; i >= 0; i--) g.lineTo(rightPts[i].x, rightPts[i].y)
      g.closePath()
      g.fillPath()
      if (stroke !== undefined && strokeW > 0) {
        g.lineStyle(strokeW, stroke, 0.5)
        g.strokePath()
      }
    }

    // 1. Soft grassy-sand outer bank transition
    drawBand(1.44, 0xd4deb4, 0.76)
    // 2. Warm creamy pebbled riverbank
    drawBand(1.16, 0xeadbc1, 0.9, 0xc7af8e, 1.8)
    // 3. Shallow pastel turquoise water edge
    drawBand(0.96, 0xb6e6f8, 0.98)
    // 4. Dreamy sky-blue stream water
    drawBand(0.8, 0x85ccf0, 1)
    // 5. Gentle deeper center current
    drawBand(0.4, 0x6ebce7, 0.52)

    // Irregular riverbank pebbles, wildflowers & reed tufts along both banks (skip bridge crossings)
    const bridgeTys = [9, 13, 14, 19, 20]
    for (let ty = 0.5; ty < MAP_ROWS - 0.5; ty += 1.25) {
      if (bridgeTys.some((bt) => Math.abs(ty - (bt + 0.5)) < 1.15)) continue
      const cx = this.streamCenterTx(ty)
      for (const side of [-1.24, 1.24]) {
        const jitter = (this.seededRand(ty * 19 + side * 7) - 0.5) * 0.24
        const p = tileToIso(cx + side + jitter, ty)
        this.drawOrganicPolygon(
          g,
          p.x,
          p.y,
          5 + this.seededRand(ty * 13) * 4,
          3 + this.seededRand(ty * 17) * 2.2,
          5,
          ty * 29 + side * 11,
          0xdcd0bc,
          0.86,
          0x9b8873,
          1.1,
        )

        if (this.seededRand(ty * 31 + side * 5) > 0.42) {
          g.lineStyle(1.9, 0x72a961, 0.74)
          g.beginPath()
          g.moveTo(p.x + 5, p.y + 1)
          g.lineTo(p.x + 3, p.y - 9)
          g.moveTo(p.x + 8, p.y + 1)
          g.lineTo(p.x + 12, p.y - 7)
          g.strokePath()
        }
      }
    }
  }

  /**
   * Three characterful hand-drawn arched wooden footbridges with varied styling:
   * - North (ty=9.5): cozy narrow rustic footbridge with low log posts
   * - Center (ty=14.0): main arched timber bridge with hand-drawn curved wooden handrail
   * - South (ty=20.0): relaxed meadow footbridge with varied-width rustic planks & cozy bollards
   */
  private drawBridgesLayer() {
    const bridges: Array<{
      ty0: number
      ty1: number
      archH: number
      hasBackRail: boolean
      planks: number
      woodA: number
      woodB: number
    }> = [
      { ty0: 9.06, ty1: 9.94, archH: 11, hasBackRail: false, planks: 8, woodA: 0xd9a46d, woodB: 0xcc9359 },
      { ty0: 13.08, ty1: 14.92, archH: 13, hasBackRail: true, planks: 10, woodA: 0xe0ab73, woodB: 0xd49b62 },
      { ty0: 19.08, ty1: 20.92, archH: 10, hasBackRail: false, planks: 9, woodA: 0xd7a069, woodB: 0xc98f58 },
    ]

    for (let bi = 0; bi < bridges.length; bi++) {
      const br = bridges[bi]
      const midTy = (br.ty0 + br.ty1) / 2
      const cx = this.streamCenterTx(midTy)
      const txLeft = cx - 1.38
      const txRight = cx + 1.38

      const backG = this.add.graphics().setDepth(14)
      const pTL = tileToIso(txLeft, br.ty0)
      const pTR = tileToIso(txRight, br.ty0)
      const pBR = tileToIso(txRight, br.ty1)
      const pBL = tileToIso(txLeft, br.ty1)

      // 1. Soft water shadow cast below bridge arch
      backG.fillStyle(0x3a5f78, 0.22)
      backG.beginPath()
      backG.moveTo(pTL.x, pTL.y + 12)
      backG.lineTo(pTR.x, pTR.y + 12)
      backG.lineTo(pBR.x, pBR.y + 14)
      backG.lineTo(pBL.x, pBL.y + 14)
      backG.closePath()
      backG.fillPath()

      // 2. Soft organic cream-dirt approach ramps seamlessly blending bridge ends into curving lanes
      const leftPad = tileToIso(txLeft - 0.18, midTy)
      const rightPad = tileToIso(txRight + 0.18, midTy)
      const padH = (br.ty1 - br.ty0) * 38 + 20
      backG.fillStyle(0xefdEC1, 0.92)
      backG.fillEllipse(leftPad.x, leftPad.y, 58, padH)
      backG.fillEllipse(rightPad.x, rightPad.y, 58, padH)

      // 3. Individual hand-drawn arched wooden planks with subtle organic plank-width variation
      for (let i = 0; i < br.planks; i++) {
        const t0 = i / br.planks
        const t1 = (i + 1) / br.planks
        const tMid = (t0 + t1) / 2
        const arch0 = Math.sin(t0 * Math.PI) * br.archH
        const arch1 = Math.sin(t1 * Math.PI) * br.archH

        const x0 = txLeft + (txRight - txLeft) * t0
        const x1 = txLeft + (txRight - txLeft) * t1
        const edgeJitter = (this.seededRand(bi * 31 + i * 7) - 0.5) * 0.04

        const a = tileToIso(x0, br.ty0 + edgeJitter)
        const b = tileToIso(x1, br.ty0 - edgeJitter)
        const c = tileToIso(x1, br.ty1 + edgeJitter)
        const d = tileToIso(x0, br.ty1 - edgeJitter)

        // Warm wooden side beam on front edge
        backG.fillStyle(0xa66f40, 1)
        backG.beginPath()
        backG.moveTo(d.x, d.y - arch0)
        backG.lineTo(c.x, c.y - arch1)
        backG.lineTo(c.x, c.y - arch1 + 7)
        backG.lineTo(d.x, d.y - arch0 + 7)
        backG.closePath()
        backG.fillPath()

        // Top hand-drawn plank face
        const plankColor = i % 2 === 0 ? br.woodA : br.woodB
        backG.fillStyle(plankColor, 1)
        backG.lineStyle(1.7, 0x6b4e3d, 0.82)
        backG.beginPath()
        backG.moveTo(a.x, a.y - arch0)
        backG.lineTo(b.x, b.y - arch1)
        backG.lineTo(c.x, c.y - arch1)
        backG.lineTo(d.x, d.y - arch0)
        backG.closePath()
        backG.fillPath()
        backG.strokePath()

        // Subtle wood grain & nail dot
        if (i % 2 === 0) {
          const nailTop = tileToIso(txLeft + (txRight - txLeft) * tMid, br.ty0 + 0.14)
          const nailBot = tileToIso(txLeft + (txRight - txLeft) * tMid, br.ty1 - 0.14)
          const archM = Math.sin(tMid * Math.PI) * br.archH
          backG.fillStyle(0x6b4e3d, 0.58)
          backG.fillCircle(nailTop.x, nailTop.y - archM, 1.7)
          backG.fillCircle(nailBot.x, nailBot.y - archM, 1.7)
        }
      }

      // 4. Back edge posts (curved handrail on center bridge; relaxed low rounded log posts on north & south bridges)
      const railPosts = br.hasBackRail ? [0.06, 0.36, 0.64, 0.94] : [0.08, 0.5, 0.92]
      const backTopPts: Array<{ x: number; y: number }> = []
      for (const f of railPosts) {
        const px = txLeft + (txRight - txLeft) * f
        const arch = Math.sin(f * Math.PI) * br.archH
        const base = tileToIso(px, br.ty0)
        const postH = br.hasBackRail ? 20 : 14
        const topY = base.y - arch - postH
        backTopPts.push({ x: base.x, y: topY })

        backG.fillStyle(0xb97f4c, 1)
        backG.lineStyle(1.9, 0x6b4e3d, 0.88)
        backG.fillRoundedRect(base.x - 4, topY, 8, postH + 2, 4)
        backG.strokeRoundedRect(base.x - 4, topY, 8, postH + 2, 4)
        backG.fillStyle(0xe3b17c, 1)
        backG.fillCircle(base.x, topY, 4.2)
        backG.strokeCircle(base.x, topY, 4.2)
      }
      if (br.hasBackRail) {
        backG.lineStyle(4.2, 0x6b4e3d, 0.88)
        backG.beginPath()
        backG.moveTo(backTopPts[0].x, backTopPts[0].y + 4)
        for (let i = 1; i < backTopPts.length; i++) backG.lineTo(backTopPts[i].x, backTopPts[i].y + 4)
        backG.strokePath()
        backG.lineStyle(2.4, 0xdba56e, 1)
        backG.beginPath()
        backG.moveTo(backTopPts[0].x, backTopPts[0].y + 4)
        for (let i = 1; i < backTopPts.length; i++) backG.lineTo(backTopPts[i].x, backTopPts[i].y + 4)
        backG.strokePath()
      }

      // 5. Cozy low front corner bollards (depth-sorted on front edge so characters walk naturally behind them)
      const frontG = this.add.graphics().setDepth(depthFromFoot(cx, br.ty1, 2))
      for (const f of [0.06, 0.94]) {
        const px = txLeft + (txRight - txLeft) * f
        const base = tileToIso(px, br.ty1)
        frontG.fillStyle(0xb97f4c, 1)
        frontG.lineStyle(1.9, 0x6b4e3d, 0.88)
        frontG.fillRoundedRect(base.x - 4, base.y - 14, 8, 16, 4)
        frontG.strokeRoundedRect(base.x - 4, base.y - 14, 8, 16, 4)
        frontG.fillStyle(0xe3b17c, 1)
        frontG.fillCircle(base.x, base.y - 14, 4.2)
        frontG.strokeCircle(base.x, base.y - 14, 4.2)
      }
    }
  }

  private drawGroundDecorLayer() {
    const g = this.add.graphics().setDepth(20)

    // Render flat ground-level Batch 2 natural decor (stepping stones & low flower beds) strictly below actors
    for (const prop of VILLAGE_DECOR_PROPS) {
      if (!prop.groundLayer) continue
      const spec = ENV_ASSETS[prop.kind]
      if (!this.textures.exists(spec.textureKey)) continue
      const { x, y } = tileToIso(prop.tx, prop.ty)
      const sz = Math.round(spec.displaySize * (prop.scale ?? 1))
      this.add
        .image(x, y, spec.textureKey)
        .setOrigin(spec.anchorX, spec.anchorY)
        .setDisplaySize(sz, sz)
        .setFlipX(!!prop.flipX)
        .setDepth(18)
    }

    // NOTE: Orange MMO entrance circles removed! Interaction prompts appear naturally via
    // bottom action pill + soft signplate highlight when the player approaches each building.

    this.signpostLabelAnchors = []
    for (const sign of FUTURE_SIGNPOSTS) {
      const { x, y } = tileToIso(sign.tx, sign.ty)
      g.fillStyle(0x8d5b34, 1)
      g.fillRect(x - 3, y - 28, 6, 28)
      this.signpostLabelAnchors.push({ id: `sign_${sign.id}`, wx: x, wy: y - 34 })
    }
  }

  private drawBuildingsLayer() {
    this.buildingLabelAnchors = []
    for (const lm of VILLAGE_LANDMARKS) {
      const { tx0, ty0, tx1, ty1 } = lm.footprint
      const pTop = tileToIso(tx0, ty0)
      const pRight = tileToIso(tx1, ty0)
      const pBottom = tileToIso(tx1, ty1)
      const pLeft = tileToIso(tx0, ty1)

      const center = { x: (pTop.x + pBottom.x) / 2, y: (pTop.y + pBottom.y) / 2 }
      const depth = depthFromFoot(lm.depthAnchor.tx, lm.depthAnchor.ty, 0)
      const spec = lm.sprite

      if (this.textures.exists(spec.textureKey)) {
        // Official 1024x1024 transparent PNG building anchored strictly by buildings_manifest.json
        // (No artificial translucent oval added underneath — each PNG's native hand-drawn grass/stone base grounds it cleanly!)
        const img = this.add
          .image(center.x, pBottom.y, spec.textureKey)
          .setOrigin(spec.anchorX, spec.anchorY)
          .setDisplaySize(spec.displayWidth, spec.displayWidth)
          .setDepth(depth)

        // Compute exact top edge of drawn roof/landmark content from manifest bbox for crisp signplate placement
        const scale = spec.displayWidth / 1024
        const visibleHeightAboveAnchor = (spec.anchorY * 1024 - spec.bbox[1]) * scale
        this.buildingLabelAnchors.push({
          id: `lm_${lm.id}`,
          wx: img.x,
          wy: img.y - visibleHeightAboveAnchor - 10,
        })
        continue
      }

      // Graceful vector fallback only if PNG fails to load
      const wallH = 66
      const roofPeakH = 44
      const g = this.add.graphics().setDepth(depth)

      g.fillStyle(0x3a2a1d, 0.16)
      g.fillEllipse(center.x, pBottom.y - 6, (pRight.x - pLeft.x) * 0.92, (pBottom.y - pTop.y) * 0.88)

      g.fillStyle(lm.wallColor, 1)
      g.lineStyle(2.5, 0x6b4e3d, 1)
      g.beginPath()
      g.moveTo(pLeft.x, pLeft.y)
      g.lineTo(pBottom.x, pBottom.y)
      g.lineTo(pBottom.x, pBottom.y - wallH)
      g.lineTo(pLeft.x, pLeft.y - wallH)
      g.closePath()
      g.fillPath()
      g.strokePath()

      const shadedWall = Phaser.Display.Color.IntegerToColor(lm.wallColor).darken(8).color
      g.fillStyle(shadedWall, 1)
      g.beginPath()
      g.moveTo(pBottom.x, pBottom.y)
      g.lineTo(pRight.x, pRight.y)
      g.lineTo(pRight.x, pRight.y - wallH)
      g.lineTo(pBottom.x, pBottom.y - wallH)
      g.closePath()
      g.fillPath()
      g.strokePath()

      const peakX = center.x
      const peakY = center.y - wallH - roofPeakH
      const roofDark = Phaser.Display.Color.IntegerToColor(lm.roofColor).darken(12).color

      g.fillStyle(lm.roofColor, 1)
      g.beginPath()
      g.moveTo(pTop.x, pTop.y - wallH)
      g.lineTo(pLeft.x - 6, pLeft.y - wallH + 4)
      g.lineTo(pBottom.x, pBottom.y - wallH + 6)
      g.lineTo(peakX, peakY)
      g.closePath()
      g.fillPath()
      g.strokePath()

      g.fillStyle(roofDark, 1)
      g.beginPath()
      g.moveTo(pBottom.x, pBottom.y - wallH + 6)
      g.lineTo(pRight.x + 6, pRight.y - wallH + 4)
      g.lineTo(pTop.x, pTop.y - wallH)
      g.lineTo(peakX, peakY)
      g.closePath()
      g.fillPath()
      g.strokePath()

      this.buildingLabelAnchors.push({ id: `lm_${lm.id}`, wx: peakX, wy: peakY - 14 })
    }
  }

  private drawTreesAndBenchesLayer() {
    // 1. Official Batch 2 Trees (3 variants anchored strictly by environment_manifest.json)
    for (const tr of VILLAGE_TREES) {
      const { x, y } = tileToIso(tr.tx, tr.ty)
      const depth = depthFromFoot(tr.tx, tr.ty, 0)
      const spec =
        tr.variant === 'round_pink'
          ? ENV_ASSETS.tree_round_pink
          : tr.variant === 'small_green'
            ? ENV_ASSETS.tree_small_green
            : ENV_ASSETS.tree_round_green

      if (this.textures.exists(spec.textureKey)) {
        const shadowW = tr.variant === 'small_green' ? 54 : 84
        const shadowH = tr.variant === 'small_green' ? 24 : 36
        const shadowG = this.add.graphics().setDepth(Math.max(15, depth - 3))
        shadowG.fillStyle(0x3a2a1d, 0.16)
        shadowG.fillEllipse(x, y + 2, shadowW, shadowH)

        this.add
          .image(x, y, spec.textureKey)
          .setOrigin(spec.anchorX, spec.anchorY)
          .setDisplaySize(spec.displaySize, spec.displaySize)
          .setDepth(depth)
        continue
      }

      // Minimal vector fallback only if PNG fails to load
      const g = this.add.graphics().setDepth(depth)
      g.fillStyle(0x8d5b34, 1)
      g.fillRoundedRect(x - 7, y - 30, 14, 32, 4)
      g.fillStyle(tr.variant === 'round_pink' ? 0xf8bbd0 : 0x81c784, 1)
      g.fillCircle(x, y - 50, 26)
    }

    // 2. Official Batch 2 Wooden Benches (anchored by environment_manifest.json)
    const benchSpec = ENV_ASSETS.bench_wood
    for (const bn of VILLAGE_BENCHES) {
      const { x, y } = tileToIso(bn.tx, bn.ty)
      const depth = depthFromFoot(bn.tx, bn.ty, 0)
      if (this.textures.exists(benchSpec.textureKey)) {
        const shadowG = this.add.graphics().setDepth(Math.max(15, depth - 3))
        shadowG.fillStyle(0x3a2a1d, 0.14)
        shadowG.fillEllipse(x, y + 6, 56, 22)

        this.add
          .image(x, y, benchSpec.textureKey)
          .setOrigin(benchSpec.anchorX, benchSpec.anchorY)
          .setDisplaySize(benchSpec.displaySize, benchSpec.displaySize)
          .setFlipX(!!bn.flipX)
          .setDepth(depth)
      }
    }

    // 3. Standing Batch 2 Public Facilities & Natural Decor (streetlamps, notice board, signpost, fences, bushes, rocks)
    for (const prop of VILLAGE_DECOR_PROPS) {
      if (prop.groundLayer) continue
      const spec = ENV_ASSETS[prop.kind]
      if (!this.textures.exists(spec.textureKey)) continue
      const { x, y } = tileToIso(prop.tx, prop.ty)
      const depth = depthFromFoot(prop.tx, prop.ty, 0)
      const sz = Math.round(spec.displaySize * (prop.scale ?? 1))

      this.add
        .image(x, y, spec.textureKey)
        .setOrigin(spec.anchorX, spec.anchorY)
        .setDisplaySize(sz, sz)
        .setFlipX(!!prop.flipX)
        .setDepth(depth)
    }
  }

  /**
   * Organic, naturally clustered woodland groves wrapping the village perimeter & outer green pockets
   * (groups of 2-4 varied trees + tucked-in bushes, flowers & rocks — NEVER an evenly spaced tree wall!).
   */
  private drawPerimeterWoodlandLayer() {
    type GroveKind =
      | 'tree_round_green'
      | 'tree_round_pink'
      | 'tree_small_green'
      | 'bush_round'
      | 'rock_cluster'
      | 'flower_patch_pink'
      | 'flower_patch_white'
      | 'flower_patch_yellow'

    const items: Array<{ tx: number; ty: number; kind: GroveKind; scale?: number }> = []

    const addGrove = (cx: number, cy: number, seed: number, pinkBias = false) => {
      const mainTree: GroveKind = pinkBias ? 'tree_round_pink' : 'tree_round_green'
      const subTree: GroveKind = pinkBias ? 'tree_small_green' : 'tree_round_pink'
      items.push({ tx: cx, ty: cy, kind: mainTree, scale: 1.02 + this.seededRand(seed) * 0.16 })
      items.push({
        tx: cx + (this.seededRand(seed + 1) - 0.5) * 1.9,
        ty: cy + (this.seededRand(seed + 2) - 0.5) * 1.6,
        kind: this.seededRand(seed + 3) > 0.45 ? 'tree_small_green' : subTree,
        scale: 0.9 + this.seededRand(seed + 4) * 0.16,
      })
      items.push({
        tx: cx + (this.seededRand(seed + 5) - 0.5) * 2.2,
        ty: cy + 0.7 + this.seededRand(seed + 6) * 0.7,
        kind: 'bush_round',
        scale: 0.95 + this.seededRand(seed + 7) * 0.2,
      })
      if (this.seededRand(seed + 8) > 0.45) {
        const fls: GroveKind[] = ['flower_patch_pink', 'flower_patch_yellow', 'flower_patch_white', 'rock_cluster']
        items.push({
          tx: cx + (this.seededRand(seed + 9) - 0.5) * 2.1,
          ty: cy + 1.0 + this.seededRand(seed + 10) * 0.6,
          kind: fls[Math.floor(this.seededRand(seed + 11) * fls.length)],
          scale: 0.92,
        })
      }
    }

    // Natural clustered groves around all 4 outer sides + corner forest pockets (skipping stream & N/S trails)
    const groveCenters: Array<[number, number, boolean]> = [
      // North & NW residential woodland
      [2.2, 1.4, true],
      [6.4, 1.1, false],
      [10.0, 1.5, true],
      [15.6, 1.4, false],
      // NE meadow woodland
      [21.6, 1.2, false],
      [25.6, 1.8, true],
      [27.4, 5.6, false],
      // East woodland edge
      [27.2, 10.6, true],
      [27.6, 15.2, false],
      [27.2, 19.6, false],
      [26.6, 24.4, true],
      // South forest transition
      [22.4, 26.8, false],
      [15.4, 26.9, true],
      [9.8, 26.8, false],
      [5.4, 26.4, true],
      [2.0, 24.4, false],
      // West woodland edge
      [1.0, 19.8, true],
      [0.8, 14.6, false],
      [1.0, 8.8, true],
      // Secondary outer depth layer (softly dissolves into distant forest)
      [4.2, -0.6, false],
      [23.8, -0.5, true],
      [29.0, 12.8, false],
      [-1.0, 11.8, false],
      [11.2, 28.6, false],
      [24.0, 28.4, false],
    ]

    groveCenters.forEach(([gx, gy, pink], idx) => addGrove(gx, gy, idx * 29 + 11, pink))

    for (const item of items) {
      const spec = ENV_ASSETS[item.kind]
      if (!this.textures.exists(spec.textureKey)) continue
      const { x, y } = tileToIso(item.tx, item.ty)
      const isGround = item.kind.startsWith('flower_patch_')
      const depth = isGround ? 18 : depthFromFoot(item.tx, item.ty, 0)
      const sz = Math.round(spec.displaySize * (item.scale ?? 1))

      this.add
        .image(x, y, spec.textureKey)
        .setOrigin(spec.anchorX, spec.anchorY)
        .setDisplaySize(sz, sz)
        .setDepth(depth)
    }
  }

  private createPlayer() {
    const pos = tileToIso(this.playerTx, this.playerTy)
    this.playerActor = new IllustrationActor({
      scene: this,
      x: pos.x,
      y: pos.y,
      characterId: this.bridge.playerCharId,
      isPlayer: true,
      animController: this.animController,
    })
    this.playerActor.container.setDepth(depthFromFoot(this.playerTx, this.playerTy, 10))
  }

  private rebuildNpcs() {
    for (const n of this.npcs) n.actor.destroy()
    this.npcs = []
    const spawnedIds = new Set<string>()
    for (const def of VILLAGE_NPCS) {
      if (def.id === this.bridge.playerCharId) continue
      if (spawnedIds.has(def.id)) continue
      spawnedIds.add(def.id)

      // Special NPCs (like Kabutomushi) pick a safe natural meadow waypoint on entry
      const startIdx = def.isSpecialNpc ? Math.floor(Math.random() * def.waypoints.length) : 0
      const startWp = def.waypoints[startIdx]
      const pos = tileToIso(startWp.tx, startWp.ty)
      const actor = new IllustrationActor({
        scene: this,
        x: pos.x,
        y: pos.y,
        characterId: def.id,
        isPlayer: false,
        animController: this.animController,
      })
      actor.container.setDepth(depthFromFoot(startWp.tx, startWp.ty, 5))

      this.npcs.push({
        def,
        tx: startWp.tx,
        ty: startWp.ty,
        wpIndex: (startIdx + 1) % def.waypoints.length,
        waitTimer: def.restMinSec * 0.5 + Math.random() * def.restMaxSec,
        isMoving: false,
        mood: null,
        moodTimer: 0,
        reactTimer: 0,
        lastEncounterAt: 0,
        actor,
      })
    }
  }

  private drawTapMarker(tx: number, ty: number) {
    this.tapMarker.clear()
    const { x, y } = tileToIso(tx, ty)
    this.tapMarker.lineStyle(2.5, 0xffd54f, 0.95)
    this.tapMarker.strokeEllipse(x, y, 36, 18)
  }

  update(_time: number, deltaMs: number) {
    const dt = Math.min(0.05, deltaMs / 1000)

    this.waterPhase += dt * 1.6
    this.drawRiverShimmer()

    if (!this.bridge.paused) {
      this.updatePlayer(dt)
      this.updateNpcs(dt)
      this.updateProximityTriggers()
    } else {
      this.playerActor.setAction('interact')
      this.playerActor.tick(dt)
    }

    this.syncOverlayLabels()
  }

  /** Projects all world anchors to exact CSS pixel positions for Retina-sharp HTML labels. */
  private syncOverlayLabels() {
    const cb = this.bridge.onSyncLabels
    if (!cb) return
    const cam = this.cameras.main
    const wv = cam.worldView
    const zoom = cam.zoom
    const cw = this.scale.width
    const ch = this.scale.height
    const out: WorldLabelPos[] = []

    const push = (id: string, wx: number, wy: number, extraScreenLift = 0, mood?: string) => {
      const sx = (wx - wv.x) * zoom
      const sy = (wy - wv.y) * zoom - extraScreenLift
      const visible = sx >= -110 && sx <= cw + 110 && sy >= -60 && sy <= ch + 60
      out.push({ id, sx, sy, visible, mood })
    }

    // 1. Player nameplate
    push(
      'player',
      this.playerActor.container.x,
      this.playerActor.container.y - this.playerActor.getHeadOffsetPx(),
    )

    // 2. NPC nameplates (with anti-overlap lift against player & other NPCs + optional mood bubble)
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i]
      const distPlayer = Math.hypot(this.playerTx - npc.tx, this.playerTy - npc.ty)
      let lift = distPlayer < 1.35 ? 24 : 0
      for (let j = 0; j < i; j++) {
        const other = this.npcs[j]
        if (Math.hypot(other.tx - npc.tx, other.ty - npc.ty) < 1.25) {
          lift += 22
          break
        }
      }
      push(
        `npc_${npc.def.id}`,
        npc.actor.container.x,
        npc.actor.container.y - npc.actor.getHeadOffsetPx(),
        lift,
        npc.mood ?? '',
      )
    }

    // 3. 6 Building signplates
    for (const b of this.buildingLabelAnchors) {
      push(b.id, b.wx, b.wy)
    }

    // 4. Future expansion signposts
    for (const s of this.signpostLabelAnchors) {
      push(s.id, s.wx, s.wy)
    }

    cb(out)
  }

  private drawRiverShimmer() {
    this.waterOverlay.clear()
    for (let ty = -2; ty < MAP_ROWS + 2; ty += 2.0) {
      const gy = Math.floor(ty)
      if (gy >= 0 && gy < MAP_ROWS && TERRAIN_GRID[gy][17] !== 'water') continue
      const cx = this.streamCenterTx(ty)
      const { x, y } = tileToIso(cx, ty + 0.4)
      const drift = Math.sin(this.waterPhase + ty * 0.85) * 6

      // Gentle hand-drawn wavy water shimmer curve
      this.waterOverlay.lineStyle(2.0, 0xffffff, 0.42)
      this.waterOverlay.beginPath()
      this.waterOverlay.moveTo(x - 16 + drift, y - 4)
      this.waterOverlay.lineTo(x - 6 + drift, y - 6)
      this.waterOverlay.lineTo(x + 4 + drift, y - 1)
      this.waterOverlay.lineTo(x + 15 + drift, y - 3)
      this.waterOverlay.strokePath()

      // Soft secondary water highlight sparkle
      this.waterOverlay.fillStyle(0xffffff, 0.5)
      this.waterOverlay.fillEllipse(x - 7 - drift * 0.5, y + 7, 7, 3)
    }
  }

  private updatePlayer(dt: number) {
    let sx = this.bridge.joystick.x
    let sy = this.bridge.joystick.y

    if (this.keys) {
      if (this.keys.A.isDown || this.keys.LEFT.isDown) sx -= 1
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) sx += 1
      if (this.keys.W.isDown || this.keys.UP.isDown) sy -= 1
      if (this.keys.S.isDown || this.keys.DOWN.isDown) sy += 1
    }

    const speedTilesPerSec = 4.6
    let vtx = 0
    let vty = 0

    if (Math.hypot(sx, sy) > 0.08) {
      if (this.cameraMode === 'free') this.setCameraMode('follow')
      if (this.tapTarget) {
        this.tapTarget = null
        this.tapMarker.clear()
      }
      const v = screenInputToTileVelocity(sx, sy)
      vtx = v.tx * speedTilesPerSec
      vty = v.ty * speedTilesPerSec
    } else if (this.tapTarget) {
      const dx = this.tapTarget.tx - this.playerTx
      const dy = this.tapTarget.ty - this.playerTy
      const dist = Math.hypot(dx, dy)
      const arriveRadius = this.tapTarget.pendingNpcId ? 1.45 : 0.25
      if (dist <= arriveRadius) {
        const finished = this.tapTarget
        this.tapTarget = null
        this.tapMarker.clear()
        if (finished.pendingNpcId) {
          const hitNpc = this.npcs.find((n) => n.def.id === finished.pendingNpcId)
          if (hitNpc) this.bridge.onRequestChatNpc?.(hitNpc.def)
        } else if (finished.pendingLandmarkId) {
          const hitLm = VILLAGE_LANDMARKS.find((l) => l.id === finished.pendingLandmarkId)
          if (hitLm) this.bridge.onRequestEnterLandmark?.(hitLm)
        }
      } else {
        vtx = (dx / dist) * speedTilesPerSec
        vty = (dy / dist) * speedTilesPerSec
      }
    }

    if (Math.hypot(vtx, vty) > 0.01) {
      const nextTx = this.playerTx + vtx * dt
      const nextTy = this.playerTy + vty * dt

      let moved = false
      if (!isPositionBlocked(nextTx, this.playerTy, 0.34)) {
        this.playerTx = nextTx
        moved = true
      }
      if (!isPositionBlocked(this.playerTx, nextTy, 0.34)) {
        this.playerTy = nextTy
        moved = true
      }

      if (!moved && this.tapTarget) {
        this.tapTarget = null
        this.tapMarker.clear()
      }

      this.playerActor.applyTileVelocity(moved ? vtx : 0, moved ? vty : 0)
      const pos = tileToIso(this.playerTx, this.playerTy)
      this.playerActor.container.setPosition(pos.x, pos.y)
      this.playerActor.container.setDepth(depthFromFoot(this.playerTx, this.playerTy, 10))
      this.bridge.onPlayerTileChange?.(this.playerTx, this.playerTy)
    } else {
      this.playerActor.applyTileVelocity(0, 0)
    }

    this.playerActor.tick(dt)
  }

  private updateNpcs(dt: number) {
    const now = performance.now()
    let activeMovers = this.npcs.filter((n) => n.isMoving).length

    for (const npc of this.npcs) {
      if (npc.moodTimer > 0) {
        npc.moodTimer -= dt
        if (npc.moodTimer <= 0) npc.mood = null
      }
      if (npc.reactTimer > 0) {
        npc.reactTimer -= dt
      }

      // Pause autonomous NPC strolling until this character's official 4-direction
      // Walking Sprite Sheet is ready (`sheetReady: true`). NPCs remain standing calmly
      // at their home spot and are still clickable/greetable by the player.
      if (!npc.actor.isUsingSpriteSheet()) {
        npc.isMoving = false
        npc.mood = null
        npc.actor.setAction('idle')
        npc.actor.tick(dt)
        continue
      }

      const distToPlayer = Math.hypot(this.playerTx - npc.tx, this.playerTy - npc.ty)

      // Spontaneous road encounter with per-NPC + global cooldown (pure social interaction, 0 rewards)
      if (
        distToPlayer < 2.35 &&
        now - npc.lastEncounterAt > NPC_ENCOUNTER_COOLDOWN_MS &&
        now - this.lastGlobalEncounterAt > GLOBAL_ENCOUNTER_COOLDOWN_MS
      ) {
        npc.lastEncounterAt = now
        if (Math.random() <= npc.def.encounterChance) {
          this.lastGlobalEncounterAt = now
          npc.reactTimer = 2.0
          npc.isMoving = false
          npc.waitTimer = Math.max(npc.waitTimer, 1.8)
          const screenDx = (this.playerTx - npc.tx) - (this.playerTy - npc.ty)
          if (Math.abs(screenDx) > 0.05) npc.actor.setFacingLeft(screenDx < 0)
          const line = npc.def.encounterLines[Math.floor(Math.random() * npc.def.encounterLines.length)]
          this.bridge.onEncounter?.(npc.def, line)
        }
      }

      if (npc.reactTimer > 0 || distToPlayer < 1.6) {
        npc.isMoving = false
        npc.actor.setAction(npc.reactTimer > 0 ? npc.def.encounterReaction : 'wave')
        npc.actor.tick(dt)
        continue
      }

      if (npc.waitTimer > 0) {
        npc.isMoving = false
        npc.waitTimer -= dt
        npc.actor.setAction('idle')
        npc.actor.tick(dt)
        continue
      }

      // Cap simultaneously walking NPCs for smooth mobile 60 FPS
      if (!npc.isMoving && activeMovers >= MAX_MOVING_NPCS) {
        npc.waitTimer = 0.8 + Math.random() * 1.2
        npc.actor.setAction('idle')
        npc.actor.tick(dt)
        continue
      }

      const target = npc.def.waypoints[npc.wpIndex]
      const dx = target.tx - npc.tx
      const dy = target.ty - npc.ty
      const dist = Math.hypot(dx, dy)

      if (dist < 0.22) {
        npc.isMoving = false
        // Pick next waypoint or occasionally wander to a random waypoint in their zone
        if (Math.random() < 0.35 && npc.def.waypoints.length > 2) {
          npc.wpIndex = Math.floor(Math.random() * npc.def.waypoints.length)
        } else {
          npc.wpIndex = (npc.wpIndex + 1) % npc.def.waypoints.length
        }
        const span = Math.max(0.5, npc.def.restMaxSec - npc.def.restMinSec)
        npc.waitTimer = npc.def.restMinSec + Math.random() * span
        // Occasionally display a light daily mood bubble while resting
        if (Math.random() < 0.55 && npc.def.moodBubbles.length > 0) {
          npc.mood = npc.def.moodBubbles[Math.floor(Math.random() * npc.def.moodBubbles.length)]
          npc.moodTimer = Math.min(npc.waitTimer, 2.5 + Math.random() * 1.6)
        }
        npc.actor.setAction('idle')
        npc.actor.tick(dt)
        continue
      }

      if (!npc.isMoving) {
        npc.isMoving = true
        activeMovers += 1
      }
      npc.mood = null

      const step = npc.def.speed * dt
      const nx = npc.tx + (dx / dist) * step
      const ny = npc.ty + (dy / dist) * step

      let moved = false
      if (!isPositionBlocked(nx, npc.ty, 0.32)) {
        npc.tx = nx
        moved = true
      }
      if (!isPositionBlocked(npc.tx, ny, 0.32)) {
        npc.ty = ny
        moved = true
      }

      if (moved) {
        npc.actor.applyTileVelocity(dx, dy)
        const pos = tileToIso(npc.tx, npc.ty)
        npc.actor.container.setPosition(pos.x, pos.y)
        npc.actor.container.setDepth(depthFromFoot(npc.tx, npc.ty, 5))
      } else {
        npc.isMoving = false
        npc.wpIndex = (npc.wpIndex + 1) % npc.def.waypoints.length
        npc.waitTimer = 1.2
        npc.actor.applyTileVelocity(0, 0)
      }
      npc.actor.tick(dt)
    }
  }

  private updateProximityTriggers() {
    const lm = findNearbyLandmark(this.playerTx, this.playerTy)
    const lmId = lm?.id ?? null
    if (lmId !== this.lastLandmarkId) {
      this.lastLandmarkId = lmId
      this.bridge.onNearbyLandmark(lm)
    }

    let nearestNpc: VillageNpcDef | null = null
    let bestDist = 1.85
    for (const npc of this.npcs) {
      const d = Math.hypot(this.playerTx - npc.tx, this.playerTy - npc.ty)
      if (d < bestDist) {
        bestDist = d
        nearestNpc = npc.def
      }
    }
    const npcId = nearestNpc?.id ?? null
    if (npcId !== this.lastNpcId) {
      this.lastNpcId = npcId
      this.bridge.onNearbyNpc(nearestNpc)
    }
  }
}
