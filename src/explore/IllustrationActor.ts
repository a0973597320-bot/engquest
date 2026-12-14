import Phaser from 'phaser'
import type { CharacterId } from '../types'
import { getCharacterVisualScale } from '../utils/companionAssets'

export type IllustrationAction = 'idle' | 'walk' | 'interact' | 'happy' | 'wave'

interface ActorOptions {
  scene: Phaser.Scene
  x: number
  y: number
  textureKey: string
  characterId: CharacterId
  label: string
  isPlayer: boolean
}

/**
 * Shared 2D Illustration Character renderer inside Phaser 2.5D isometric space.
 * - Keeps original hand-drawn proportions (never stretches or distorts PNGs)
 * - Supports idle / walk / interact / happy / wave rhythmic motion
 * - Renders independent ground shadow & foot-anchored sprite (origin 0.5, 0.92)
 * - Supports dynamic nameplate anti-overlap offset when actors stand close together
 */
export class IllustrationActor {
  public readonly container: Phaser.GameObjects.Container
  public readonly sprite: Phaser.GameObjects.Image
  public readonly shadow: Phaser.GameObjects.Ellipse
  public readonly nameplate: Phaser.GameObjects.Text

  private baseSize: number
  private baseLabelY: number
  private phase = Math.random() * Math.PI * 2
  private action: IllustrationAction = 'idle'
  private reducedMotion: boolean

  constructor(opts: ActorOptions) {
    const scaleMult = getCharacterVisualScale(opts.characterId, 'daily')
    this.baseSize = Math.round((opts.isPlayer ? 78 : 70) * scaleMult)
    this.baseLabelY = -(this.baseSize + 8)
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

    this.sprite = opts.scene.add
      .image(0, 4, opts.textureKey)
      .setOrigin(0.5, 0.92)
      .setDisplaySize(this.baseSize, this.baseSize)

    this.nameplate = opts.scene.add
      .text(0, this.baseLabelY, opts.label, {
        fontFamily: '"Zen Maru Gothic", "Noto Sans TC", sans-serif',
        fontSize: opts.isPlayer ? '11px' : '10px',
        fontStyle: 'bold',
        color: opts.isPlayer ? '#4A3728' : '#5C4D44',
        backgroundColor: opts.isPlayer ? '#FFFDF6' : '#FFF8E9',
        padding: { left: 6, right: 6, top: 2, bottom: 2 },
      })
      .setOrigin(0.5)

    this.container.add([this.shadow, this.sprite, this.nameplate])
  }

  public setAction(next: IllustrationAction) {
    this.action = next
  }

  public setFacingLeft(flipX: boolean) {
    this.sprite.setFlipX(flipX)
  }

  /** Shifts nameplate slightly upward if another character is standing very close. */
  public setNameplateLift(extraPx: number) {
    this.nameplate.setY(this.baseLabelY - extraPx)
  }

  public updateTexture(textureKey: string, characterId: CharacterId, isPlayer: boolean) {
    const scaleMult = getCharacterVisualScale(characterId, 'daily')
    this.baseSize = Math.round((isPlayer ? 78 : 70) * scaleMult)
    this.baseLabelY = -(this.baseSize + 8)
    this.sprite.setTexture(textureKey).setDisplaySize(this.baseSize, this.baseSize)
    this.nameplate.setY(this.baseLabelY)
  }

  public tick(dt: number) {
    if (this.reducedMotion) {
      this.sprite.setY(4)
      this.sprite.setAngle(0)
      this.shadow.setScale(1, 1)
      return
    }

    if (this.action === 'walk') {
      this.phase += dt * 13
      const hop = Math.abs(Math.sin(this.phase))
      const sway = Math.sin(this.phase) * 3.5 // gentle +-3.5 deg sway, zero distortion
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

    // Idle: very gentle rhythmic breath bob (zero stretching!)
    this.phase += dt * 2.4
    this.sprite.setY(4 - (Math.sin(this.phase) * 0.5 + 0.5) * 1.8)
    this.sprite.setAngle(0)
    this.shadow.setScale(1, 1)
  }

  public destroy() {
    this.container.destroy(true)
  }
}
