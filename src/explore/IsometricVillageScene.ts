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

export interface ExploreBridge {
  playerCharId: CharacterId
  playerNickname: string
  spawnTile: { tx: number; ty: number }
  joystick: { x: number; y: number }
  paused: boolean
  onNearbyLandmark: (lm: LandmarkDef | null) => void
  onNearbyNpc: (npc: VillageNpcDef | null) => void
  onPlayerTileChange?: (tx: number, ty: number) => void
  onMovedEnough?: () => void
  onReady?: () => void
  /** Bound by scene so React UI buttons can control camera cleanly */
  zoomBy?: (delta: number) => void
  recenter?: () => void
  getZoom?: () => number
}

interface NpcRuntime {
  def: VillageNpcDef
  tx: number
  ty: number
  wpIndex: number
  waitTimer: number
  bobPhase: number
  container: Phaser.GameObjects.Container
  sprite: Phaser.GameObjects.Image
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
  private playerContainer!: Phaser.GameObjects.Container
  private playerSprite!: Phaser.GameObjects.Image
  private playerBob = 0
  private movedDist = 0
  private movedNotified = false

  private tapTarget: { tx: number; ty: number } | null = null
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

  private lastLandmarkId: string | null = null
  private lastNpcId: string | null = null
  private lastZoom = 0.92

  constructor(bridge: ExploreBridge) {
    super({ key: 'IsometricVillageScene' })
    this.bridge = bridge
    this.playerTx = bridge.spawnTile.tx
    this.playerTy = bridge.spawnTile.ty
  }

  preload() {
    // Load player's daily character sprite + all active NPC sprites on demand
    const playerKey = `char_${this.bridge.playerCharId}`
    if (!this.textures.exists(playerKey)) {
      this.load.image(playerKey, DAILY_CHAR_IMG[this.bridge.playerCharId])
    }
    for (const npc of VILLAGE_NPCS) {
      if (npc.id === this.bridge.playerCharId) continue
      const k = `npc_${npc.id}`
      if (!this.textures.exists(k)) {
        this.load.image(k, npc.spriteUrl)
      }
    }
  }

  create() {
    this.cameras.main.setBackgroundColor('#a6d89a')
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT)

    // Layer 1 & 2: Ground, Roads, Plaza, River & Wooden Bridges
    this.drawTerrainLayer()
    this.waterOverlay = this.add.graphics().setDepth(12)

    // Layer 3: Ground Decorations (non-blocking flowers, entrance mats, future signposts)
    this.drawGroundDecorLayer()

    // Layer 4: 6 Official 2.5D Isometric Buildings, 12 Trees & 3 Benches (foot-anchor depth sorted)
    this.drawBuildingsLayer()
    this.drawTreesAndBenchesLayer()

    // Tap-to-walk target ring
    this.tapMarker = this.add.graphics().setDepth(25)

    // Layer 5: Player + Autonomous NPCs
    this.createPlayer()
    this.createNpcs()

    // Input: WASD + Arrows + Tap-to-Walk on canvas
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

