import { requireCandidateSession } from '~/server/utils/session'
import {
  formatCandidatePublic,
  getCandidateQuestions,
  getCandidatesRaw,
  getSettingsMap,
  prefetchTabs,
} from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  const session = requireCandidateSession(event)
  await prefetchTabs(['settings', 'candidates', 'candidate_questions'])

  const [settings, candidates, allQuestions] = await Promise.all([
    getSettingsMap(),
    getCandidatesRaw(),
    getCandidateQuestions(),
  ])

  const found = candidates.find((c) => c.id === session.candidateId)
  if (!found) {
    throw createError({ statusCode: 401, statusMessage: 'Akun paslon tidak ditemukan.' })
  }

  const questions = allQuestions
    .filter((q) => q.candidate_id === found.id)
    .sort((a, b) => b.id - a.id)

  return {
    candidate: formatCandidatePublic(found),
    questions,
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
  }
})
