import { requireAdminSession } from '~/server/utils/session'
import { deleteStandById } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID stand tidak valid.' })
  }

  await deleteStandById(id)
  return {
    ok: true,
    message: 'Stand berhasil dihapus dari daftar voting.',
  }
})
