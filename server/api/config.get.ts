import { getAdminSession, getCandidateSession, getVoterSession } from '~/server/utils/session'
import { getClassQuotas, getSettingsMap, getVoters, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  await prefetchTabs(['settings', 'voters'])
  const [settings, quotas, voters] = await Promise.all([
    getSettingsMap(),
    getClassQuotas(),
    getVoters(),
  ])

  const classSet = new Set<string>(Object.keys(quotas))
  for (const v of voters) {
    if (v.class_name) classSet.add(v.class_name)
  }

  return {
    election_title: settings.election_title || 'Pemilihan Ketua & Wakil Ketua OSIS',
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
    start_time: settings.start_time || '',
    end_time: settings.end_time || '',
    is_active: (settings.is_active ?? '1') === '1',
    show_quick_count: (settings.show_quick_count ?? '1') === '1',
    allow_registration: (settings.allow_registration ?? '0') === '1',
    show_wishes: (settings.show_wishes ?? '1') === '1',
    stand_voting_active: (settings.stand_voting_active ?? '1') === '1',
    show_stand_ranking: (settings.show_stand_ranking ?? '1') === '1',
    announcement: settings.announcement || '',
    class_names: Array.from(classSet),
    has_voter_session: Boolean(getVoterSession(event)),
    has_admin_session: Boolean(getAdminSession(event)),
    has_candidate_session: Boolean(getCandidateSession(event)),
  }
})
