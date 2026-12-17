import { getGoogleConfig, getSheetsClient } from './google'
import { createVoteHash, hashVoterToken, getSafeVideoEmbedUrl } from './security'
import type {
  AdminUser,
  CandidatePublic,
  CandidateQuestionItem,
  StandItem,
  VoterPublic,
  VoterWishItem,
} from '~/types/pilketos'

export type TabName =
  | 'admins'
  | 'settings'
  | 'candidates'
  | 'voters'
  | 'votes'
  | 'candidate_questions'
  | 'voter_wishes'
  | 'stands'
  | 'stand_votes'

export const TAB_SCHEMAS: Record<TabName, readonly string[]> = {
  admins: ['id', 'name', 'username', 'email', 'password_hash', 'role', 'created_at'],
  settings: ['key', 'value', 'updated_at'],
  candidates: [
    'id',
    'candidate_number',
    'username',
    'password_hash',
    'chairman_name',
    'vice_chairman_name',
    'slogan',
    'motto',
    'photo_drive_id',
    'video_url',
    'instagram',
    'vision',
    'mission',
    'programs',
    'color',
    'created_at',
    'updated_at',
  ],
  voters: [
    'id',
    'nis',
    'name',
    'class_name',
    'attendance_number',
    'gender',
    'token',
    'has_voted',
    'voted_at',
    'voting_ip',
    'voted_candidate_id',
    'vote_hash',
    'is_banned',
    'banned_at',
    'ban_reason',
    'created_at',
    'updated_at',
  ],
  stands: [
    'id',
    'stand_number',
    'name',
    'team_or_class',
    'category',
    'description',
    'icon',
    'color',
    'is_active',
    'created_at',
    'updated_at',
  ],
  stand_votes: ['id', 'stand_id', 'voter_marker', 'ip_address', 'created_at'],
  votes: ['id', 'voter_token_hash', 'candidate_id', 'vote_hash', 'status', 'created_at'],
  candidate_questions: [
    'id',
    'candidate_id',
    'student_name',
    'student_class',
    'question',
    'answer',
    'answered_at',
    'is_approved',
    'created_at',
  ],
  voter_wishes: [
    'id',
    'voter_id',
    'student_name',
    'student_class',
    'wish',
    'color_tag',
    'likes_count',
    'is_visible',
    'created_at',
  ],
} as const

export interface AdminRecord extends AdminUser {
  password_hash: string
}

export interface CandidateRecord extends CandidatePublic {
  password_hash: string
}

export interface VoteRecord {
  id: number
  voter_token_hash: string
  candidate_id: number
  vote_hash: string
  status: string
  created_at: string
}

// ============================================================================
// CACHE & IN-PROCESS WRITE MUTEX
// ============================================================================
const CACHE_TTL_MS = 10_000

interface TabCacheEntry {
  rows: string[][]
  expiresAt: number
}

interface DbGlobalState {
  tabCache: Map<TabName, TabCacheEntry>
  sheetIdMap: Map<string, number>
  writeQueue: Promise<unknown>
  voterLocks: Set<number>
}

const gDb = globalThis as unknown as { __pilketosSheetsDb?: DbGlobalState }
if (!gDb.__pilketosSheetsDb) {
  gDb.__pilketosSheetsDb = {
    tabCache: new Map(),
    sheetIdMap: new Map(),
    writeQueue: Promise.resolve(),
    voterLocks: new Set(),
  }
}

function getDbState(): DbGlobalState {
  return gDb.__pilketosSheetsDb!
}

export function invalidateTabs(...tabs: TabName[]): void {
  const cache = getDbState().tabCache
  for (const tab of tabs) {
    cache.delete(tab)
  }
}

export async function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const state = getDbState()
  const run = state.writeQueue.then(fn, fn)
  state.writeQueue = run.then(
    () => undefined,
    () => undefined
  )
  return run
}

async function withVoterLock<T>(voterId: number, fn: () => Promise<T>): Promise<T> {
  const locks = getDbState().voterLocks
  if (locks.has(voterId)) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Suara sedang diproses. Harap tunggu sebentar dan jangan klik ganda.',
    })
  }
  locks.add(voterId)
  try {
    return await fn()
  } finally {
    locks.delete(voterId)
  }
}

function colLetter(colCount: number): string {
  let n = colCount
  let s = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    s = String.fromCharCode(65 + rem) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

function tabRange(tab: TabName, startRow = 1, endRow?: number): string {
  const lastCol = colLetter(TAB_SCHEMAS[tab].length)
  return endRow !== undefined ? `${tab}!A${startRow}:${lastCol}${endRow}` : `${tab}!A${startRow}:${lastCol}`
}

async function ensureSheetIdMap(): Promise<Map<string, number>> {
  const state = getDbState()
  if (state.sheetIdMap.size > 0) {
    return state.sheetIdMap
  }
  const { spreadsheetId } = getGoogleConfig()
  const sheets = getSheetsClient()
  const res = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties(sheetId,title)',
  })
  for (const s of res.data.sheets || []) {
    const title = s.properties?.title
    const id = s.properties?.sheetId
    if (title && typeof id === 'number') {
      state.sheetIdMap.set(title, id)
    }
  }
  return state.sheetIdMap
}

async function ensureTabsExist(tabs: TabName[]): Promise<void> {
  const sheetIdMap = await ensureSheetIdMap()
  const missingTabs = tabs.filter((t) => !sheetIdMap.has(t))
  if (missingTabs.length === 0) return

  const { spreadsheetId } = getGoogleConfig()
  const sheets = getSheetsClient()
  const res = await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: missingTabs.map((title) => ({
        addSheet: { properties: { title } },
      })),
    },
  })

  for (const reply of res.data.replies || []) {
    const props = reply.addSheet?.properties
    if (props?.title && typeof props.sheetId === 'number') {
      sheetIdMap.set(props.title, props.sheetId)
    }
  }

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: 'RAW',
      data: missingTabs.map((tab) => ({
        range: `${tab}!A1`,
        values: [[...TAB_SCHEMAS[tab]]],
      })),
    },
  })
}

async function fetchTabsRaw(tabs: TabName[], skipCache = false): Promise<Record<TabName, string[][]>> {
  const cache = getDbState().tabCache
  const now = Date.now()
  const result = {} as Record<TabName, string[][]>
  const missing: TabName[] = []

  for (const tab of tabs) {
    const cached = cache.get(tab)
    if (!skipCache && cached && cached.expiresAt > now) {
      result[tab] = cached.rows
    } else {
      missing.push(tab)
    }
  }

  if (missing.length > 0) {
    await ensureTabsExist(missing)
    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    const ranges = missing.map((t) => tabRange(t, 1))
    const res = await sheets.spreadsheets.values.batchGet({
      spreadsheetId,
      ranges,
      valueRenderOption: 'UNFORMATTED_VALUE',
    })

    const valueRanges = res.data.valueRanges || []
    missing.forEach((tab, idx) => {
      const rawValues = (valueRanges[idx]?.values || []) as unknown[][]
      const normalized = rawValues.map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))))
      cache.set(tab, { rows: normalized, expiresAt: now + CACHE_TTL_MS })
      result[tab] = normalized
    })
  }

  return result
}

