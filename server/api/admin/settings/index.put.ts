import { requireAdminSession } from '~/server/utils/session'
import { upsertSettings } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)

  const body = await readBody<{
    election_title?: string
    school_name?: string
    period?: string
    start_time?: string
    end_time?: string
    is_active?: string
    show_quick_count?: string
    allow_registration?: string
    announcement?: string
    banned_keywords?: string[]
  }>(event)

  const election_title = String(body?.election_title || '').trim()
  const school_name = String(body?.school_name || '').trim()
  const period = String(body?.period || '').trim()

  if (!election_title || !school_name || !period) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Judul Pemilihan, Nama Sekolah, dan Periode wajib diisi.',
    })
  }

  const is_active = body?.is_active === '0' ? '0' : '1'
  const show_quick_count = body?.show_quick_count === '0' ? '0' : '1'
  const allow_registration = body?.allow_registration === '1' ? '1' : '0'

  const entries: Record<string, string> = {
    election_title,
    school_name,
    period,
    start_time: String(body?.start_time || ''),
    end_time: String(body?.end_time || ''),
    is_active,
    show_quick_count,
    allow_registration,
    announcement: String(body?.announcement || ''),
  }

  if (Array.isArray(body?.banned_keywords)) {
    const clean = Array.from(
      new Set(body.banned_keywords.map((w) => String(w).trim()).filter(Boolean))
    )
    entries.banned_question_keywords = JSON.stringify(clean)
  }

  await upsertSettings(entries)

  return { ok: true, message: 'Pengaturan sistem berhasil disimpan.' }
})
