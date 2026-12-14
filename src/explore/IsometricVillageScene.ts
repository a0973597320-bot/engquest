import Phaser from 'phaser'
import type { CharacterId } from '../types'
import { DAILY_CHAR_IMG } from '../utils/companionAssets'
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
  VILLAGE_FLOWERS,
  VILLAGE_LANDMARKS,
  VILLAGE_TREES,
  findNearbyLandmark,
  isPositionBlocked,
  type LandmarkDef,
  type TerrainType,
} from './villageMapData'
import { VILLAGE_NPCS, type VillageNpcDef } from './npcData'
import { IllustrationActor } from './IllustrationActor'

export type CameraMode = 'follow' | 'free'

export interface WorldLabelPos {
  id: string
  sx: number
  sy: number
  visible: boolean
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
  actor: IllustrationActor
}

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
    UP: Phaser.Input.Keyboard.Key
    DOWN: Phaser.Input.Keyboard.Key
    LEFT: Phaser.Input.Keyboard.Key
    RIGHT: Phaser.Input.Keyboard.Key
  }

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
    // Load all 8 official daily character transparent PNGs once (avoids duplicate downloads on avatar swap!)
    const allIds = Object.keys(DAILY_CHAR_IMG) as CharacterId[]
    for (const id of allIds) {
      const key = `char_${id}`
      if (!this.textures.exists(key)) {
        this.load.image(key, DAILY_CHAR_IMG[id])
      }
    }
  }

  create() {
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

    // Keyboard input (WASD + Arrow keys)
    if (this.input.keyboard) {
      this.keys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        UP: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        DOWN: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        LEFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        RIGHT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      }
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
      this.playerActor.updateTexture(`char_${charId}`, charId, true)
      this.playerActor.setAction('happy')
      this.time.delayedCall(650, () => this.playerActor.setAction('idle'))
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

  private drawTerrainLayer() {
    const g = this.add.graphics().setDepth(0)
    for (let ty = 0; ty < MAP_ROWS; ty++) {
      for (let tx = 0; tx < MAP_COLS; tx++) {
        const type = TERRAIN_GRID[ty][tx]
        const { x, y } = tileToIso(tx + 0.5, ty + 0.5)
        this.drawIsoDiamond(g, x, y, TERRAIN_FILL[type], TERRAIN_STROKE[type])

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

    for (const fl of VILLAGE_FLOWERS) {
      const { x, y } = tileToIso(fl.tx, fl.ty)
      g.fillStyle(0x66aa5e, 0.85)
      g.fillEllipse(x, y + 3, 14, 7)
      g.fillStyle(fl.color, 1)
      g.fillCircle(x - 4, y - 2, 4)
      g.fillCircle(x + 4, y - 1, 3.5)
      g.fillStyle(0xfff9c4, 1)
      g.fillCircle(x - 4, y - 2, 1.5)
    }

    for (const lm of VILLAGE_LANDMARKS) {
      const { x, y } = tileToIso(lm.entrance.tx, lm.entrance.ty)
      g.fillStyle(0xffe082, 0.38)
      g.lineStyle(2, 0xd98a2b, 0.85)
      g.fillEllipse(x, y, 56, 28)
      g.strokeEllipse(x, y, 56, 28)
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

      const wallH = 66
      const roofPeakH = 44
      const center = { x: (pTop.x + pBottom.x) / 2, y: (pTop.y + pBottom.y) / 2 }
      const depth = depthFromFoot(lm.depthAnchor.tx, lm.depthAnchor.ty, 0)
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

      const doorX = (pLeft.x + pBottom.x) / 2
      const doorY = (pLeft.y + pBottom.y) / 2
      g.fillStyle(0x7c5338, 1)
      g.fillRoundedRect(doorX - 14, doorY - 36, 28, 36, { tl: 12, tr: 12, bl: 0, br: 0 })
      g.strokeRoundedRect(doorX - 14, doorY - 36, 28, 36, { tl: 12, tr: 12, bl: 0, br: 0 })

      const winX = (pBottom.x + pRight.x) / 2
      const winY = (pBottom.y + pRight.y) / 2 - 28
      g.fillStyle(0xfff59d, 1)
      g.fillRoundedRect(winX - 13, winY - 12, 26, 22, 5)
      g.strokeRoundedRect(winX - 13, winY - 12, 26, 22, 5)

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

      // Record world anchor above roof peak for Retina-crisp HTML/CSS signplate overlay
      this.buildingLabelAnchors.push({ id: `lm_${lm.id}`, wx: peakX, wy: peakY - 14 })
    }
  }

  private drawTreesAndBenchesLayer() {
    for (const tr of VILLAGE_TREES) {
      const { x, y } = tileToIso(tr.tx, tr.ty)
      const depth = depthFromFoot(tr.tx, tr.ty, 0)
      const g = this.add.graphics().setDepth(depth)

      g.fillStyle(0x3a2a1d, 0.18)
      g.fillEllipse(x, y + 2, 46, 20)
      g.fillStyle(0x8d5b34, 1)
      g.lineStyle(2, 0x5c3a21, 1)
      g.fillRoundedRect(x - 7, y - 30, 14, 32, 4)
      g.strokeRoundedRect(x - 7, y - 30, 14, 32, 4)

      const canopyColor = tr.variant === 'sakura' ? 0xf8bbd0 : tr.variant === 'pine' ? 0x6ea86e : 0x81c784
      const canopyDark = Phaser.Display.Color.IntegerToColor(canopyColor).darken(10).color
      g.fillStyle(canopyDark, 1)
      g.fillCircle(x - 14, y - 42, 22)
      g.fillCircle(x + 14, y - 42, 22)
      g.fillStyle(canopyColor, 1)
      g.fillCircle(x, y - 54, 26)
      g.lineStyle(2, 0x5c4d44, 0.85)
      g.strokeCircle(x, y - 54, 26)
    }

    for (const bn of VILLAGE_BENCHES) {
      const { x, y } = tileToIso(bn.tx, bn.ty)
      const depth = depthFromFoot(bn.tx, bn.ty, 0)
      const g = this.add.graphics().setDepth(depth)
      g.fillStyle(0x3a2a1d, 0.18)
      g.fillEllipse(x, y + 3, 44, 16)
      g.fillStyle(0xc88d55, 1)
      g.lineStyle(2, 0x6b4e3d, 1)
      g.fillRoundedRect(x - 20, y - 16, 40, 12, 4)
      g.strokeRoundedRect(x - 20, y - 16, 40, 12, 4)
      g.fillStyle(0x8d5b34, 1)
      g.fillRect(x - 16, y - 4, 5, 8)
      g.fillRect(x + 11, y - 4, 5, 8)
    }
  }

  private createPlayer() {
    const pos = tileToIso(this.playerTx, this.playerTy)
    this.playerActor = new IllustrationActor({
      scene: this,
      x: pos.x,
      y: pos.y,
      textureKey: `char_${this.bridge.playerCharId}`,
      characterId: this.bridge.playerCharId,
      isPlayer: true,
    })
    this.playerActor.container.setDepth(depthFromFoot(this.playerTx, this.playerTy, 10))
  }

  private rebuildNpcs() {
    for (const n of this.npcs) n.actor.destroy()
    this.npcs = []
    for (const def of VILLAGE_NPCS) {
      if (def.id === this.bridge.playerCharId) continue
      const startWp = def.waypoints[0]
      const pos = tileToIso(startWp.tx, startWp.ty)
      const actor = new IllustrationActor({
        scene: this,
        x: pos.x,
        y: pos.y,
        textureKey: `char_${def.id}`,
        characterId: def.id,
        isPlayer: false,
      })
      actor.container.setDepth(depthFromFoot(startWp.tx, startWp.ty, 5))

      this.npcs.push({
        def,
        tx: startWp.tx,
        ty: startWp.ty,
        wpIndex: 1 % def.waypoints.length,
        waitTimer: 0.6 + Math.random() * 1.8,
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

    const push = (id: string, wx: number, wy: number, extraScreenLift = 0) => {
      const sx = (wx - wv.x) * zoom
      const sy = (wy - wv.y) * zoom - extraScreenLift
      const visible = sx >= -110 && sx <= cw + 110 && sy >= -60 && sy <= ch + 60
      out.push({ id, sx, sy, visible })
    }

    // 1. Player nameplate
    push(
      'player',
      this.playerActor.container.x,
      this.playerActor.container.y - this.playerActor.getHeadOffsetPx(),
    )

    // 2. NPC nameplates (with clean screen-space anti-overlap lift when close to player)
    for (const npc of this.npcs) {
      const dist = Math.hypot(this.playerTx - npc.tx, this.playerTy - npc.ty)
      const lift = dist < 1.35 ? 24 : 0
      push(
        `npc_${npc.def.id}`,
        npc.actor.container.x,
        npc.actor.container.y - npc.actor.getHeadOffsetPx(),
        lift,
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

      const screenDx = vtx - vty
      if (Math.abs(screenDx) > 0.15) {
        this.playerActor.setFacingLeft(screenDx < 0)
      }

      this.playerActor.setAction('walk')
      const pos = tileToIso(this.playerTx, this.playerTy)
      this.playerActor.container.setPosition(pos.x, pos.y)
      this.playerActor.container.setDepth(depthFromFoot(this.playerTx, this.playerTy, 10))
      this.bridge.onPlayerTileChange?.(this.playerTx, this.playerTy)
    } else {
      this.playerActor.setAction('idle')
    }

    this.playerActor.tick(dt)
  }

  private updateNpcs(dt: number) {
    for (const npc of this.npcs) {
      const distToPlayer = Math.hypot(this.playerTx - npc.tx, this.playerTy - npc.ty)

      if (distToPlayer < 1.6) {
        npc.actor.setAction('wave')
        npc.actor.tick(dt)
        continue
      }

      if (npc.waitTimer > 0) {
        npc.waitTimer -= dt
        npc.actor.setAction('idle')
        npc.actor.tick(dt)
        continue
      }

      const target = npc.def.waypoints[npc.wpIndex]
      const dx = target.tx - npc.tx
      const dy = target.ty - npc.ty
      const dist = Math.hypot(dx, dy)

      if (dist < 0.2) {
        npc.wpIndex = (npc.wpIndex + 1) % npc.def.waypoints.length
        npc.waitTimer = 1.4 + Math.random() * 2.2
        npc.actor.setAction('idle')
        npc.actor.tick(dt)
        continue
      }

      const step = npc.def.speed * dt
      const nx = npc.tx + (dx / dist) * step
      const ny = npc.ty + (dy / dist) * step

      if (!isPositionBlocked(nx, ny, 0.32)) {
        npc.tx = nx
        npc.ty = ny
        const screenDx = dx - dy
        if (Math.abs(screenDx) > 0.05) npc.actor.setFacingLeft(screenDx < 0)
        npc.actor.setAction('walk')
        const pos = tileToIso(npc.tx, npc.ty)
        npc.actor.container.setPosition(pos.x, pos.y)
        npc.actor.container.setDepth(depthFromFoot(npc.tx, npc.ty, 5))
      } else {
        npc.wpIndex = (npc.wpIndex + 1) % npc.def.waypoints.length
        npc.waitTimer = 1.0
        npc.actor.setAction('idle')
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