async function readTabDataRows(tab: TabName, skipCache = false): Promise<Array<{ rowNumber: number; values: Record<string, string> }>> {
  const res = await fetchTabsRaw([tab], skipCache)
  const raw = res[tab] || []
  if (raw.length <= 1) return []

  const schema = TAB_SCHEMAS[tab]
  const header = raw[0] || []
  // Map column index by header name if matching, fallback to schema order
  const colIndexByName = schema.map((colName) => {
    const idx = header.findIndex((h) => h.trim() === colName)
    return idx >= 0 ? idx : schema.indexOf(colName)
  })

  const out: Array<{ rowNumber: number; values: Record<string, string> }> = []
  for (let i = 1; i < raw.length; i++) {
    const row = raw[i] || []
    // Skip completely empty trailing rows
    if (row.every((cell) => String(cell).trim() === '')) continue

    const obj: Record<string, string> = {}
    schema.forEach((colName, sIdx) => {
      const cellIdx = colIndexByName[sIdx]!
      obj[colName] = cellIdx >= 0 && row[cellIdx] !== undefined ? String(row[cellIdx]) : ''
    })
    out.push({ rowNumber: i + 1, values: obj })
  }

  return out
}

export async function prefetchTabs(tabs: TabName[], skipCache = false): Promise<void> {
  await fetchTabsRaw(tabs, skipCache)
}

// ============================================================================
// VALUE HELPERS & PARSERS
// ============================================================================
export function parseSheetBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val
  const s = String(val ?? '').trim().toLowerCase()
  return s === 'true' || s === '1' || s === 'yes' || s === 'ya'
}

function toSheetBool(val: boolean): string {
  return val ? 'TRUE' : 'FALSE'
}

function parseIntSafe(val: unknown, fallback = 0): number {
  const n = Number.parseInt(String(val ?? ''), 10)
  return Number.isFinite(n) ? n : fallback
}

function objectToRow(tab: TabName, obj: Record<string, string>): string[] {
  const schema = TAB_SCHEMAS[tab]
  return schema.map((col) => obj[col] ?? '')
}

function nextNumericId(rows: Array<{ values: Record<string, string> }>): number {
  let max = 0
  for (const r of rows) {
    const id = parseIntSafe(r.values.id, 0)
    if (id > max) max = id
  }
  return max + 1
}

export function formatCandidatePublic(raw: CandidateRecord, votesCount = 0): CandidatePublic {
  const { password_hash: _ph, ...rest } = raw
  return {
    ...rest,
    photo_url: raw.photo_drive_id ? `/api/drive-image/${raw.photo_drive_id}` : '',
    video_embed_url: getSafeVideoEmbedUrl(raw.video_url),
    votes_count: votesCount,
  }
}

// ============================================================================
// SETTINGS
// ============================================================================
export const DEFAULT_CLASS_QUOTAS: Record<string, number> = {
  'X-1': 36,
  'X-2': 36,
  'X-Excellent': 32,
  'XI-1': 36,
  'XI-2': 36,
  'XII-1': 35,
  'XII-2': 35,
  'XII-Excellent': 30,
}

export async function getSettingsMap(skipCache = false): Promise<Record<string, string>> {
  const rows = await readTabDataRows('settings', skipCache)
  const map: Record<string, string> = {}
  for (const r of rows) {
    const k = r.values.key.trim()
    if (k) map[k] = r.values.value
  }
  return map
}

export async function getSetting(key: string, defaultVal = ''): Promise<string> {
  const map = await getSettingsMap()
  return key in map ? map[key]! : defaultVal
}

export async function getClassQuotas(): Promise<Record<string, number>> {
  const raw = await getSetting('class_quotas', '')
  if (!raw) return { ...DEFAULT_CLASS_QUOTAS }
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).length > 0) {
      return parsed as Record<string, number>
    }
  } catch {
    // ignore invalid json
  }
  return { ...DEFAULT_CLASS_QUOTAS }
}

export async function getBannedKeywords(): Promise<string[]> {
  const raw = await getSetting('banned_question_keywords', '')
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.map((x) => String(x).trim()).filter(Boolean)
    }
  } catch {
    // fallback comma split
  }
  return raw
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
}

export async function upsertSettings(entries: Record<string, string>): Promise<void> {
  await withWriteLock(async () => {
    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    const existing = await readTabDataRows('settings', true)
    const byKey = new Map<string, { rowNumber: number; values: Record<string, string> }>()
    for (const r of existing) {
      if (r.values.key) byKey.set(r.values.key, r)
    }

    const now = new Date().toISOString()
    const updateData: Array<{ range: string; values: string[][] }> = []
    const appendRows: string[][] = []

    for (const [k, v] of Object.entries(entries)) {
      const found = byKey.get(k)
      const rowValues = [k, String(v ?? ''), now]
      if (found) {
        updateData.push({
          range: `settings!A${found.rowNumber}:C${found.rowNumber}`,
          values: [rowValues],
        })
      } else {
        appendRows.push(rowValues)
      }
    }

    if (updateData.length > 0) {
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: {
          valueInputOption: 'RAW',
          data: updateData,
        },
      })
    }

    if (appendRows.length > 0) {
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: 'settings!A1',
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: appendRows },
      })
    }

    invalidateTabs('settings')
  })
}

export async function deleteSettings(keys: string[]): Promise<void> {
  await withWriteLock(async () => {
    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    const existing = await readTabDataRows('settings', true)
    const keySet = new Set(keys)
    const rowIndexesDesc = existing
      .filter((r) => keySet.has(r.values.key))
      .map((r) => r.rowNumber - 1)
      .sort((a, b) => b - a)

    if (rowIndexesDesc.length === 0) return
    const sheetIdMap = await ensureSheetIdMap()
    const sheetId = sheetIdMap.get('settings')
    if (sheetId === undefined) return

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: rowIndexesDesc.map((idx) => ({
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: idx,
              endIndex: idx + 1,
            },
          },
        })),
      },
    })

    invalidateTabs('settings')
  })
}

// ============================================================================
// ADMINS
// ============================================================================
export async function getAdmins(skipCache = false): Promise<AdminRecord[]> {
  const rows = await readTabDataRows('admins', skipCache)
  return rows.map((r) => ({
    id: parseIntSafe(r.values.id),
    name: r.values.name,
    username: r.values.username,
    email: r.values.email,
    password_hash: r.values.password_hash,
    role: r.values.role || 'admin',
    created_at: r.values.created_at,
  }))
}

