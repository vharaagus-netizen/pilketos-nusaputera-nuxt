import { requireAdminSession } from '~/server/utils/session'
import { getBannedKeywords, getSettingsMap, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  await prefetchTabs(['settings'])
  const [settings, bannedKeywords] = await Promise.all([getSettingsMap(), getBannedKeywords()])

  return {
    election_title: settings.election_title || 'Pemilihan Ketua & Wakil Ketua OSIS',
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
    start_time: settings.start_time || '2026-10-20 07:00:00',
    end_time: settings.end_time || '2026-10-20 16:00:00',
    is_active: settings.is_active ?? '1',
    show_quick_count: settings.show_quick_count ?? '1',
    allow_registration: settings.allow_registration ?? '0',
    show_wishes: settings.show_wishes ?? '1',
    announcement: settings.announcement || '',
    banned_keywords: bannedKeywords,
  }
})
