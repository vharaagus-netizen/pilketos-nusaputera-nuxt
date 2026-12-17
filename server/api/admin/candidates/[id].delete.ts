import { deleteDriveFileSafely } from '~/server/utils/google'
import { requireAdminSession } from '~/server/utils/session'
import { deleteCandidateById } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID paslon tidak valid.' })
  }

  const oldPhotoDriveId = await deleteCandidateById(id)
  if (oldPhotoDriveId) {
    await deleteDriveFileSafely(oldPhotoDriveId)
  }

  return { ok: true, message: 'Pasangan calon berhasil dihapus.' }
})