// ============================================================================
// CANDIDATES
// ============================================================================
export async function getCandidatesRaw(skipCache = false): Promise<CandidateRecord[]> {
  const rows = await readTabDataRows('candidates', skipCache)
  return rows
    .map((r) => ({
      id: parseIntSafe(r.values.id),
      candidate_number: parseIntSafe(r.values.candidate_number),
      username: r.values.username,
      password_hash: r.values.password_hash,
      chairman_name: r.values.chairman_name,
      vice_chairman_name: r.values.vice_chairman_name,
      slogan: r.values.slogan,
      motto: r.values.motto,
      photo_drive_id: r.values.photo_drive_id,
      photo_url: r.values.photo_drive_id ? `/api/drive-image/${r.values.photo_drive_id}` : '',
      video_url: r.values.video_url,
      video_embed_url: getSafeVideoEmbedUrl(r.values.video_url),
      instagram: r.values.instagram,
      vision: r.values.vision,
      mission: r.values.mission,
      programs: r.values.programs,
      color: r.values.color || '#3B82F6',
      created_at: r.values.created_at,
      updated_at: r.values.updated_at,
    }))
    .sort((a, b) => a.candidate_number - b.candidate_number)
}

export async function getVotesRaw(skipCache = false): Promise<VoteRecord[]> {
  const rows = await readTabDataRows('votes', skipCache)
  return rows.map((r) => ({
    id: parseIntSafe(r.values.id),
    voter_token_hash: r.values.voter_token_hash,
    candidate_id: parseIntSafe(r.values.candidate_id),
    vote_hash: r.values.vote_hash,
    status: r.values.status || 'valid',
    created_at: r.values.created_at,
  }))
}

export async function getCandidateVoteCounts(skipCache = false): Promise<Map<number, number>> {
  const votes = await getVotesRaw(skipCache)
  const counts = new Map<number, number>()
  for (const v of votes) {
    if (v.status.toLowerCase() === 'annulled') continue
    counts.set(v.candidate_id, (counts.get(v.candidate_id) || 0) + 1)
  }
  return counts
}

export async function getCandidatesWithTallies(skipCache = false): Promise<CandidatePublic[]> {
  await prefetchTabs(['candidates', 'votes'], skipCache)
  const [cands, counts] = await Promise.all([getCandidatesRaw(), getCandidateVoteCounts()])
  return cands.map((c) => formatCandidatePublic(c, counts.get(c.id) || 0))
}

export async function createCandidate(input: {
  candidate_number: number
  username: string
  password_hash: string
  chairman_name: string
  vice_chairman_name: string
  slogan: string
  motto: string
  photo_drive_id: string
  video_url: string
  instagram: string
  vision: string
  mission: string
  programs: string
  color: string
}): Promise<CandidateRecord> {
  return withWriteLock(async () => {
    const existing = await readTabDataRows('candidates', true)
    const dupNum = existing.some((r) => parseIntSafe(r.values.candidate_number) === input.candidate_number)
    if (dupNum) {
      throw createError({ statusCode: 422, statusMessage: `Nomor urut ${input.candidate_number} sudah digunakan.` })
    }
    const dupUser = existing.some((r) => r.values.username.toLowerCase() === input.username.toLowerCase())
    if (dupUser) {
      throw createError({ statusCode: 422, statusMessage: `Username ${input.username} sudah digunakan.` })
    }

    const id = nextNumericId(existing)
    const now = new Date().toISOString()
    const rowObj: Record<string, string> = {
      id: String(id),
      candidate_number: String(input.candidate_number),
      username: input.username,
      password_hash: input.password_hash,
      chairman_name: input.chairman_name,
      vice_chairman_name: input.vice_chairman_name,
      slogan: input.slogan,
      motto: input.motto,
      photo_drive_id: input.photo_drive_id,
      video_url: input.video_url,
      instagram: input.instagram,
      vision: input.vision,
      mission: input.mission,
      programs: input.programs,
      color: input.color,
      created_at: now,
      updated_at: now,
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'candidates!A1',
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [objectToRow('candidates', rowObj)] },
    })

    invalidateTabs('candidates')
    const created = (await getCandidatesRaw(true)).find((c) => c.id === id)
    if (!created) throw createError({ statusCode: 500, statusMessage: 'Gagal memuat data paslon baru.' })
    return created
  })
}

export async function updateCandidateById(
  id: number,
  patch: Partial<{
    candidate_number: number
    username: string
    password_hash: string
    chairman_name: string
    vice_chairman_name: string
    slogan: string
    motto: string
    photo_drive_id: string
    video_url: string
    instagram: string
    vision: string
    mission: string
    programs: string
    color: string
  }>
): Promise<CandidateRecord> {
  return withWriteLock(async () => {
    const existing = await readTabDataRows('candidates', true)
    const found = existing.find((r) => parseIntSafe(r.values.id) === id)
    if (!found) {
      throw createError({ statusCode: 404, statusMessage: 'Pasangan calon tidak ditemukan.' })
    }

    if (
      patch.candidate_number !== undefined &&
      existing.some(
        (r) => parseIntSafe(r.values.id) !== id && parseIntSafe(r.values.candidate_number) === patch.candidate_number
      )
    ) {
      throw createError({ statusCode: 422, statusMessage: `Nomor urut ${patch.candidate_number} sudah digunakan.` })
    }

    if (
      patch.username !== undefined &&
      existing.some(
        (r) => parseIntSafe(r.values.id) !== id && r.values.username.toLowerCase() === patch.username!.toLowerCase()
      )
    ) {
      throw createError({ statusCode: 422, statusMessage: `Username ${patch.username} sudah digunakan.` })
    }

    const now = new Date().toISOString()
    const merged: Record<string, string> = {
      ...found.values,
      ...(patch.candidate_number !== undefined ? { candidate_number: String(patch.candidate_number) } : {}),
      ...(patch.username !== undefined ? { username: patch.username } : {}),
      ...(patch.password_hash !== undefined ? { password_hash: patch.password_hash } : {}),
      ...(patch.chairman_name !== undefined ? { chairman_name: patch.chairman_name } : {}),
      ...(patch.vice_chairman_name !== undefined ? { vice_chairman_name: patch.vice_chairman_name } : {}),
      ...(patch.slogan !== undefined ? { slogan: patch.slogan } : {}),
      ...(patch.motto !== undefined ? { motto: patch.motto } : {}),
      ...(patch.photo_drive_id !== undefined ? { photo_drive_id: patch.photo_drive_id } : {}),
      ...(patch.video_url !== undefined ? { video_url: patch.video_url } : {}),
      ...(patch.instagram !== undefined ? { instagram: patch.instagram } : {}),
      ...(patch.vision !== undefined ? { vision: patch.vision } : {}),
      ...(patch.mission !== undefined ? { mission: patch.mission } : {}),
      ...(patch.programs !== undefined ? { programs: patch.programs } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      updated_at: now,
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: tabRange('candidates', found.rowNumber, found.rowNumber),
      valueInputOption: 'RAW',
      requestBody: { values: [objectToRow('candidates', merged)] },
    })

    invalidateTabs('candidates')
    const updated = (await getCandidatesRaw(true)).find((c) => c.id === id)
    if (!updated) throw createError({ statusCode: 500, statusMessage: 'Gagal memperbarui paslon.' })
    return updated
  })
}

