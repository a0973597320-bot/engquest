import Phaser from 'phaser'
import type { CharacterId } from '../types'
import { getCharacterVisualScale } from '../utils/companionAssets'
import { EXPLORE_CHAR_ANIMS, resolveCardinalDir, type CardinalDir } from './exploreAnimMeta'
import type { ExploreAnimationController } from './ExploreAnimationController'

export type IllustrationAction = 'idle' | 'walk' | 'interact' | 'happy' | 'wave'

interface ActorOptions {
  scene: Phaser.Scene
  x: number
  y: number
  fallbackTextureKey: string
  characterId: CharacterId
  isPlayer: boolean
  animController?: ExploreAnimationController
}

/**
 * Shared 2.5D Village Character renderer for Player Avatar, NPCs, and future Remote Players.
 * - Uses true 4-direction Walking Sprite Sheet via ExploreAnimationController whenever ready
 *   (origin 0.5, 0.96 foot anchor; zero flipX distortion; true idle_down/up/left/right & walk_down/up/left/right).
 * - Safely falls back to verified static PNG without 404s until a character's sprite sheet PNG is provided.
 * - Keeps ground shadow & collision completely independent of sprite transparent margins.
 */
export class IllustrationActor {
  public readonly container: Phaser.GameObjects.Container
  public readonly sprite: Phaser.GameObjects.Sprite
  public readonly shadow: Phaser.GameObjects.Ellipse

  private characterId: CharacterId
  private isPlayer: boolean
  private animController?: ExploreAnimationController
  private usingSheet = false
  private dir: CardinalDir = 'down'
  private baseSize: number
  private phase = Math.random() * Math.PI * 2
  private action: IllustrationAction = 'idle'
  private reducedMotion: boolean

  constructor(opts: ActorOptions) {
    this.characterId = opts.characterId
    this.isPlayer = opts.isPlayer
    this.animController = opts.animController

    const scaleMult = getCharacterVisualScale(opts.characterId, 'daily')
    this.baseSize = Math.round((opts.isPlayer ? 78 : 70) * scaleMult)
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    this.container = opts.scene.add.container(opts.x, opts.y)

    this.shadow = opts.scene.add.ellipse(
      0,
      3,
      opts.isPlayer ? 48 : 42,
      opts.isPlayer ? 19 : 16,
      0x3a2a1d,
      opts.isPlayer ? 0.28 : 0.23,
    )

    const hasSheet = !!opts.animController?.hasSpriteSheet(opts.characterId)
    const cfg = EXPLORE_CHAR_ANIMS[opts.characterId]
    this.usingSheet = hasSheet

    this.sprite = opts.scene.add
      .sprite(0, 4, hasSheet ? cfg.textureKey : opts.fallbackTextureKey, 0)
      .setOrigin(hasSheet ? cfg.originX : 0.5, hasSheet ? cfg.originY : 0.92)
      .setDisplaySize(this.baseSize, this.baseSize)

    if (hasSheet && opts.animController) {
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

    if (this.usingSheet && this.animController) {
      // True 4-direction sprite sheet: NEVER mirror left/right horizontally!
      this.sprite.setFlipX(false)
      this.animController.playOnSprite(this.sprite, this.characterId, res.moving ? 'walk' : 'idle', this.dir)
    } else if (res.moving) {
      const screenDx = vtx - vty
      if (Math.abs(screenDx) > 0.12) {
        this.sprite.setFlipX(screenDx < 0)
      }
    }
  }

  public setFacingLeft(flipX: boolean) {
    if (this.usingSheet) {
      this.dir = flipX ? 'left' : 'right'
      this.animController?.playOnSprite(
        this.sprite,
        this.characterId,
        this.action === 'walk' ? 'walk' : 'idle',
        this.dir,
      )
      return
    }
    this.sprite.setFlipX(flipX)
  }

  /** Upgrades or switches character texture seamlessly (supports live hot-swap without restarting Phaser). */
  public updateCharacter(characterId: CharacterId, fallbackTextureKey: string) {
    this.characterId = characterId
    const scaleMult = getCharacterVisualScale(characterId, 'daily')
    this.baseSize = Math.round((this.isPlayer ? 78 : 70) * scaleMult)

    const hasSheet = !!this.animController?.hasSpriteSheet(characterId)
    const cfg = EXPLORE_CHAR_ANIMS[characterId]
    this.usingSheet = hasSheet

    this.sprite.anims.stop()
    this.sprite
      .setTexture(hasSheet ? cfg.textureKey : fallbackTextureKey, 0)
      .setOrigin(hasSheet ? cfg.originX : 0.5, hasSheet ? cfg.originY : 0.92)
      .setDisplaySize(this.baseSize, this.baseSize)

    if (hasSheet && this.animController) {
      this.sprite.setFlipX(false)
      this.animController.playOnSprite(
        this.sprite,
        characterId,
        this.action === 'walk' ? 'walk' : 'idle',
        this.dir,
      )
    }
  }

  public tick(dt: number) {
    // When true 4-direction sprite sheet is active, Phaser anims drive all frames cleanly!
    if (this.usingSheet) {
      this.sprite.setY(4)
      this.sprite.setAngle(0)
      this.shadow.setScale(1, 1)
      if (this.reducedMotion) {
        this.sprite.anims.pause()
      } else if (this.animController) {
        this.animController.playOnSprite(
          this.sprite,
          this.characterId,
          this.action === 'walk' ? 'walk' : 'idle',
          this.dir,
        )
      }
      return
    }

    // Safe temporary fallback motion while awaiting official 512x1024 sprite sheet PNGs
    if (this.reducedMotion) {
      this.sprite.setY(4)
      this.sprite.setAngle(0)
      this.shadow.setScale(1, 1)
      return
    }

    if (this.action === 'walk') {
      this.phase += dt * 13
      const hop = Math.abs(Math.sin(this.phase))
      const sway = Math.sin(this.phase) * 3.5
      this.sprite.setY(4 - hop * 7)
      this.sprite.setAngle(sway)
      this.shadow.setScale(1 - hop * 0.12, 1 - hop * 0.12)
      return
    }

    if (this.action === 'happy') {
      this.phase += dt * 11
      const hop = Math.abs(Math.sin(this.phase))
      this.sprite.setY(4 - hop * 9)
      this.sprite.setAngle(Math.sin(this.phase) * 4)
      this.shadow.setScale(1 - hop * 0.15, 1 - hop * 0.15)
      return
    }

    if (this.action === 'wave' || this.action === 'interact') {
      this.phase += dt * 6.5
      this.sprite.setY(4 - Math.abs(Math.sin(this.phase)) * 2.5)
      this.sprite.setAngle(Math.sin(this.phase) * 4.5)
      this.shadow.setScale(1, 1)
      return
    }

    this.phase += dt * 2.4
    this.sprite.setY(4 - (Math.sin(this.phase) * 0.5 + 0.5) * 1.8)
    this.sprite.setAngle(0)
    this.shadow.setScale(1, 1)
  }

  public destroy() {
    this.container.destroy(true)
  }
}
