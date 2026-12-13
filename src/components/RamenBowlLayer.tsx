import type { BowlCounts } from '../utils/ramenStore'

interface Props {
  bowl: BowlCounts
  highlight?: boolean
  /** Pixel width when rendering standalone (e.g., drag ghost); ignored when fillContainer is true */
  size?: number
  /** When true, omits ramen_bowl_empty.png so layers sit directly inside the painted POV bowl */
  hideBaseBowl?: boolean
  /** When true, fills parent box (width: 100%, height: 100%) using percentage coordinates */
  fillContainer?: boolean
}

const SPROUT_POS = [
  { x: 50, y: 50, rot: 0, sc: 0.9 },
  { x: 40, y: 42, rot: -9, sc: 0.92 },
  { x: 60, y: 40, rot: 8, sc: 0.92 },
  { x: 50, y: 31, rot: 2, sc: 0.88 },
]

const GREENS_POS = [
  { x: 26, y: 50, rot: -14 },
  { x: 74, y: 48, rot: 14 },
  { x: 50, y: 60, rot: 0 },
]

const CHASHU_POS = [
  { x: 27, y: 44, rot: -18 },
  { x: 73, y: 44, rot: 16 },
  { x: 42, y: 34, rot: -7 },
  { x: 59, y: 34, rot: 9 },
]

const GARLIC_POS = [
  { x: 50, y: 64, rot: 0 },
  { x: 38, y: 58, rot: -12 },
  { x: 62, y: 58, rot: 10 },
]

/**
 * True layer-by-layer ramen bowl assembler using independent transparent PNG layers.
 * - Workstation mode (hideBaseBowl=true, fillContainer=true): renders broth, noodles & toppings
 *   directly inside the painted bowl opening of ramen_kitchen_pov.png (no duplicate empty bowl).
 * - Standalone / drag-ghost mode (hideBaseBowl=false): composites ramen_bowl_empty.png + actual layers.
 */
