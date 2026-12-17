import crypto from 'node:crypto'
import type { H3Event } from 'h3'

// ============================================================================
// IN-MEMORY RATE LIMITER (Per IP + Action Bucket)
// ============================================================================
interface RateBucket {
  count: number
  resetAt: number
}

const rateStore = globalThis as unknown as { __rateLimitStore?: Map<string, RateBucket> }
if (!rateStore.__rateLimitStore) {
  rateStore.__rateLimitStore = new Map()
}

export function getClientIp(event: H3Event): string {
  const xff = getHeader(event, 'x-forwarded-for')
  if (xff) {
    return xff.split(',')[0]?.trim() || 'unknown'
  }
  const realIp = getHeader(event, 'x-real-ip')
  if (realIp) return realIp.trim()
  return event.node.req.socket?.remoteAddress || 'unknown'
}

export function enforceRateLimit(
  event: H3Event,
  bucketName: string,
  maxAttempts = 15,
  windowMs = 60_000
): void {
  const ip = getClientIp(event)
  const key = `${bucketName}:${ip}`
  const now = Date.now()
  const store = rateStore.__rateLimitStore!

  // Occasional cleanup of expired entries
  if (store.size > 2000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) store.delete(k)
    }
  }

  const current = store.get(key)
  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return
  }

  current.count += 1
  if (current.count > maxAttempts) {
    const retrySeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000))
    throw createError({
      statusCode: 429,
      statusMessage: `Terlalu banyak percobaan. Silakan tunggu ${retrySeconds} detik dan coba lagi.`,
    })
  }
}

// ============================================================================
// TOKEN & VOTE HASH GENERATORS
// ============================================================================
const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function randomSegment(length: number): string {
  const bytes = crypto.randomBytes(length)
  let out = ''
  for (let i = 0; i < length; i++) {
    out += TOKEN_ALPHABET[bytes[i]! % TOKEN_ALPHABET.length]
  }
  return out
}

export function generateUniqueToken(existingTokens: Set<string>): string {
  let token = ''
  let attempts = 0
  do {
    token = `${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}`
    attempts++
  } while (existingTokens.has(token) && attempts < 100)

  existingTokens.add(token)
  return token
}

export function createVoteHash(): string {
  const ts = Math.floor(Date.now() / 1000)
  return `VOTE-${randomSegment(4)}-${randomSegment(4)}-${ts}`
}

export function hashVoterToken(token: string): string {
  return crypto.createHash('sha256').update(token.trim().toUpperCase()).digest('hex').slice(0, 24)
}

// ============================================================================
// STRICT VIDEO EMBED SANITIZER (YouTube / Vimeo Whitelist Only)
// ============================================================================
export function getSafeVideoEmbedUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null
  }

  const host = parsed.hostname.toLowerCase()

  // YouTube formats
  if (
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'www.youtube-nocookie.com'
  ) {
    let videoId = parsed.searchParams.get('v') || ''
    if (!videoId) {
      const pathMatch = parsed.pathname.match(/^\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/)
      if (pathMatch) videoId = pathMatch[1]!
    }
    if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}`
    }
    return null
  }

  if (host === 'youtu.be') {
    const videoId = parsed.pathname.replace(/^\//, '').split('/')[0] || ''
    if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}`
    }
    return null
  }

  // Vimeo formats
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const match = parsed.pathname.match(/\/(?:video\/)?(\d{5,15})/)
    if (match) {
      return `https://player.vimeo.com/video/${match[1]}`
    }
    return null
  }

  return null
}

export function isValidOptionalVideoUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || !rawUrl.trim()) return true
  return getSafeVideoEmbedUrl(rawUrl) !== null
}

export function sanitizeHexColor(rawColor: string | null | undefined, fallback = '#3B82F6'): string {
  const trimmed = (rawColor || '').trim()
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) {
    return trimmed
  }
  return fallback
}
