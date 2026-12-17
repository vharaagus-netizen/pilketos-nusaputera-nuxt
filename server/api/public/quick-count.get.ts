import { getAdminSession } from '~/server/utils/session'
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
import type { ClassLeaderboardItem } from '~/types/pilketos'

export default defineEventHandler(async (event) => {
  await prefetchTabs(['settings', 'candidates', 'voters', 'votes', 'voter_wishes'])

  const settings = await getSettingsMap()
  const isActive = (settings.is_active ?? '1') === '1'
  const showQuickCount = (settings.show_quick_count ?? '1') === '1'
  const showWishes = (settings.show_wishes ?? '1') === '1'
  const isAdmin = Boolean(getAdminSession(event))

  // SECURITY FIX: Do not compute or return any vote tally payload when Quick Count is hidden to public
  if (!showQuickCount && !isAdmin) {
    return {
      hidden: true,
      school_name: settings.school_name || 'SMA Nusaputera Semarang',
      period: settings.period || '2026/2027',
      is_active: isActive,
      show_quick_count: false,
      show_wishes: showWishes,
      total_voters: 0,
      voted_count: 0,
      unvoted_count: 0,
      turnout_percent: 0,
      candidates: [],
      leader: null,
      leaderboard: [],
      wishes: [],
    }
  }

  const [rawCandidates, voteCounts, voters, allWishes] = await Promise.all([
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

  const sortedByVotes = [...candidates].sort((a, b) => (b.votes_count || 0) - (a.votes_count || 0))
  const leader = sortedByVotes[0] || null

  // Single-pass class participation aggregation (no N+1 queries)
  const defaultClasses = Object.keys(DEFAULT_CLASS_QUOTAS)
  const classAgg = new Map<string, { total: number; voted: number }>()
  for (const cls of defaultClasses) {
    classAgg.set(cls, { total: 0, voted: 0 })
  }
  for (const v of voters) {
    const cls = v.class_name.trim()
    if (!cls) continue
    const entry = classAgg.get(cls) || { total: 0, voted: 0 }
    entry.total += 1
    if (v.has_voted) entry.voted += 1
    classAgg.set(cls, entry)
  }

  const leaderboard: ClassLeaderboardItem[] = []
  for (const [className, stats] of classAgg.entries()) {
    if (stats.total === 0 && !defaultClasses.includes(className)) continue
    const percent = stats.total > 0 ? Math.round((stats.voted / stats.total) * 1000) / 10 : 0
    leaderboard.push({
      class_name: className,
      total: stats.total,
      voted: stats.voted,
      unvoted: Math.max(0, stats.total - stats.voted),
      percent,
    })
  }

  leaderboard.sort((a, b) => {
    if (b.percent === a.percent) return b.voted - a.voted
    return b.percent - a.percent
  })

  const wishes = showWishes
    ? allWishes
        .filter((w) => w.is_visible)
        .sort((a, b) => b.id - a.id)
        .slice(0, 16)
    : []

  return {
    hidden: false,
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
    is_active: isActive,
    show_quick_count: showQuickCount,
    show_wishes: showWishes,
    total_voters: totalVoters,
    voted_count: votedCount,
    unvoted_count: unvotedCount,
    turnout_percent: turnoutPercent,
    candidates,
    leader,
    leaderboard,
    wishes,
  }
})
