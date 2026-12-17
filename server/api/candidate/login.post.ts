import bcrypt from 'bcryptjs'
import { enforceRateLimit } from '~/server/utils/security'
import { setCandidateSession } from '~/server/utils/session'
import { getCandidatesRaw } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'candidate-login', 12, 60_000)

  const body = await readBody<{ identifier?: string; password?: string }>(event)
  const identifier = String(body?.identifier || '').trim()
  const password = String(body?.password || '')

  if (!identifier || !password) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Nomor Urut/Username dan Password Paslon wajib diisi.',
    })
  }

  const candidates = await getCandidatesRaw(true)
  let candidate = /^\d+$/.test(identifier)
    ? candidates.find((c) => c.candidate_number === Number.parseInt(identifier, 10))
    : undefined

  if (!candidate) {
    candidate = candidates.find((c) => c.username.toLowerCase() === identifier.toLowerCase())
  }

  if (!candidate) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Akun Paslon tidak ditemukan. Silakan periksa kembali.',
    })
  }

  if (!candidate.password_hash || !bcrypt.compareSync(password, candidate.password_hash)) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Password Paslon salah! Hubungi panitia jika Anda lupa password.',
    })
  }

  setCandidateSession(event, {
    candidateId: candidate.id,
    candidateNumber: candidate.candidate_number,
  })

  return {
    ok: true,
    candidate: {
      id: candidate.id,
      candidate_number: candidate.candidate_number,
      chairman_name: candidate.chairman_name,
    },
    message: `Selamat datang, Paslon No. ${candidate.candidate_number} (${candidate.chairman_name})!`,
  }
})
