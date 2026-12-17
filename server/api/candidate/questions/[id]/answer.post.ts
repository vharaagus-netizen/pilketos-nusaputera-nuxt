import { requireCandidateSession } from '~/server/utils/session'
import { answerCandidateQuestion } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  const session = requireCandidateSession(event)
  const questionId = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(questionId) || questionId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID pertanyaan tidak valid.' })
  }

  const body = await readBody<{ answer?: string }>(event)
  const answer = String(body?.answer || '').trim()
  if (answer.length < 3) {
    throw createError({ statusCode: 422, statusMessage: 'Jawaban minimal 3 karakter.' })
  }

  const updated = await answerCandidateQuestion(questionId, session.candidateId, answer)
  return {
    ok: true,
    question: updated,
    message: 'Jawaban Anda berhasil dipublikasikan!',
  }
})
