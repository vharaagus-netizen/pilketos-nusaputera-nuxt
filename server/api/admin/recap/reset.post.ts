import { requireAdminSession } from '~/server/utils/session'
import { deleteSettings } from '~/server/utils/sheets-db'

const RECAP_KEYS = [
  'recap_org_name',
  'recap_school_name',
  'recap_school_address',
  'recap_school_contact',
  'recap_doc_number',
  'recap_doc_title',
  'recap_event_date',
  'recap_event_location',
  'recap_period',
  'recap_election_title',
  'recap_opening_text',
  'recap_closing_text',
  'recap_notes',
  'recap_sign_chairman',
  'recap_sign_chairman_id',
  'recap_sign_secretary',
  'recap_sign_secretary_id',
  'recap_sign_advisor',
  'recap_sign_advisor_id',
  'recap_sign_principal',
  'recap_sign_principal_id',
]

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  await deleteSettings(RECAP_KEYS)
  return { ok: true, message: 'Format Berita Acara dikembalikan ke setelan default sistem.' }
})
