import type Phaser from 'phaser'
import {
  EXPLORE_CHAR_ANIMS,
  EXPLORE_ROW_SPECS,
  EXPLORE_SHEET_GRID,
  getAnimKey,
  type CardinalDir,
  type ExploreActorId,
  type MoveAnimKind,
} from './exploreAnimMeta'

/**
 * Shared Phaser 4-direction Walking Sprite Sheet animation controller.
 * Used identically by:
 *   1. Player's active 2.5D village avatar (exploreAvatarId)
 *   2. All village NPCs
 *   3. Future remote multiplayer players (by CharacterId)
 *
 * Strictly separated from daily/ contextual illustrations:
 * - When a character's verified 512x1024 Walking Sprite Sheet is ready (`sheetReady: true`),
 *   loads it lazily on demand and registers all 8 directional clips (4 idle + 4 walk).
 * - While a character's sprite sheet is not yet ready (`sheetReady: false`), provides a clean
 *   neutral standing placeholder texture (NEVER falls back to daily/ contextual illustrations).
 */
export class ExploreAnimationController {
  private scene: Phaser.Scene
  private registered = new Set<ExploreActorId>()
  private loading = new Set<ExploreActorId>()
  private failed = new Set<ExploreActorId>()

  constructor(scene: Phaser.Scene) {
    this.scene = scene
  }

  public getPlaceholderTextureKey(id: ExploreActorId): string {
    return `explore_placeholder_${id}`
  }