export async function deleteCandidateById(id: number): Promise<string> {
  return withWriteLock(async () => {
    const existing = await readTabDataRows('candidates', true)
    const found = existing.find((r) => parseIntSafe(r.values.id) === id)
    if (!found) {
      throw createError({ statusCode: 404, statusMessage: 'Pasangan calon tidak ditemukan.' })
    }

    const photoDriveId = found.values.photo_drive_id || ''
    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    const sheetIdMap = await ensureSheetIdMap()
    const sheetId = sheetIdMap.get('candidates')
    if (sheetId === undefined) throw createError({ statusCode: 500, statusMessage: 'Sheet candidates tidak ditemukan.' })

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: found.rowNumber - 1,
                endIndex: found.rowNumber,
              },
            },
          },
        ],
      },
    })

    invalidateTabs('candidates')
    return photoDriveId
  })
}

// ============================================================================
// VOTERS & ATOMIC VOTING
// ============================================================================
function mapVoterRow(values: Record<string, string>): VoterPublic {
  const attRaw = values.attendance_number.trim()
  const votedCandRaw = values.voted_candidate_id.trim()
  return {
    id: parseIntSafe(values.id),
    nis: values.nis,
    name: values.name,
    class_name: values.class_name,
    attendance_number: attRaw !== '' ? parseIntSafe(attRaw) : null,
    gender: values.gender.toUpperCase() === 'P' ? 'P' : 'L',
    token: values.token.trim().toUpperCase(),
    has_voted: parseSheetBool(values.has_voted),
    voted_at: values.voted_at,
    voting_ip: values.voting_ip,
    voted_candidate_id: votedCandRaw !== '' ? parseIntSafe(votedCandRaw) : null,
    vote_hash: values.vote_hash,
    is_banned: parseSheetBool(values.is_banned),
    banned_at: values.banned_at,
    ban_reason: values.ban_reason,
    created_at: values.created_at,
    updated_at: values.updated_at,
  }
}

export async function getVoters(skipCache = false): Promise<VoterPublic[]> {
  const rows = await readTabDataRows('voters', skipCache)
  return rows.map((r) => mapVoterRow(r.values))
}

export async function findVoterById(id: number, skipCache = false): Promise<VoterPublic | null> {
  const voters = await getVoters(skipCache)
  return voters.find((v) => v.id === id) || null
}

export async function createVotersBatch(
  inputs: Array<{
    nis: string
    name: string
    class_name: string
    attendance_number: number | null
    gender: 'L' | 'P'
    token: string
  }>
): Promise<VoterPublic[]> {
  if (inputs.length === 0) return []

  return withWriteLock(async () => {
    const existing = await readTabDataRows('voters', true)
    let nextId = nextNumericId(existing)
    const now = new Date().toISOString()

    const createdRows: string[][] = []
    const createdRecords: VoterPublic[] = []

    for (const item of inputs) {
      const id = nextId++
      const rowObj: Record<string, string> = {
        id: String(id),
        nis: item.nis,
        name: item.name,
        class_name: item.class_name,
        attendance_number: item.attendance_number !== null ? String(item.attendance_number) : '',
        gender: item.gender,
        token: item.token.toUpperCase(),
        has_voted: 'FALSE',
        voted_at: '',
        voting_ip: '',
        voted_candidate_id: '',
        vote_hash: '',
        is_banned: 'FALSE',
        banned_at: '',
        ban_reason: '',
        created_at: now,
        updated_at: now,
      }
      createdRows.push(objectToRow('voters', rowObj))
      createdRecords.push(mapVoterRow(rowObj))
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'voters!A1',
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: createdRows },
    })

    invalidateTabs('voters')
    return createdRecords
  })
}

export async function updateVoterById(
  id: number,
  patch: Partial<{
    nis: string
    name: string
    class_name: string
    attendance_number: number | null
    gender: 'L' | 'P'
    token: string
    has_voted: boolean
    voted_at: string
    voting_ip: string
    voted_candidate_id: number | null
    vote_hash: string
    is_banned: boolean
    banned_at: string
    ban_reason: string
  }>
): Promise<VoterPublic> {
  return withWriteLock(async () => {
    const existing = await readTabDataRows('voters', true)
    const found = existing.find((r) => parseIntSafe(r.values.id) === id)
    if (!found) {
      throw createError({ statusCode: 404, statusMessage: 'Data pemilih tidak ditemukan.' })
    }

    if (patch.nis !== undefined && existing.some((r) => parseIntSafe(r.values.id) !== id && r.values.nis === patch.nis)) {
      throw createError({ statusCode: 422, statusMessage: `NIS ${patch.nis} sudah digunakan pemilih lain.` })
    }
    if (
      patch.token !== undefined &&
      existing.some(
        (r) => parseIntSafe(r.values.id) !== id && r.values.token.trim().toUpperCase() === patch.token!.trim().toUpperCase()
      )
    ) {
      throw createError({ statusCode: 422, statusMessage: `Token ${patch.token} sudah digunakan pemilih lain.` })
    }

    const now = new Date().toISOString()
    const merged: Record<string, string> = {
      ...found.values,
      ...(patch.nis !== undefined ? { nis: patch.nis } : {}),
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.class_name !== undefined ? { class_name: patch.class_name } : {}),
      ...(patch.attendance_number !== undefined
        ? { attendance_number: patch.attendance_number !== null ? String(patch.attendance_number) : '' }
        : {}),
      ...(patch.gender !== undefined ? { gender: patch.gender } : {}),
      ...(patch.token !== undefined ? { token: patch.token.toUpperCase() } : {}),
      ...(patch.has_voted !== undefined ? { has_voted: toSheetBool(patch.has_voted) } : {}),
      ...(patch.voted_at !== undefined ? { voted_at: patch.voted_at } : {}),
      ...(patch.voting_ip !== undefined ? { voting_ip: patch.voting_ip } : {}),
      ...(patch.voted_candidate_id !== undefined
        ? { voted_candidate_id: patch.voted_candidate_id !== null ? String(patch.voted_candidate_id) : '' }
        : {}),
      ...(patch.vote_hash !== undefined ? { vote_hash: patch.vote_hash } : {}),
      ...(patch.is_banned !== undefined ? { is_banned: toSheetBool(patch.is_banned) } : {}),
      ...(patch.banned_at !== undefined ? { banned_at: patch.banned_at } : {}),
      ...(patch.ban_reason !== undefined ? { ban_reason: patch.ban_reason } : {}),
      updated_at: now,
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: tabRange('voters', found.rowNumber, found.rowNumber),
      valueInputOption: 'RAW',
      requestBody: { values: [objectToRow('voters', merged)] },
    })

    invalidateTabs('voters')
    return mapVoterRow(merged)
  })
}

