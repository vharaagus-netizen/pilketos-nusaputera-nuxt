import { requireAdminSession } from '~/server/utils/session'
import { getBannedKeywords, upsertSettings } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const body = await readBody<{ action?: 'add' | 'remove'; keyword?: string; index?: number }>(event)

  const current = await getBannedKeywords()
  let next = [...current]

  if (body?.action === 'add') {
    const word = String(body.keyword || '').trim()
    if (word.length < 2) {
      throw createError({ statusCode: 422, statusMessage: 'Keyword minimal 2 karakter.' })
    }
    if (next.some((w) => w.toLowerCase() === word.toLowerCase())) {
      throw createError({ statusCode: 422, statusMessage: 'Keyword ini sudah ada dalam daftar blacklist.' })
    }
    next.push(word)
    await upsertSettings({ banned_question_keywords: JSON.stringify(next) })
    return {
      ok: true,
      banned_keywords: next,
      message: `Keyword '${word}' berhasil ditambahkan ke filter blacklist.`,
    }
  }

  if (body?.action === 'remove') {
    const idx = Number(body.index)
    if (!Number.isInteger(idx) || idx < 0 || idx >= next.length) {
      throw createError({ statusCode: 404, statusMessage: 'Keyword tidak ditemukan.' })
    }
    const removed = next.splice(idx, 1)[0]
    await upsertSettings({ banned_question_keywords: JSON.stringify(next) })
    return {
      ok: true,
      banned_keywords: next,
      message: `Keyword '${removed}' telah dihapus dari blacklist.`,
    }
  }

  throw createError({ statusCode: 422, statusMessage: 'Aksi keyword tidak valid.' })
})
