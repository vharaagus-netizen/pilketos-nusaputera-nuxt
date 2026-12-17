import { sheets as createSheets, auth as googleAuth, type sheets_v4 } from '@googleapis/sheets'
import { drive as createDrive, type drive_v3 } from '@googleapis/drive'
import { Readable } from 'node:stream'

const DRIVE_FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/

interface GoogleClientsCache {
  jwt?: InstanceType<typeof googleAuth.JWT>
  sheets?: sheets_v4.Sheets
  drive?: drive_v3.Drive
}

const gCache = globalThis as unknown as { __googleClients?: GoogleClientsCache }
if (!gCache.__googleClients) {
  gCache.__googleClients = {}
}

function getNormalizedPrivateKey(raw: string): string {
  return raw
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n')
}

export function getGoogleConfig() {
  const config = useRuntimeConfig()
  const spreadsheetId = String(config.googleSpreadsheetId || '').trim()
  const driveFolderId = String(config.googleDriveFolderId || '').trim()
  const driveBridgeUrl = String(config.googleDriveBridgeUrl || '').trim()
  const driveBridgeSecret = String(config.googleDriveBridgeSecret || '').trim()
  const clientEmail = String(config.googleServiceAccountEmail || '').trim()
  const privateKey = getNormalizedPrivateKey(String(config.googlePrivateKey || ''))

  if (!spreadsheetId || !clientEmail || !privateKey) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Konfigurasi Google Service Account / Spreadsheet ID belum lengkap di server.',
    })
  }

  return { spreadsheetId, driveFolderId, driveBridgeUrl, driveBridgeSecret, clientEmail, privateKey }
}

function getJwtAuth() {
  if (gCache.__googleClients?.jwt) {
    return gCache.__googleClients.jwt
  }
  const { clientEmail, privateKey } = getGoogleConfig()
  const jwt = new googleAuth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive',
    ],
  })
  gCache.__googleClients!.jwt = jwt
  return jwt
}

export function getSheetsClient(): sheets_v4.Sheets {
  if (!gCache.__googleClients?.sheets) {
    gCache.__googleClients!.sheets = createSheets({ version: 'v4', auth: getJwtAuth() })
  }
  return gCache.__googleClients!.sheets
}

export function getDriveClient(): drive_v3.Drive {
  if (!gCache.__googleClients?.drive) {
    gCache.__googleClients!.drive = createDrive({ version: 'v3', auth: getJwtAuth() })
  }
  return gCache.__googleClients!.drive
}

export function isValidDriveFileId(fileId: string): boolean {
  return DRIVE_FILE_ID_REGEX.test(fileId)
}

export function extractDriveFileId(rawInput: string): string | null {
  const trimmed = rawInput.trim()
  if (!trimmed) return null
  if (isValidDriveFileId(trimmed)) return trimmed

  try {
    const parsed = new URL(trimmed)
    const idParam = parsed.searchParams.get('id')?.trim()
    if (idParam && isValidDriveFileId(idParam)) return idParam

    const pathMatch = parsed.pathname.match(/\/(?:file\/)?d\/([a-zA-Z0-9_-]{10,120})/)
    if (pathMatch?.[1] && isValidDriveFileId(pathMatch[1])) {
      return pathMatch[1]
    }
  } catch {
    return null
  }

  return null
}

async function callDriveBridge(payload: Record<string, unknown>): Promise<{ ok: boolean; fileId?: string; error?: string }> {
  const { driveBridgeUrl, driveBridgeSecret } = getGoogleConfig()
  if (!driveBridgeUrl.startsWith('https://script.google.com/')) {
    throw createError({
      statusCode: 400,
      statusMessage: 'GOOGLE_DRIVE_UPLOAD_BRIDGE_URL tidak valid (harus diawali https://script.google.com/).',
    })
  }
  if (!driveBridgeSecret) {
    throw createError({
      statusCode: 400,
      statusMessage: 'GOOGLE_DRIVE_UPLOAD_BRIDGE_SECRET belum diisi di .env.',
    })
  }

  const res = await fetch(driveBridgeUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, secret: driveBridgeSecret }),
    redirect: 'follow',
  })

  const rawText = await res.text()
  let parsed: { ok?: boolean; fileId?: string; error?: string } | null = null
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw createError({
      statusCode: 502,
      statusMessage:
        'Google Apps Script Bridge tidak mengembalikan JSON. Pastikan Web App di-deploy dengan "Execute as: Me" dan "Who has access: Anyone".',
    })
  }

  if (!res.ok || !parsed?.ok) {
    throw createError({
      statusCode: 502,
      statusMessage: parsed?.error || `Google Apps Script Bridge gagal (HTTP ${res.status}).`,
    })
  }

  return { ok: true, fileId: parsed.fileId }
}

