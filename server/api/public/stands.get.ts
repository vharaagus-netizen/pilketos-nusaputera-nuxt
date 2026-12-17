import { getStandVoteSession } from '~/server/utils/session'
import { getSettingsMap, getStandsRaw, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  await prefetchTabs(['settings', 'stands'])
  const [settings, stands] = await Promise.all([getSettingsMap(), getStandsRaw()])

  const standVotingActive = (settings.stand_voting_active ?? '1') === '1'
  const showStandRanking = (settings.show_stand_ranking ?? '1') === '1'
  const voteSession = getStandVoteSession(event)

  return {
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
    stand_voting_active: standVotingActive,
    show_stand_ranking: showStandRanking,
    stands: stands.filter((s) => s.is_active),
    already_voted: voteSession
      ? {
          stand_id: voteSession.votedStandId,
          stand_number: voteSession.standNumber,
          stand_name: voteSession.standName,
          voted_at: voteSession.votedAt,
          vote_code: voteSession.voteCode,
        }
      : null,
  }
})
