import bcrypt from 'bcryptjs'
import { requireCandidateSession } from '~/server/utils/session'
import { getCandidatesRaw, updateCandidateById } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  const session = requireCandidateSession(event)
  const body = await readBody<{
    current_password?: string
    new_password?: string
    new_password_confirmation?: string
  }>(event)

  const currentPassword = String(body?.current_password || '')
  const newPassword = String(body?.new_password || '')
  const confirmPassword = String(body?.new_password_confirmation || '')

  if (!currentPassword) {
    throw createError({ statusCode: 422, statusMessage: 'Password saat ini wajib diisi.' })
  }
  if (newPassword.length < 6) {
    throw createError({ statusCode: 422, statusMessage: 'Password baru minimal 6 karakter.' })
  }
  if (newPassword !== confirmPassword) {
    throw createError({ statusCode: 422, statusMessage: 'Konfirmasi password baru tidak cocok.' })
  }

  const candidates = await getCandidatesRaw(true)
  const candidate = candidates.find((c) => c.id === session.candidateId)
  if (!candidate) {
    throw createError({ statusCode: 404, statusMessage: 'Akun paslon tidak ditemukan.' })
  }

  if (!candidate.password_hash || !bcrypt.compareSync(currentPassword, candidate.password_hash)) {
    throw createError({ statusCode: 422, statusMessage: 'Password saat ini yang Anda masukkan salah.' })
  }

  const newHash = bcrypt.hashSync(newPassword, 10)
  await updateCandidateById(candidate.id, { password_hash: newHash })

  return { ok: true, message: 'Password akun paslon berhasil diperbarui!' }
})
