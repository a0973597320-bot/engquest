import type { BowlCounts } from '../utils/ramenStore'

interface Props {
  bowl: BowlCounts
  highlight?: boolean
  size?: number
}

const SPROUT_OFFSETS = [
  { x: 0, y: 0, rot: 0, sc: 0.92 },
  { x: -7, y: -5, rot: -7, sc: 0.94 },
  { x: 7, y: -6, rot: 6, sc: 0.94 },
  { x: 0, y: -11, rot: 2, sc: 0.9 },
]

const GREENS_OFFSETS = [
  { x: -16, y: 2, rot: -10 },
  { x: 16, y: 1, rot: 10 },
  { x: 0, y: 6, rot: 0 },
]

const CHASHU_OFFSETS = [
  { x: -15, y: -6, rot: -18 },
  { x: 15, y: -6, rot: 16 },
  { x: -5, y: -12, rot: -6 },
  { x: 9, y: -11, rot: 8 },
]

const GARLIC_OFFSETS = [
  { x: 0, y: 5, rot: 0 },
  { x: -10, y: 2, rot: -12 },
  { x: 10, y: 3, rot: 10 },
]

/**
 * True layer-by-layer ramen bowl assembler using independent transparent PNG layers.
 * Reflects the player's actual ingredient counts — never swaps to static finished bowl art.
 */
export default function RamenBowlLayer({ bowl, highlight = false, size = 152 }: Props) {
  const sproutsCount = Math.min(bowl.sprouts, 4)
  const greensCount = Math.min(bowl.greens, 3)
  const chashuCount = Math.min(bowl.chashu, 4)
  const garlicCount = Math.min(bowl.garlic, 3)

  return (
    <div
      style={{ width: size, height: Math.round(size * 0.86) }}
      className={`relative select-none transition-transform duration-150 ${
        highlight ? 'scale-105 drop-shadow-[0_0_12px_rgba(255,213,79,0.95)]' : ''
      }`}
    >
      {/* 1. Base Empty Bowl */}
      <img
        src="/assets/ramen/ramen_bowl_empty.png"
        alt="空拉麵碗"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
      />

      {/* 2. Inner Bowl Perspective Ellipse Mask (Broth + Noodles clipped neatly inside rim) */}
      <div
        className="pointer-events-none absolute overflow-hidden rounded-[50%]"
        style={{ left: '12%', top: '16%', width: '76%', height: '42%' }}
      >
        {bowl.broth > 0 && (
          <img
            src="/assets/ramen/ramen_broth.png"
            alt="湯底"
            draggable={false}
            className="fade-in absolute inset-0 h-full w-full scale-110 object-cover"
          />
        )}
        {bowl.noodles > 0 && (
          <img
            src="/assets/ramen/ramen_noodles.png"
            alt="拉麵"
            draggable={false}
            className="fade-in absolute left-1/2 top-1/2 h-[88%] w-[86%] -translate-x-1/2 -translate-y-1/2 object-contain"
          />
        )}
      </div>

      {/* 3. Toppings Layered Inside Bowl Rim with Bounded Natural Offsets */}
      <div
        className="pointer-events-none absolute"
        style={{ left: '14%', top: '8%', width: '72%', height: '50%' }}
      >
        {/* Greens (青菜) */}
        {Array.from({ length: greensCount }, (_, i) => {
          const o = GREENS_OFFSETS[i % GREENS_OFFSETS.length]
          return (
            <img
              key={`gr-${i}`}
              src="/assets/ramen/ramen_greens.png"
              alt=""
              draggable={false}
              style={{
                transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y}px)) rotate(${o.rot}deg)`,
              }}
              className="fade-in absolute left-1/2 top-[56%] h-[58%] w-[58%] object-contain"
            />
          )
        })}

        {/* Sprouts (豆芽菜) */}
        {Array.from({ length: sproutsCount }, (_, i) => {
          const o = SPROUT_OFFSETS[i % SPROUT_OFFSETS.length]
          return (
            <img
              key={`sp-${i}`}
              src="/assets/ramen/ramen_sprouts.png"
              alt=""
              draggable={false}
              style={{
                transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y}px)) rotate(${o.rot}deg) scale(${o.sc})`,
              }}
              className="fade-in absolute left-1/2 top-[52%] h-[68%] w-[72%] object-contain"
            />
          )
        })}

        {/* Chashu Slices (ramen_chashu_slice.png — 1 slice per drag!) */}
        {Array.from({ length: chashuCount }, (_, i) => {
          const o = CHASHU_OFFSETS[i % CHASHU_OFFSETS.length]
          return (
            <img
              key={`ch-${i}`}
              src="/assets/ramen/ramen_chashu_slice.png"
              alt=""
              draggable={false}
              style={{
                transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y}px)) rotate(${o.rot}deg)`,
              }}
              className="fade-in absolute left-1/2 top-[50%] h-[54%] w-[54%] object-contain drop-shadow-sm"
            />
          )
        })}

        {/* Garlic (蒜末) */}
        {Array.from({ length: garlicCount }, (_, i) => {
          const o = GARLIC_OFFSETS[i % GARLIC_OFFSETS.length]
          return (
            <img
              key={`ga-${i}`}
              src="/assets/ramen/ramen_garlic.png"
              alt=""
              draggable={false}
              style={{
                transform: `translate(calc(-50% + ${o.x}px), calc(-50% + ${o.y}px)) rotate(${o.rot}deg)`,
              }}
              className="fade-in absolute left-1/2 top-[56%] h-[42%] w-[42%] object-contain drop-shadow-sm"
            />
          )
        })}
      </div>
    </div>
  )
}
