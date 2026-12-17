import { clearCandidateSession } from '~/server/utils/session'

export default defineEventHandler((event) => {
  clearCandidateSession(event)
  return { ok: true, message: 'Anda telah berhasil keluar dari portal paslon.' }
})
