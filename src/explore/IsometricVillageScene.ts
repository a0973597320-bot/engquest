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
  type TerrainType,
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

const TERRAIN_FILL: Record<TerrainType, number> = {
  grass: 0xbce3a5,
  meadow: 0xcbeeb3,
  forest_floor: 0x9ac68b,
  road: 0xf4e3c3,
  plaza: 0xf7efe0,
  water: 0x89cff0,
  bridge: 0xd4a373,
}

const TERRAIN_STROKE: Record<TerrainType, number> = {
  grass: 0xaad494,
  meadow: 0xb9df9e,
  forest_floor: 0x8ab57b,
  road: 0xe3cda5,
  plaza: 0xe2d5be,
  water: 0x73bce0,
  bridge: 0xa87648,
}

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
    this.cameras.main.setBackgroundColor('#a6d89a')
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT)

    // Layer 1 & 2: Ground, Roads, Plaza, River & Wooden Bridges
    this.drawTerrainLayer()
    this.waterOverlay = this.add.graphics().setDepth(12)

    // Layer 3: Ground Decorations (non-blocking flowers, entrance pads, future signposts)
    this.drawGroundDecorLayer()

    // Layer 4: 6 Official 2.5D Isometric Buildings, 12 Trees & 3 Benches (foot-anchor depth sorted)
    this.drawBuildingsLayer()
    this.drawTreesAndBenchesLayer()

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

  private drawIsoDiamond(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    fill: number,
    stroke: number,
    alpha = 1,
  ) {
    const hw = TILE_W / 2
    const hh = TILE_H / 2
    g.fillStyle(fill, alpha)
    g.lineStyle(1, stroke, 0.65)
    g.beginPath()
    g.moveTo(cx, cy - hh)
    g.lineTo(cx + hw, cy)
    g.lineTo(cx, cy + hh)
    g.lineTo(cx - hw, cy)
    g.closePath()
    g.fillPath()
    g.strokePath()
  }

  private isRoadLikeTile(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return false
    const t = TERRAIN_GRID[ty][tx]
    return t === 'road' || t === 'bridge' || t === 'plaza'
  }

  private drawTerrainLayer() {
    const g = this.add.graphics().setDepth(0)
    const hasPathTextures = this.textures.exists(ENV_ASSETS.path_crossroad.textureKey)

    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const type = TERRAIN_GRID[ty][tx]
        const { x, y } = tileToIso(tx + 0.5, ty + 0.5)
        // Draw base grass under road tiles so seamless path transparent margins blend cleanly
        const baseType = type === 'road' && hasPathTextures ? 'grass' : type
        this.drawIsoDiamond(g, x, y, TERRAIN_FILL[baseType], TERRAIN_STROKE[baseType])

        if (type === 'road' && hasPathTextures) {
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
            .setDepth(5)
        }

        if (type === 'bridge') {
          g.lineStyle(2, 0x8d5b34, 0.75)
          g.beginPath()
          g.moveTo(x - TILE_W * 0.28, y - TILE_H * 0.22)
          g.lineTo(x + TILE_W * 0.28, y + TILE_H * 0.22)
          g.strokePath()
          g.fillStyle(0x7c4d28, 1)
          g.fillCircle(x, y - TILE_H * 0.36, 3.5)
          g.fillCircle(x, y + TILE_H * 0.36, 3.5)
        }
      }
    }

    const plazaCenter = tileToIso(13.5, 14.5)
    g.lineStyle(3, 0xd8c3a5, 0.9)
    g.strokeEllipse(plazaCenter.x, plazaCenter.y, 180, 90)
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

    for (const lm of VILLAGE_LANDMARKS) {
      const { x, y } = tileToIso(lm.entrance.tx, lm.entrance.ty)
      g.fillStyle(0xffe082, 0.32)
      g.lineStyle(2, 0xd98a2b, 0.8)
      g.fillEllipse(x, y, 54, 26)
      g.strokeEllipse(x, y, 54, 26)
    }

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
    this.waterOverlay.lineStyle(2, 0xffffff, 0.42)
    for (let ty = 2; ty < MAP_ROWS - 2; ty += 3) {
      if (TERRAIN_GRID[ty][17] !== 'water') continue
      const { x, y } = tileToIso(17.9, ty + 0.5)
      const shift = Math.sin(this.waterPhase + ty) * 8
      this.waterOverlay.beginPath()
      this.waterOverlay.moveTo(x - 14 + shift, y)
      this.waterOverlay.lineTo(x + 14 + shift, y)
      this.waterOverlay.strokePath()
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