export async function recordVoteAtomic(
  voterId: number,
  candidateId: number,
  votingIp: string
): Promise<{ voter: VoterPublic; voteHash: string; voteTime: string }> {
  return withVoterLock(voterId, async () => {
    return withWriteLock(async () => {
      await prefetchTabs(['settings', 'voters', 'candidates', 'votes'], true)
      const settings = await getSettingsMap()
      if ((settings.is_active ?? '1') !== '1') {
        throw createError({
          statusCode: 403,
          statusMessage: 'Sesi pemilihan telah ditutup oleh panitia.',
        })
      }

      const voterRows = await readTabDataRows('voters')
      const foundVoterRow = voterRows.find((r) => parseIntSafe(r.values.id) === voterId)
      if (!foundVoterRow) {
        throw createError({ statusCode: 404, statusMessage: 'Akun pemilih tidak ditemukan.' })
      }
      const voter = mapVoterRow(foundVoterRow.values)
      if (voter.is_banned) {
        throw createError({
          statusCode: 403,
          statusMessage: `Akun Anda diblokir oleh panitia. Alasan: ${voter.ban_reason || 'Pelanggaran tata tertib.'}`,
        })
      }
      if (voter.has_voted) {
        throw createError({
          statusCode: 409,
          statusMessage: 'Hak suara untuk akun pemilih ini sudah digunakan sebelumnya.',
        })
      }

      const candidates = await getCandidatesRaw()
      const candidate = candidates.find((c) => c.id === candidateId)
      if (!candidate) {
        throw createError({ statusCode: 404, statusMessage: 'Kandidat tidak valid atau tidak ditemukan.' })
      }

      const voteRows = await readTabDataRows('votes')
      const nextVoteId = nextNumericId(voteRows)
      const voteHash = createVoteHash()
      const nowIso = new Date().toISOString()

      const voteObj: Record<string, string> = {
        id: String(nextVoteId),
        voter_token_hash: hashVoterToken(voter.token),
        candidate_id: String(candidate.id),
        vote_hash: voteHash,
        status: 'valid',
        created_at: nowIso,
      }

      const updatedVoterObj: Record<string, string> = {
        ...foundVoterRow.values,
        has_voted: 'TRUE',
        voted_at: nowIso,
        voting_ip: votingIp,
        voted_candidate_id: String(candidate.id),
        vote_hash: voteHash,
        updated_at: nowIso,
      }

      const { spreadsheetId } = getGoogleConfig()
      const sheets = getSheetsClient()

      // Append vote first (append-only) then mark voter
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: 'votes!A1',
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: [objectToRow('votes', voteObj)] },
      })

      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: tabRange('voters', foundVoterRow.rowNumber, foundVoterRow.rowNumber),
        valueInputOption: 'RAW',
        requestBody: { values: [objectToRow('voters', updatedVoterObj)] },
      })

      invalidateTabs('voters', 'votes')
      return {
        voter: mapVoterRow(updatedVoterObj),
        voteHash,
        voteTime: nowIso,
      }
    })
  })
}

export async function annulVoterVote(voterId: number): Promise<VoterPublic> {
  return withWriteLock(async () => {
    await prefetchTabs(['voters', 'votes'], true)
    const voterRows = await readTabDataRows('voters')
    const foundVoter = voterRows.find((r) => parseIntSafe(r.values.id) === voterId)
    if (!foundVoter) {
      throw createError({ statusCode: 404, statusMessage: 'Data pemilih tidak ditemukan.' })
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    const voteHash = foundVoter.values.vote_hash.trim()
    const tokenHash = hashVoterToken(foundVoter.values.token)

    if (voteHash || tokenHash) {
      const voteRows = await readTabDataRows('votes')
      const matchingVotes = voteRows.filter(
        (vr) =>
          vr.values.status.toLowerCase() !== 'annulled' &&
          ((voteHash && vr.values.vote_hash === voteHash) ||
            (!voteHash && vr.values.voter_token_hash === tokenHash))
      )

      if (matchingVotes.length > 0) {
        await sheets.spreadsheets.values.batchUpdate({
          spreadsheetId,
          requestBody: {
            valueInputOption: 'RAW',
            data: matchingVotes.map((vr) => ({
              range: tabRange('votes', vr.rowNumber, vr.rowNumber),
              values: [objectToRow('votes', { ...vr.values, status: 'annulled' })],
            })),
          },
        })
      }
    }

    const nowIso = new Date().toISOString()
    const updatedVoterObj: Record<string, string> = {
      ...foundVoter.values,
      has_voted: 'FALSE',
      voted_at: '',
      voting_ip: '',
      voted_candidate_id: '',
      vote_hash: '',
      updated_at: nowIso,
    }

    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: tabRange('voters', foundVoter.rowNumber, foundVoter.rowNumber),
      valueInputOption: 'RAW',
      requestBody: { values: [objectToRow('voters', updatedVoterObj)] },
    })

    invalidateTabs('voters', 'votes')
    return mapVoterRow(updatedVoterObj)
  })
}

export async function deleteVoterById(voterId: number): Promise<void> {
  await withWriteLock(async () => {
    await prefetchTabs(['voters', 'votes'], true)
    const voterRows = await readTabDataRows('voters')
    const foundVoter = voterRows.find((r) => parseIntSafe(r.values.id) === voterId)
    if (!foundVoter) {
      throw createError({ statusCode: 404, statusMessage: 'Data pemilih tidak ditemukan.' })
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()

    if (parseSheetBool(foundVoter.values.has_voted)) {
      const voteHash = foundVoter.values.vote_hash.trim()
      const voteRows = await readTabDataRows('votes')
      const matchingVotes = voteRows.filter(
        (vr) => vr.values.status.toLowerCase() !== 'annulled' && voteHash && vr.values.vote_hash === voteHash
      )
      if (matchingVotes.length > 0) {
        await sheets.spreadsheets.values.batchUpdate({
          spreadsheetId,
          requestBody: {
            valueInputOption: 'RAW',
            data: matchingVotes.map((vr) => ({
              range: tabRange('votes', vr.rowNumber, vr.rowNumber),
              values: [objectToRow('votes', { ...vr.values, status: 'annulled' })],
            })),
          },
        })
      }
    }

    const sheetIdMap = await ensureSheetIdMap()
    const sheetId = sheetIdMap.get('voters')
    if (sheetId === undefined) throw createError({ statusCode: 500, statusMessage: 'Sheet voters tidak ditemukan.' })

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: foundVoter.rowNumber - 1,
                endIndex: foundVoter.rowNumber,
              },
            },
          },
        ],
      },
    })

    invalidateTabs('voters', 'votes')
  })
}

