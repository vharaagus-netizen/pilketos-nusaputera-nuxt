import { requireAdminSession } from '~/server/utils/session'
import { createStand } from '~/server/utils/sheets-db'
import { validateStandInput } from '~/server/utils/stand-validation'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const body = await readBody<Record<string, unknown>>(event)
  const payload = validateStandInput(body)

  const created = await createStand(payload)
  return {
    ok: true,
    stand: created,
    message: `Stand #0${created.stand_number} (${created.name}) berhasil ditambahkan.`,
  }
})
