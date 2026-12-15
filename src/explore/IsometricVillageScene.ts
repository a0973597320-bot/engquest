import Phaser from 'phaser'
import type { CharacterId } from '../types'
import {
  MAP_COLS,
  MAP_ROWS,
  TILE_H,
  TILE_W,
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
  PATH_TILE_DISPLAY_SIZE,
  resolveRoadTileSprite,
} from './villageEnvAssets'
import { VILLAGE_NPCS, type NpcMoodIcon, type VillageNpcDef } from './npcData'
import { IllustrationActor } from './IllustrationActor'
import { ExploreAnimationController } from './ExploreAnimationController'

export type CameraMode = 'follow' | 'free'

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

    // Initial responsive camera zoom & smooth follow
    const initialZoom = this.scale.width < 430 ? 0.88 : 0.98
    this.lastZoom = initialZoom
    this.cameras.main.setZoom(initialZoom)
    this.cameras.main.startFollow(this.playerActor.container, true, 0.12, 0.12)
    this.cameras.main.centerOn(this.playerActor.container.x, this.playerActor.container.y)
    this.setCameraMode('follow')

    // Bind camera & avatar control helpers for React HUD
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

  private isRoadLikeTile(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return false
    const t = TERRAIN_GRID[ty][tx]
    return t === 'road' || t === 'bridge' || t === 'plaza'
  }

  /** Smooth deterministic pseudo-random helper for organic grass tufts & meadow details */
  private seededRand(seed: number): number {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
    return x - Math.floor(x)
  }

  /** Gentle S-curve stream centerline strictly aligned with the tx=17..18 water collision corridor */
  private streamCenterTx(ty: number): number {
    return 18.0 + Math.sin(ty * 0.42) * 0.14
  }

  private drawTerrainLayer() {
    const g = this.add.graphics().setDepth(0)
    const hasPathTextures = this.textures.exists(ENV_ASSETS.path_crossroad.textureKey)

    // 1. Continuous soft outer woodland & rolling hillside backdrop (eliminates raw diamond cut-off!)
    g.fillStyle(0xa8d48e, 1)
    g.fillRect(-500, -400, WORLD_WIDTH + 1000, WORLD_HEIGHT + 800)

    // Soft outer pastel hill silhouettes framing the valley
    g.fillStyle(0x9bc880, 0.55)
    g.fillEllipse(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.5, WORLD_WIDTH * 1.02, WORLD_HEIGHT * 0.94)
    g.fillStyle(0xb9e29c, 1)
    g.fillEllipse(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.49, WORLD_WIDTH * 0.88, WORLD_HEIGHT * 0.82)

    // 2. Soft watercolor-like meadow zones (zero grid lines!)
    const meadowBlobs: Array<{ tx: number; ty: number; rx: number; ry: number; color: number; alpha: number }> = [
      // Warm sunlit residential meadow (Chiikawa home & Hachiware cave)
      { tx: 8.5, ty: 7.5, rx: 520, ry: 270, color: 0xc9eeab, alpha: 0.65 },
      // Bright weeding meadow in northeast
      { tx: 22.8, ty: 7.2, rx: 500, ry: 260, color: 0xd2f3b5, alpha: 0.72 },
      // Soft central village lawn
      { tx: 13.5, ty: 14.5, rx: 640, ry: 330, color: 0xc4ea9f, alpha: 0.55 },
      // Warm commercial east lawn (Ramen & Food Spring)
      { tx: 22.2, ty: 16.8, rx: 520, ry: 280, color: 0xc8edaa, alpha: 0.55 },
      // Soft west shop lawn
      { tx: 7.8, ty: 17.5, rx: 460, ry: 240, color: 0xc2e7a1, alpha: 0.55 },
      // Gentle southern forest shade
      { tx: 14.0, ty: 24.5, rx: 780, ry: 260, color: 0xa2cf89, alpha: 0.52 },
      // Gentle northern woodland shade
      { tx: 13.5, ty: 2.5, rx: 720, ry: 220, color: 0xa7d38d, alpha: 0.48 },
    ]
    for (const b of meadowBlobs) {
      const p = tileToIso(b.tx, b.ty)
      g.fillStyle(b.color, b.alpha)
      g.fillEllipse(p.x, p.y, b.rx * 2, b.ry * 2)
    }

    // 3. Delicate storybook grass tufts & tiny wildflower speckles across open grass (organic, zero grid!)
    for (let i = 0; i < 150; i++) {
      const tx = 1.5 + this.seededRand(i * 3 + 1) * (MAP_COLS - 3)
      const ty = 1.5 + this.seededRand(i * 3 + 2) * (MAP_ROWS - 3)
      const gx = Math.floor(tx)
      const gy = Math.floor(ty)
      const t = TERRAIN_GRID[gy]?.[gx]
      if (t !== 'grass' && t !== 'meadow' && t !== 'forest_floor') continue
      const p = tileToIso(tx, ty)

      // Tiny soft v-shaped hand-drawn grass tuft
      g.lineStyle(1.8, 0x86b66f, 0.58)
      g.beginPath()
      g.moveTo(p.x - 4, p.y - 3)
      g.lineTo(p.x - 1, p.y + 2)
      g.lineTo(p.x + 2, p.y - 4)
      g.strokePath()

      // Occasional tiny pastel wildflower dot
      if (i % 4 === 0) {
        const flowerColors = [0xf9c8d9, 0xfff3a8, 0xffffff, 0xcce8ff]
        g.fillStyle(flowerColors[i % flowerColors.length], 0.85)
        g.fillCircle(p.x + 6, p.y - 1, 2.6)
      }
    }

    // 4. Organic rounded storybook Central Plaza (replaces harsh square plaza grid!)
    this.drawOrganicPlaza(g)

    // 5. Seamless Batch 2 hand-drawn cream cobblestone roads (depth 5, smoothly blended into grass)
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        if (TERRAIN_GRID[ty][tx] !== 'road') continue
        const { x, y } = tileToIso(tx + 0.5, ty + 0.5)
        if (hasPathTextures) {
          const nw = this.isRoadLikeTile(tx - 1, ty)
          const ne = this.isRoadLikeTile(tx, ty - 1)
          const se = this.isRoadLikeTile(tx + 1, ty)
          const sw = this.isRoadLikeTile(tx, ty + 1)
          const picked = resolveRoadTileSprite(nw, ne, se, sw)
          this.add
            .image(x, y, picked.textureKey)
            .setOrigin(0.5, 0.5)
            .setDisplaySize(PATH_TILE_DISPLAY_SIZE, PATH_TILE_DISPLAY_SIZE)
            .setFlip(picked.flipX, picked.flipY)
            .setAlpha(0.97)
            .setDepth(5)
        } else {
          g.fillStyle(0xf4e3c3, 0.92)
          g.fillEllipse(x, y, TILE_W * 0.95, TILE_H * 0.95)
        }
      }
    }
  }

  /** Soft rounded cream-pebble storybook plaza with organic irregular flagstones (zero square tile grid!) */
  private drawOrganicPlaza(g: Phaser.GameObjects.Graphics) {
    const c = tileToIso(13.5, 14.5)

    // Soft grassy-sand blend halo
    g.fillStyle(0xd8e0b2, 0.72)
    g.fillEllipse(c.x, c.y, 670, 336)

    // Warm cream storybook terrace base
    g.fillStyle(0xf6ecd8, 0.98)
    g.lineStyle(2.5, 0xd8c19e, 0.75)
    g.fillEllipse(c.x, c.y, 616, 308)
    g.strokeEllipse(c.x, c.y, 616, 308)

    // Irregular soft pastel flagstones & cobbles scattered organically inside the plaza
    const stoneColors = [0xefe1c4, 0xfaf3e4, 0xe8d7b8, 0xf3e7cf]
    for (let i = 0; i < 42; i++) {
      const ang = this.seededRand(i * 7 + 11) * Math.PI * 2
      const rad = 0.14 + Math.sqrt(this.seededRand(i * 7 + 13)) * 0.76
      const sx = c.x + Math.cos(ang) * 265 * rad
      const sy = c.y + Math.sin(ang) * 130 * rad
      const sw = 28 + this.seededRand(i * 7 + 17) * 34
      const sh = sw * (0.44 + this.seededRand(i * 7 + 19) * 0.14)
      g.fillStyle(stoneColors[i % stoneColors.length], 0.72)
      g.lineStyle(1.2, 0xd6bfa0, 0.45)
      g.fillEllipse(sx, sy, sw, sh)
      g.strokeEllipse(sx, sy, sw, sh)
    }

    // Subtle decorative smooth pebble ring at the plaza heart
    g.lineStyle(2.2, 0xd9c2a2, 0.65)
    g.strokeEllipse(c.x, c.y, 176, 88)
    g.fillStyle(0xfaf4e8, 0.65)
    g.fillEllipse(c.x, c.y, 166, 82)
  }

  /** Soft winding hand-painted Chiikawa stream with layered banks, shallow rim, ripples & reeds */
  private drawStreamLayer() {
    const g = this.add.graphics().setDepth(8)
    const samples: number[] = []
    for (let ty = -24; ty <= MAP_ROWS + 24; ty += 0.5) {
      samples.push(ty)
    }

    const drawBand = (halfWidthTiles: number, fill: number, alpha: number, stroke?: number, strokeW = 0) => {
      const leftPts: Array<{ x: number; y: number }> = []
      const rightPts: Array<{ x: number; y: number }> = []
      for (const ty of samples) {
        const cx = this.streamCenterTx(ty)
        const wobble = Math.sin(ty * 0.95) * 0.08
        leftPts.push(tileToIso(cx - halfWidthTiles + wobble, ty))
        rightPts.push(tileToIso(cx + halfWidthTiles - wobble * 0.7, ty))
      }
      g.fillStyle(fill, alpha)
      g.beginPath()
      g.moveTo(leftPts[0].x, leftPts[0].y)
      for (let i = 1; i < leftPts.length; i++) g.lineTo(leftPts[i].x, leftPts[i].y)
      for (let i = rightPts.length - 1; i >= 0; i--) g.lineTo(rightPts[i].x, rightPts[i].y)
      g.closePath()
      g.fillPath()
      if (stroke !== undefined && strokeW > 0) {
        g.lineStyle(strokeW, stroke, 0.55)
        g.strokePath()
      }
    }

    // 1. Soft grassy-sand outer bank transition
    drawBand(1.42, 0xd7dfb7, 0.78)
    // 2. Warm creamy pebbled shore
    drawBand(1.18, 0xeadac0, 0.92, 0xcab393, 2)
    // 3. Shallow pastel turquoise water edge
    drawBand(0.98, 0xb2e3f7, 0.98)
    // 4. Dreamy sky-blue stream water
    drawBand(0.84, 0x86cdf0, 1)
    // 5. Gentle deeper center current
    drawBand(0.42, 0x70bce6, 0.55)

    // Delicate hand-drawn shore pebbles & riverside reeds along both banks (skip bridge tiles)
    const bridgeTys = [9, 13, 14, 19, 20]
    for (let ty = 1; ty < MAP_ROWS - 1; ty += 1.4) {
      if (bridgeTys.some((bt) => Math.abs(ty - (bt + 0.5)) < 1.1)) continue
      const cx = this.streamCenterTx(ty)
      for (const side of [-1.22, 1.22]) {
        const p = tileToIso(cx + side, ty)
        g.fillStyle(0xd9ccb8, 0.85)
        g.lineStyle(1.2, 0x9b8873, 0.55)
        g.fillEllipse(p.x, p.y, 11, 6)
        g.strokeEllipse(p.x, p.y, 11, 6)

        if (Math.floor(ty * 2) % 2 === 0) {
          g.lineStyle(2, 0x74aa63, 0.72)
          g.beginPath()
          g.moveTo(p.x + 5, p.y + 1)
          g.lineTo(p.x + 3, p.y - 8)
          g.moveTo(p.x + 8, p.y + 1)
          g.lineTo(p.x + 11, p.y - 7)
          g.strokePath()
        }
      }
    }
  }

  /** Storybook hand-drawn arched wooden footbridges with planks, rounded posts & soft road ramps */
  private drawBridgesLayer() {
    const bridges: Array<{ ty0: number; ty1: number }> = [
      { ty0: 9.05, ty1: 9.95 },
      { ty0: 13.08, ty1: 14.92 },
      { ty0: 19.08, ty1: 20.92 },
    ]

    for (const br of bridges) {
      const midTy = (br.ty0 + br.ty1) / 2
      const cx = this.streamCenterTx(midTy)
      const txLeft = cx - 1.38
      const txRight = cx + 1.38

      const backG = this.add.graphics().setDepth(14)
      const pTL = tileToIso(txLeft, br.ty0)
      const pTR = tileToIso(txRight, br.ty0)
      const pBR = tileToIso(txRight, br.ty1)
      const pBL = tileToIso(txLeft, br.ty1)

      // 1. Soft water shadow cast below bridge deck
      backG.fillStyle(0x3a5f78, 0.24)
      backG.beginPath()
      backG.moveTo(pTL.x, pTL.y + 11)
      backG.lineTo(pTR.x, pTR.y + 11)
      backG.lineTo(pBR.x, pBR.y + 13)
      backG.lineTo(pBL.x, pBL.y + 13)
      backG.closePath()
      backG.fillPath()

      // 2. Soft sandy-cream ramp pads blending bridge ends smoothly into cobblestone roads
      const leftPad = tileToIso(txLeft - 0.15, midTy)
      const rightPad = tileToIso(txRight + 0.15, midTy)
      const padH = (br.ty1 - br.ty0) * 34 + 14
      backG.fillStyle(0xebd9bc, 0.9)
      backG.fillEllipse(leftPad.x, leftPad.y, 44, padH)
      backG.fillEllipse(rightPad.x, rightPad.y, 44, padH)

      // 3. Individual slightly-arched honey-wood planks with warm-brown hand-drawn outlines
      const plankCount = 9
      for (let i = 0; i < plankCount; i++) {
        const t0 = i / plankCount
        const t1 = (i + 1) / plankCount
        const tMid = (t0 + t1) / 2
        const arch0 = Math.sin(t0 * Math.PI) * 9
        const arch1 = Math.sin(t1 * Math.PI) * 9

        const x0 = txLeft + (txRight - txLeft) * t0
        const x1 = txLeft + (txRight - txLeft) * t1

        const a = tileToIso(x0, br.ty0)
        const b = tileToIso(x1, br.ty0)
        const c = tileToIso(x1, br.ty1)
        const d = tileToIso(x0, br.ty1)

        // Subtle wooden side thickness on front edge
        backG.fillStyle(0xa97243, 1)
        backG.beginPath()
        backG.moveTo(d.x, d.y - arch0)
        backG.lineTo(c.x, c.y - arch1)
        backG.lineTo(c.x, c.y - arch1 + 7)
        backG.lineTo(d.x, d.y - arch0 + 7)
        backG.closePath()
        backG.fillPath()

        // Top plank face
        const plankColor = i % 2 === 0 ? 0xdda870 : 0xd39b62
        backG.fillStyle(plankColor, 1)
        backG.lineStyle(1.8, 0x6b4e3d, 0.85)
        backG.beginPath()
        backG.moveTo(a.x, a.y - arch0)
        backG.lineTo(b.x, b.y - arch1)
        backG.lineTo(c.x, c.y - arch1)
        backG.lineTo(d.x, d.y - arch0)
        backG.closePath()
        backG.fillPath()
        backG.strokePath()

        // Cute tiny wood nail dots on edges
        if (i % 2 === 0) {
          const nailTop = tileToIso(txLeft + (txRight - txLeft) * tMid, br.ty0 + 0.14)
          const nailBot = tileToIso(txLeft + (txRight - txLeft) * tMid, br.ty1 - 0.14)
          const archM = Math.sin(tMid * Math.PI) * 9
          backG.fillStyle(0x6b4e3d, 0.65)
          backG.fillCircle(nailTop.x, nailTop.y - archM, 1.8)
          backG.fillCircle(nailBot.x, nailBot.y - archM, 1.8)
        }
      }

      // 4. Cute arched wooden handrail & round-topped posts on the back edge (behind crossing characters)
      const railPosts = [0.06, 0.36, 0.64, 0.94]
      const backTopPts: Array<{ x: number; y: number }> = []
      for (const f of railPosts) {
        const px = txLeft + (txRight - txLeft) * f
        const arch = Math.sin(f * Math.PI) * 9
        const base = tileToIso(px, br.ty0)
        const topY = base.y - arch - 20
        backTopPts.push({ x: base.x, y: topY })

        backG.fillStyle(0xb97f4c, 1)
        backG.lineStyle(2, 0x6b4e3d, 0.9)
        backG.fillRoundedRect(base.x - 4, topY, 8, 22, 4)
        backG.strokeRoundedRect(base.x - 4, topY, 8, 22, 4)
        backG.fillStyle(0xe3b17c, 1)
        backG.fillCircle(base.x, topY, 4.5)
        backG.strokeCircle(base.x, topY, 4.5)
      }
      // Connecting curved wooden top rail
      backG.lineStyle(4.5, 0x6b4e3d, 0.9)
      backG.beginPath()
      backG.moveTo(backTopPts[0].x, backTopPts[0].y + 4)
      for (let i = 1; i < backTopPts.length; i++) backG.lineTo(backTopPts[i].x, backTopPts[i].y + 4)
      backG.strokePath()
      backG.lineStyle(2.5, 0xdba56e, 1)
      backG.beginPath()
      backG.moveTo(backTopPts[0].x, backTopPts[0].y + 4)
      for (let i = 1; i < backTopPts.length; i++) backG.lineTo(backTopPts[i].x, backTopPts[i].y + 4)
      backG.strokePath()

      // 5. Low front corner wooden bollards (depth-sorted cleanly on front edge so characters walk behind them)
      const frontG = this.add.graphics().setDepth(depthFromFoot(cx, br.ty1, 2))
      for (const f of [0.06, 0.94]) {
        const px = txLeft + (txRight - txLeft) * f
        const base = tileToIso(px, br.ty1)
        frontG.fillStyle(0xb97f4c, 1)
        frontG.lineStyle(2, 0x6b4e3d, 0.9)
        frontG.fillRoundedRect(base.x - 4, base.y - 16, 8, 18, 4)
        frontG.strokeRoundedRect(base.x - 4, base.y - 16, 8, 18, 4)
        frontG.fillStyle(0xe3b17c, 1)
        frontG.fillCircle(base.x, base.y - 16, 4.5)
        frontG.strokeCircle(base.x, base.y - 16, 4.5)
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
        // Subtle soft ground contact shadow under the building (depth below building & actors)
        const shadowG = this.add.graphics().setDepth(Math.max(15, depth - 5))
        shadowG.fillStyle(0x3a2a1d, 0.14)
        shadowG.fillEllipse(
          center.x,
          pBottom.y - 10,
          (pRight.x - pLeft.x) * 0.78,
          (pBottom.y - pTop.y) * 0.72,
        )

        // Official 1024x1024 transparent PNG building anchored strictly by buildings_manifest.json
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
   * Natural storybook perimeter belt wrapping all 4 edges of the village outside the walkable bounds
   * (trees, flowering bushes, garden rocks & soft hills so players never see a cut-off map void).
   */
  private drawPerimeterWoodlandLayer() {
    const borderTrees: Array<{ tx: number; ty: number; kind: 'tree_round_green' | 'tree_round_pink' | 'tree_small_green' | 'bush_round' }> = []

    // North & South outer woodland edges (skip stream corridor tx=16.5..19.5 & main N/S trails tx=11.5..14.5)
    for (let tx = 1.0; tx <= 27.0; tx += 2.6) {
      if ((tx > 11.4 && tx < 14.6) || (tx > 16.4 && tx < 19.6)) continue
      const jitterN = (this.seededRand(tx * 11) - 0.5) * 0.7
      const jitterS = (this.seededRand(tx * 17) - 0.5) * 0.7
      borderTrees.push({
        tx: tx + jitterN,
        ty: 0.7 + this.seededRand(tx * 5) * 0.7,
        kind: Math.floor(tx) % 5 === 0 ? 'tree_round_pink' : Math.floor(tx) % 3 === 0 ? 'tree_small_green' : 'tree_round_green',
      })
      borderTrees.push({
        tx: tx + jitterS,
        ty: 26.8 + this.seededRand(tx * 9) * 0.7,
        kind: Math.floor(tx) % 4 === 0 ? 'tree_round_pink' : Math.floor(tx) % 3 === 0 ? 'bush_round' : 'tree_round_green',
      })
    }

    // West & East outer woodland edges
    for (let ty = 2.0; ty <= 26.0; ty += 2.7) {
      const jitterW = (this.seededRand(ty * 13) - 0.5) * 0.6
      const jitterE = (this.seededRand(ty * 19) - 0.5) * 0.6
      borderTrees.push({
        tx: 0.6 + this.seededRand(ty * 7) * 0.7,
        ty: ty + jitterW,
        kind: Math.floor(ty) % 5 === 0 ? 'tree_round_pink' : Math.floor(ty) % 2 === 0 ? 'tree_round_green' : 'bush_round',
      })
      borderTrees.push({
        tx: 26.9 + this.seededRand(ty * 3) * 0.7,
        ty: ty + jitterE,
        kind: Math.floor(ty) % 4 === 0 ? 'tree_round_pink' : Math.floor(ty) % 3 === 0 ? 'tree_small_green' : 'tree_round_green',
      })
    }

    for (const item of borderTrees) {
      const spec = ENV_ASSETS[item.kind]
      if (!this.textures.exists(spec.textureKey)) continue
      const { x, y } = tileToIso(item.tx, item.ty)
      const depth = depthFromFoot(item.tx, item.ty, 0)
      const scale = item.kind === 'bush_round' ? 1.05 : 0.96 + this.seededRand(item.tx * 23 + item.ty) * 0.16
      const sz = Math.round(spec.displaySize * scale)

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
    for (let ty = -2; ty < MAP_ROWS + 2; ty += 2.2) {
      const gy = Math.floor(ty)
      if (gy >= 0 && gy < MAP_ROWS && TERRAIN_GRID[gy][17] !== 'water') continue
      const cx = this.streamCenterTx(ty)
      const { x, y } = tileToIso(cx, ty + 0.4)
      const drift = Math.sin(this.waterPhase + ty * 0.9) * 7

      // Soft curved white water ripple following the gentle stream current
      this.waterOverlay.lineStyle(2.2, 0xffffff, 0.48)
      this.waterOverlay.beginPath()
      this.waterOverlay.moveTo(x - 14 + drift, y - 5)
      this.waterOverlay.lineTo(x + drift, y - 1)
      this.waterOverlay.lineTo(x + 14 + drift, y + 4)
      this.waterOverlay.strokePath()

      // Tiny sparkling highlight dot
      this.waterOverlay.fillStyle(0xffffff, 0.55)
      this.waterOverlay.fillCircle(x - 8 - drift * 0.6, y + 6, 2.1)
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
