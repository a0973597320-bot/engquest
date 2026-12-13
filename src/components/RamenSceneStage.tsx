import type { ReactNode } from 'react'

interface Props {
  src: string
  alt: string
  /**
   * 'bottom': anchors the 941x1672 stage to the bottom (ideal for POV kitchen so pot/bowl/5 slots stay in view).
   * 'center': centers the 941x1672 stage vertically (ideal for dining close-up).
   * 'top': anchors the 941x1672 stage to the top (ideal for interior where counter & NPCs are at y=20-45%).
   */
  align?: 'top' | 'center' | 'bottom'
  /** Optional max width expression so very short desktop viewports still keep interactive area on-screen */
  maxWidthCss?: string
  children?: ReactNode
}

/**
 * Shared 941x1672 scene-coordinate stage.
 * Renders a seamless full-bleed ambient copy behind the exact 941:1672 coordinate canvas,
 * ensuring zero letterboxing on tall iPhones (390x844/430x932) while locking every child
 * (background, characters, occlusion slices, props, hit zones) to the exact same 0-100% image space.
 */
export default function RamenSceneStage({
  src,
  alt,
  align = 'bottom',
  maxWidthCss = 'min(100%, calc(100dvh * 0.72))',
  children,
}: Props) {
  const alignCls =
    align === 'top' ? 'items-start' : align === 'center' ? 'items-center' : 'items-end'

  return (
    <div
      className={`relative flex h-full w-full justify-center overflow-hidden select-none bg-[#3B2316] ${alignCls}`}
    >
      {/* Seamless full-bleed ambient fill for tall aspect ratios (never intercepts touch) */}
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-90 blur-[2px] ${
          align === 'top' ? 'object-top' : align === 'center' ? 'object-center' : 'object-top'
        }`}
      />

      {/* Exact 941x1672 shared coordinate stage */}
      <div
        className="relative z-10 w-full shrink-0"
        style={{
          aspectRatio: '941 / 1672',
          maxWidth: maxWidthCss,
        }}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-fill"
        />
        {children}
      </div>
    </div>
  )
}