export default function RamenBowlLayer({
  bowl,
  highlight = false,
  size = 152,
  hideBaseBowl = false,
  fillContainer = false,
}: Props) {
  const sproutsCount = Math.min(bowl.sprouts, 4)
  const greensCount = Math.min(bowl.greens, 3)
  const chashuCount = Math.min(bowl.chashu, 4)
  const garlicCount = Math.min(bowl.garlic, 3)

  // When hideBaseBowl=true, the parent box IS the bowl opening ellipse (100% x 100%).
  // When hideBaseBowl=false, the opening sits inside ramen_bowl_empty.png at left:12%, top:16%, w:76%, h:42%.
  const innerRimStyle = hideBaseBowl
    ? { left: '0%', top: '0%', width: '100%', height: '100%' }
    : { left: '12%', top: '16%', width: '76%', height: '42%' }

  const toppingsBoxStyle = hideBaseBowl
    ? { left: '2%', top: '-14%', width: '96%', height: '112%' }
    : { left: '14%', top: '8%', width: '72%', height: '50%' }

  return (
    <div
      style={fillContainer ? { width: '100%', height: '100%' } : { width: size, height: Math.round(size * 0.86) }}
      className={`relative select-none transition-transform duration-150 ${
        highlight ? 'scale-[1.03] drop-shadow-[0_0_12px_rgba(255,213,79,0.95)]' : ''
      }`}
    >
      {/* 1. Base Empty Bowl (only when rendering standalone/drag-ghost, never duplicated on POV background) */}
      {!hideBaseBowl && (
        <img
          src="/assets/ramen/ramen_bowl_empty.png"
          alt="空拉麵碗"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
      )}

      {/* 2. Inner Bowl Perspective Ellipse Mask (Broth + Noodles clipped neatly inside rim with natural inner margin) */}
      <div className="pointer-events-none absolute overflow-hidden rounded-[50%]" style={innerRimStyle}>
        {bowl.broth > 0 && (
          <div className="fade-in absolute inset-[6%] overflow-hidden rounded-[50%]">
            <img
              src="/assets/ramen/ramen_broth.png"
              alt="湯底"
              draggable={false}
              className="h-full w-full scale-105 object-cover saturate-[0.82] brightness-[1.03]"
            />
          </div>
        )}
        {bowl.noodles > 0 && (
          <img
            src="/assets/ramen/ramen_noodles.png"
            alt="拉麵"
            draggable={false}
            className="fade-in absolute left-1/2 top-1/2 h-[94%] w-[94%] -translate-x-1/2 -translate-y-1/2 object-contain"
          />
        )}
      </div>

      {/* Gentle rising steam when hot broth or noodles are present */}
      {(bowl.broth > 0 || bowl.noodles > 0) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[-6%] z-30 flex -translate-x-1/2 gap-2 opacity-55"
        >
          <span className="h-3.5 w-1 rounded-full bg-white/85 blur-[1px] motion-safe:animate-pulse" />
          <span className="h-4.5 w-1 -translate-y-1 rounded-full bg-white/80 blur-[1px] motion-safe:animate-pulse" />
          <span className="h-3.5 w-1 rounded-full bg-white/85 blur-[1px] motion-safe:animate-pulse" />
        </div>
      )}

      {/* 3. Toppings Layered Inside Bowl Rim with Natural Bounded Offsets */}
      <div className="pointer-events-none absolute" style={toppingsBoxStyle}>
        {/* Greens (青菜) */}
        {Array.from({ length: greensCount }, (_, i) => {
          const p = GREENS_POS[i % GREENS_POS.length]
          return (
            <img
              key={`gr-${i}`}
              src="/assets/ramen/ramen_greens.png"
              alt=""
              draggable={false}
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                transform: `translate(-50%, -50%) rotate(${p.rot}deg)`,
              }}
              className="fade-in absolute h-[56%] w-[44%] object-contain drop-shadow-[0_2px_2px_rgba(60,30,10,0.2)]"
            />
          )
        })}

        {/* Sprouts (豆芽菜) */}
        {Array.from({ length: sproutsCount }, (_, i) => {
          const p = SPROUT_POS[i % SPROUT_POS.length]
          return (
            <img
              key={`sp-${i}`}
              src="/assets/ramen/ramen_sprouts.png"
              alt=""
              draggable={false}
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                transform: `translate(-50%, -50%) rotate(${p.rot}deg) scale(${p.sc})`,
              }}
              className="fade-in absolute h-[66%] w-[60%] object-contain drop-shadow-[0_2px_2px_rgba(60,30,10,0.18)]"
            />
          )
        })}

        {/* Chashu Slices (叉燒 — strictly 1 slice per drag) */}
        {Array.from({ length: chashuCount }, (_, i) => {
          const p = CHASHU_POS[i % CHASHU_POS.length]
          return (
            <img
              key={`ch-${i}`}
              src="/assets/ramen/ramen_chashu_slice.png"
              alt=""
              draggable={false}
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                transform: `translate(-50%, -50%) rotate(${p.rot}deg)`,
              }}
              className="fade-in absolute h-[52%] w-[40%] object-contain drop-shadow-[0_2px_3px_rgba(60,30,10,0.28)]"
            />
          )
        })}

        {/* Garlic (蒜末) */}
        {Array.from({ length: garlicCount }, (_, i) => {
          const p = GARLIC_POS[i % GARLIC_POS.length]
          return (
            <img
              key={`ga-${i}`}
              src="/assets/ramen/ramen_garlic.png"
              alt=""
              draggable={false}
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                transform: `translate(-50%, -50%) rotate(${p.rot}deg)`,
              }}
              className="fade-in absolute h-[38%] w-[34%] object-contain drop-shadow-[0_1px_2px_rgba(60,30,10,0.2)]"
            />
          )
        })}
      </div>
    </div>
  )
}