  /**
   * Generates a clean, neutral hand-drawn standing placeholder standee (128x128 transparent Canvas)
   * with the character's soft pastel palette and zero contextual props (no books/pillows/food).
   */
  public ensurePlaceholderTexture(id: ExploreActorId): string {
    const key = this.getPlaceholderTextureKey(id)
    if (this.scene.textures.exists(key)) return key

    const cfg = EXPLORE_CHAR_ANIMS[id]
    const tex = this.scene.textures.createCanvas(key, 128, 128)
    if (!tex) return key

    const ctx = tex.getContext()
    ctx.clearRect(0, 0, 128, 128)

    const outline = '#5C4D44'
    const bodyFill = cfg.placeholderColor
    const accentFill = cfg.placeholderAccent

    // Subtle wooden standee base (signals neutral standing placeholder clearly)
    ctx.fillStyle = '#E8D5C0'
    ctx.strokeStyle = outline
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.ellipse(64, 114, 28, 9, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Two simple neutral standing feet
    ctx.fillStyle = bodyFill
    ctx.beginPath()
    ctx.ellipse(52, 107, 9, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(76, 107, 9, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Neutral rounded torso (pastel explorer standee, no props)
    ctx.fillStyle = bodyFill
    ctx.beginPath()
    ctx.roundRect(42, 66, 44, 42, 20)
    ctx.fill()
    ctx.stroke()

    // Soft pastel collar / scarf accent identifying character theme neutrally
    ctx.fillStyle = accentFill
    ctx.beginPath()
    ctx.roundRect(44, 67, 40, 13, 6.5)
    ctx.fill()
    ctx.stroke()

    // Small neutral explorer badge dot in center of collar
    ctx.fillStyle = '#FFFDF6'
    ctx.beginPath()
    ctx.arc(64, 73.5, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Neutral round head (plain standee silhouette, no contextual expression/props)
    ctx.fillStyle = bodyFill
    ctx.beginPath()
    ctx.arc(64, 46, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Calm neutral eyes (two small dots) & tiny gentle smile
    ctx.fillStyle = outline
    ctx.beginPath()
    ctx.arc(55, 46, 2.8, 0, Math.PI * 2)
    ctx.arc(73, 46, 2.8, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = outline
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(64, 51, 4.2, 0.15 * Math.PI, 0.85 * Math.PI)
    ctx.stroke()

    // Soft pastel cheeks
    ctx.fillStyle = accentFill
    ctx.globalAlpha = 0.55
    ctx.beginPath()
    ctx.ellipse(49, 51, 4.5, 2.8, 0, 0, Math.PI * 2)
    ctx.ellipse(79, 51, 4.5, 2.8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1

    tex.refresh()
    return key
  }

  /** Pre-creates neutral standing placeholder textures for all 9 actors (zero network requests). */
  public ensureAllPlaceholders() {
    for (const id of Object.keys(EXPLORE_CHAR_ANIMS) as ExploreActorId[]) {
      this.ensurePlaceholderTexture(id)
    }
  }

  /** Pre-queues any sprite sheets marked ready in metadata (prioritizing player avatar first). */
  public preloadReadySheets(priorityCharId: ExploreActorId) {
    const ordered: ExploreActorId[] = [
      priorityCharId,
      ...(Object.keys(EXPLORE_CHAR_ANIMS) as ExploreActorId[]).filter((id) => id !== priorityCharId),
    ]
    for (const id of ordered) {
      const cfg = EXPLORE_CHAR_ANIMS[id]
      if (!cfg.sheetReady || this.failed.has(id)) continue
      if (this.scene.textures.exists(cfg.textureKey)) continue
      this.scene.load.spritesheet(cfg.textureKey, cfg.sheetUrl, {
        frameWidth: EXPLORE_SHEET_GRID.frameWidth,
        frameHeight: EXPLORE_SHEET_GRID.frameHeight,
      })
    }
    this.scene.load.on('loaderror', (file: { key?: string; url?: string }) => {
      for (const id of Object.keys(EXPLORE_CHAR_ANIMS) as ExploreActorId[]) {
        const cfg = EXPLORE_CHAR_ANIMS[id]
        if (file?.key === cfg.textureKey) {
          this.failed.add(id)
          console.warn(`[ExploreAnimationController] Failed to load sprite sheet for ${id}: ${cfg.sheetUrl}`)
        }
      }
    })
  }

  /** Dynamically loads a single actor's sprite sheet at runtime (e.g., on hot avatar switch). */
  public ensureSheetLoaded(id: ExploreActorId, onLoaded?: () => void) {
    const cfg = EXPLORE_CHAR_ANIMS[id]
    if (!cfg.sheetReady || this.failed.has(id)) return
    if (this.scene.textures.exists(cfg.textureKey)) {
      this.registerAnimations(id)
      onLoaded?.()
      return
    }
    if (this.loading.has(id)) return
    this.loading.add(id)

    this.scene.load.spritesheet(cfg.textureKey, cfg.sheetUrl, {
      frameWidth: EXPLORE_SHEET_GRID.frameWidth,
      frameHeight: EXPLORE_SHEET_GRID.frameHeight,
    })
    this.scene.load.once(`filecomplete-spritesheet-${cfg.textureKey}`, () => {
      this.loading.delete(id)
      this.registerAnimations(id)
      onLoaded?.()
    })
    this.scene.load.once('loaderror', (file: { key?: string }) => {
      if (file?.key === cfg.textureKey) {
        this.loading.delete(id)
        this.failed.add(id)
        console.warn(`[ExploreAnimationController] Runtime sprite sheet load failed for ${id}: ${cfg.sheetUrl}`)
      }
    })
    this.scene.load.start()
  }

  /** Registers all 8 directional animations (idle_down/up/left/right + walk_down/up/left/right) for a loaded sheet. */
  public registerAnimations(id: ExploreActorId): boolean {
    const cfg = EXPLORE_CHAR_ANIMS[id]
    if (!this.scene.textures.exists(cfg.textureKey)) return false
    if (this.registered.has(id)) return true

    for (const row of EXPLORE_ROW_SPECS) {
      const key = getAnimKey(id, row.kind, row.dir)
      if (this.scene.anims.exists(key)) continue
      this.scene.anims.create({
        key,
        frames: this.scene.anims.generateFrameNumbers(cfg.textureKey, {
          start: row.startFrame,
          end: row.startFrame + row.frameCount - 1,
        }),
        frameRate: row.kind === 'idle' ? cfg.idleFps : cfg.walkFps,
        repeat: row.repeat,
      })
    }
    this.registered.add(id)
    return true
  }

  /** Registers animations for all actors whose sprite sheets are already in the texture cache. */
  public registerAllLoaded() {
    for (const id of Object.keys(EXPLORE_CHAR_ANIMS) as ExploreActorId[]) {
      if (EXPLORE_CHAR_ANIMS[id].sheetReady) {
        this.registerAnimations(id)
      }
    }
  }

  public hasSpriteSheet(id: ExploreActorId): boolean {
    const cfg = EXPLORE_CHAR_ANIMS[id]
    return cfg.sheetReady && !this.failed.has(id) && this.scene.textures.exists(cfg.textureKey) && this.registerAnimations(id)
  }

  public playOnSprite(
    sprite: Phaser.GameObjects.Sprite,
    id: ExploreActorId,
    kind: MoveAnimKind,
    dir: CardinalDir,
  ) {
    if (!this.hasSpriteSheet(id)) return
    const key = getAnimKey(id, kind, dir)
    if (sprite.anims.currentAnim?.key !== key) {
      sprite.play(key, true)
    }
  }
}
