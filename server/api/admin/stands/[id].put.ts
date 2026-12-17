import { requireAdminSession } from '~/server/utils/session'
import { updateStandById } from '~/server/utils/sheets-db'
import { validateStandInput } from '~/server/utils/stand-validation'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID stand tidak valid.' })
  }

  const body = await readBody<Record<string, unknown>>(event)
  const payload = validateStandInput(body)
  const updated = await updateStandById(id, payload)

  return {
    ok: true,
    stand: updated,
    message: `Stand #0${updated.stand_number} (${updated.name}) berhasil diperbarui.`,
  }
})
