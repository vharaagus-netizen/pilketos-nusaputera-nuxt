import {
  extractVoterImportRows,
  parseCsvOrTextRows,
  parseXlsxRows,
} from '~/server/utils/excel'
import { generateUniqueToken } from '~/server/utils/security'
import { requireAdminSession } from '~/server/utils/session'
import { createVotersBatch, getVoters } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)

  const contentType = (getHeader(event, 'content-type') || '').toLowerCase()
  let parsedRows: string[][] = []

  if (contentType.includes('multipart/form-data')) {
    const parts = await readMultipartFormData(event)
    const filePart = parts?.find((p) => p.name === 'file' && p.filename)
    if (!filePart || filePart.data.length === 0) {
      throw createError({
        statusCode: 422,
        statusMessage: 'Pilih file Excel (.xlsx) atau CSV (.csv) terlebih dahulu.',
      })
    }
    if (filePart.data.length > 4_000_000) {
      throw createError({ statusCode: 413, statusMessage: 'Ukuran file maksimal 4MB.' })
    }
    const ext = (filePart.filename || '').split('.').pop()?.toLowerCase()
    if (ext === 'xlsx') {
      parsedRows = await parseXlsxRows(Buffer.from(filePart.data))
    } else {
      parsedRows = parseCsvOrTextRows(filePart.data.toString('utf8'))
    }
  } else {
    const body = await readBody<{ paste_text?: string }>(event)
    const rawText = String(body?.paste_text || '').trim()
    if (rawText.length < 3) {
      throw createError({
        statusCode: 422,
        statusMessage: 'Tempelkan (paste) data dari Excel terlebih dahulu.',
      })
    }
    parsedRows = parseCsvOrTextRows(rawText)
  }

  const existingVoters = await getVoters(true)
  const existingClassAbsen = new Set<string>()
  const existingNis = new Set<string>()
  const tokenSet = new Set<string>()

  for (const v of existingVoters) {
    existingNis.add(v.nis)
    tokenSet.add(v.token)
    if (v.attendance_number !== null) {
      existingClassAbsen.add(`${v.class_name.toLowerCase()}::${v.attendance_number}`)
    }
  }

  const extracted = extractVoterImportRows(parsedRows, existingClassAbsen, existingNis)

  if (extracted.ready.length > 0) {
    await createVotersBatch(
      extracted.ready.map((r) => ({
        nis: r.nis,
        name: r.name,
        class_name: r.class_name,
        attendance_number: r.attendance_number,
        gender: r.gender,
        token: generateUniqueToken(tokenSet),
      }))
    )
  }

  let msg = `Berhasil mengimpor ${extracted.ready.length} pemilih!`
  if (extracted.skipped > 0) {
    msg += ` (${extracted.skipped} data dilewati karena sudah ada atau tidak valid).`
  }

  return {
    ok: true,
    success: extracted.ready.length,
    skipped: extracted.skipped,
    errors: extracted.errors.slice(0, 20),
    message: msg,
  }
})
