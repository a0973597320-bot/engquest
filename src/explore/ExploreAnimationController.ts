import type Phaser from 'phaser'
import type { CharacterId } from '../types'
import {
  EXPLORE_CHAR_ANIMS,
  EXPLORE_ROW_SPECS,
  EXPLORE_SHEET_GRID,
  getAnimKey,
  type CardinalDir,
  type MoveAnimKind,
} from './exploreAnimMeta'

/**
 * Shared Phaser 4-direction Walking Sprite Sheet animation controller.
 * Used identically by:
 *   1. Player's active 2.5D village avatar (exploreAvatarId)
 *   2. All autonomous village NPCs
 *   3. Future remote multiplayer players (by CharacterId)
 *
 * Loads sprite sheets lazily on demand, caches textures across re-entries,
 * registers all 8 directional clips (4 idle + 4 walk) per character,
 * and gracefully reports availability so missing sheets never cause 404s or broken sprites.
 */
export class ExploreAnimationController {
  private scene: Phaser.Scene
  private registered = new Set<CharacterId>()
  private loading = new Set<CharacterId>()
  private failed = new Set<CharacterId>()

  constructor(scene: Phaser.Scene) {
    this.scene = scene
  }

  /** Pre-queues any sprite sheets marked ready in metadata (prioritizing player avatar first). */
  public preloadReadySheets(priorityCharId: CharacterId) {
    const ordered: CharacterId[] = [
      priorityCharId,
      ...(Object.keys(EXPLORE_CHAR_ANIMS) as CharacterId[]).filter((id) => id !== priorityCharId),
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
  }

  /** Dynamically loads a single character's sprite sheet at runtime (e.g., on hot avatar switch). */
  public ensureSheetLoaded(id: CharacterId, onLoaded?: () => void) {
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
      }
    })
    this.scene.load.start()
  }

  /** Registers all 8 directional animations (idle_down/up/left/right + walk_down/up/left/right) for a loaded sheet. */
  public registerAnimations(id: CharacterId): boolean {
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

  /** Registers animations for all characters whose sprite sheets are already in the texture cache. */
  public registerAllLoaded() {
    for (const id of Object.keys(EXPLORE_CHAR_ANIMS) as CharacterId[]) {
      if (EXPLORE_CHAR_ANIMS[id].sheetReady) {
        this.registerAnimations(id)
      }
    }
  }

  public hasSpriteSheet(id: CharacterId): boolean {
    const cfg = EXPLORE_CHAR_ANIMS[id]
    return cfg.sheetReady && this.scene.textures.exists(cfg.textureKey) && this.registerAnimations(id)
  }

  public playOnSprite(
    sprite: Phaser.GameObjects.Sprite,
    id: CharacterId,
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
