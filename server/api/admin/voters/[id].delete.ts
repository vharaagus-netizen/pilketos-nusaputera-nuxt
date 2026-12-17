import { requireAdminSession } from '~/server/utils/session'
import { deleteVoterById } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID pemilih tidak valid.' })
  }

  await deleteVoterById(id)
  return { ok: true, message: 'Data pemilih berhasil dihapus dari DPT.' }
})
