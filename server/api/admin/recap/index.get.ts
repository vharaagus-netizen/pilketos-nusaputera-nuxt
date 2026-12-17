import { requireAdminSession } from '~/server/utils/session'
import {
  formatCandidatePublic,
  getCandidatesRaw,
  getCandidateVoteCounts,
  getSettingsMap,
  getVoters,
  prefetchTabs,
} from '~/server/utils/sheets-db'

function buildRecapSettingsPayload(s: Record<string, string>) {
  const defaultSchool = s.school_name || 'SMA NUSAPUTERA SEMARANG'
  const defaultPeriod = s.period || '2026/2027'
  const defaultTitle = s.election_title || 'Pemilihan Ketua & Wakil Ketua OSIS'
  const nowStr = new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  return {
    org_name: s.recap_org_name || 'KOMISI PEMILIHAN OSIS (KPO)',
    school_name: s.recap_school_name || defaultSchool,
    school_address: s.recap_school_address || 'Jl. Ki Mangunsarkoro No.59 Semarang Tengah',
    school_contact:
      s.recap_school_contact || 'Telepon: (024) 6722894 • Email: osis@smanusaputera.sch.id',
    doc_number: s.recap_doc_number || `01/BA-PILKETOS/SMANUSA/${new Date().getFullYear()}`,
    doc_title: s.recap_doc_title || 'BERITA ACARA REKAPITULASI HASIL PENGHITUNGAN SUARA',
    event_date: s.recap_event_date || nowStr,
    event_location: s.recap_event_location || 'Kampus SMA Nusaputera Semarang',
    period: s.recap_period || defaultPeriod,
    election_title: s.recap_election_title || defaultTitle,
    opening_text:
      s.recap_opening_text ||
      'Pada hari ini, telah diselenggarakan rapat pleno rekapitulasi hasil penghitungan suara secara elektronik (E-Voting) dalam rangka pemilihan kepengurusan OSIS baru. Berdasarkan data kotak suara elektronik yang terenkripsi dan tercatat sah dalam sistem, Panitia Pemilihan menetapkan rincian hasil pemungutan suara sebagai berikut:',
    closing_text:
      s.recap_closing_text ||
      'Demikian Berita Acara Rekapitulasi Hasil Penghitungan Suara ini dibuat dengan sebenarnya, secara jujur, adil, transparan, serta dapat dipertanggungjawabkan di hadapan saksi-saksi dan seluruh sivitas akademika sekolah.',
    notes:
      s.recap_notes ||
      'Pelaksanaan pemungutan dan penghitungan suara secara digital (E-Voting) berlangsung tertib, aman, lancar, jujur, dan adil tanpa adanya sanggahan hasil dari saksi pasangan calon.',
    sign_chairman: s.recap_sign_chairman || '',
    sign_chairman_id: s.recap_sign_chairman_id || '',
    sign_secretary: s.recap_sign_secretary || '',
    sign_secretary_id: s.recap_sign_secretary_id || '',
    sign_advisor: s.recap_sign_advisor || '',
    sign_advisor_id: s.recap_sign_advisor_id || '',
    sign_principal: s.recap_sign_principal || '',
    sign_principal_id: s.recap_sign_principal_id || '',
  }
}

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  await prefetchTabs(['settings', 'candidates', 'voters', 'votes'])

  const [settings, rawCandidates, voteCounts, voters] = await Promise.all([
    getSettingsMap(),
    getCandidatesRaw(),
    getCandidateVoteCounts(),
    getVoters(),
  ])

  const totalVoters = voters.length
  const votedCount = voters.filter((v) => v.has_voted).length
  const unvotedCount = Math.max(0, totalVoters - votedCount)
  const turnoutPercent = totalVoters > 0 ? Math.round((votedCount / totalVoters) * 10000) / 100 : 0

  const candidates = rawCandidates.map((c) => {
    const votes = voteCounts.get(c.id) || 0
    const formatted = formatCandidatePublic(c, votes)
    formatted.percentage = votedCount > 0 ? Math.round((votes / votedCount) * 10000) / 100 : 0
    return formatted
  })

  const winner = [...candidates].sort((a, b) => (b.votes_count || 0) - (a.votes_count || 0))[0] || null

  return {
    recap: buildRecapSettingsPayload(settings),
    total_voters: totalVoters,
    voted_count: votedCount,
    unvoted_count: unvotedCount,
    turnout_percent: turnoutPercent,
    candidates,
    winner,
  }
})
