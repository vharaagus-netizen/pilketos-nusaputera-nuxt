import { requireAdminSession } from '~/server/utils/session'
import { upsertSettings } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const body = await readBody<Record<string, string>>(event)

  const org_name = String(body?.org_name || '').trim()
  const school_name = String(body?.school_name || '').trim()
  const doc_number = String(body?.doc_number || '').trim()
  const doc_title = String(body?.doc_title || '').trim()
  const event_date = String(body?.event_date || '').trim()
  const event_location = String(body?.event_location || '').trim()

  if (!org_name || !school_name || !doc_number || !doc_title || !event_date || !event_location) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Kop organisasi, nama sekolah, nomor/judul surat, tanggal, dan lokasi wajib diisi.',
    })
  }

  await upsertSettings({
    recap_org_name: org_name,
    recap_school_name: school_name,
    recap_school_address: String(body?.school_address || ''),
    recap_school_contact: String(body?.school_contact || ''),
    recap_doc_number: doc_number,
    recap_doc_title: doc_title,
    recap_event_date: event_date,
    recap_event_location: event_location,
    recap_period: String(body?.period || ''),
    recap_election_title: String(body?.election_title || ''),
    recap_opening_text: String(body?.opening_text || ''),
    recap_closing_text: String(body?.closing_text || ''),
    recap_notes: String(body?.notes || ''),
    recap_sign_chairman: String(body?.sign_chairman || ''),
    recap_sign_chairman_id: String(body?.sign_chairman_id || ''),
    recap_sign_secretary: String(body?.sign_secretary || ''),
    recap_sign_secretary_id: String(body?.sign_secretary_id || ''),
    recap_sign_advisor: String(body?.sign_advisor || ''),
    recap_sign_advisor_id: String(body?.sign_advisor_id || ''),
    recap_sign_principal: String(body?.sign_principal || ''),
    recap_sign_principal_id: String(body?.sign_principal_id || ''),
  })

  return { ok: true, message: 'Perubahan Berita Acara berhasil disimpan dan diperbarui!' }
})
