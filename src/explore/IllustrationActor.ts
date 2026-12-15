import Phaser from 'phaser'
import { EXPLORE_CHAR_ANIMS, resolveCardinalDir, type CardinalDir, type ExploreActorId } from './exploreAnimMeta'
import type { ExploreAnimationController } from './ExploreAnimationController'

export type IllustrationAction = 'idle' | 'walk' | 'interact' | 'happy' | 'wave'

interface ActorOptions {
  scene: Phaser.Scene
  x: number
  y: number
  characterId: ExploreActorId
  isPlayer: boolean
  animController: ExploreAnimationController
}

/**
 * Shared 2.5D Village Character renderer for Player Avatar, NPCs, and future Remote Players.
 * Strictly separated from daily/ contextual illustrations:
 * - When a character's official 512x1024 4-direction Walking Sprite Sheet is ready (`sheetReady: true`),
 *   plays true idle_down/up/left/right & walk_down/up/left/right with zero flipX mirroring.
 * - While a character's sprite sheet is not yet ready (`sheetReady: false`), renders a calm,
 *   neutral standing placeholder standee with zero fake walking bounce or contextual props.
 */
export class IllustrationActor {
  public readonly container: Phaser.GameObjects.Container
  public readonly sprite: Phaser.GameObjects.Sprite
  public readonly shadow: Phaser.GameObjects.Ellipse

  private characterId: ExploreActorId
  private isPlayer: boolean
  private animController: ExploreAnimationController
  private usingSheet = false
  private dir: CardinalDir = 'down'
  private baseSize: number
  private action: IllustrationAction = 'idle'
  private reducedMotion: boolean

  constructor(opts: ActorOptions) {
    this.characterId = opts.characterId
    this.isPlayer = opts.isPlayer
    this.animController = opts.animController

    this.baseSize = opts.isPlayer ? 76 : 68
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    this.container = opts.scene.add.container(opts.x, opts.y)

    this.shadow = opts.scene.add.ellipse(
      0,
      3,
      opts.isPlayer ? 46 : 40,
      opts.isPlayer ? 18 : 15,
      0x3a2a1d,
      opts.isPlayer ? 0.26 : 0.22,
    )

    const hasSheet = opts.animController.hasSpriteSheet(opts.characterId)
    const cfg = EXPLORE_CHAR_ANIMS[opts.characterId]
    this.usingSheet = hasSheet

    const textureKey = hasSheet
      ? cfg.textureKey
      : opts.animController.ensurePlaceholderTexture(opts.characterId)

    this.sprite = opts.scene.add
      .sprite(0, 4, textureKey, 0)
      .setOrigin(cfg.originX, cfg.originY)
      .setDisplaySize(this.baseSize, this.baseSize)

    if (hasSheet) {
      opts.animController.playOnSprite(this.sprite, this.characterId, 'idle', this.dir)
    }

    this.container.add([this.shadow, this.sprite])
  }

  public getHeadOffsetPx(): number {
    return this.baseSize + 10
  }

  public getDirection(): CardinalDir {
    return this.dir
  }

  /** Restores exact facing direction (e.g., when returning from a facility back into the 2.5D village). */
  public setDirection(nextDir: CardinalDir) {
    this.dir = nextDir
    if (this.usingSheet) {
      this.sprite.setFlipX(false)
      this.animController.playOnSprite(this.sprite, this.characterId, 'idle', this.dir)
    }
  }

  public isUsingSpriteSheet(): boolean {
    return this.usingSheet
  }

  public setAction(next: IllustrationAction) {
    this.action = next
  }

  /**
   * Updates direction and idle/walk state from isometric tile velocity (vtx, vty)
   * with hysteresis so direction never flickers and stopping switches immediately to idle.
   */
  public applyTileVelocity(vtx: number, vty: number) {
    const res = resolveCardinalDir(vtx, vty, this.dir)
    this.dir = res.dir
    this.action = res.moving ? 'walk' : 'idle'

    if (this.usingSheet) {
      // True 4-direction sprite sheet: NEVER mirror left/right horizontally!
      this.sprite.setFlipX(false)
      this.animController.playOnSprite(this.sprite, this.characterId, res.moving ? 'walk' : 'idle', this.dir)
    } else {
      // Neutral placeholder: keep calm upright standing posture (no fake flip/walk illusion)
      this.sprite.setFlipX(false)
    }
  }

  public setFacingLeft(flipX: boolean) {
    if (this.usingSheet) {
      this.dir = flipX ? 'left' : 'right'
      this.animController.playOnSprite(
        this.sprite,
        this.characterId,
        this.action === 'walk' ? 'walk' : 'idle',
        this.dir,
      )
    }
  }

  /** Upgrades or switches character texture seamlessly (supports live hot-swap without restarting Phaser). */
  public updateCharacter(characterId: ExploreActorId) {
    this.characterId = characterId
    this.baseSize = this.isPlayer ? 76 : 68

    const hasSheet = this.animController.hasSpriteSheet(characterId)
    const cfg = EXPLORE_CHAR_ANIMS[characterId]
    this.usingSheet = hasSheet

    const textureKey = hasSheet
      ? cfg.textureKey
      : this.animController.ensurePlaceholderTexture(characterId)

    this.sprite.anims.stop()
    this.sprite
      .setTexture(textureKey, 0)
      .setOrigin(cfg.originX, cfg.originY)
      .setDisplaySize(this.baseSize, this.baseSize)
      .setFlipX(false)

    if (hasSheet) {
      this.animController.playOnSprite(
        this.sprite,
        characterId,
        this.action === 'walk' ? 'walk' : 'idle',
        this.dir,
      )
    }
  }

  public tick(_dt: number) {
    this.sprite.setY(4)
    this.sprite.setAngle(0)
    this.shadow.setScale(1, 1)

    // When true 4-direction sprite sheet is active, Phaser anims drive all frames cleanly
    if (this.usingSheet) {
      if (this.reducedMotion) {
        this.sprite.anims.pause()
      } else {
        this.animController.playOnSprite(
          this.sprite,
          this.characterId,
          this.action === 'walk' ? 'walk' : 'idle',
          this.dir,
        )
      }
    }
    // When using neutral placeholder (sheetReady: false), keep completely neutral standing pose
  }

  public destroy() {
    this.container.destroy(true)
  }
}
