import {
  formatCandidatePublic,
  getCandidateQuestions,
  getCandidatesRaw,
  getClassQuotas,
  getSettingsMap,
  getVoters,
  prefetchTabs,
} from '~/server/utils/sheets-db'

export default defineEventHandler(async () => {
  await prefetchTabs(['settings', 'candidates', 'voters', 'candidate_questions'])

  const [settings, rawCandidates, voters, questions, quotas] = await Promise.all([
    getSettingsMap(),
    getCandidatesRaw(),
    getVoters(),
    getCandidateQuestions(),
    getClassQuotas(),
  ])

  const totalVoters = voters.length
  const votedCount = voters.filter((v) => v.has_voted).length
  const turnoutPercent = totalVoters > 0 ? Math.round((votedCount / totalVoters) * 1000) / 10 : 0

  const candById = new Map(rawCandidates.map((c) => [c.id, c]))
  const answeredQuestions = questions
    .filter((q) => q.is_approved && q.answer.trim() !== '')
    .sort((a, b) => (b.answered_at || b.created_at).localeCompare(a.answered_at || a.created_at))
    .slice(0, 6)
    .map((q) => {
      const cand = candById.get(q.candidate_id)
      return {
        ...q,
        candidate_number: cand?.candidate_number ?? 0,
        chairman_name: cand?.chairman_name ?? 'Paslon',
        candidate_color: cand?.color ?? '#3B82F6',
      }
    })

  const classSet = new Set<string>(Object.keys(quotas))
  for (const v of voters) {
    if (v.class_name) classSet.add(v.class_name)
  }

  return {
    candidates: rawCandidates.map((c) => formatCandidatePublic(c)),
    total_voters: totalVoters,
    voted_count: votedCount,
    turnout_percent: turnoutPercent,
    is_active: (settings.is_active ?? '1') === '1',
    allow_registration: (settings.allow_registration ?? '0') === '1',
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    election_title: settings.election_title || 'Pemilihan Ketua & Wakil Ketua OSIS',
    period: settings.period || '2026/2027',
    announcement: settings.announcement || 'Gunakan hak pilih Anda dengan bijak, jujur, dan adil!',
    answered_questions: answeredQuestions,
    class_names: Array.from(classSet),
  }
})
