import type { PublicSiteConfig } from '~/types/pilketos'

export function useSiteConfig() {
  const configState = useState<PublicSiteConfig & { class_names?: string[] }>('pilketos_site_config', () => ({
    election_title: 'Pemilihan Ketua & Wakil Ketua OSIS',
    school_name: 'SMA Nusaputera Semarang',
    period: '2026/2027',
    start_time: '',
    end_time: '',
    is_active: true,
    show_quick_count: true,
    allow_registration: false,
    show_wishes: true,
    stand_voting_active: true,
    show_stand_ranking: true,
    announcement: '',
    class_names: [
      'X-1',
      'X-2',
      'X-Excellent',
      'XI-1',
      'XI-2',
      'XII-1',
      'XII-2',
      'XII-Excellent',
    ],
    has_voter_session: false,
    has_admin_session: false,
    has_candidate_session: false,
  }))

  const refreshConfig = async () => {
    try {
      const data = await $fetch<PublicSiteConfig & { class_names?: string[] }>('/api/config')
      if (data) configState.value = data
    } catch {
      // keep existing fallback
    }
    return configState.value
  }

  return {
    config: configState,
    refreshConfig,
  }
}
