import crypto from 'node:crypto'
import type { H3Event } from 'h3'

export interface AdminSessionPayload {
  adminId: number
  username: string
  name: string
  role: string
  exp: number
}

export interface CandidateSessionPayload {
  candidateId: number
  candidateNumber: number
  exp: number
}

export interface VoterSessionPayload {
  voterId: number
  exp: number
}

export interface StandVoteSessionPayload {
  votedStandId: number
  standNumber: number
  standName: string
  votedAt: string
  voteCode: string
  exp: number
}

const ADMIN_COOKIE = 'pilketos_admin_session'
const CANDIDATE_COOKIE = 'pilketos_candidate_session'
const VOTER_COOKIE = 'pilketos_voter_session'
const STAND_VOTE_COOKIE = 'pilketos_stand_vote_session'

const ONE_DAY_SEC = 60 * 60 * 24

function getSessionSecret(): string {
  const config = useRuntimeConfig()
  const secret = String(config.authSessionSecret || '').trim()
  if (!secret || secret.length < 16) {
    throw createError({
      statusCode: 500,
      statusMessage: 'AUTH_SESSION_SECRET belum dikonfigurasi dengan benar.',
    })
  }
  return secret
}

function signPayload<T extends { exp: number }>(payload: T): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url')
  return `${encoded}.${sig}`
}

function verifyToken<T extends { exp: number }>(token: string | undefined): T | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null

  const [encoded, providedSig] = parts
  if (!encoded || !providedSig) return null

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url')

  const a = Buffer.from(providedSig, 'utf8')
  const b = Buffer.from(expectedSig, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null
  }

  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return data
  } catch {
    return null
  }
}

function shouldUseSecureCookie(event: H3Event): boolean {
  const proto = getHeader(event, 'x-forwarded-proto')
  if (proto) {
    return proto.split(',')[0]?.trim().toLowerCase() === 'https'
  }
  try {
    return getRequestURL(event).protocol === 'https:'
  } catch {
    return false
  }
}

function setSignedCookie<T extends { exp: number }>(
  event: H3Event,
  cookieName: string,
  payload: T,
  maxAgeSec: number
): void {
  setCookie(event, cookieName, signPayload(payload), {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(event),
    path: '/',
    maxAge: maxAgeSec,
  })
}

function clearSignedCookie(event: H3Event, cookieName: string): void {
  deleteCookie(event, cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(event),
    path: '/',
  })
}

// --- Admin Session ---
export function setAdminSession(
  event: H3Event,
  admin: Omit<AdminSessionPayload, 'exp'>,
  remember = false
): void {
  const maxAge = remember ? ONE_DAY_SEC * 7 : ONE_DAY_SEC
  setSignedCookie(
    event,
    ADMIN_COOKIE,
    { ...admin, exp: Math.floor(Date.now() / 1000) + maxAge },
    maxAge
  )
}

export function getAdminSession(event: H3Event): AdminSessionPayload | null {
  return verifyToken<AdminSessionPayload>(getCookie(event, ADMIN_COOKIE))
}

export function requireAdminSession(event: H3Event): AdminSessionPayload {
  const session = getAdminSession(event)
  if (!session) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Sesi admin tidak valid atau telah berakhir. Silakan login kembali.',
    })
  }
  return session
}

export function clearAdminSession(event: H3Event): void {
  clearSignedCookie(event, ADMIN_COOKIE)
}

// --- Candidate Session ---
export function setCandidateSession(
  event: H3Event,
  candidate: Omit<CandidateSessionPayload, 'exp'>
): void {
  setSignedCookie(
    event,
    CANDIDATE_COOKIE,
    { ...candidate, exp: Math.floor(Date.now() / 1000) + ONE_DAY_SEC },
    ONE_DAY_SEC
  )
}

export function getCandidateSession(event: H3Event): CandidateSessionPayload | null {
  return verifyToken<CandidateSessionPayload>(getCookie(event, CANDIDATE_COOKIE))
}

export function requireCandidateSession(event: H3Event): CandidateSessionPayload {
  const session = getCandidateSession(event)
  if (!session) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Sesi paslon tidak valid atau telah berakhir. Silakan login kembali.',
    })
  }
  return session
}

export function clearCandidateSession(event: H3Event): void {
  clearSignedCookie(event, CANDIDATE_COOKIE)
}

// --- Voter Session ---
export function setVoterSession(event: H3Event, voterId: number): void {
  const maxAge = 60 * 60 * 6 // 6 hours
  setSignedCookie(
    event,
    VOTER_COOKIE,
    { voterId, exp: Math.floor(Date.now() / 1000) + maxAge },
    maxAge
  )
}

export function getVoterSession(event: H3Event): VoterSessionPayload | null {
  return verifyToken<VoterSessionPayload>(getCookie(event, VOTER_COOKIE))
}

export function requireVoterSession(event: H3Event): VoterSessionPayload {
  const session = getVoterSession(event)
  if (!session) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Sesi pemilih tidak ditemukan atau telah berakhir. Silakan masuk dengan token.',
    })
  }
  return session
}

export function clearVoterSession(event: H3Event): void {
  clearSignedCookie(event, VOTER_COOKIE)
}

// --- Stand Public Vote Session (Anti-Double-Vote Cookie) ---
export function setStandVoteSession(
  event: H3Event,
  payload: Omit<StandVoteSessionPayload, 'exp'>
): void {
  const maxAge = ONE_DAY_SEC * 7
  setSignedCookie(
    event,
    STAND_VOTE_COOKIE,
    { ...payload, exp: Math.floor(Date.now() / 1000) + maxAge },
    maxAge
  )
}

export function getStandVoteSession(event: H3Event): StandVoteSessionPayload | null {
  return verifyToken<StandVoteSessionPayload>(getCookie(event, STAND_VOTE_COOKIE))
}

export function clearStandVoteSession(event: H3Event): void {
  clearSignedCookie(event, STAND_VOTE_COOKIE)
}
