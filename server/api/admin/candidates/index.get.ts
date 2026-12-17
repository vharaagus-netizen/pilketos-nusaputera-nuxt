import { requireAdminSession } from '~/server/utils/session'
import { getCandidatesWithTallies } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const candidates = await getCandidatesWithTallies()
  return { candidates }
})
