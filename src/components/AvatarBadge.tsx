import { resolveAvatar } from '../utils/storage'

export default function AvatarBadge({ id, size = 44, className = '' }: { id: string | undefined; size?: number; className?: string }) {
  const av = resolveAvatar(id)
  return (
    <span
      style={{ width: size, height: size }}
      className={`avatar-cream inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
    >
      <img
        src={av.img}
        alt={av.name}
        className={`h-full w-full ${av.crop ? 'scale-110 object-cover object-center' : 'object-contain p-0.5'}`}
      />
    </span>
  )
}
