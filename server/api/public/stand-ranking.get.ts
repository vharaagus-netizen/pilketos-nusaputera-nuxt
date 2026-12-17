import { getAdminSession } from '~/server/utils/session'
import { getSettingsMap, getStandsWithTallies, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  const isAdmin = Boolean(getAdminSession(event))
  await prefetchTabs(['settings', 'stands', 'stand_votes'])

  const [settings, standsWithTallies] = await Promise.all([
    getSettingsMap(),
    getStandsWithTallies(),
  ])

  const standVotingActive = (settings.stand_voting_active ?? '1') === '1'
  const showStandRanking = (settings.show_stand_ranking ?? '1') === '1'
  const canRevealRanking = showStandRanking || isAdmin

  const activeStands = standsWithTallies.filter((s) => s.is_active)
  const totalVotes = activeStands.reduce((sum, s) => sum + (s.votes_count || 0), 0)

  if (!canRevealRanking) {
    return {
      school_name: settings.school_name || 'SMA Nusaputera Semarang',
      period: settings.period || '2026/2027',
      stand_voting_active: standVotingActive,
      show_stand_ranking: false,
      is_admin: false,
      hidden: true,
      total_votes: 0,
      stands: [],
    }
  }

  const ranked = [...activeStands]
    .map((s) => {
      const votes = s.votes_count || 0
      return {
        ...s,
        votes_count: votes,
        percentage: totalVotes > 0 ? Math.round((votes / totalVotes) * 1000) / 10 : 0,
      }
    })
    .sort((a, b) => (b.votes_count || 0) - (a.votes_count || 0) || a.stand_number - b.stand_number)

  return {
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
    stand_voting_active: standVotingActive,
    show_stand_ranking: showStandRanking,
    is_admin: isAdmin,
    hidden: false,
    total_votes: totalVotes,
    stands: ranked,
  }
})
