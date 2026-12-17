import { clearVoterSession } from '~/server/utils/session'

export default defineEventHandler((event) => {
  clearVoterSession(event)
  return { ok: true, message: 'Sesi bilik suara selesai. Terima kasih atas partisipasinya!' }
})