export async function resetVotesClean(): Promise<void> {
  await withWriteLock(async () => {
    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()

    await sheets.spreadsheets.values.clear({
      spreadsheetId,
      range: 'votes!A2:Z',
    })

    const voterRows = await readTabDataRows('voters', true)
    if (voterRows.length > 0) {
      const nowIso = new Date().toISOString()
      const data = voterRows.map((r) => ({
        range: tabRange('voters', r.rowNumber, r.rowNumber),
        values: [
          objectToRow('voters', {
            ...r.values,
            has_voted: 'FALSE',
            voted_at: '',
            voting_ip: '',
            voted_candidate_id: '',
            vote_hash: '',
            updated_at: nowIso,
          }),
        ],
      }))

      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: {
          valueInputOption: 'RAW',
          data,
        },
      })
    }

    invalidateTabs('voters', 'votes')
  })
}

export async function resetAllVotersAndVotes(): Promise<void> {
  await withWriteLock(async () => {
    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()

    await sheets.spreadsheets.values.batchClear({
      spreadsheetId,
      requestBody: {
        ranges: ['votes!A2:Z', 'voters!A2:Z'],
      },
    })

    invalidateTabs('voters', 'votes')
  })
}

export async function resetClassVotersAndRegenerate(
  className: string,
  count: number,
  generateTokenFn: () => string
): Promise<{ created: number }> {
  return withWriteLock(async () => {
    await prefetchTabs(['voters', 'votes'], true)
    const voterRows = await readTabDataRows('voters')
    const classRows = voterRows.filter((r) => r.values.class_name === className)
    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()

    // Annul votes of any class voter who had voted
    const voteHashes = classRows
      .filter((r) => parseSheetBool(r.values.has_voted) && r.values.vote_hash.trim() !== '')
      .map((r) => r.values.vote_hash.trim())

    if (voteHashes.length > 0) {
      const voteRows = await readTabDataRows('votes')
      const hashSet = new Set(voteHashes)
      const matchingVotes = voteRows.filter(
        (vr) => vr.values.status.toLowerCase() !== 'annulled' && hashSet.has(vr.values.vote_hash.trim())
      )
      if (matchingVotes.length > 0) {
        await sheets.spreadsheets.values.batchUpdate({
          spreadsheetId,
          requestBody: {
            valueInputOption: 'RAW',
            data: matchingVotes.map((vr) => ({
              range: tabRange('votes', vr.rowNumber, vr.rowNumber),
              values: [objectToRow('votes', { ...vr.values, status: 'annulled' })],
            })),
          },
        })
      }
    }

    // Delete existing class rows descending
    if (classRows.length > 0) {
      const sheetIdMap = await ensureSheetIdMap()
      const sheetId = sheetIdMap.get('voters')
      if (sheetId !== undefined) {
        const desc = classRows.map((r) => r.rowNumber - 1).sort((a, b) => b - a)
        await sheets.spreadsheets.batchUpdate({
          spreadsheetId,
          requestBody: {
            requests: desc.map((idx) => ({
              deleteDimension: {
                range: { sheetId, dimension: 'ROWS', startIndex: idx, endIndex: idx + 1 },
              },
            })),
          },
        })
      }
    }

    // Reload remaining voters to ensure unique NIS/IDs
    const remainingRows = await readTabDataRows('voters', true)
    let nextId = nextNumericId(remainingRows)
    const usedNis = new Set(remainingRows.map((r) => r.values.nis))
    const cleanClassCode = className.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    const now = new Date().toISOString()

    const toAppend: string[][] = []
    for (let absen = 1; absen <= count; absen++) {
      let nis = `${cleanClassCode}-${String(absen).padStart(2, '0')}`
      let suffix = 1
      while (usedNis.has(nis)) {
        nis = `${cleanClassCode}-${String(absen).padStart(2, '0')}-${suffix++}`
      }
      usedNis.add(nis)

      const rowObj: Record<string, string> = {
        id: String(nextId++),
        nis,
        name: `Siswa ${className} #${absen}`,
        class_name: className,
        attendance_number: String(absen),
        gender: absen % 2 === 0 ? 'P' : 'L',
        token: generateTokenFn(),
        has_voted: 'FALSE',
        voted_at: '',
        voting_ip: '',
        voted_candidate_id: '',
        vote_hash: '',
        is_banned: 'FALSE',
        banned_at: '',
        ban_reason: '',
        created_at: now,
        updated_at: now,
      }
      toAppend.push(objectToRow('voters', rowObj))
    }

    if (toAppend.length > 0) {
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range: 'voters!A1',
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: { values: toAppend },
      })
    }

    invalidateTabs('voters', 'votes')
    return { created: toAppend.length }
  })
}

// ============================================================================
// CANDIDATE QUESTIONS (Q&A)
// ============================================================================
export async function getCandidateQuestions(skipCache = false): Promise<CandidateQuestionItem[]> {
  const rows = await readTabDataRows('candidate_questions', skipCache)
  return rows.map((r) => ({
    id: parseIntSafe(r.values.id),
    candidate_id: parseIntSafe(r.values.candidate_id),
    student_name: r.values.student_name || 'Siswa',
    student_class: r.values.student_class || 'X-1',
    question: r.values.question,
    answer: r.values.answer,
    answered_at: r.values.answered_at,
    is_approved: r.values.is_approved === '' ? true : parseSheetBool(r.values.is_approved),
    created_at: r.values.created_at,
  }))
}

export async function createCandidateQuestion(input: {
  candidate_id: number
  student_name: string
  student_class: string
  question: string
}): Promise<CandidateQuestionItem> {
  return withWriteLock(async () => {
    const existing = await readTabDataRows('candidate_questions', true)
    const id = nextNumericId(existing)
    const now = new Date().toISOString()

    const obj: Record<string, string> = {
      id: String(id),
      candidate_id: String(input.candidate_id),
      student_name: input.student_name,
      student_class: input.student_class,
      question: input.question,
      answer: '',
      answered_at: '',
      is_approved: 'TRUE',
      created_at: now,
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'candidate_questions!A1',
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [objectToRow('candidate_questions', obj)] },
    })

    invalidateTabs('candidate_questions')
    return {
      id,
      candidate_id: input.candidate_id,
      student_name: input.student_name,
      student_class: input.student_class,
      question: input.question,
      answer: '',
      answered_at: '',
      is_approved: true,
      created_at: now,
    }
  })
}

