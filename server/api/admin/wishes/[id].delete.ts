import { requireAdminSession } from '~/server/utils/session'
import { deleteVoterWishById } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID harapan tidak valid.' })
  }

  await deleteVoterWishById(id)
  return { ok: true, message: 'Pesan harapan siswa berhasil dihapus.' }
})