export async function uploadImageToDrive(params: {
  buffer: Buffer
  filename: string
  mimeType: string
  oldFileId?: string
}): Promise<string> {
  const { driveFolderId, driveBridgeUrl } = getGoogleConfig()
  if (!driveFolderId) {
    throw createError({
      statusCode: 500,
      statusMessage: 'GOOGLE_DRIVE_FOLDER_ID belum dikonfigurasi.',
    })
  }

  if (driveBridgeUrl) {
    const bridged = await callDriveBridge({
      action: 'upload',
      folderId: driveFolderId,
      filename: params.filename,
      mimeType: params.mimeType,
      base64: params.buffer.toString('base64'),
      oldFileId: params.oldFileId || '',
    })
    if (!bridged.fileId) {
      throw createError({
        statusCode: 502,
        statusMessage: 'Google Apps Script Bridge tidak mengembalikan File ID.',
      })
    }
    return bridged.fileId
  }

  const drive = getDriveClient()
  const stream = Readable.from(params.buffer)

  let createdId: string | null | undefined
  try {
    const created = await drive.files.create({
      requestBody: {
        name: params.filename,
        parents: [driveFolderId],
      },
      media: {
        mimeType: params.mimeType,
        body: stream,
      },
      fields: 'id',
      supportsAllDrives: true,
    })
    createdId = created.data.id
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err || '')
    if (message.toLowerCase().includes('storage quota')) {
      throw createError({
        statusCode: 400,
        statusMessage:
          'Upload langsung ditolak Google (Service Account tidak memiliki kuota My Drive). Pasang URL Apps Script Bridge di GOOGLE_DRIVE_UPLOAD_BRIDGE_URL (.env) atau tempel Link/ID Google Drive di kolom opsional.',
      })
    }
    throw createError({
      statusCode: 502,
      statusMessage: `Gagal mengunggah gambar ke Google Drive: ${message || 'kesalahan tidak diketahui.'}`,
    })
  }

  if (!createdId) {
    throw createError({
      statusCode: 502,
      statusMessage: 'Gagal mengunggah gambar ke Google Drive.',
    })
  }

  if (params.oldFileId && isValidDriveFileId(params.oldFileId) && params.oldFileId !== createdId) {
    await deleteDriveFileSafely(params.oldFileId)
  }

  return createdId
}

export async function deleteDriveFileSafely(fileId: string): Promise<void> {
  if (!isValidDriveFileId(fileId)) return
  const { driveBridgeUrl } = getGoogleConfig()
  if (driveBridgeUrl) {
    try {
      await callDriveBridge({ action: 'delete', fileId })
      return
    } catch {
      // Fallback ke Service Account jika bridge gagal
    }
  }
  try {
    const drive = getDriveClient()
    await drive.files.delete({ fileId, supportsAllDrives: true })
  } catch {
    // Ignore if already deleted or outside permissions
  }
}

export async function fetchDriveImage(fileId: string): Promise<{ buffer: Buffer; mimeType: string }> {
  if (!isValidDriveFileId(fileId)) {
    throw createError({ statusCode: 400, statusMessage: 'ID gambar Drive tidak valid.' })
  }

  const drive = getDriveClient()
  const meta = await drive.files.get({
    fileId,
    fields: 'id, mimeType, size, trashed',
    supportsAllDrives: true,
  })

  const mimeType = meta.data.mimeType || ''
  if (meta.data.trashed || !mimeType.startsWith('image/')) {
    throw createError({ statusCode: 404, statusMessage: 'File gambar tidak ditemukan.' })
  }

  const mediaRes = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'arraybuffer' }
  )

  return {
    buffer: Buffer.from(mediaRes.data as ArrayBuffer),
    mimeType,
  }
}