export async function answerCandidateQuestion(
  questionId: number,
  candidateId: number,
  answerText: string
): Promise<CandidateQuestionItem> {
  return withWriteLock(async () => {
    const existing = await readTabDataRows('candidate_questions', true)
    const found = existing.find(
      (r) => parseIntSafe(r.values.id) === questionId && parseIntSafe(r.values.candidate_id) === candidateId
    )
    if (!found) {
      throw createError({ statusCode: 404, statusMessage: 'Pertanyaan tidak ditemukan untuk paslon ini.' })
    }

    const now = new Date().toISOString()
    const merged: Record<string, string> = {
      ...found.values,
      answer: answerText,
      answered_at: now,
      is_approved: 'TRUE',
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: tabRange('candidate_questions', found.rowNumber, found.rowNumber),
      valueInputOption: 'RAW',
      requestBody: { values: [objectToRow('candidate_questions', merged)] },
    })

    invalidateTabs('candidate_questions')
    return {
      id: parseIntSafe(merged.id),
      candidate_id: parseIntSafe(merged.candidate_id),
      student_name: merged.student_name,
      student_class: merged.student_class,
      question: merged.question,
      answer: merged.answer,
      answered_at: merged.answered_at,
      is_approved: true,
      created_at: merged.created_at,
    }
  })
}

// ============================================================================
// VOTER WISHES (POHON HARAPAN)
// ============================================================================
const VALID_WISH_COLORS = ['amber', 'emerald', 'sky', 'purple', 'rose'] as const

export async function getVoterWishes(skipCache = false): Promise<VoterWishItem[]> {
  const rows = await readTabDataRows('voter_wishes', skipCache)
  return rows.map((r) => {
    const c = r.values.color_tag.trim().toLowerCase()
    const colorTag = VALID_WISH_COLORS.includes(c as VoterWishItem['color_tag'])
      ? (c as VoterWishItem['color_tag'])
      : 'amber'
    return {
      id: parseIntSafe(r.values.id),
      voter_id: r.values.voter_id.trim() !== '' ? parseIntSafe(r.values.voter_id) : null,
      student_name: r.values.student_name || 'Anonim',
      student_class: r.values.student_class,
      wish: r.values.wish,
      color_tag: colorTag,
      likes_count: parseIntSafe(r.values.likes_count, 0),
      is_visible: r.values.is_visible === '' ? true : parseSheetBool(r.values.is_visible),
      created_at: r.values.created_at,
    }
  })
}

export async function createVoterWish(input: {
  voter_id: number | null
  student_name: string
  student_class: string
  wish: string
  color_tag: VoterWishItem['color_tag']
  is_visible: boolean
}): Promise<VoterWishItem> {
  return withWriteLock(async () => {
    const existing = await readTabDataRows('voter_wishes', true)
    const id = nextNumericId(existing)
    const now = new Date().toISOString()

    const obj: Record<string, string> = {
      id: String(id),
      voter_id: input.voter_id !== null ? String(input.voter_id) : '',
      student_name: input.student_name,
      student_class: input.student_class,
      wish: input.wish,
      color_tag: input.color_tag,
      likes_count: '0',
      is_visible: toSheetBool(input.is_visible),
      created_at: now,
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'voter_wishes!A1',
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [objectToRow('voter_wishes', obj)] },
    })

    invalidateTabs('voter_wishes')
    return {
      id,
      voter_id: input.voter_id,
      student_name: input.student_name,
      student_class: input.student_class,
      wish: input.wish,
      color_tag: input.color_tag,
      likes_count: 0,
      is_visible: input.is_visible,
      created_at: now,
    }
  })
}

export async function updateVoterWishById(
  id: number,
  patch: Partial<{
    student_name: string
    student_class: string
    wish: string
    color_tag: VoterWishItem['color_tag']
    is_visible: boolean
    incrementLike: boolean
  }>
): Promise<VoterWishItem> {
  return withWriteLock(async () => {
    const existing = await readTabDataRows('voter_wishes', true)
    const found = existing.find((r) => parseIntSafe(r.values.id) === id)
    if (!found) {
      throw createError({ statusCode: 404, statusMessage: 'Pesan harapan tidak ditemukan.' })
    }

    const currentLikes = parseIntSafe(found.values.likes_count, 0)
    const merged: Record<string, string> = {
      ...found.values,
      ...(patch.student_name !== undefined ? { student_name: patch.student_name } : {}),
      ...(patch.student_class !== undefined ? { student_class: patch.student_class } : {}),
      ...(patch.wish !== undefined ? { wish: patch.wish } : {}),
      ...(patch.color_tag !== undefined ? { color_tag: patch.color_tag } : {}),
      ...(patch.is_visible !== undefined ? { is_visible: toSheetBool(patch.is_visible) } : {}),
      ...(patch.incrementLike ? { likes_count: String(currentLikes + 1) } : {}),
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: tabRange('voter_wishes', found.rowNumber, found.rowNumber),
      valueInputOption: 'RAW',
      requestBody: { values: [objectToRow('voter_wishes', merged)] },
    })

    invalidateTabs('voter_wishes')
    return {
      id: parseIntSafe(merged.id),
      voter_id: merged.voter_id.trim() !== '' ? parseIntSafe(merged.voter_id) : null,
      student_name: merged.student_name,
      student_class: merged.student_class,
      wish: merged.wish,
      color_tag: (VALID_WISH_COLORS.includes(merged.color_tag as VoterWishItem['color_tag'])
        ? merged.color_tag
        : 'amber') as VoterWishItem['color_tag'],
      likes_count: parseIntSafe(merged.likes_count, 0),
      is_visible: parseSheetBool(merged.is_visible),
      created_at: merged.created_at,
    }
  })
}

export async function deleteVoterWishById(id: number): Promise<void> {
  await withWriteLock(async () => {
    const existing = await readTabDataRows('voter_wishes', true)
    const found = existing.find((r) => parseIntSafe(r.values.id) === id)
    if (!found) {
      throw createError({ statusCode: 404, statusMessage: 'Pesan harapan tidak ditemukan.' })
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    const sheetIdMap = await ensureSheetIdMap()
    const sheetId = sheetIdMap.get('voter_wishes')
    if (sheetId === undefined) throw createError({ statusCode: 500, statusMessage: 'Sheet voter_wishes tidak ditemukan.' })

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: found.rowNumber - 1,
                endIndex: found.rowNumber,
              },
            },
          },
        ],
      },
    })

    invalidateTabs('voter_wishes')
  })
}

