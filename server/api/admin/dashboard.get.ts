import { requireAdminSession } from '~/server/utils/session'
import {
  DEFAULT_CLASS_QUOTAS,
  formatCandidatePublic,
  getCandidatesRaw,
  getCandidateVoteCounts,
  getSettingsMap,
  getVoters,
  getVoterWishes,
  prefetchTabs,
} from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  const admin = requireAdminSession(event)
  await prefetchTabs(['settings', 'candidates', 'voters', 'votes', 'voter_wishes'])

  const [settings, rawCandidates, voteCounts, voters, wishes] = await Promise.all([
    getSettingsMap(),
    getCandidatesRaw(),
    getCandidateVoteCounts(),
    getVoters(),
    getVoterWishes(),
  ])

  const totalVoters = voters.length
  const votedCount = voters.filter((v) => v.has_voted).length
  const unvotedCount = Math.max(0, totalVoters - votedCount)
  const turnoutPercent = totalVoters > 0 ? Math.round((votedCount / totalVoters) * 1000) / 10 : 0

  const candidates = rawCandidates.map((c) => {
    const votes = voteCounts.get(c.id) || 0
    const formatted = formatCandidatePublic(c, votes)
    formatted.percentage = votedCount > 0 ? Math.round((votes / votedCount) * 1000) / 10 : 0
    return formatted
  })

  const recentVoters = voters
    .filter((v) => v.has_voted)
    .sort((a, b) => (b.voted_at || '').localeCompare(a.voted_at || ''))
    .slice(0, 8)
    .map((v) => ({
      id: v.id,
      name: v.name,
      class_name: v.class_name,
      nis: v.nis,
      voted_at: v.voted_at,
    }))

  const defaultClasses = Object.keys(DEFAULT_CLASS_QUOTAS)
  const classAgg = new Map<string, { total: number; voted: number }>()
  for (const cls of defaultClasses) {
    classAgg.set(cls, { total: 0, voted: 0 })
  }
  for (const v of voters) {
    if (!v.class_name) continue
    const entry = classAgg.get(v.class_name) || { total: 0, voted: 0 }
    entry.total += 1
    if (v.has_voted) entry.voted += 1
    classAgg.set(v.class_name, entry)
  }

  const classLeaderboard = Array.from(classAgg.entries())
    .map(([class_name, s]) => ({
      class_name,
      total: s.total,
      voted: s.voted,
      percent: s.total > 0 ? Math.round((s.voted / s.total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.percent - a.percent)

  return {
    admin,
    is_active: (settings.is_active ?? '1') === '1',
    allow_registration: (settings.allow_registration ?? '0') === '1',
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
    total_candidates: candidates.length,
    total_voters: totalVoters,
    voted_count: votedCount,
    unvoted_count: unvotedCount,
    turnout_percent: turnoutPercent,
    wishes_count: wishes.length,
    candidates,
    recent_voters: recentVoters,
    class_leaderboard: classLeaderboard,
  }
})
