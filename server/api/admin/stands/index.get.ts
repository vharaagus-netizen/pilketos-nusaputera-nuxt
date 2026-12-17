import { requireAdminSession } from '~/server/utils/session'
import { getSettingsMap, getStandsWithTallies, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  await prefetchTabs(['settings', 'stands', 'stand_votes'], true)

  const [settings, stands] = await Promise.all([
    getSettingsMap(),
    getStandsWithTallies(),
  ])

  const totalVotes = stands.reduce((sum, s) => sum + (s.votes_count || 0), 0)

  return {
    stands,
    total_votes: totalVotes,
    stand_voting_active: (settings.stand_voting_active ?? '1') === '1',
    show_stand_ranking: (settings.show_stand_ranking ?? '1') === '1',
  }
})
