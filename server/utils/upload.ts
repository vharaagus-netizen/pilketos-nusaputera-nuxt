import type { H3Event } from 'h3'
import { extractDriveFileId, uploadImageToDrive } from '~/server/utils/google'

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
])

const MAX_IMAGE_BYTES = 3_800_000 // ~3.8 MB (safely below Vercel 4.5 MB limit)

export function decodeBase64Image(
  dataUrlOrBase64: string,
  fallbackName = 'photo.jpg'
): { buffer: Buffer; mimeType: string; filename: string } {
  const match = dataUrlOrBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/)
  let mimeType = 'image/jpeg'
  let b64 = dataUrlOrBase64

  if (match) {
    mimeType = match[1]!.toLowerCase()
    b64 = match[2]!
  }

  if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Format gambar harus JPG, PNG, WebP, atau GIF.',
    })
  }

  const buffer = Buffer.from(b64, 'base64')
  if (buffer.length === 0) {
    throw createError({ statusCode: 422, statusMessage: 'File gambar kosong atau rusak.' })
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw createError({
      statusCode: 413,
      statusMessage: 'Ukuran foto maksimal 3.8 MB (gunakan kompresi gambar).',
    })
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg'
  return { buffer, mimeType, filename: fallbackName.replace(/\.[^.]+$/, '') + '.' + ext }
}

export async function readMultipartFieldsAndFile(event: H3Event): Promise<{
  fields: Record<string, string>
  file?: { buffer: Buffer; mimeType: string; filename: string }
}> {
  const parts = await readMultipartFormData(event)
  if (!parts) {
    return { fields: {} }
  }

  const fields: Record<string, string> = {}
  let file: { buffer: Buffer; mimeType: string; filename: string } | undefined

  for (const part of parts) {
    if (part.filename && part.name) {
      if (part.data.length === 0) continue
      const mimeType = (part.type || 'application/octet-stream').toLowerCase()
      if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
        throw createError({
          statusCode: 422,
          statusMessage: 'Format file harus gambar (JPG, PNG, WebP, atau GIF).',
        })
      }
      if (part.data.length > MAX_IMAGE_BYTES) {
        throw createError({
          statusCode: 413,
          statusMessage: 'Ukuran foto terlalu besar (maksimal 3.8 MB).',
        })
      }
      file = {
        buffer: Buffer.from(part.data),
        mimeType,
        filename: part.filename,
      }
    } else if (part.name) {
      fields[part.name] = part.data.toString('utf8')
    }
  }

  return { fields, file }
}

export async function parseFormOrJsonWithPhoto(
  event: H3Event,
  fallbackFilename = 'paslon.jpg'
): Promise<{
  fields: Record<string, string>
  file?: { buffer: Buffer; mimeType: string; filename: string }
}> {
  const contentType = (getHeader(event, 'content-type') || '').toLowerCase()
  if (contentType.includes('multipart/form-data')) {
    return await readMultipartFieldsAndFile(event)
  }

  const body = await readBody<Record<string, unknown>>(event)
  const fields: Record<string, string> = {}
  for (const [k, v] of Object.entries(body || {})) {
    if (v !== null && v !== undefined) fields[k] = String(v)
  }

  let file: { buffer: Buffer; mimeType: string; filename: string } | undefined
  if (fields.photo_base64) {
    file = decodeBase64Image(fields.photo_base64, fallbackFilename)
  }

  return { fields, file }
}

export async function resolveCandidatePhotoDriveId(opts: {
  uploadedFile?: { buffer: Buffer; mimeType: string; filename: string }
  manualDriveInput?: string
  clearPhoto?: boolean
  currentDriveId?: string
  candidateNumber: number
}): Promise<string> {
  if (opts.uploadedFile) {
    return await uploadImageToDrive({
      buffer: opts.uploadedFile.buffer,
      filename: `paslon-${opts.candidateNumber}-${Date.now()}-${opts.uploadedFile.filename}`,
      mimeType: opts.uploadedFile.mimeType,
      oldFileId: opts.currentDriveId,
    })
  }

  const manual = (opts.manualDriveInput || '').trim()
  if (manual) {
    const extracted = extractDriveFileId(manual)
    if (!extracted) {
      throw createError({
        statusCode: 422,
        statusMessage: 'Link atau ID file Google Drive tidak valid.',
      })
    }
    return extracted
  }

  if (opts.clearPhoto) {
    return ''
  }

  return opts.currentDriveId || ''
}
