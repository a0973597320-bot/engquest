import { resolveAvatar } from '../utils/storage'

export default function AvatarBadge({ id, size = 44, className = '' }: { id: string | undefined; size?: number; className?: string }) {
  const av = resolveAvatar(id)
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-300 bg-white/95 shadow ${className}`}
    >
      <img
        src={av.img}
        alt={av.name}
        className={`h-full w-full ${av.crop ? 'object-cover object-center scale-110' : 'object-contain p-0.5'}`}
      />
    </span>
  )
}
