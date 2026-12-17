import { requireAdminSession } from '~/server/utils/session'
import { resetVotesClean } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  await resetVotesClean()

  return {
    ok: true,
    message: 'Seluruh suara telah dikosongkan dan status pemilih telah kembali ke Belum Memilih.',
  }
})
