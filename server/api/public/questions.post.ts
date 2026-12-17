import { enforceRateLimit } from '~/server/utils/security'
import {
  createCandidateQuestion,
  getBannedKeywords,
  getCandidatesRaw,
} from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'public-question', 12, 60_000)

  const body = await readBody<{
    candidate_id?: number | string
    student_name?: string
    student_class?: string
    question?: string
  }>(event)

  const candidateId = Number(body?.candidate_id)
  const studentName = String(body?.student_name || '').trim()
  const studentClass = String(body?.student_class || '').trim()
  const question = String(body?.question || '').trim()

  if (!Number.isInteger(candidateId) || candidateId <= 0) {
    throw createError({ statusCode: 422, statusMessage: 'Silakan pilih pasangan calon tujuan.' })
  }
  if (question.length < 5) {
    throw createError({ statusCode: 422, statusMessage: 'Pertanyaan minimal 5 karakter.' })
  }
  if (question.length > 500) {
    throw createError({ statusCode: 422, statusMessage: 'Pertanyaan maksimal 500 karakter.' })
  }
  if (studentName.length > 100) {
    throw createError({ statusCode: 422, statusMessage: 'Nama maksimal 100 karakter.' })
  }

  const candidates = await getCandidatesRaw()
  if (!candidates.some((c) => c.id === candidateId)) {
    throw createError({ statusCode: 404, statusMessage: 'Pasangan calon tidak ditemukan.' })
  }

  const bannedKeywords = await getBannedKeywords()
  const textToCheck = `${question} ${studentName}`.toLowerCase()
  const matched: string[] = []
  for (const kw of bannedKeywords) {
    const cleanKw = kw.trim()
    if (cleanKw && textToCheck.includes(cleanKw.toLowerCase())) {
      matched.push(cleanKw)
    }
  }

  if (matched.length > 0) {
    const uniqueMatched = Array.from(new Set(matched))
    throw createError({
      statusCode: 422,
      statusMessage: `Pertanyaan Anda mengandung kata yang dilarang oleh panitia: "${uniqueMatched.join(', ')}". Silakan perbaiki pertanyaan Anda.`,
    })
  }

  const created = await createCandidateQuestion({
    candidate_id: candidateId,
    student_name: studentName || 'Siswa',
    student_class: studentClass || 'X-1',
    question,
  })

  return {
    ok: true,
    question: created,
    message: 'Pertanyaan Anda berhasil dikirim ke Paslon! Paslon dapat menjawab melalui Dashboard mereka.',
  }
})