// ============================================================================
// EXHIBITION STANDS & PUBLIC STAND VOTING
// ============================================================================
function mapStandRow(values: Record<string, string>, votesCount = 0): StandItem {
  return {
    id: parseIntSafe(values.id),
    stand_number: parseIntSafe(values.stand_number),
    name: values.name || 'Stand Tanpa Nama',
    team_or_class: values.team_or_class || '',
    category: values.category || '',
    description: values.description || '',
    icon: values.icon || '🏪',
    color: values.color || '#4F46E5',
    is_active: values.is_active === '' ? true : parseSheetBool(values.is_active),
    votes_count: votesCount,
    created_at: values.created_at,
    updated_at: values.updated_at,
  }
}

export async function getStandsRaw(skipCache = false): Promise<StandItem[]> {
  const rows = await readTabDataRows('stands', skipCache)
  return rows
    .map((r) => mapStandRow(r.values))
    .sort((a, b) => a.stand_number - b.stand_number || a.id - b.id)
}

export async function getStandVoteCounts(skipCache = false): Promise<Map<number, number>> {
  const rows = await readTabDataRows('stand_votes', skipCache)
  const counts = new Map<number, number>()
  for (const r of rows) {
    const standId = parseIntSafe(r.values.stand_id)
    if (standId > 0) {
      counts.set(standId, (counts.get(standId) || 0) + 1)
    }
  }
  return counts
}

export async function getStandsWithTallies(skipCache = false): Promise<StandItem[]> {
  await prefetchTabs(['stands', 'stand_votes'], skipCache)
  const [stands, counts] = await Promise.all([getStandsRaw(), getStandVoteCounts()])
  const totalVotes = Array.from(counts.values()).reduce((sum, n) => sum + n, 0)

  return stands.map((s) => {
    const votes = counts.get(s.id) || 0
    return {
      ...s,
      votes_count: votes,
      percentage: totalVotes > 0 ? Math.round((votes / totalVotes) * 1000) / 10 : 0,
    }
  })
}

export async function createStand(input: {
  stand_number: number
  name: string
  team_or_class: string
  category: string
  description: string
  icon: string
  color: string
  is_active: boolean
}): Promise<StandItem> {
  return withWriteLock(async () => {
    await ensureTabsExist(['stands'])
    const existing = await readTabDataRows('stands', true)
    const id = nextNumericId(existing)
    const now = new Date().toISOString()

    const obj: Record<string, string> = {
      id: String(id),
      stand_number: String(input.stand_number),
      name: input.name,
      team_or_class: input.team_or_class,
      category: input.category,
      description: input.description,
      icon: input.icon || '🏪',
      color: input.color || '#4F46E5',
      is_active: toSheetBool(input.is_active),
      created_at: now,
      updated_at: now,
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'stands!A1',
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [objectToRow('stands', obj)] },
    })

    invalidateTabs('stands')
    return mapStandRow(obj, 0)
  })
}

export async function updateStandById(
  id: number,
  patch: Partial<{
    stand_number: number
    name: string
    team_or_class: string
    category: string
    description: string
    icon: string
    color: string
    is_active: boolean
  }>
): Promise<StandItem> {
  return withWriteLock(async () => {
    await ensureTabsExist(['stands'])
    const existing = await readTabDataRows('stands', true)
    const found = existing.find((r) => parseIntSafe(r.values.id) === id)
    if (!found) {
      throw createError({ statusCode: 404, statusMessage: 'Stand tidak ditemukan.' })
    }

    const now = new Date().toISOString()
    const merged: Record<string, string> = {
      ...found.values,
      ...(patch.stand_number !== undefined ? { stand_number: String(patch.stand_number) } : {}),
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.team_or_class !== undefined ? { team_or_class: patch.team_or_class } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.is_active !== undefined ? { is_active: toSheetBool(patch.is_active) } : {}),
      updated_at: now,
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: tabRange('stands', found.rowNumber, found.rowNumber),
      valueInputOption: 'RAW',
      requestBody: { values: [objectToRow('stands', merged)] },
    })

    invalidateTabs('stands')
    return mapStandRow(merged, 0)
  })
}

export async function deleteStandById(id: number): Promise<void> {
  await withWriteLock(async () => {
    await ensureTabsExist(['stands'])
    const existing = await readTabDataRows('stands', true)
    const found = existing.find((r) => parseIntSafe(r.values.id) === id)
    if (!found) {
      throw createError({ statusCode: 404, statusMessage: 'Stand tidak ditemukan.' })
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    const sheetIdMap = await ensureSheetIdMap()
    const sheetId = sheetIdMap.get('stands')
    if (sheetId === undefined) throw createError({ statusCode: 500, statusMessage: 'Sheet stands tidak ditemukan.' })

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: found.rowNumber - 1,
                endIndex: found.rowNumber,
              },
            },
          },
        ],
      },
    })

    invalidateTabs('stands')
  })
}

export async function recordStandVote(input: {
  standId: number
  voterMarker: string
  ipAddress: string
}): Promise<{ stand: StandItem; voteCode: string; votedAt: string }> {
  return withWriteLock(async () => {
    await ensureTabsExist(['stands', 'stand_votes'])
    const [standRows, voteRows] = await Promise.all([
      readTabDataRows('stands', true),
      readTabDataRows('stand_votes', true),
    ])

    const standRow = standRows.find((r) => parseIntSafe(r.values.id) === input.standId)
    if (!standRow) {
      throw createError({ statusCode: 404, statusMessage: 'Stand pilihan tidak ditemukan.' })
    }

    const stand = mapStandRow(standRow.values)
    if (!stand.is_active) {
      throw createError({ statusCode: 400, statusMessage: 'Stand tersebut sedang tidak aktif untuk voting.' })
    }

    const nextId = nextNumericId(voteRows)
    const now = new Date().toISOString()
    const voteCode = createVoteHash().replace(/^VOTE-/, 'STAND-')

    const obj: Record<string, string> = {
      id: String(nextId),
      stand_id: String(stand.id),
      voter_marker: input.voterMarker,
      ip_address: input.ipAddress,
      created_at: now,
    }

    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: 'stand_votes!A1',
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [objectToRow('stand_votes', obj)] },
    })

    invalidateTabs('stand_votes')
    return { stand, voteCode, votedAt: now }
  })
}

export async function resetStandVotes(): Promise<void> {
  await withWriteLock(async () => {
    await ensureTabsExist(['stand_votes'])
    const { spreadsheetId } = getGoogleConfig()
    const sheets = getSheetsClient()
    await sheets.spreadsheets.values.clear({
      spreadsheetId,
      range: 'stand_votes!A2:Z',
    })
    invalidateTabs('stand_votes')
  })
}