    // Tap ground to auto-walk (reserved tap-to-walk feature)
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.bridge.paused) return
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
      const tile = isoToTile(worldPt.x, worldPt.y)
      if (!isPositionBlocked(tile.tx, tile.ty, 0.34)) {
        this.tapTarget = { tx: tile.tx, ty: tile.ty }
        this.drawTapMarker(tile.tx, tile.ty)
      }
    })

    // Camera smooth follow & responsive initial zoom
    const initialZoom = this.scale.width < 430 ? 0.86 : 0.96
    this.lastZoom = initialZoom
    this.cameras.main.setZoom(initialZoom)
    this.cameras.main.startFollow(this.playerContainer, true, 0.12, 0.12)
    this.cameras.main.centerOn(this.playerContainer.x, this.playerContainer.y)

    // Bind camera control helpers for React HUD
    this.bridge.zoomBy = (delta: number) => {
      const next = Phaser.Math.Clamp(Number((this.lastZoom + delta).toFixed(2)), 0.58, 1.45)
      this.lastZoom = next
      this.cameras.main.zoomTo(next, 180, 'Sine.easeOut')
    }
    this.bridge.recenter = () => {
      this.cameras.main.startFollow(this.playerContainer, true, 0.14, 0.14)
      this.cameras.main.pan(this.playerContainer.x, this.playerContainer.y, 200, 'Sine.easeOut')
    }
    this.bridge.getZoom = () => this.lastZoom

    this.bridge.onReady?.()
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

        // Wooden bridge plank lines
        if (type === 'bridge') {
          g.lineStyle(2, 0x8d5b34, 0.75)
          g.beginPath()
          g.moveTo(x - TILE_W * 0.28, y - TILE_H * 0.22)
          g.lineTo(x + TILE_W * 0.28, y + TILE_H * 0.22)
          g.strokePath()
          // Subtle rail posts
          g.fillStyle(0x7c4d28, 1)
          g.fillCircle(x, y - TILE_H * 0.36, 3.5)
          g.fillCircle(x, y + TILE_H * 0.36, 3.5)
        }
      }
    }

    // Central plaza cozy decorative stone circle
    const plazaCenter = tileToIso(13.5, 14.5)
    g.lineStyle(3, 0xd8c3a5, 0.9)
    g.strokeEllipse(plazaCenter.x, plazaCenter.y, 180, 90)
  }

  private drawGroundDecorLayer() {
    const g = this.add.graphics().setDepth(20)

    // Non-blocking decorative wildflowers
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

    // Entrance glowing trigger pads for all 6 landmarks
    for (const lm of VILLAGE_LANDMARKS) {
      const { x, y } = tileToIso(lm.entrance.tx, lm.entrance.ty)
      g.fillStyle(0xffe082, 0.35)
      g.lineStyle(2, 0xd98a2b, 0.8)
      g.fillEllipse(x, y, 54, 28)
      g.strokeEllipse(x, y, 54, 28)
    }

    // Future expansion signposts
    for (const sign of FUTURE_SIGNPOSTS) {
      const { x, y } = tileToIso(sign.tx, sign.ty)
      g.fillStyle(0x8d5b34, 1)
      g.fillRect(x - 3, y - 28, 6, 28)
      g.fillStyle(0xfff3d6, 1)
      g.lineStyle(2, 0x6b4e3d, 1)
      g.fillRoundedRect(x - 56, y - 48, 112, 22, 8)
      g.strokeRoundedRect(x - 56, y - 48, 112, 22, 8)
      this.add
        .text(x, y - 37, sign.label, {
          fontFamily: '"Zen Maru Gothic", "Noto Sans TC", sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#5C4D44',
        })
        .setOrigin(0.5)
        .setDepth(depthFromFoot(sign.tx, sign.ty, 5))
    }
  }

  /** Renders 6 placeholder 2.5D extruded isometric buildings sorted by front-ground anchor */
  private drawBuildingsLayer() {
    for (const lm of VILLAGE_LANDMARKS) {
      const { tx0, ty0, tx1, ty1 } = lm.footprint
      const pTop = tileToIso(tx0, ty0)
      const pRight = tileToIso(tx1, ty0)
      const pBottom = tileToIso(tx1, ty1)
      const pLeft = tileToIso(tx0, ty1)

      const wallH = 66
      const roofPeakH = 44
      const center = {
        x: (pTop.x + pBottom.x) / 2,
        y: (pTop.y + pBottom.y) / 2,
      }

      const depth = depthFromFoot(lm.depthAnchor.tx, lm.depthAnchor.ty, 0)
      const g = this.add.graphics().setDepth(depth)

      // Soft ground shadow
      g.fillStyle(0x3a2a1d, 0.16)
      g.fillEllipse(center.x, pBottom.y - 6, (pRight.x - pLeft.x) * 0.92, (pBottom.y - pTop.y) * 0.88)

      // Left front wall (pLeft -> pBottom)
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

      // Right front wall (pBottom -> pRight), slightly shaded for 2.5D depth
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

      // Warm doorway on front-left wall
      const doorX = (pLeft.x + pBottom.x) / 2
      const doorY = (pLeft.y + pBottom.y) / 2
      g.fillStyle(0x7c5338, 1)
      g.fillRoundedRect(doorX - 14, doorY - 36, 28, 36, { tl: 12, tr: 12, bl: 0, br: 0 })
      g.strokeRoundedRect(doorX - 14, doorY - 36, 28, 36, { tl: 12, tr: 12, bl: 0, br: 0 })

      // Cozy lit window on right wall
      const winX = (pBottom.x + pRight.x) / 2
      const winY = (pBottom.y + pRight.y) / 2 - 28
      g.fillStyle(0xfff59d, 1)
      g.fillRoundedRect(winX - 13, winY - 12, 26, 22, 5)
      g.strokeRoundedRect(winX - 13, winY - 12, 26, 22, 5)

      // 2.5D Pitched Isometric Roof (4 faces meeting at peak)
      const peakX = center.x
      const peakY = center.y - wallH - roofPeakH

      // Back-left & back-right roof eaves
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

      // Floating Landmark Signplate (clearly labeled prototype)
      const signBg = this.add.graphics().setDepth(depth + 6)
      signBg.fillStyle(0xfffdf6, 0.95)
      signBg.lineStyle(2, 0x6b4e3d, 1)
      signBg.fillRoundedRect(peakX - 58, peakY - 34, 116, 26, 13)
      signBg.strokeRoundedRect(peakX - 58, peakY - 34, 116, 26, 13)

      this.add
        .text(peakX, peakY - 21, `${lm.badge} ${lm.name}`, {
          fontFamily: '"Zen Maru Gothic", "Noto Sans TC", sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#4A3728',
        })
        .setOrigin(0.5)
        .setDepth(depth + 7)
    }
  }

  private drawTreesAndBenchesLayer() {
    for (const tr of VILLAGE_TREES) {
      const { x, y } = tileToIso(tr.tx, tr.ty)
      const depth = depthFromFoot(tr.tx, tr.ty, 0)
      const g = this.add.graphics().setDepth(depth)

      // Shadow
      g.fillStyle(0x3a2a1d, 0.18)
      g.fillEllipse(x, y + 2, 46, 20)

      // Trunk (matches ground collision circle!)
      g.fillStyle(0x8d5b34, 1)
      g.lineStyle(2, 0x5c3a21, 1)
      g.fillRoundedRect(x - 7, y - 30, 14, 32, 4)
      g.strokeRoundedRect(x - 7, y - 30, 14, 32, 4)

      // Foliage canopy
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
    this.playerContainer = this.add.container(pos.x, pos.y)

    const shadow = this.add.ellipse(0, 2, 44, 18, 0x3a2a1d, 0.28)
    this.playerSprite = this.add
      .image(0, 4, `char_${this.bridge.playerCharId}`)
      .setOrigin(0.5, 0.92)
      .setDisplaySize(66, 66)

    const tag = this.add
      .text(0, -68, `${this.bridge.playerNickname} (你)`, {
        fontFamily: '"Zen Maru Gothic", "Noto Sans TC", sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#4A3728',
        backgroundColor: '#FFFDF6',
        padding: { left: 6, right: 6, top: 2, bottom: 2 },
      })
      .setOrigin(0.5)

    this.playerContainer.add([shadow, this.playerSprite, tag])
    this.playerContainer.setDepth(depthFromFoot(this.playerTx, this.playerTy, 10))
  }

  private createNpcs() {
    this.npcs = []
    for (const def of VILLAGE_NPCS) {
      // Never spawn a duplicate NPC of the player's currently active exploration character!
      if (def.id === this.bridge.playerCharId) continue
      const startWp = def.waypoints[0]
      const pos = tileToIso(startWp.tx, startWp.ty)
      const container = this.add.container(pos.x, pos.y)

      const shadow = this.add.ellipse(0, 2, 40, 16, 0x3a2a1d, 0.24)
      const sprite = this.add
        .image(0, 4, `npc_${def.id}`)
        .setOrigin(0.5, 0.92)
        .setDisplaySize(60, 60)

      const label = this.add
        .text(0, -60, def.name, {
          fontFamily: '"Zen Maru Gothic", "Noto Sans TC", sans-serif',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#5C4D44',
          backgroundColor: '#FFF8E9',
          padding: { left: 5, right: 5, top: 1, bottom: 1 },
        })
        .setOrigin(0.5)

      container.add([shadow, sprite, label])
      container.setDepth(depthFromFoot(startWp.tx, startWp.ty, 5))

      this.npcs.push({
        def,
        tx: startWp.tx,
        ty: startWp.ty,
        wpIndex: 1 % def.waypoints.length,
        waitTimer: 0.6 + Math.random() * 1.8,
        bobPhase: Math.random() * Math.PI * 2,
        container,
        sprite,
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

    // Subtle river shimmer animation
    this.waterPhase += dt * 1.6
    this.drawRiverShimmer()

    // Always update autonomous NPCs softly unless paused
    if (!this.bridge.paused) {
      this.updatePlayer(dt)
      this.updateNpcs(dt)
      this.updateProximityTriggers()
    }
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
    // 1. Gather keyboard + virtual joystick screen-space vector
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
      // Manual input cancels tap-to-walk immediately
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
      if (dist < 0.18) {
        this.tapTarget = null
        this.tapMarker.clear()
      } else {
        vtx = (dx / dist) * speedTilesPerSec
        vty = (dy / dist) * speedTilesPerSec
      }
    }

    if (Math.hypot(vtx, vty) > 0.01) {
      const nextTx = this.playerTx + vtx * dt
      const nextTy = this.playerTy + vty * dt

      // Axis-separated sliding collision so player glides smoothly along walls & riverbanks
      let moved = false
      if (!isPositionBlocked(nextTx, this.playerTy, 0.34)) {
        this.movedDist += Math.abs(nextTx - this.playerTx)
        this.playerTx = nextTx
        moved = true
      }
      if (!isPositionBlocked(this.playerTx, nextTy, 0.34)) {
        this.movedDist += Math.abs(nextTy - this.playerTy)
        this.playerTy = nextTy
        moved = true
      }

      if (!moved && this.tapTarget) {
        this.tapTarget = null
        this.tapMarker.clear()
      }

      // Face left/right cleanly in screen-space
      const screenDx = vtx - vty
      if (Math.abs(screenDx) > 0.15) {
        this.playerSprite.setFlipX(screenDx < 0)
      }

      // Cute frame-rate independent walking bounce
      this.playerBob += dt * 13
      this.playerSprite.setY(4 - Math.abs(Math.sin(this.playerBob)) * 6)

      const pos = tileToIso(this.playerTx, this.playerTy)
      this.playerContainer.setPosition(pos.x, pos.y)
      this.playerContainer.setDepth(depthFromFoot(this.playerTx, this.playerTy, 10))
      this.bridge.onPlayerTileChange?.(this.playerTx, this.playerTy)

      if (!this.movedNotified && this.movedDist >= 1.2) {
        this.movedNotified = true
        this.bridge.onMovedEnough?.()
      }
    } else {
      this.playerSprite.setY(4)
    }
  }

  private updateNpcs(dt: number) {
    for (const npc of this.npcs) {
      if (npc.waitTimer > 0) {
        npc.waitTimer -= dt
        npc.sprite.setY(4)
        continue
      }
      const target = npc.def.waypoints[npc.wpIndex]
      const dx = target.tx - npc.tx
      const dy = target.ty - npc.ty
      const dist = Math.hypot(dx, dy)

      if (dist < 0.2) {
        npc.wpIndex = (npc.wpIndex + 1) % npc.def.waypoints.length
        npc.waitTimer = 1.4 + Math.random() * 2.2
        npc.sprite.setY(4)
        continue
      }

      const step = npc.def.speed * dt
      const nx = npc.tx + (dx / dist) * step
      const ny = npc.ty + (dy / dist) * step

      if (!isPositionBlocked(nx, ny, 0.32)) {
        npc.tx = nx
        npc.ty = ny
        const screenDx = dx - dy
        if (Math.abs(screenDx) > 0.05) npc.sprite.setFlipX(screenDx < 0)
        npc.bobPhase += dt * 9
        npc.sprite.setY(4 - Math.abs(Math.sin(npc.bobPhase)) * 4)
        const pos = tileToIso(npc.tx, npc.ty)
        npc.container.setPosition(pos.x, pos.y)
        npc.container.setDepth(depthFromFoot(npc.tx, npc.ty, 5))
      } else {
        // Advance waypoint if blocked
        npc.wpIndex = (npc.wpIndex + 1) % npc.def.waypoints.length
        npc.waitTimer = 1.0
      }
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
    let bestDist = 1.75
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
