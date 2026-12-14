import type { CharacterId } from '../types'

/**
 * Reserved interfaces for Phase 2 Supabase Realtime (Presence + Broadcast) multiplayer village.
 * STRICT PRIVACY RULE: Realtime payloads NEVER include wallet balance, private save JSON,
 * learning records, auth tokens, or private keys.
 * NOT enabled publicly in Phase 1 prototype.
 */

export type FacingDir = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'
export type ActorAnimState = 'idle' | 'walk' | 'wave'
export type VillageEmoteId = 'wave' | 'sparkle' | 'heart' | 'ramen'

/** Target broadcast frequency while moving (stops broadcasting when idle) */
export const REALTIME_SYNC_HZ = 8
export const REALTIME_MIN_INTERVAL_MS = Math.round(1000 / REALTIME_SYNC_HZ)
export const REMOTE_STALE_TIMEOUT_MS = 10_000

/** Presence metadata stored in private village channel */
export interface VillagePresencePayload {
  playerKey: string // opaque session/public id (never email or auth token)
  nickname: string
  characterId: CharacterId
  scene: 'explore_village'
  onlineAt: number
}

/** Low-frequency Broadcast movement packet (5-10 Hz while moving) */
export interface VillageMoveBroadcast {
  playerKey: string
  seq: number // monotonically increasing sequence to drop out-of-order packets
  tx: number
  ty: number
  facing: FacingDir
  anim: ActorAnimState
  ts: number
}

/** Discrete social emote packet (no economic impact) */
export interface VillageEmoteBroadcast {
  playerKey: string
  emote: VillageEmoteId
  ts: number
}

/** Local interpolated state for rendering a remote player inside Phaser */
export interface RemotePlayerEntity {
  playerKey: string
  nickname: string
  characterId: CharacterId
  tx: number
  ty: number
  targetTx: number
  targetTy: number
  facing: FacingDir
  anim: ActorAnimState
  lastSeq: number
  lastSeenAt: number
  activeEmote?: { id: VillageEmoteId; expiresAt: number }
}

/** Smoothly interpolates remote player coordinates toward latest network target. */
export function interpolateRemotePlayer(entity: RemotePlayerEntity, dtSec: number): void {
  const alpha = Math.min(1, dtSec * 10)
  entity.tx += (entity.targetTx - entity.tx) * alpha
  entity.ty += (entity.targetTy - entity.ty) * alpha
}

/** Future channel adapter contract (private Supabase Realtime channel with RLS). */
export interface VillageRealtimeAdapter {
  connect(channelName: string, self: VillagePresencePayload): Promise<void>
  disconnect(): Promise<void>
  broadcastMove(packet: VillageMoveBroadcast): void
  broadcastEmote(packet: VillageEmoteBroadcast): void
  onRemoteUpdate(cb: (players: RemotePlayerEntity[]) => void): () => void
}
